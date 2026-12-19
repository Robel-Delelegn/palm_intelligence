"""Case workflow: flag → case → evidence request → pause → evidence → finding.

Durability rules:
- Every change is one revision-checked write. A restart between steps loses nothing.
- Work owed to the investigator is recorded first (`evaluation_pending`), then done, then
  cleared together with the outcome. A crash in between leaves the flag set, and the next
  flag sync or an explicit resume finishes the job.
- In one process, a lock per case serialises writers. Across processes, revision checks
  refuse stale writes and the writer reloads and reapplies its change.

The investigator runs synchronously inside the request that triggered it, with bounded
attempts. Durable background jobs can replace that later without changing stored records.
"""

from collections import defaultdict
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from threading import Lock
from typing import Literal, Protocol
from uuid import UUID, uuid4

from pydantic import ValidationError

from app.modules.health_screening.schemas.records import FlagEvent
from app.modules.investigation_agent.repositories.interface import (
    CaseBusy,
    CaseConflict,
    CaseRepository,
)
from app.modules.investigation_agent.schemas.records import (
    TRANSITIONS,
    AgentRun,
    CaseState,
    CaseSummary,
    ConversationTurn,
    EvidenceRecord,
    EvidenceRequest,
    EvidenceSubmission,
    Finding,
    FlagSnapshot,
    HistoryEntry,
    InvestigationCase,
    InvestigatorDecision,
    PalmContext,
    ResolveRequest,
)
from app.modules.investigation_agent.services.investigator import Investigator, InvestigatorError

MAX_ATTEMPTS = 2
MAX_WRITE_ATTEMPTS = 3
CLOCK_SKEW = timedelta(minutes=5)

OUTCOME_STATES: dict[str, CaseState] = {
    "request_evidence": "awaiting_farmer",
    "recommendation": "recommendation_ready",
    "inconclusive": "inconclusive",
    "specialist": "specialist_needed",
}

Intake = Literal["opened", "attached", "resumed", "unchanged"]

FARMER_REQUEST_INSTRUCTIONS = (
    "Send a clear photo of this palm, or a short note on what you see. "
    "Add a note to say which part of the palm the photo shows."
)
FARMER_REQUEST_REASON = (
    "You chose to add a photo or note. The investigator reviews it with the case."
)
FARMER_REQUEST_SUMMARY = "Farmer chose to add a photo or note."


class CaseNotFound(Exception):
    pass


class EvidenceRejected(Exception):
    """The submission does not match an open request of this case."""


class InvalidTransition(Exception):
    pass


class ContextReader(Protocol):
    def context(self, farm_id: UUID, palm_id: UUID, observation_id: UUID) -> PalmContext:
        """Palm details plus the measurement of `observation_id`, the one that was screened."""


# Fields that identify a submission's content. A retry must repeat them exactly.
SUBMISSION_FIELDS = tuple(EvidenceSubmission.model_fields)


