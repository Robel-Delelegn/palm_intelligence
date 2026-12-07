"""Compose public registration/measurement/screening services with the investigation module.

The investigation module never reads another module's tables. This layer adapts their public
services into the `ContextReader` it expects and delivers saved screening flags to it.
"""

from uuid import UUID

from app.modules.investigation_agent.repositories.sql import SqlCaseRepository
from app.modules.investigation_agent.schemas.records import PalmContext, SyncResult
from app.modules.investigation_agent.services.investigator import FakeInvestigator, Investigator
from app.modules.investigation_agent.services.workflow import InvestigationService


class ServiceContextReader:
    def __init__(self, registration, analysis):
        self.registration = registration
        self.analysis = analysis

    def context(self, farm_id: UUID, palm_id: UUID) -> PalmContext:
        missing = []
        palm = next(
            (p for p in self.registration.list_palms(farm_id, limit=10000) if p.palm_id == palm_id),
            None,
        )
        if palm is None:
            missing.append("palm details")
        measurement, source = None, None
        try:
            analysis = self.analysis.latest(farm_id)
            source = analysis.acquisition
            measurement = next((m for m in analysis.palms if m.palm_id == palm_id), None)
        except Exception:  # noqa: BLE001 - measurements are optional context
            pass
        if measurement is None:
            missing.append("measurements")
        return PalmContext(
            palm_label=palm.label if palm else None,
            longitude=palm.longitude if palm else None,
            latitude=palm.latitude if palm else None,
            crown_radius_m=palm.crown_radius_m if palm else None,
            is_synthetic=palm.is_synthetic if palm else False,
            source_kind=source.source_kind if source else None,
            acquired_at=source.acquired_at if source else None,
            measurement_stale=measurement.stale if measurement else None,
            quality_status=measurement.observation.quality.status if measurement else None,
            indices={
                r.name: r.statistics.median if r.statistics else None
                for r in measurement.calculation.indices
            }
            if measurement
            else {},
            missing=missing,
        )


def build_investigation_service(
    engine, registration, analysis, investigator: Investigator | None = None
) -> InvestigationService:
    return InvestigationService(
        SqlCaseRepository(engine),
        investigator or FakeInvestigator(),
        ServiceContextReader(registration, analysis) if registration and analysis else None,
    )


def sync_flags(
    investigations: InvestigationService, screening, farm_id: UUID | None = None
) -> SyncResult:
    """Deliver saved screening flags (the screening outbox) to the investigation module.

    Safe to repeat: already-delivered events are recognised by their event ID, and any case
    with an evaluation left owed by a crash or provider failure is resumed."""
    result = SyncResult()
    events = sorted(screening.repository.events(), key=lambda e: e.created_at)
    for event in events:
        if farm_id is not None and event.farm_id != farm_id:
            continue
        case, outcome = investigations.open_from_flag(event)
        if outcome == "opened":
            result.opened.append(case.case_id)
        elif outcome == "attached":
            result.attached.append(case.case_id)
        elif outcome == "resumed":
            result.resumed.append(case.case_id)
        else:
            result.unchanged += 1
    return result
