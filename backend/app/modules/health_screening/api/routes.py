"""Local screening operations; rules are imported by operators, not arbitrary HTTP payloads."""

from uuid import UUID

from fastapi import APIRouter, Request

from app.modules.health_screening.schemas.records import FarmScreening, ScreeningRequest

router = APIRouter(prefix="/v1/farms", tags=["Palm screening"])


@router.get("/{farm_id}/screening", response_model=FarmScreening)
def get_screening(farm_id: UUID, request: Request):
    return request.app.state.screening_service.latest(farm_id)


@router.post("/{farm_id}/screening", response_model=FarmScreening)
def run_screening(farm_id: UUID, data: ScreeningRequest, request: Request):
    return request.app.state.screening_service.run(farm_id, data)
