"""Local screening operations; rules are imported by operators, not arbitrary HTTP payloads."""

import logging
from uuid import UUID

from fastapi import APIRouter, Request

from app.modules.health_screening.schemas.records import FarmScreening, ScreeningRequest

router = APIRouter(prefix="/v1/farms", tags=["Palm screening"])
logger = logging.getLogger(__name__)


@router.get("/{farm_id}/screening", response_model=FarmScreening)
def get_screening(farm_id: UUID, request: Request):
    return request.app.state.screening_service.latest(farm_id)


@router.post("/{farm_id}/screening", response_model=FarmScreening)
def run_screening(farm_id: UUID, data: ScreeningRequest, request: Request):
    result = request.app.state.screening_service.run(farm_id, data)
    # Optional consumer of saved flags (the investigation module). The run and its flag
    # events are already committed, so a consumer failure is logged, never returned:
    # flags stay in the outbox and are delivered by the next run or a manual sync.
    deliver = getattr(request.app.state, "deliver_flags", None)
    if deliver is not None:
        try:
            deliver(farm_id)
        except Exception:
            logger.exception("Flag delivery to investigations failed for farm %s", farm_id)
    return result
