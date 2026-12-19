"""Local investigation API. Loopback use only until authentication and farm access exist."""

from uuid import UUID

from fastapi import APIRouter, Request

from app.modules.investigation_agent.schemas.records import (
    CaseSummary,
    EvidenceSubmission,
    InvestigationCase,
    ResolveRequest,
    SyncResult,
)

router = APIRouter(prefix="/v1", tags=["Investigations"])


@router.get("/farms/{farm_id}/cases", response_model=list[CaseSummary])
def list_cases(farm_id: UUID, request: Request):
    request.app.state.registration_service.get_farm(farm_id)
    return request.app.state.investigation_service.list_for_farm(farm_id)


@router.post("/farms/{farm_id}/cases/sync", response_model=SyncResult)
def sync_cases(farm_id: UUID, request: Request):
    """Open or update cases from this farm's saved screening flags, then retry pending farmer
    submissions and create notifications. Safe to repeat."""
    request.app.state.registration_service.get_farm(farm_id)
    return request.app.state.sync_cases(farm_id)


@router.get("/cases/{case_id}", response_model=InvestigationCase)
def get_case(case_id: UUID, request: Request):
    return request.app.state.investigation_service.get(case_id)


@router.post("/cases/{case_id}/evidence", response_model=InvestigationCase)
def submit_evidence(case_id: UUID, data: EvidenceSubmission, request: Request):
    """Temporary intake until Module 6 owns uploads; it will call the same service method."""
    return request.app.state.investigation_service.submit_evidence(case_id, data)


@router.post("/cases/{case_id}/resume", response_model=InvestigationCase)
def resume_case(case_id: UUID, request: Request):
    """Finish an evaluation left owed by a provider failure or a crash. Safe to repeat."""
    service = request.app.state.investigation_service
    case = service.resume(case_id)
    if case.conversation:
        request.app.state.interaction_service.deliver_pending(case.farm_id, case_id)
    return service.get(case_id)


@router.post("/cases/{case_id}/requests", response_model=InvestigationCase)
def open_farmer_request(case_id: UUID, request: Request):
    """Open a request so the farmer can add a photo or note at any time. Reuses an open
    request when there is one, so repeating the call is safe."""
    return request.app.state.investigation_service.open_farmer_request(case_id)


@router.post("/cases/{case_id}/resolve", response_model=InvestigationCase)
def resolve_case(case_id: UUID, data: ResolveRequest, request: Request):
    return request.app.state.investigation_service.resolve(case_id, data)
