"""Application assembly. Registration, palm measurements, screening, investigations and
farmer interaction."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.analysis import AnalysisBusy, AnalysisService
from app.core.config import Settings
from app.core.language import LANGUAGE_HEADER, reset_language, set_language
from app.database.connection import build_engine
from app.interaction import build_interaction_service, sync_farm
from app.investigation import build_investigation_service, configure_investigator
from app.modules.farm_registration.api.routes import router
from app.modules.farm_registration.repositories.interface import ImportConflict
from app.modules.farm_registration.repositories.sql import SqlRegistrationRepository
from app.modules.farm_registration.services.registration import FarmNotFound, RegistrationService
from app.modules.farm_registration.services.suggestions import (
    OpenAIPalmDetector,
    RoboflowPalmDetector,
)
from app.modules.farmer_interaction.api.routes import router as interaction_router
from app.modules.farmer_interaction.services.interaction import (
    CaseUnavailable,
    InteractionConflict,
    InteractionRejected,
    MediaNotFound,
    NotificationNotFound,
)
from app.modules.farmer_interaction.services.photos import PhotoInvalid, PhotoTooLarge
from app.modules.farmer_interaction.services.transcription import OpenAITranscriber
from app.modules.health_screening.api.routes import router as screening_router
from app.modules.investigation_agent.api.routes import router as investigation_router
from app.modules.investigation_agent.repositories.interface import CaseConflict
from app.modules.investigation_agent.services.workflow import (
    CaseNotFound,
    EvidenceRejected,
    InvalidTransition,
)
from app.modules.satellite_processing.adapters.geotiff import ImageryError
from app.modules.satellite_processing.api.routes import router as analysis_router
from app.screening import ScreeningError, ScreeningService


class LanguageMiddleware:
    """Make the farmer's interface language available to services for this request."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        value = dict(scope.get("headers") or []).get(LANGUAGE_HEADER.encode(), b"").decode()
        token = set_language(value)
        try:
            await self.app(scope, receive, send)
        finally:
            reset_language(token)


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings.from_environment()

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        engine = build_engine(settings.database_url)
        application.state.engine = engine
        application.state.registration_service = RegistrationService(
            SqlRegistrationRepository(engine)
        )
        application.state.palm_detector = RoboflowPalmDetector(
            settings.palm_detector_api_key, settings.palm_detector_model_id
        )
        application.state.openai_palm_detector = OpenAIPalmDetector(
            settings.openai_api_key,
            settings.openai_palm_detector_model,
            settings.openai_palm_max_tiles,
        )
        application.state.analysis_service = AnalysisService(
            engine, application.state.registration_service, settings.imagery_directory
        )
        application.state.screening_service = ScreeningService(
            engine, application.state.registration_service, application.state.analysis_service
        )
        application.state.investigation_service = build_investigation_service(
            engine, application.state.registration_service, application.state.analysis_service
        )
        application.state.interaction_service = build_interaction_service(
            engine, application.state.investigation_service, settings.media_root
        )
        configure_investigator(
            application.state.investigation_service,
            application.state.interaction_service,
            settings,
        )
        application.state.transcriber = OpenAITranscriber(
            settings.openai_api_key, settings.openai_transcription_model
        )
        # Flags → cases, then pending farmer submissions and notifications. Safe to repeat.
        application.state.sync_cases = lambda farm_id: sync_farm(
            application.state.investigation_service,
            application.state.screening_service,
            application.state.interaction_service,
            farm_id,
        )
        application.state.deliver_flags = application.state.sync_cases
        try:
            yield
        finally:
            engine.dispose()

    application = FastAPI(
        title="PALM Intelligence",
        version="0.1.0",
        lifespan=lifespan,
        description=(
            "Local development API for farm registration, palm measurements, screening "
            "investigations and farmer interaction. "
            "Authentication and farm access controls are not implemented yet; loopback use only."
        ),
    )
    application.add_middleware(LanguageMiddleware)
    application.include_router(router)
    application.include_router(analysis_router)
    application.include_router(screening_router)
    application.include_router(investigation_router)
    application.include_router(interaction_router)

    @application.exception_handler(CaseUnavailable)
    async def case_unavailable(_request: Request, _exception: CaseUnavailable):
        return JSONResponse(status_code=404, content={"detail": "Case not found"})

    @application.exception_handler(MediaNotFound)
    async def media_not_found(_request: Request, _exception: MediaNotFound):
        return JSONResponse(status_code=404, content={"detail": "Photo not found"})

    @application.exception_handler(NotificationNotFound)
    async def notification_not_found(_request: Request, _exception: NotificationNotFound):
        return JSONResponse(status_code=404, content={"detail": "Notification not found"})

    @application.exception_handler(InteractionRejected)
    async def interaction_rejected(_request: Request, exception: InteractionRejected):
        return JSONResponse(status_code=422, content={"detail": str(exception)})

    @application.exception_handler(InteractionConflict)
    async def interaction_conflict(_request: Request, exception: InteractionConflict):
        return JSONResponse(status_code=409, content={"detail": str(exception)})

    @application.exception_handler(PhotoTooLarge)
    async def photo_too_large(_request: Request, exception: PhotoTooLarge):
        return JSONResponse(status_code=413, content={"detail": str(exception)})

    @application.exception_handler(PhotoInvalid)
    async def photo_invalid(_request: Request, exception: PhotoInvalid):
        return JSONResponse(status_code=422, content={"detail": str(exception)})

    @application.exception_handler(CaseNotFound)
    async def case_not_found(_request: Request, _exception: CaseNotFound):
        return JSONResponse(status_code=404, content={"detail": "Case not found"})

    @application.exception_handler(EvidenceRejected)
    async def evidence_rejected(_request: Request, exception: EvidenceRejected):
        return JSONResponse(status_code=422, content={"detail": str(exception)})

    @application.exception_handler(CaseConflict)
    async def case_conflict(_request: Request, exception: CaseConflict):
        return JSONResponse(status_code=409, content={"detail": str(exception)})

    @application.exception_handler(InvalidTransition)
    async def invalid_transition(_request: Request, exception: InvalidTransition):
        return JSONResponse(status_code=409, content={"detail": str(exception)})

    @application.exception_handler(ScreeningError)
    async def screening_error(_request: Request, exception: ScreeningError):
        return JSONResponse(status_code=422, content={"detail": str(exception)})

    @application.exception_handler(ImageryError)
    async def imagery_error(_request: Request, exception: ImageryError):
        return JSONResponse(status_code=422, content={"detail": str(exception)})

    @application.exception_handler(AnalysisBusy)
    async def analysis_busy(_request: Request, exception: AnalysisBusy):
        return JSONResponse(status_code=409, content={"detail": str(exception)})

    @application.exception_handler(ImportConflict)
    async def registration_conflict(_request: Request, exception: ImportConflict):
        return JSONResponse(status_code=409, content={"detail": str(exception)})

    @application.exception_handler(FarmNotFound)
    async def farm_not_found(_request: Request, _exception: FarmNotFound):
        return JSONResponse(status_code=404, content={"detail": "Farm not found"})

    @application.get("/health", tags=["Operations"])
    def health(request: Request):
        try:
            with request.app.state.engine.connect() as connection:
                connection.execute(text("SELECT farm_id FROM registration_farms LIMIT 1"))
        except SQLAlchemyError:
            return JSONResponse(status_code=503, content={"status": "database_unavailable"})
        return {"status": "ok"}

    return application


app = create_app()
