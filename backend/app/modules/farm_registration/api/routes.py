"""Local farm registration and read APIs."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request

from app.modules.farm_registration.schemas.records import (
    FarmImport,
    FarmMap,
    FarmRecord,
    PalmRecord,
    RegistrationUpdate,
)
from app.modules.farm_registration.services.registration import RegistrationService

router = APIRouter(prefix="/v1/farms", tags=["Farm registration"])


def get_service(request: Request) -> RegistrationService:
    return request.app.state.registration_service


Service = Annotated[RegistrationService, Depends(get_service)]
Offset = Annotated[int, Query(ge=0)]
Limit = Annotated[int, Query(ge=1, le=1000)]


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
