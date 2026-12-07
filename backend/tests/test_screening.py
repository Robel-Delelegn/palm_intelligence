"""Screening boundaries, source/quality gates, persisted API and event idempotency."""

from datetime import UTC, datetime, timedelta
from uuid import uuid4

import numpy as np
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import event, select
from sqlalchemy.orm import Session

from app.analysis import AnalysisService
from app.core.config import Settings
from app.database.connection import build_engine
from app.main import create_app
from app.modules.farm_registration.schemas.records import FarmImport
from app.modules.health_screening.profiles.defaults import RGB_PROFILE
from app.modules.health_screening.repositories.sql import ScreeningHeadRow, ScreeningRunRow
from app.modules.health_screening.schemas.records import (
    ScreeningInput,
    ScreeningProfile,
    ScreeningRule,
)
from app.modules.health_screening.services.evaluation import comparison_numbers, evaluate
from app.screening import ScreeningService

NOW = datetime(2026, 12, 7, tzinfo=UTC)


def test_near_threshold_display_does_not_hide_the_comparison():
    actual, threshold = comparison_numbers(-0.55001, -0.55)
    assert float(actual) < float(threshold)
    result = evaluate(observation(indices={"ndvi": -0.55001, "ndre": -0.2}), RGB_PROFILE, NOW)
    assert "-0.55001 < -0.55000" in result.summary


def observation(**updates):
    return ScreeningInput(
        farm_id=uuid4(),
        palm_id=uuid4(),
        observation_id=uuid4(),
        acquisition_id=uuid4(),
        source_kind="rgb_proxy",
        geometry=(54.1, 23.1, 3),
        quality_usable=True,
        valid_pixels=20,
        valid_fraction=1,
        indices={"ndvi": -0.3, "ndre": -0.2},
        index_pixel_counts={"ndvi": 20, "ndre": 20},
    ).model_copy(update=updates)


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        (-0.55001, "high_priority"),
        (-0.55, "warning"),
        (-0.48001, "warning"),
        (-0.48, "no_anomaly"),
        (-0.3, "no_anomaly"),
    ],
)
def test_strict_threshold_boundaries_and_highest_priority(value, expected):
    item = observation(indices={"ndvi": value, "ndre": -0.2})
    result = evaluate(item, RGB_PROFILE, NOW)
    assert result.status == expected
    assert len(result.evidence) == 4
    assert result.evidence[0].value == value
    assert result.investigation_eligible == (expected == "high_priority")


@pytest.mark.parametrize(
    ("op", "expected"), [("lt", False), ("lte", True), ("gt", False), ("gte", True)]
)
def test_configured_operator_equality(op, expected):
    profile = RGB_PROFILE.model_copy(
        update={
            "rules": [
                ScreeningRule(
                    rule_id="boundary",
                    index="ndvi",
                    operator=op,
                    threshold=-0.3,
                    priority="warning",
                )
            ]
        }
    )
    assert evaluate(observation(), profile, NOW).evidence[0].triggered is expected


@pytest.mark.parametrize(
    "updates",
    [
        {"stale": True},
        {"observation_id": None},
        {"valid_pixels": 2},
        {"valid_fraction": 0.49},
        {"quality_usable": False},
        {"indices": {"ndvi": -0.6}},
        {"source_kind": "multispectral"},
        {"index_pixel_counts": {"ndvi": 2, "ndre": 20}},
    ],
)
def test_bad_data_never_passes_or_triggers_inspection(updates):
    result = evaluate(observation(**updates), RGB_PROFILE, NOW)
    assert result.status == "insufficient_data"
    assert result.reasons and not result.evidence
    assert not result.investigation_eligible


def test_multispectral_age_and_synthetic_gates():
    profile = RGB_PROFILE.model_copy(
        update={"source_kind": "multispectral", "validation": "validated"}
    )
    for acquired in [None, NOW + timedelta(seconds=1), NOW - timedelta(days=91)]:
        result = evaluate(
            observation(source_kind="multispectral", acquired_at=acquired), profile, NOW
        )
        assert result.status == "insufficient_data"
    current = observation(source_kind="multispectral", acquired_at=NOW - timedelta(days=90))
    assert evaluate(current, profile, NOW).status == "no_anomaly"
    assert (
        evaluate(current.model_copy(update={"is_synthetic": True}), profile, NOW).status
        == "insufficient_data"
    )


def test_profile_rejects_invalid_rules_and_validated_rgb():
    document = RGB_PROFILE.model_dump()
    for updates in [
        {"validation": "validated"},
        {"rules": [document["rules"][0]] * 2},
        {"minimum_valid_fraction": 0.1},
        {"rules": []},
    ]:
        with pytest.raises(ValidationError):
            ScreeningProfile.model_validate(document | updates)
    with pytest.raises(ValidationError):
        ScreeningRule(rule_id="bad", index="ndvi", threshold=float("nan"), priority="warning")


