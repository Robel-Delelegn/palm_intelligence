"""Local farm registration and read APIs."""

from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import ValidationError
from starlette.concurrency import run_in_threadpool

from app.modules.farm_registration.schemas.records import (
    Boundary,
    FarmImport,
    FarmMap,
    FarmRecord,
    PalmRecord,
    RegistrationUpdate,
)
from app.modules.farm_registration.services.registration import RegistrationService
from app.modules.farm_registration.services.suggestions import (
    MAX_UPLOAD_BYTES,
    DetectionOptions,
    DetectorUnavailable,
    ImageOption,
    SuggestionError,
    SuggestionResult,
    suggest_imported,
    suggest_palms,
)

router = APIRouter(prefix="/v1/farms", tags=["Farm registration"])


def get_service(request: Request) -> RegistrationService:
    return request.app.state.registration_service


Service = Annotated[RegistrationService, Depends(get_service)]
Offset = Annotated[int, Query(ge=0)]
Limit = Annotated[int, Query(ge=1, le=1000)]
DetectorProvider = Literal["roboflow", "openai"]


def _detector(request: Request, provider: DetectorProvider):
    return (
        request.app.state.palm_detector
        if provider == "roboflow"
        else request.app.state.openai_palm_detector
    )


def _usable_image(record):
    return (
        record.source_kind == "multispectral"
        and not record.is_synthetic
        and {"red", "green", "blue"}.issubset(record.bands)
    )


@router.get("/palm-suggestions", response_model=DetectionOptions)
def detection_options(request: Request):
    """Offer imported RGB-capable imagery without disclosing paths or credentials."""
    state = request.app.state
    return DetectionOptions(
        configured=getattr(state.palm_detector, "configured", True),
        roboflow_configured=getattr(state.palm_detector, "configured", True),
        openai_configured=getattr(state.openai_palm_detector, "configured", True),
        openai_model_id=state.openai_palm_detector.model_id,
        images=[
            ImageOption(acquisition_id=image.acquisition_id, name=image.name)
            for image in state.analysis_service.satellite.acquisitions()
            if _usable_image(image)
        ],
    )


@router.post(
    "/palm-suggestions/{acquisition_id}",
    response_model=SuggestionResult,
    responses={503: {"description": "Detector unavailable"}},
)
def imported_suggestions(
    request: Request,
    acquisition_id: UUID,
    boundary: Boundary,
    provider: DetectorProvider = "roboflow",
):
    state = request.app.state
    detector = _detector(request, provider)
    record, path = state.analysis_service.verified_source(acquisition_id)
    if not _usable_image(record):
        raise HTTPException(
            422, "Choose a multispectral image with mapped red, green and blue bands"
        )
    try:
        return suggest_imported(path, record, boundary, detector)
    except SuggestionError as exc:
        raise HTTPException(422, str(exc)) from exc
    except DetectorUnavailable as exc:
        raise HTTPException(503, str(exc)) from exc


@router.post(
    "/palm-suggestions",
    response_model=SuggestionResult,
    responses={
        413: {"description": "Image too large"},
        503: {"description": "Detector unavailable"},
    },
)
async def palm_suggestions(request: Request, provider: DetectorProvider = "roboflow"):
    """Send a licensed GeoTIFF for review; this never changes saved registration."""
    if request.headers.get("content-type", "").split(";")[0] not in (
        "image/tiff",
        "application/octet-stream",
    ):
        raise HTTPException(415, "Send a GeoTIFF as image/tiff")
    header = request.headers.get("x-palm-boundary", "")
    if len(header) > 16_000:
        raise HTTPException(422, "Farm boundary is too large")
    try:
        boundary = Boundary.model_validate_json(header)
    except ValidationError as exc:
        raise HTTPException(422, "Supply a valid GeoJSON farm boundary") from exc
    detector = _detector(request, provider)
    chunks = []
    size = 0
    async for chunk in request.stream():
        size += len(chunk)
        if size > MAX_UPLOAD_BYTES:
            raise HTTPException(413, "GeoTIFF exceeds 40 MB")
        chunks.append(chunk)
    try:
        return await run_in_threadpool(suggest_palms, b"".join(chunks), boundary, detector)
    except SuggestionError as exc:
        raise HTTPException(422, str(exc)) from exc
    except DetectorUnavailable as exc:
        raise HTTPException(503, str(exc)) from exc


@router.post(
    "",
    response_model=FarmRecord,
    status_code=201,
    responses={409: {"description": "Registration conflicts with existing records"}},
)
def register_farm(data: FarmImport, service: Service):
    if data.farm.is_synthetic:
        raise HTTPException(422, "Use the import CLI for synthetic fixtures")
    service.import_farm(data)
    return service.get_farm(data.farm.farm_id)


@router.put(
    "/{farm_id}/registration",
    response_model=FarmRecord,
    responses={
        404: {"description": "Farm not found"},
        409: {"description": "Registration has changed; reload before editing"},
    },
)
def update_registration(farm_id: UUID, data: RegistrationUpdate, service: Service):
    if farm_id != data.registration.farm.farm_id:
        raise HTTPException(422, "The farm ID in the request must match the URL")
    return service.update_registration(data.registration, expected_revision=data.expected_revision)


@router.get("", response_model=list[FarmRecord])
def list_farms(service: Service, offset: Offset = 0, limit: Limit = 100):
    return service.list_farms(offset=offset, limit=limit)


@router.get(
    "/{farm_id}", response_model=FarmRecord, responses={404: {"description": "Farm not found"}}
)
def get_farm(farm_id: UUID, service: Service):
    return service.get_farm(farm_id)


@router.get(
    "/{farm_id}/palms",
    response_model=list[PalmRecord],
    responses={404: {"description": "Farm not found"}},
)
def list_palms(farm_id: UUID, service: Service, offset: Offset = 0, limit: Limit = 100):
    return service.list_palms(farm_id, offset=offset, limit=limit)


@router.get(
    "/{farm_id}/map",
    response_model=FarmMap,
    responses={404: {"description": "Farm not found"}},
)
def get_farm_map(farm_id: UUID, service: Service):
    return service.get_map(farm_id)
