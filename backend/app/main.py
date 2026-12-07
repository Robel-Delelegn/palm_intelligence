"""Application assembly. The first slice serves registration records only."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import Settings
from app.database.connection import build_engine
from app.modules.farm_registration.api.routes import router
from app.modules.farm_registration.repositories.interface import ImportConflict
from app.modules.farm_registration.repositories.sql import SqlRegistrationRepository
from app.modules.farm_registration.services.registration import FarmNotFound, RegistrationService


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings.from_environment()

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        engine = build_engine(settings.database_url)
        application.state.engine = engine
        application.state.registration_service = RegistrationService(
            SqlRegistrationRepository(engine)
        )
        try:
            yield
        finally:
            engine.dispose()

    application = FastAPI(
        title="PALM Intelligence",
        version="0.1.0",
        lifespan=lifespan,
        description=(
            "Local development API for farm and palm registration. "
            "Authentication and farm access controls are not implemented yet; loopback use only."
        ),
    )
    application.include_router(router)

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
