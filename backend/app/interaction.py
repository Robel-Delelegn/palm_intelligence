"""Compose the farmer-interaction module (6) with the investigation module (5).

Module 6 reaches cases only through `InvestigationGateway`, which adapts Module 5's public
service and translates its refusals into `DeliveryRejected`.
"""

import logging
from pathlib import Path
from uuid import UUID

from app.investigation import sync_flags
from app.modules.farmer_interaction.adapters.storage import LocalMediaStorage
from app.modules.farmer_interaction.repositories.sql import SqlInteractionRepository
from app.modules.farmer_interaction.services.interaction import (
    DeliveryRejected,
    InteractionService,
)
from app.modules.investigation_agent.repositories.interface import CaseBusy, CaseConflict
from app.modules.investigation_agent.schemas.records import (
    EvidenceSubmission,
    InvestigationCase,
    SyncResult,
)
from app.modules.investigation_agent.services.workflow import (
    CaseNotFound,
    EvidenceRejected,
    InvestigationService,
)

logger = logging.getLogger(__name__)


class InvestigationGateway:
    def __init__(self, investigations: InvestigationService):
        self.investigations = investigations

    def get(self, case_id: UUID) -> InvestigationCase | None:
        try:
            return self.investigations.get(case_id)
        except CaseNotFound:
            return None

    def cases_for_farm(self, farm_id: UUID) -> list[InvestigationCase]:
        return self.investigations.repository.list_for_farm(farm_id)

    def submit_evidence(self, case_id: UUID, submission: EvidenceSubmission) -> None:
        try:
            self.investigations.submit_evidence(case_id, submission)
        except CaseBusy:
            # A save conflict that outlasted Module 5's own retries. The evidence is valid
            # (and may already be stored, with its evaluation still owed), so the delivery
            # stays pending; a retry or sync finishes it without storing it twice.
            raise
        except (CaseNotFound, EvidenceRejected, CaseConflict) as exc:
            # Permanent: unknown case, closed request, or a submission ID reused with
            # different content or on another case.
            raise DeliveryRejected(str(exc) or type(exc).__name__) from exc


def build_interaction_service(
    engine, investigations: InvestigationService | None, media_directory: Path
) -> InteractionService:
    return InteractionService(
        SqlInteractionRepository(engine),
        LocalMediaStorage(media_directory),
        InvestigationGateway(investigations) if investigations else None,
    )


def sync_farm(investigations, screening, interaction, farm_id: UUID | None = None) -> SyncResult:
    """Deliver screening flags to cases, then retry pending farmer submissions and create
    notifications for new requests and findings. Safe to repeat.

    Interaction problems are logged, never raised: the flag delivery result is what callers
    report, and the next sync retries anything left pending."""
    result = sync_flags(investigations, screening, farm_id)
    if interaction is None:
        return result
    try:
        interaction.deliver_pending(farm_id)
        farms = (
            [farm_id]
            if farm_id is not None
            else sorted({e.farm_id for e in screening.repository.events()}, key=str)
        )
        for farm in farms:
            interaction.sync_notifications(farm)
    except Exception:
        logger.exception("Farmer interaction sync failed for farm %s", farm_id)
    return result
