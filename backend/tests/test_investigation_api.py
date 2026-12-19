"""End to end over SQL and HTTP: real screening flag → case → restart → photo → finding."""

from uuid import uuid4

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.analysis import AnalysisService
from app.core.config import Settings
from app.database.connection import build_engine
from app.investigation import build_investigation_service
from app.main import create_app
from app.modules.farm_registration.schemas.records import FarmImport
from app.screening import ScreeningService


@pytest.fixture
def flagged_app(service, database_url, farm_document, tmp_path, monkeypatch):
    from app.modules.satellite_processing.adapters import rgb_map

    registration = FarmImport.model_validate(farm_document)
    registration.farm.is_synthetic = False
    service.import_farm(registration)
    engine = build_engine(database_url)
    AnalysisService(engine, service, tmp_path / "analysis").initialize()
    ScreeningService(engine, service, None).initialize()
    build_investigation_service(engine, None, None).initialize()
    rgb = np.broadcast_to(np.array([51, 102, 204], dtype=np.uint8), (256, 256, 3))
    monkeypatch.setattr(rgb_map, "fetch_tile", lambda *args: rgb)
    settings = Settings(database_url, tmp_path / "analysis", investigator_provider="fake")
    with TestClient(create_app(settings)) as client:
        farm = f"/v1/farms/{registration.farm.farm_id}"
        assert client.post(f"{farm}/analysis", json={}).status_code == 200
        screening = client.post(f"{farm}/screening", json={}).json()
        assert screening["counts"]["high_priority"] > 0
    yield settings, registration.farm.farm_id, screening["counts"]["high_priority"]
    engine.dispose()


def test_flag_to_finding_across_restart(flagged_app):
    settings, farm_id, flagged = flagged_app
    farm = f"/v1/farms/{farm_id}"
    with TestClient(create_app(settings)) as client:
        # The screening run in the fixture already delivered its flags.
        cases = client.get(f"{farm}/cases").json()
        assert len(cases) == flagged
        again = client.post(f"{farm}/cases/sync").json()
        assert again == {"opened": [], "attached": [], "resumed": [], "unchanged": flagged}
        rescreen = client.post(f"{farm}/screening", json={})
        assert rescreen.status_code == 200
        assert len(client.get(f"{farm}/cases").json()) == flagged
        assert len(cases) == flagged
        assert all(c["state"] == "awaiting_farmer" and c["open_request_count"] == 1 for c in cases)
        assert all(c["palm_label"] and not c["evaluation_pending"] for c in cases)
        case_id = cases[0]["case_id"]

    with TestClient(create_app(settings)) as client:  # restart
        case = client.get(f"/v1/cases/{case_id}").json()
        assert case["state"] == "awaiting_farmer"
        current = case["flags"][-1]
        assert current["experimental"] is True
        # Context is the measurement that was screened, not just "the latest one".
        assert current["context"]["observation_id"] == current["observation_id"]
        assert current["context"]["quality_status"] == "usable"
        assert current["context"]["indices"]
        request_id = case["requests"][0]["request_id"]
        submission = {
            "submission_id": str(uuid4()),
            "request_id": request_id,
            "kind": "photo",
            "media_reference": "local/evidence/crown.jpg",
            "note": "Lower fronds are yellow.",
        }
        response = client.post(f"/v1/cases/{case_id}/evidence", json=submission)
        assert response.status_code == 200, response.text
        done = response.json()
        assert done["state"] == "recommendation_ready"
        assert done["findings"][0]["confirmed"] is False
        repeat = client.post(f"/v1/cases/{case_id}/evidence", json=submission).json()
        assert repeat["revision"] == done["revision"]
        assert len(repeat["evidence"]) == 1
        different = client.post(
            f"/v1/cases/{case_id}/evidence",
            json={**submission, "media_reference": "local/evidence/other.jpg"},
        )
        assert different.status_code == 409
        assert "different content" in different.json()["detail"]

        other_id = cases[1]["case_id"] if flagged > 1 else None
        if other_id:
            crossed = client.post(f"/v1/cases/{other_id}/evidence", json=submission)
            assert crossed.status_code == 409

        # After a finding there is no open request; the farmer can still add a photo.
        added = client.post(f"/v1/cases/{case_id}/requests")
        assert added.status_code == 200, added.text
        [farmer_request] = [r for r in added.json()["requests"] if r["status"] == "open"]
        assert farmer_request["accepted_kinds"] == ["photo", "observation"]
        again = client.post(f"/v1/cases/{case_id}/requests").json()
        assert [r for r in again["requests"] if r["status"] == "open"] == [farmer_request]
        done = again

        stale = client.post(f"/v1/cases/{case_id}/resolve", json={"expected_revision": 1})
        assert stale.status_code == 409
        resolved = client.post(
            f"/v1/cases/{case_id}/resolve",
            json={"expected_revision": done["revision"], "note": "Irrigation fixed."},
        ).json()
        assert resolved["state"] == "resolved"
        assert client.post(f"/v1/cases/{case_id}/requests").status_code == 422
        listed = {c["case_id"]: c for c in client.get(f"{farm}/cases").json()}
        assert listed[case_id]["state"] == "resolved"
        assert listed[case_id]["latest_next_action"]