@pytest.fixture
def screening_app(service, database_url, farm_document, tmp_path, monkeypatch):
    from app.modules.satellite_processing.adapters import rgb_map

    registration = FarmImport.model_validate(farm_document)
    registration.farm.is_synthetic = False
    service.import_farm(registration)
    engine = build_engine(database_url)
    analysis = AnalysisService(engine, service, tmp_path / "analysis")
    analysis.initialize()
    screening = ScreeningService(engine, service, analysis)
    screening.initialize()
    rgb = np.broadcast_to(np.array([51, 102, 204], dtype=np.uint8), (256, 256, 3))
    monkeypatch.setattr(rgb_map, "fetch_tile", lambda *args: rgb)
    yield create_app(Settings(database_url, tmp_path / "analysis")), screening, registration
    engine.dispose()


def test_api_persistence_idempotency_stale_geometry_and_membership(screening_app, service):
    app, screening, registration = screening_app
    farm_id = registration.farm.farm_id
    path = f"/v1/farms/{farm_id}/screening"
    with TestClient(app) as client:
        assert client.get(path).json()["run_id"] is None
        missing = client.post(path, json={}).json()
        assert missing["counts"] == {"insufficient_data": 5}
        assert client.post(path, json={"profile_id": "missing"}).status_code == 422
        assert client.post(path, json={"threshold": 0.1}).status_code == 422
        assert client.get(f"/v1/farms/{uuid4()}/screening").status_code == 404
        measured = client.post(f"/v1/farms/{farm_id}/analysis", json={})
        assert measured.status_code == 200, measured.text
        assert client.get(path).json()["stale"] is True
        response = client.post(path, json={})
        assert response.status_code == 200, response.text
        saved = response.json()
        assert saved["counts"]["high_priority"] > 0
        assert saved["profile"]["validation"] == "experimental"
        assert client.post(path, json={}).json() == saved
        events = screening.repository.events()
        assert len(events) == saved["counts"]["high_priority"]
        assert all(e.experimental and e.observation_id for e in events)
    with TestClient(app) as client:
        assert client.get(path).json() == saved
        changed_id = str(registration.palms[0].palm_id)
        removed_id = str(registration.palms.pop().palm_id)
        registration.palms[0].crown_radius_m = 4
        registration.palms[0].crown_radius_source = "estimated"
        new_palm = registration.palms[0].model_copy(
            update={"palm_id": uuid4(), "label": "New palm"}
        )
        registration.palms.append(new_palm)
        service.update_registration(registration, expected_revision=1)
        refreshed = client.get(path).json()
        current = {p["palm_id"]: p for p in refreshed["palms"]}
        assert removed_id not in current
        for palm_id in [changed_id, str(new_palm.palm_id)]:
            assert current[palm_id]["status"] == "insufficient_data"
            assert current[palm_id]["stale"] is True
            assert current[palm_id]["investigation_eligible"] is False
        assert len(screening.repository.events()) == len(events)


def test_profile_versions_are_immutable_and_change_runs(screening_app):
    app, screening, registration = screening_app
    changed = RGB_PROFILE.model_copy(update={"description": "Changed description"})
    with pytest.raises(ValueError, match="version"):
        screening.repository.save_profile(changed)
    second = changed.model_copy(update={"version": 2})
    screening.repository.save_profile(second)
    path = f"/v1/farms/{registration.farm.farm_id}/screening"
    with TestClient(app) as client:
        first = client.post(path, json={}).json()
        other = client.post(path, json={"profile_version": 2}).json()
        assert first["run_id"] != other["run_id"]
        assert first["profile_fingerprint"] != other["profile_fingerprint"]
        assert client.post(path, json={}).json() == first
        assert client.get(path).json() == first


def test_outbox_failure_rolls_back_entire_screening(screening_app):
    app, screening, registration = screening_app
    path = f"/v1/farms/{registration.farm.farm_id}"
    with TestClient(app) as client:
        client.post(f"{path}/analysis", json={})
        engine = app.state.engine

        def fail_outbox(conn, cursor, statement, parameters, context, executemany):
            if statement.startswith("INSERT INTO screening_outbox"):
                raise RuntimeError("simulated outbox failure")

        event.listen(engine, "before_cursor_execute", fail_outbox)
        with pytest.raises(RuntimeError, match="outbox failure"):
            client.post(f"{path}/screening", json={})
        event.remove(engine, "before_cursor_execute", fail_outbox)
        assert client.get(f"{path}/screening").json()["run_id"] is None
        with Session(engine) as session:
            assert not session.scalars(select(ScreeningRunRow)).all()
            assert not session.scalars(select(ScreeningHeadRow)).all()
        assert not screening.repository.events()
