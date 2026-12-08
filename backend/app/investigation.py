"""Compose public registration/measurement/screening services with the investigation module.

The investigation module never reads another module's tables. This layer adapts their public
services into the `ContextReader` it expects and delivers saved screening flags to it.
"""

from uuid import UUID

from app.core.config import Settings
from app.modules.investigation_agent.repositories.sql import SqlCaseRepository
from app.modules.investigation_agent.schemas.records import PalmContext, SyncResult
from app.modules.investigation_agent.services.investigator import FakeInvestigator, Investigator
from app.modules.investigation_agent.services.openai_investigator import OpenAIInvestigator
from app.modules.investigation_agent.services.workflow import InvestigationService


def configure_investigator(investigations, interaction, settings: Settings) -> None:
    """Wire provider and cross-module photo access at the application boundary."""
    if settings.investigator_provider == "fake":
        investigations.investigator = FakeInvestigator()
        return
    if settings.investigator_provider != "openai":
        raise ValueError("PALM_INVESTIGATOR must be openai or fake.")

    def read_photo(case, evidence):
        from app.modules.farmer_interaction.schemas.records import media_reference

        reference = evidence.media_reference or ""
        media_id = UUID(reference.rsplit(":", 1)[-1])
        if reference != media_reference(media_id):
            raise ValueError("Unrecognized photo reference")
        record, data = interaction.read_photo(case.farm_id, media_id)
        if record.case_id != case.case_id or record.request_id != evidence.request_id:
            raise ValueError("Photo does not belong to this case and evidence request")
        return data

    investigations.investigator = OpenAIInvestigator(
        settings.openai_api_key, settings.openai_model, read_photo
    )


class ServiceContextReader:
    def __init__(self, registration, analysis):
        self.registration = registration
        self.analysis = analysis

    def context(self, farm_id: UUID, palm_id: UUID, observation_id: UUID) -> PalmContext:
        """Context for the flagged observation itself, never the farm's latest run: newer
        measurements may disagree with what the screening profile actually evaluated."""
        missing = []
        palm = next(
            (p for p in self.registration.list_palms(farm_id, limit=10000) if p.palm_id == palm_id),
            None,
        )
        if palm is None:
            missing.append("palm details")
        measurement, source = None, None
        try:
            measurement = self.analysis.observation(farm_id, observation_id)
            if measurement is not None and measurement.palm_id != palm_id:
                measurement = None  # the observation belongs to another palm
            if measurement is not None:
                source = self.analysis.acquisition(measurement.observation.acquisition_id)
        except Exception:  # noqa: BLE001 - measurements are optional context
            measurement, source = None, None
        if measurement is None:
            missing.append("measurements")
        return PalmContext(
            observation_id=observation_id,
            palm_label=palm.label if palm else None,
            longitude=palm.longitude if palm else None,
            latitude=palm.latitude if palm else None,
            crown_radius_m=palm.crown_radius_m if palm else None,
            is_synthetic=palm.is_synthetic if palm else False,
            source_kind=source.source_kind if source else None,
            acquired_at=source.acquired_at if source else None,
            processed_at=measurement.observation.processed_at if measurement else None,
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
