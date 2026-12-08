"""Operator commands for local setup and atomic farm imports."""

import argparse
import json
import sys
from dataclasses import replace
from pathlib import Path
from uuid import UUID

from sqlalchemy.exc import SQLAlchemyError

from app.analysis import AnalysisRequest, AnalysisService
from app.core.config import Settings
from app.database.connection import build_engine
from app.interaction import build_interaction_service, sync_farm
from app.investigation import build_investigation_service, configure_investigator
from app.modules.farm_registration.repositories.interface import ImportConflict
from app.modules.farm_registration.repositories.sql import (
    SqlRegistrationRepository,
    initialize_registration,
)
from app.modules.farm_registration.schemas.records import FarmImport
from app.modules.farm_registration.services.registration import RegistrationService
from app.modules.farmer_interaction.schemas.records import (
    Message,
    Notification,
    SubmissionRecord,
)
from app.modules.health_screening.profiles.defaults import RGB_PROFILE
from app.modules.health_screening.schemas.records import (
    FlagEvent,
    ScreeningProfile,
    ScreeningRequest,
)
from app.modules.investigation_agent.schemas.records import (
    EvidenceSubmission,
    InvestigationCase,
)
from app.modules.satellite_processing.schemas.records import AcquisitionManifest
from app.screening import ScreeningError, ScreeningService


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database-url", help="Overrides PALM_DATABASE_URL")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("init-db", help="Create the initial local database schema")
    importer = commands.add_parser("import-farm", help="Import a versioned farm JSON document")
    importer.add_argument("path", type=Path)
    imagery = commands.add_parser(
        "import-imagery", help="Register a calibrated local GeoTIFF manifest"
    )
    imagery.add_argument("path", type=Path)
    processor = commands.add_parser("process-farm", help="Calculate and persist crown measurements")
    processor.add_argument("farm_id", type=UUID)
    processor.add_argument("--acquisition", type=UUID)
    screening = commands.add_parser("screen-farm", help="Evaluate saved palm measurements")
    screening.add_argument("farm_id", type=UUID)
    screening.add_argument(
        "--profile", type=Path, help="Import and use a versioned rule profile JSON"
    )
    cases = commands.add_parser(
        "sync-cases", help="Open investigation cases from saved screening flags"
    )
    cases.add_argument("--farm", type=UUID, help="Only this farm's flags")
    commands.add_parser(
        "clean-media",
        help="Delete stored photos without a database record (run while the server is stopped)",
    )
    exporter = commands.add_parser("export-contracts", help="Export OpenAPI and import JSON Schema")
    exporter.add_argument("directory", type=Path, help="Repository contracts directory")
    server = commands.add_parser("serve", help="Start the local development API on loopback")
    server.add_argument("--port", type=int, default=8000)
    args = parser.parse_args(argv)
    settings = Settings.from_environment()
    if args.database_url:
        settings = replace(settings, database_url=args.database_url)

    if args.command == "export-contracts":
        from app.main import create_app

        files = {
            "http/openapi.json": create_app(settings).openapi(),
            "examples/farm-import.schema.json": FarmImport.model_json_schema(),
            "examples/imagery-import.schema.json": AcquisitionManifest.model_json_schema(),
            "examples/screening-profile.schema.json": ScreeningProfile.model_json_schema(),
            "examples/rgb-screening-profile.json": RGB_PROFILE.model_dump(mode="json"),
            "events/palm-flagged.schema.json": FlagEvent.model_json_schema(),
            "events/investigation-case.schema.json": InvestigationCase.model_json_schema(),
            "events/evidence-submission.schema.json": EvidenceSubmission.model_json_schema(),
            "events/farmer-submission.schema.json": SubmissionRecord.model_json_schema(),
            "events/conversation-message.schema.json": Message.model_json_schema(),
            "events/notification.schema.json": Notification.model_json_schema(),
        }
        for relative, content in files.items():
            destination = args.directory / relative
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_text(json.dumps(content, indent=2) + "\n", encoding="utf-8")
        print("Exported OpenAPI, import schemas and event schemas")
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
            AnalysisService(engine, None, settings.imagery_directory).initialize()
            ScreeningService(engine, None, None).initialize()
            build_investigation_service(engine, None, None).initialize()
            build_interaction_service(engine, None, settings.media_root).initialize()
            print("Initial database schema ready")
        elif args.command in {"import-imagery", "process-farm"}:
            registration = RegistrationService(SqlRegistrationRepository(engine))
            service = AnalysisService(engine, registration, settings.imagery_directory)
            if args.command == "import-imagery":
                manifest = AcquisitionManifest.model_validate_json(
                    args.path.read_text(encoding="utf-8")
                )
                result = service.import_acquisition(manifest, args.path.parent)
            else:
                result = service.process(
                    args.farm_id,
                    AnalysisRequest(
                        source="acquisition" if args.acquisition else "rgb_preview",
                        acquisition_id=args.acquisition,
                    ),
                )
            print(result.model_dump_json(indent=2))
        elif args.command == "screen-farm":
            registration = RegistrationService(SqlRegistrationRepository(engine))
            analysis = AnalysisService(engine, registration, settings.imagery_directory)
            screening = ScreeningService(engine, registration, analysis)
            request = ScreeningRequest()
            if args.profile:
                profile = ScreeningProfile.model_validate_json(args.profile.read_text())
                screening.repository.save_profile(profile)
                request = ScreeningRequest(
                    profile_id=profile.profile_id, profile_version=profile.version
                )
            print(screening.run(args.farm_id, request).model_dump_json(indent=2))
        elif args.command == "sync-cases":
            registration = RegistrationService(SqlRegistrationRepository(engine))
            analysis = AnalysisService(engine, registration, settings.imagery_directory)
            screening = ScreeningService(engine, registration, analysis)
            investigations = build_investigation_service(engine, registration, analysis)
            interaction = build_interaction_service(engine, investigations, settings.media_root)
            configure_investigator(investigations, interaction, settings)
            result = sync_farm(investigations, screening, interaction, args.farm)
            print(result.model_dump_json(indent=2))
        elif args.command == "clean-media":
            interaction = build_interaction_service(engine, None, settings.media_root)
            removed = interaction.remove_orphan_media()
            print(f"Removed {len(removed)} unreferenced media file(s)")
        else:
            service = RegistrationService(SqlRegistrationRepository(engine))
            result = service.import_farm(data)
            print(result.model_dump_json(indent=2))
        return 0
    except (ValueError, ImportConflict, ScreeningError, OSError) as exc:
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
