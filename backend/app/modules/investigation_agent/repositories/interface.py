"""Storage boundary for cases, plus an in-memory implementation for tests and fakes."""

from threading import Lock
from typing import Protocol
from uuid import UUID

from app.modules.investigation_agent.schemas.records import OPEN_STATES, InvestigationCase


class CaseConflict(Exception):
    """The case changed concurrently, or an identity is already linked to another case."""


class CaseBusy(CaseConflict):
    """Temporary: concurrent writes kept a change from being saved after every retry.
    Nothing about the input is wrong; repeating the same call later is safe."""


class CaseRepository(Protocol):
    def initialize(self) -> None: ...

    def get(self, case_id: UUID) -> InvestigationCase | None: ...

    def case_for_flag(self, event_id: UUID) -> UUID | None: ...

    def case_for_submission(self, submission_id: UUID) -> UUID | None: ...

    def open_case_for_palm(self, farm_id: UUID, palm_id: UUID) -> InvestigationCase | None: ...

    def list_for_farm(self, farm_id: UUID) -> list[InvestigationCase]: ...

    def create(self, case: InvestigationCase) -> None:
        """Insert a new case and link its flag events. Raises CaseConflict on duplicates."""

    def update(
        self,
        case: InvestigationCase,
        *,
        new_flag_ids: list[UUID] = (),
        new_submission_ids: list[UUID] = (),
    ) -> None:
        """Replace a case whose stored revision is `case.revision - 1`, atomically linking
        new identities. Raises CaseConflict when the revision or an identity does not match."""


class MemoryCaseRepository:
    def __init__(self):
        self.cases: dict[UUID, InvestigationCase] = {}
        self.flags: dict[UUID, UUID] = {}
        self.submissions: dict[UUID, UUID] = {}
        self.lock = Lock()

    def initialize(self) -> None:
        pass

    def get(self, case_id):
        return self.cases.get(case_id)

    def case_for_flag(self, event_id):
        return self.flags.get(event_id)

    def case_for_submission(self, submission_id):
        return self.submissions.get(submission_id)

    def open_case_for_palm(self, farm_id, palm_id):
        matches = [
            c
            for c in self.cases.values()
            if c.farm_id == farm_id and c.palm_id == palm_id and c.state in OPEN_STATES
        ]
        return max(matches, key=lambda c: c.created_at) if matches else None

    def list_for_farm(self, farm_id):
        return sorted(
            (c for c in self.cases.values() if c.farm_id == farm_id),
            key=lambda c: c.created_at,
            reverse=True,
        )

    def create(self, case):
        with self.lock:
            if case.case_id in self.cases or any(f in self.flags for f in case.flag_event_ids):
                raise CaseConflict("This flag already has a case.")
            self.cases[case.case_id] = case
            for flag in case.flag_event_ids:
                self.flags[flag] = case.case_id

    def update(self, case, *, new_flag_ids=(), new_submission_ids=()):
        with self.lock:
            stored = self.cases.get(case.case_id)
            if stored is None or stored.revision != case.revision - 1:
                raise CaseConflict("The case changed. Reload it and try again.")
            if any(f in self.flags for f in new_flag_ids) or any(
                s in self.submissions for s in new_submission_ids
            ):
                raise CaseConflict("This flag or submission is already linked to a case.")
            self.cases[case.case_id] = case
            for flag in new_flag_ids:
                self.flags[flag] = case.case_id
            for submission in new_submission_ids:
                self.submissions[submission] = case.case_id
