from copy import deepcopy
from uuid import uuid4

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def manual_document(fixture):
    document = deepcopy(fixture)
    document["farm"]["farm_id"] = str(uuid4())
    document["farm"]["name"] = "User registered farm"
    document["farm"]["is_synthetic"] = False
    for palm in document["palms"]:
        palm["palm_id"] = str(uuid4())
    return document


def test_register_edit_and_reload_preserve_ids_radii_and_creation_dates(
    service, database_url, farm_document
):
    document = manual_document(farm_document)
    farm_id = document["farm"]["farm_id"]
    with TestClient(create_app(Settings(database_url))) as client:
        response = client.post("/v1/farms", json=document)
        assert response.status_code == 201
        registered = response.json()
        assert registered["revision"] == 1
        assert registered["is_synthetic"] is False
        original = client.get(f"/v1/farms/{farm_id}/palms").json()
        # A retry after a lost create response is idempotent.
        assert client.post("/v1/farms", json=document).json() == registered
        document["palms"][0]["crown_radius_m"] = 5.7
        document["palms"].pop()
        response = client.put(
            f"/v1/farms/{farm_id}/registration",
            json={"expected_revision": 1, "registration": document},
        )
        assert response.status_code == 200
        assert response.json()["revision"] == 2
        assert response.json()["registered_at"] == registered["registered_at"]
        # Stale browser sessions cannot silently overwrite newer markings.
        assert (
            client.put(
                f"/v1/farms/{farm_id}/registration",
                json={"expected_revision": 1, "registration": document},
            ).status_code
            == 409
        )
    with TestClient(create_app(Settings(database_url))) as client:
        palms = client.get(f"/v1/farms/{farm_id}/palms").json()
        assert len(palms) == 4
        assert palms[0]["palm_id"] == original[0]["palm_id"]
        assert palms[0]["registered_at"] == original[0]["registered_at"]
        assert palms[0]["crown_radius_m"] == 5.7
        assert palms[0]["crown_radius_source"] == "estimated"
        assert all(not p["is_synthetic"] for p in palms)
        features = client.get(f"/v1/farms/{farm_id}/map").json()["features"]
        assert features[0]["geometry"] == document["farm"]["boundary"]
        assert features[1]["geometry"]["coordinates"] == [
            document["palms"][0]["longitude"],
            document["palms"][0]["latitude"],
        ]


def test_invalid_registration_is_atomic_and_identity_conflicts_roll_back(
    service, database_url, farm_document
):
    document = manual_document(farm_document)
    other = manual_document(farm_document)
    with TestClient(create_app(Settings(database_url))) as client:
        invalid = deepcopy(document)
        invalid["palms"][0]["longitude"] = 0
        assert client.post("/v1/farms", json=invalid).status_code == 422
        assert client.get("/v1/farms").json() == []
        assert client.post("/v1/farms", json=document).status_code == 201
        assert client.post("/v1/farms", json=other).status_code == 201
        path = f"/v1/farms/{document['farm']['farm_id']}"
        before = client.get(f"{path}/map").json()
        document["palms"][0]["palm_id"] = other["palms"][0]["palm_id"]
        assert (
            client.put(
                f"{path}/registration", json={"expected_revision": 1, "registration": document}
            ).status_code
            == 409
        )
        assert client.get(f"{path}/map").json() == before
        assert client.post("/v1/farms", json=farm_document).status_code == 422
        assert (
            client.put(
                f"/v1/farms/{uuid4()}/registration",
                json={"expected_revision": 1, "registration": document},
            ).status_code
            == 422
        )


def test_empty_farm_can_be_saved_then_palms_added(service, database_url, farm_document):
    document = manual_document(farm_document)
    palms = document["palms"]
    document["palms"] = []
    with TestClient(create_app(Settings(database_url))) as client:
        assert client.post("/v1/farms", json=document).status_code == 201
        path = f"/v1/farms/{document['farm']['farm_id']}"
        assert client.get(f"{path}/palms").json() == []
        document["palms"] = palms
        assert (
            client.put(
                f"{path}/registration", json={"expected_revision": 1, "registration": document}
            ).status_code
            == 200
        )
        assert len(client.get(f"{path}/palms").json()) == 5
