import json

from app.cli import main
from app.core.config import Settings
from app.database.connection import build_engine
from app.modules.farm_registration.repositories.sql import SqlRegistrationRepository


def test_cli_import_is_repeatable_and_invalid_file_does_not_write(
    database_url, tmp_path, farm_document, capsys
):
    source = tmp_path / "farm.json"
    source.write_text(json.dumps(farm_document))
    args = ["--database-url", database_url]
    assert main([*args, "init-db"]) == 0
    assert main([*args, "import-farm", str(source)]) == 0
    assert '"outcome": "created"' in capsys.readouterr().out
    assert main([*args, "import-farm", str(source)]) == 0
    assert '"outcome": "unchanged"' in capsys.readouterr().out
    farm_document["farm"]["farm_id"] = "00000000-0000-4000-8000-000000000002"
    farm_document["palms"][0]["latitude"] = 30
    source.write_text(json.dumps(farm_document))
    assert main([*args, "import-farm", str(source)]) == 1
    assert "palms[0]" in capsys.readouterr().err
    engine = build_engine(database_url)
    try:
        assert len(SqlRegistrationRepository(engine).list_farms(offset=0, limit=100)) == 1
    finally:
        engine.dispose()


def test_invalid_json_and_missing_file_have_clear_errors(database_url, tmp_path, capsys):
    path = tmp_path / "broken.json"
    args = ["--database-url", database_url, "import-farm", str(path)]
    assert main(args) == 1
    assert "Import/setup failed" in capsys.readouterr().err
    path.write_text("{broken")
    assert main(args) == 1
    assert "Invalid JSON" in capsys.readouterr().err


def test_default_database_path_is_independent_of_working_directory(tmp_path, monkeypatch):
    monkeypatch.delenv("PALM_DATABASE_URL", raising=False)
    original = Settings.from_environment().database_url
    monkeypatch.chdir(tmp_path)
    assert Settings.from_environment().database_url == original