class InvestigationService:
    def __init__(
        self,
        repository: CaseRepository,
        investigator: Investigator,
        context_reader: ContextReader | None = None,
        clock: Callable[[], datetime] = lambda: datetime.now(UTC),
    ):
        self.repository = repository
        self.investigator = investigator
        self.context_reader = context_reader
        self.clock = clock
        self._guard = Lock()
        self._locks: dict[str, Lock] = defaultdict(Lock)

    def initialize(self) -> None:
        self.repository.initialize()

    def _lock(self, key: str) -> Lock:
        with self._guard:
            return self._locks[key]

    def _case_lock(self, case_id: UUID) -> Lock:
        return self._lock(f"case:{case_id}")

    # ---- reads ----

    def get(self, case_id: UUID) -> InvestigationCase:
        case = self.repository.get(case_id)
        if case is None:
            raise CaseNotFound(case_id)
        return case

    def list_for_farm(self, farm_id: UUID) -> list[CaseSummary]:
        return [summarize(c) for c in self.repository.list_for_farm(farm_id)]

    # ---- writes ----

    def _mutate(
        self,
        case_id: UUID,
        change: Callable[[InvestigationCase, datetime], dict | None],
        *,
        new_flag_ids: list[UUID] = (),
        new_submission_ids: list[UUID] = (),
        done: Callable[[], bool] = lambda: False,
    ) -> InvestigationCase:
        """Load, apply `change`, write with a revision check; reload and reapply on conflict.

        `change` returns field updates, or None when nothing should be written. `done`
        detects that a concurrent writer already applied this exact change."""
        for _ in range(MAX_WRITE_ATTEMPTS):
            case = self.get(case_id)
            if done():
                return case
            now = self.clock()
            updates = change(case, now)
            if updates is None:
                return case
            # model_copy skips validation; re-validate so a bad update can never be stored.
            updated = InvestigationCase.model_validate(
                case.model_copy(
                    update={**updates, "revision": case.revision + 1, "updated_at": now}
                ).model_dump()
            )
            try:
                self.repository.update(
                    updated,
                    new_flag_ids=new_flag_ids,
                    new_submission_ids=new_submission_ids,
                )
                return updated
            except CaseConflict:
                if done():
                    return self.get(case_id)
                continue
        raise CaseBusy("The case is changing too quickly. Reload it and try again.")

    # ---- flag intake ----

    def open_from_flag(self, event: FlagEvent) -> tuple[InvestigationCase, Intake]:
        """Idempotent: the same event always maps to the same case. A new flag for a palm
        with an unresolved case is attached to it instead of opening a second case.
        Delivering an already-known event also finishes any evaluation a crash left owed."""
        with self._lock(f"palm:{event.farm_id}:{event.palm_id}"):
            existing_id = self.repository.case_for_flag(event.event_id)
            if existing_id:
                with self._case_lock(existing_id):
                    case = self.get(existing_id)
                    if case.evaluation_pending:
                        return self._evaluate(existing_id), "resumed"
                    return case, "unchanged"

            open_case = self.repository.open_case_for_palm(event.farm_id, event.palm_id)
            if open_case:
                with self._case_lock(open_case.case_id):
                    return self._attach(open_case.case_id, event), "attached"

            now = self.clock()
            case = InvestigationCase(
                case_id=uuid4(),
                farm_id=event.farm_id,
                palm_id=event.palm_id,
                state="opened",
                revision=1,
                flags=[self._snapshot(event, now)],
                evaluation_pending=True,
                history=[
                    HistoryEntry(
                        at=now,
                        kind="case_opened",
                        summary=f"Opened from a {event.status} screening flag.",
                        to_state="opened",
                    )
                ],
                created_at=now,
                updated_at=now,
            )
            try:
                self.repository.create(case)
            except CaseConflict:
                # Another process linked this event first; return its case.
                existing_id = self.repository.case_for_flag(event.event_id)
                if existing_id is None:
                    raise
                return self.get(existing_id), "unchanged"
            with self._case_lock(case.case_id):
                return self._evaluate(case.case_id), "opened"

    def _snapshot(self, event: FlagEvent, now: datetime) -> FlagSnapshot:
        """Freeze everything this flag said, with context for its own observation."""
        return FlagSnapshot(
            event_id=event.event_id,
            observation_id=event.observation_id,
            screening_run_id=event.screening_run_id,
            profile_id=event.profile_id,
            profile_version=event.profile_version,
            profile_fingerprint=event.profile_fingerprint,
            experimental=event.experimental,
            status=event.status,
            flagged_at=event.created_at,
            rule_evidence=[e.model_dump(mode="json") for e in event.evidence],
            context=self._read_context(event.farm_id, event.palm_id, event.observation_id),
            attached_at=now,
        )

    def _attach(self, case_id: UUID, event: FlagEvent) -> InvestigationCase:
        # Read context once, outside the write retry loop: it describes this flag only.
        snapshot = self._snapshot(event, self.clock())

        def change(case, now):
            if case.state == "resolved":
                raise CaseConflict("The case was resolved while the flag was being attached.")
            # Keep flags ordered by flag time, so a late-delivered older flag never becomes
            # the case's current basis over a newer one.
            flags = sorted([*case.flags, snapshot], key=lambda f: f.flagged_at)
            newest = flags[-1].event_id == event.event_id
            return {
                "flags": flags,
                "history": [
                    *case.history,
                    HistoryEntry(
                        at=now,
                        kind="flag_attached",
                        summary=(
                            f"A new {event.status} screening flag was attached "
                            f"(profile {event.profile_id} v{event.profile_version})."
                            if newest
                            else f"An older {event.status} screening flag was attached "
                            "for the record; the newer flag stays current."
                        ),
                    ),
                ],
            }

        return self._mutate(
            case_id,
            change,
            new_flag_ids=[event.event_id],
            done=lambda: self.repository.case_for_flag(event.event_id) == case_id,
        )

    def _read_context(self, farm_id: UUID, palm_id: UUID, observation_id: UUID) -> PalmContext:
        unavailable = PalmContext(
            observation_id=observation_id, missing=["palm details", "measurements"]
        )
        if self.context_reader is None:
            return unavailable
        try:
            context = self.context_reader.context(farm_id, palm_id, observation_id)
        except Exception:  # noqa: BLE001 - neighbouring modules must not block case creation
            return unavailable
        if context.observation_id not in (None, observation_id):
            # Never attach a different measurement than the one that was screened.
            return unavailable
        return context.model_copy(update={"observation_id": observation_id})

    # ---- evidence ----

    def submit_evidence(self, case_id: UUID, submission: EvidenceSubmission) -> InvestigationCase:
        try:
            # In-process callers may hand over an unvalidated copy; check it like HTTP input.
            submission = EvidenceSubmission.model_validate(submission.model_dump())
        except ValidationError as exc:
            raise EvidenceRejected(exc.errors()[0]["msg"]) from exc
        with self._case_lock(case_id):
            linked = self.repository.case_for_submission(submission.submission_id)
            if linked is not None and linked != case_id:
                raise CaseConflict("This submission ID was already used for another case.")
            if linked is None:
                self._accept(case_id, submission)
            # Covers a plain retry and a concurrent writer that stored this ID first.
            self._check_same_content(self.get(case_id), submission)
            # A retried submission also finishes an evaluation a crash left owed.
            return self._evaluate(case_id)

    @staticmethod
    def _check_same_content(case: InvestigationCase, submission: EvidenceSubmission) -> None:
        """A submission ID names one piece of evidence. Reusing it is only a retry when the
        content is identical; anything else (a different photo, note or request) would be
        silently dropped, so it is refused."""
        stored = next(
            (e for e in case.evidence if e.submission_id == submission.submission_id), None
        )
        if stored is None:
            raise CaseConflict("This submission ID is linked to the case but has no evidence.")
        if stored.model_dump(include=set(SUBMISSION_FIELDS)) != submission.model_dump():
            raise CaseConflict(
                "This submission ID was already used with different content. "
                "Send new evidence with a new submission ID."
            )

    def _accept(self, case_id: UUID, submission: EvidenceSubmission) -> None:
        def change(case, now):
            if case.state == "resolved":
                raise EvidenceRejected("This case is resolved and no longer accepts evidence.")
            request = next(
                (r for r in case.requests if r.request_id == submission.request_id), None
            )
            if request is None:
                raise EvidenceRejected("This evidence request does not belong to the case.")
            if request.status != "open":
                raise EvidenceRejected("This evidence request is no longer open.")
            if submission.kind not in request.accepted_kinds:
                raise EvidenceRejected(
                    f"This request accepts {', '.join(request.accepted_kinds)}, "
                    f"not {submission.kind}."
                )
            if submission.captured_at and submission.captured_at > now + CLOCK_SKEW:
                raise EvidenceRejected("The capture time is in the future.")
            record = EvidenceRecord(**submission.model_dump(), case_id=case_id, submitted_at=now)
            return {
                "evidence": [*case.evidence, record],
                "requests": [
                    r.model_copy(update={"status": "fulfilled", "fulfilled_at": now})
                    if r.request_id == request.request_id
                    else r
                    for r in case.requests
                ],
                # Owed work is saved with the evidence, so a crash cannot drop it.
                "evaluation_pending": True,
                "history": [
                    *case.history,
                    HistoryEntry(
                        at=now,
                        kind="evidence_received",
                        summary=f"Farmer submitted {submission.kind.replace('_', ' ')}.",
                    ),
                ],
            }

        self._mutate(
            case_id,
            change,
            new_submission_ids=[submission.submission_id],
            done=lambda: self.repository.case_for_submission(submission.submission_id) == case_id,
        )

    def receive_message(self, case_id: UUID, message_id: UUID, body: str, received_at: datetime):
        """Persist an incoming turn before evaluating. Retries never create a second turn."""
        with self._case_lock(case_id):
            case = self.get(case_id)
            existing = next((t for t in case.conversation if t.message_id == message_id), None)
            if existing and existing.body != body:
                raise EvidenceRejected("This message ID already contains different text.")
            if existing and existing.reply is not None:
                return existing.reply
            if case.state == "resolved":
                raise EvidenceRejected("This case is resolved; its conversation is closed.")
            if not existing:
                # Finish any older pending turn before starting the next one.
                if any(t.reply is None for t in case.conversation):
                    case = self._evaluate(case_id)
                    if case.evaluation_pending:
                        raise InvestigatorError("An earlier message is still awaiting review.")

                def accept(current, now):
                    if current.state == "resolved":
                        raise EvidenceRejected("This case is resolved.")
                    if any(t.message_id == message_id for t in current.conversation):
                        return None
                    if any(t.reply is None for t in current.conversation):
                        raise CaseBusy("An earlier message is still awaiting review.")
                    return {
                        "conversation": [
                            *current.conversation,
                            ConversationTurn(
                                message_id=message_id, body=body, received_at=received_at
                            ),
                        ],
                        "evaluation_pending": True,
                        "history": [
                            *current.history,
                            HistoryEntry(
                                at=now, kind="message_received", summary="Farmer added a message."
                            ),
                        ],
                    }

                self._mutate(case_id, accept)
            case = self._evaluate(case_id)
            turn = next(t for t in case.conversation if t.message_id == message_id)
            if turn.reply is None:
                raise InvestigatorError("The message is saved; its review needs a retry.")
            return turn.reply

    def resume(self, case_id: UUID) -> InvestigationCase:
        """Finish an evaluation left owed by a provider failure or a crash. Safe to repeat."""
        with self._case_lock(case_id):
            return self._evaluate(case_id)

    def open_farmer_request(self, case_id: UUID) -> InvestigationCase:
        """Let the farmer add a photo or note when the case has no open request, for example
        after the investigator asks for a photo in a reply. Safe to repeat: an open request
        is reused, so repeated taps never stack requests."""

        def change(case, now):
            if case.state == "resolved":
                raise EvidenceRejected("This case is resolved and no longer accepts evidence.")
            if any(r.status == "open" for r in case.requests):
                return None
            request = EvidenceRequest(
                request_id=uuid4(),
                case_id=case.case_id,
                accepted_kinds=["photo", "observation"],
                instructions=FARMER_REQUEST_INSTRUCTIONS,
                reason=FARMER_REQUEST_REASON,
                created_at=now,
            )
            return {
                "requests": [*case.requests, request],
                "history": [
                    *case.history,
                    HistoryEntry(at=now, kind="request_created", summary=FARMER_REQUEST_SUMMARY),
                ],
            }

        with self._case_lock(case_id):
            return self._mutate(case_id, change)

    # ---- resolution ----

    def resolve(self, case_id: UUID, data: ResolveRequest) -> InvestigationCase:
        with self._case_lock(case_id):
            case = self.get(case_id)
            if case.revision != data.expected_revision:
                raise CaseConflict("The case changed. Reload it and try again.")
            if "resolved" not in TRANSITIONS[case.state]:
                raise InvalidTransition(f"A case in state {case.state} cannot be resolved.")
            now = self.clock()
            resolved = case.model_copy(
                update={
                    "state": "resolved",
                    "revision": case.revision + 1,
                    "updated_at": now,
                    "resolution_note": data.note,
                    "evaluation_pending": False,
                    "requests": [
                        r.model_copy(update={"status": "cancelled"}) if r.status == "open" else r
                        for r in case.requests
                    ],
                    "history": [
                        *case.history,
                        HistoryEntry(
                            at=now,
                            kind="resolved",
                            summary=data.note or "Case resolved.",
                            from_state=case.state,
                            to_state="resolved",
                        ),
                    ],
                }
            )
            self.repository.update(resolved)
            return resolved

    # ---- investigator step ----

    def _decide(self, snapshot: InvestigationCase) -> tuple[InvestigatorDecision | None, str]:
        failure = ""
        for _ in range(MAX_ATTEMPTS):
            try:
                # A deep copy: the investigator can never change stored state directly.
                raw = self.investigator.decide(snapshot.model_copy(deep=True))
                decision = InvestigatorDecision.model_validate(
                    raw.model_dump() if isinstance(raw, InvestigatorDecision) else raw
                )
                if decision.outcome == "request_evidence" and decision.request is None:
                    raise InvestigatorError("An evidence request decision needs a request.")
                if (
                    decision.outcome not in {"request_evidence", "reply"}
                    and not decision.next_action
                ):
                    raise InvestigatorError("A concluding decision needs a next action.")
                if decision.outcome == "reply" and (
                    not any(t.reply is None for t in snapshot.conversation)
                    or decision.request is not None
                ):
                    raise InvestigatorError("A reply needs an unanswered conversation turn.")
                return decision, ""
            except Exception as exc:  # noqa: BLE001 - any provider failure is recorded
                failure = type(exc).__name__
        return None, failure

    def _evaluate(self, case_id: UUID) -> InvestigationCase:
        """Run the investigator if work is owed. Caller holds the case lock."""
        snapshot = self.get(case_id)
        if not snapshot.evaluation_pending or "evaluating" not in TRANSITIONS[snapshot.state]:
            return snapshot
        decision, failure = self._decide(snapshot)

        if decision is None:

            def record_failure(case, now):
                if case.revision != snapshot.revision:
                    return None  # someone else moved the case on; leave it to them
                return {
                    "last_failure": failure,
                    "history": [
                        *case.history,
                        HistoryEntry(
                            at=now,
                            kind="investigator_failed",
                            summary=(
                                f"Investigator failed after {MAX_ATTEMPTS} attempts ({failure}). "
                                "Evidence is kept; resume the case to try again."
                            ),
                        ),
                    ],
                }

            return self._mutate(case_id, record_failure)

        def apply(case, now):
            if case.revision != snapshot.revision or not case.evaluation_pending:
                # The case changed while the investigator was thinking (another process).
                # The decision may be based on stale evidence, so do not apply it; the
                # owed evaluation stays pending for the next resume.
                return None
            pending_turn = next((t for t in case.conversation if t.reply is None), None)
            run = AgentRun(
                at=now,
                message_id=pending_turn.message_id if pending_turn else None,
                outcome=decision.outcome,
                steps=decision.tool_steps,
            )
            reply = (
                decision.request.instructions
                if decision.request
                else decision.summary
                if decision.outcome == "reply"
                else f"{decision.summary}\n\n{decision.next_action}"
            )[:2000]
            conversation = [
                t.model_copy(update={"reply": reply})
                if pending_turn and t.message_id == pending_turn.message_id
                else t
                for t in case.conversation
            ]
            if decision.outcome == "reply":
                return {
                    "conversation": conversation,
                    "agent_runs": [*case.agent_runs, run],
                    "evaluation_pending": False,
                    "last_failure": None,
                    "history": [
                        *case.history,
                        HistoryEntry(at=now, kind="agent_replied", summary=decision.summary),
                    ],
                }
            target = OUTCOME_STATES[decision.outcome]
            history = [
                *case.history,
                HistoryEntry(
                    at=now,
                    kind="state_changed",
                    summary="Evaluating the case.",
                    from_state=case.state,
                    to_state="evaluating",
                ),
            ]
            requests = [
                # A new request supersedes any older one still open.
                r.model_copy(update={"status": "cancelled"}) if r.status == "open" else r
                for r in case.requests
            ]
            findings = list(case.findings)
            if decision.outcome == "request_evidence":
                request = EvidenceRequest(
                    request_id=uuid4(),
                    case_id=case.case_id,
                    created_at=now,
                    **decision.request.model_dump(),
                )
                requests.append(request)
                history.append(
                    HistoryEntry(at=now, kind="request_created", summary=request.instructions)
                )
            else:
                findings.append(
                    Finding(
                        observations=decision.observations,
                        hypotheses=decision.hypotheses,
                        evidence_ids=[e.submission_id for e in case.evidence],
                        message_ids=[t.message_id for t in case.conversation],
                        flag_event_id=snapshot.current_flag.event_id,
                        limitations=decision.limitations,
                        next_action=decision.next_action,
                        created_at=now,
                    )
                )
                history.append(
                    HistoryEntry(at=now, kind="finding_recorded", summary=decision.summary)
                )
            history.append(
                HistoryEntry(
                    at=now,
                    kind="state_changed",
                    summary=decision.summary,
                    from_state="evaluating",
                    to_state=target,
                )
            )
            return {
                "state": target,
                "conversation": conversation,
                "agent_runs": [*case.agent_runs, run],
                "requests": requests,
                "findings": findings,
                "history": history,
                "evaluation_pending": False,
                "last_failure": None,
            }

        return self._mutate(case_id, apply)


def summarize(case: InvestigationCase) -> CaseSummary:
    return CaseSummary(
        case_id=case.case_id,
        farm_id=case.farm_id,
        palm_id=case.palm_id,
        palm_label=case.current_flag.context.palm_label,
        state=case.state,
        revision=case.revision,
        flag_count=len(case.flags),
        flag_status=case.current_flag.status,
        experimental=case.current_flag.experimental,
        open_request_count=len(case.open_requests),
        latest_next_action=case.findings[-1].next_action if case.findings else None,
        evaluation_pending=case.evaluation_pending,
        created_at=case.created_at,
        updated_at=case.updated_at,
    )
