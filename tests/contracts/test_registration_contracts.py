import json
from pathlib import Path

from app.main import create_app
from app.modules.farm_registration.schemas.records import FarmImport

CONTRACTS = Path(__file__).resolve().parents[2] / "contracts"


def test_published_openapi_matches_runtime_contract():
    assert json.loads((CONTRACTS / "http/openapi.json").read_text()) == create_app().openapi()


def test_import_schema_and_fixture_match_runtime_contract():
    published = json.loads((CONTRACTS / "examples/farm-import.schema.json").read_text())
    assert published == FarmImport.model_json_schema()
    example = FarmImport.model_validate_json(
        (CONTRACTS / "examples/synthetic-farm.json").read_text()
    )
    assert example.farm.is_synthetic is True
    assert len(example.palms) == 5