def test_errors(flagged_app):
    settings, farm_id, _ = flagged_app
    with TestClient(create_app(settings)) as client:
        assert client.get(f"/v1/cases/{uuid4()}").status_code == 404
        assert client.get(f"/v1/farms/{uuid4()}/cases").status_code == 404
        assert client.post(f"/v1/farms/{uuid4()}/cases/sync").status_code == 404
        client.post(f"/v1/farms/{farm_id}/cases/sync")
        case = client.get(f"/v1/farms/{farm_id}/cases").json()[0]
        wrong = client.post(
            f"/v1/cases/{case['case_id']}/evidence",
            json={"submission_id": str(uuid4()), "request_id": str(uuid4()), "kind": "observation"},
        )
        assert wrong.status_code == 422
        bad_kind = client.post(
            f"/v1/cases/{case['case_id']}/evidence",
            json={"submission_id": str(uuid4()), "request_id": str(uuid4()), "kind": "video"},
        )
        assert bad_kind.status_code == 422


def test_screening_succeeds_when_flag_delivery_fails(flagged_app):
    settings, farm_id, flagged = flagged_app
    farm = f"/v1/farms/{farm_id}"
    app = create_app(settings)
    with TestClient(app) as client:

        def broken(_farm_id):
            raise RuntimeError("investigations unavailable")

        app.state.deliver_flags = broken
        response = client.post(f"{farm}/screening", json={})
        assert response.status_code == 200
        assert response.json()["counts"]["high_priority"] == flagged


def test_crash_left_case_is_resumed_over_http(flagged_app):
    settings, farm_id, _ = flagged_app
    with TestClient(create_app(settings)) as client:
        case = client.get(f"/v1/farms/{farm_id}/cases").json()[0]
        assert (
            client.post(f"/v1/cases/{case['case_id']}/resume").json()["revision"]
            == (case["revision"])
        )
        assert client.post(f"/v1/cases/{uuid4()}/resume").status_code == 404


def test_reprocessing_does_not_rewrite_a_cases_measurement(flagged_app):
    settings, farm_id, _ = flagged_app
    farm = f"/v1/farms/{farm_id}"
    with TestClient(create_app(settings)) as client:
        case_id = client.get(f"{farm}/cases").json()[0]["case_id"]
        before = client.get(f"/v1/cases/{case_id}").json()["flags"][0]
        assert client.post(f"{farm}/analysis", json={}).status_code == 200
        assert client.post(f"{farm}/screening", json={}).status_code == 200
        after = client.get(f"/v1/cases/{case_id}").json()["flags"][0]
        assert after == before
