import json
from pathlib import Path

import pytest

from app.database.connection import build_engine
from app.modules.farm_registration.repositories.sql import (
    SqlRegistrationRepository,
    initialize_registration,
)
from app.modules.farm_registration.services.registration import RegistrationService

PROJECT_ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture
def farm_document():
    return json.loads((PROJECT_ROOT / "contracts/examples/synthetic-farm.json").read_text())


@pytest.fixture
def database_url(tmp_path):
    return f"sqlite:///{tmp_path / 'test.db'}"


@pytest.fixture
def service(database_url):
    engine = build_engine(database_url)
    initialize_registration(engine)
    yield RegistrationService(SqlRegistrationRepository(engine))
    engine.dispose()
