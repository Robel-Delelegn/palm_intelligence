from uuid import uuid4

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from app.modules.farm_registration.schemas.records import FarmImport


def test_persistent_records_and_map_api_survive_application_restart(
    service, database_url, farm_document
):
    data = FarmImport.model_validate(farm_document)
    service.import_farm(data)
    path = f"/v1/farms/{data.farm.farm_id}"
    for _ in range(2):
        with TestClient(create_app(Settings(database_url))) as client:
            assert client.get("/health").json() == {"status": "ok"}
            farm = client.get(path).json()
            assert farm["farm_id"] == str(data.farm.farm_id)
            assert farm["is_synthetic"] is True
            palms = client.get(f"{path}/palms").json()
            assert len(palms) == 5
            assert client.get("/v1/farms").json() == [farm]
            assert client.get(f"{path}/palms?offset=1&limit=2").json() == palms[1:3]
            response = client.get(f"{path}/map")
            assert response.status_code == 200
            features = response.json()["features"]
            assert len(features) == 6
            assert features[0]["geometry"]["type"] == "Polygon"
            assert features[1]["geometry"]["coordinates"] == [53.7502, 23.1002]
            assert all(f["properties"]["is_synthetic"] for f in features)
            assert all("health_status" not in f["properties"] for f in features)


def test_unknown_farm_and_invalid_parameters(service, database_url):
    with TestClient(create_app(Settings(database_url))) as client:
        for suffix in ["", "/palms", "/map"]:
            response = client.get(f"/v1/farms/{uuid4()}{suffix}")
            assert response.status_code == 404
            assert response.json() == {"detail": "Farm not found"}
        assert client.get("/v1/farms/not-an-id").status_code == 422
        for query in ["limit=0", "limit=1001", "offset=-1"]:
            assert client.get(f"/v1/farms?{query}").status_code == 422


def test_health_reports_uninitialized_database(database_url):
    with TestClient(create_app(Settings(database_url))) as client:
        assert client.get("/health").status_code == 503
