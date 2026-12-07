"""Farm analysis API; local files enter through the operator CLI, never HTTP paths."""

from uuid import UUID

from fastapi import APIRouter, Request

from app.analysis import AnalysisRequest, FarmAnalysis

router = APIRouter(prefix="/v1/farms", tags=["Palm measurements"])


@router.get("/{farm_id}/analysis", response_model=FarmAnalysis)
def get_analysis(farm_id: UUID, request: Request):
    return request.app.state.analysis_service.latest(farm_id)


@router.post("/{farm_id}/analysis", response_model=FarmAnalysis)
def process_analysis(farm_id: UUID, data: AnalysisRequest, request: Request):
    return request.app.state.analysis_service.process(farm_id, data)
