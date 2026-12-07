"""Operator commands for local setup and atomic farm imports."""

import argparse
import json
import sys
from pathlib import Path

from pydantic import ValidationError
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import Settings
from app.database.connection import build_engine
from app.modules.farm_registration.repositories.interface import ImportConflict
from app.modules.farm_registration.repositories.sql import (
    SqlRegistrationRepository,
    initialize_registration,
)
from app.modules.farm_registration.schemas.records import FarmImport
from app.modules.farm_registration.services.registration import RegistrationService


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database-url", help="Overrides PALM_DATABASE_URL")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("init-db", help="Create the initial local database schema")
    importer = commands.add_parser("import-farm", help="Import a versioned farm JSON document")
    importer.add_argument("path", type=Path)
    exporter = commands.add_parser("export-contracts", help="Export OpenAPI and import JSON Schema")
    exporter.add_argument("directory", type=Path, help="Repository contracts directory")
    server = commands.add_parser("serve", help="Start the local development API on loopback")
    server.add_argument("--port", type=int, default=8000)
    args = parser.parse_args(argv)
    settings = Settings(args.database_url) if args.database_url else Settings.from_environment()

    if args.command == "export-contracts":
        from app.main import create_app

        files = {
            "http/openapi.json": create_app(settings).openapi(),
            "examples/farm-import.schema.json": FarmImport.model_json_schema(),
        }
        for relative, content in files.items():
            destination = args.directory / relative
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_text(json.dumps(content, indent=2) + "\n", encoding="utf-8")
        print("Exported OpenAPI and farm import schema")
        return 0

    if args.command == "serve":
        import uvicorn

        from app.main import create_app

        uvicorn.run(create_app(settings), host="127.0.0.1", port=args.port)
        return 0

    engine = None
    try:
        data = None
        if args.command == "import-farm":
            data = FarmImport.model_validate_json(args.path.read_text(encoding="utf-8"))
        engine = build_engine(settings.database_url)
        if args.command == "init-db":
            initialize_registration(engine)
            print("Initial database schema ready")
        else:
            service = RegistrationService(SqlRegistrationRepository(engine))
            result = service.import_farm(data)
            print(result.model_dump_json(indent=2))
        return 0
    except (ValidationError, ImportConflict, OSError) as exc:
        print(f"Import/setup failed: {exc}", file=sys.stderr)
        return 1
    except SQLAlchemyError:
        print(
            "Database operation failed. Check configuration and run init-db first.", file=sys.stderr
        )
        return 1
    finally:
        if engine is not None:
            engine.dispose()


if __name__ == "__main__":
    raise SystemExit(main())
