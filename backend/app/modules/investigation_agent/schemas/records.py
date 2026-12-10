"""Investigation-owned contracts. No dependency on HTTP, SQL or a model provider.

A case is the unit of work: it is opened from a screening flag, asks the farmer for
evidence, evaluates what comes back and records a supported next action. Findings stay
hypotheses; an RGB screening flag is never turned into a confirmed diagnosis here.
"""

from datetime import datetime
from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

CaseState = Literal[
    "opened",
    "evaluating",
    "awaiting_farmer",
    "recommendation_ready",
    "inconclusive",
    "specialist_needed",
    "resolved",
]
# Everything except "resolved" is still open: a new flag for the palm attaches to the case.
# Whether evidence is accepted is decided per request, not per state.
OPEN_STATES: frozenset[str] = frozenset(
    {
        "opened",
        "evaluating",
        "awaiting_farmer",
        "recommendation_ready",
        "inconclusive",
        "specialist_needed",
    }
)
# Allowed transitions. "evaluating" is persisted only as history; the stored state moves
# straight to the investigator's outcome inside one transaction.
TRANSITIONS: dict[str, frozenset[str]] = {
    "opened": frozenset({"evaluating", "resolved"}),
    "evaluating": frozenset(
        {"awaiting_farmer", "recommendation_ready", "inconclusive", "specialist_needed"}
    ),
    "awaiting_farmer": frozenset({"evaluating", "resolved"}),
    "recommendation_ready": frozenset({"evaluating", "resolved"}),
    "inconclusive": frozenset({"evaluating", "resolved"}),
    "specialist_needed": frozenset({"evaluating", "resolved"}),
    "resolved": frozenset(),
}

EvidenceKind = Literal["photo", "observation", "unable_to_provide"]
Text = Annotated[str, Field(min_length=1, max_length=2000)]


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class EvidenceRequest(Contract):
    """What the case needs from the farmer. Module 6 delivers it and returns evidence."""

    request_id: UUID
    case_id: UUID
    accepted_kinds: Annotated[list[EvidenceKind], Field(min_length=1)]
    instructions: Text
    reason: Text
    status: Literal["open", "fulfilled", "cancelled"] = "open"
    created_at: datetime
    fulfilled_at: datetime | None = None


class EvidenceSubmission(Contract):
    """Evidence handed to a case. `submission_id` is the retry identity chosen by the sender."""

    submission_id: UUID
    request_id: UUID
    kind: EvidenceKind
    note: Annotated[str | None, Field(max_length=2000)] = None
    # Module 6 owns the bytes; this is its stable reference to the saved media.
    media_reference: Annotated[str | None, Field(min_length=1, max_length=500)] = None
    captured_at: datetime | None = None

    @model_validator(mode="after")
    def check_kind(self) -> Self:
        if self.kind == "photo" and not self.media_reference:
            raise ValueError("A photo needs the media reference of the saved file.")
        if self.kind != "photo" and self.media_reference:
            raise ValueError("Only photo evidence carries a media reference.")
        if self.kind != "photo" and not (self.note and self.note.strip()):
            raise ValueError("Observations and 'unable to provide' answers need a note.")
        if self.captured_at is not None and self.captured_at.tzinfo is None:
            raise ValueError("captured_at needs a time zone, for example 2026-12-07T08:00:00Z.")
        return self


class EvidenceRecord(EvidenceSubmission):
    case_id: UUID
    submitted_at: datetime


class Finding(Contract):
    observations: list[Text] = Field(default_factory=list)
    hypotheses: list[Text] = Field(default_factory=list)
    evidence_ids: list[UUID] = Field(default_factory=list)
    message_ids: list[UUID] = Field(default_factory=list)
    # The flag (and so the profile, measurement and context) this finding was based on.
    flag_event_id: UUID
    limitations: list[Text] = Field(default_factory=list)
    next_action: Text
    confirmed: Literal[False] = False
    created_at: datetime


class HistoryEntry(Contract):
    at: datetime
    kind: Literal[
        "case_opened",
        "flag_attached",
        "state_changed",
        "request_created",
        "evidence_received",
        "finding_recorded",
        "investigator_failed",
        "evaluation_resumed",
        "resolved",
        "message_received",
        "agent_replied",
    ]
    summary: Text
    from_state: CaseState | None = None
    to_state: CaseState | None = None


class PalmContext(Contract):
    """Read-only context from modules 1-3 for one flag, gathered through public services.

    Measurement fields describe the observation that triggered the flag, not whatever was
    measured most recently."""

    observation_id: UUID | None = None
    palm_label: str | None = None
    longitude: float | None = None
    latitude: float | None = None
    crown_radius_m: float | None = None
    is_synthetic: bool = False
    source_kind: str | None = None
    acquired_at: datetime | None = None
    processed_at: datetime | None = None
    measurement_stale: bool | None = None
    quality_status: str | None = None
    indices: dict[str, float | None] = Field(default_factory=dict)
    missing: list[str] = Field(default_factory=list)


class FlagSnapshot(Contract):
    """Everything one flag said, kept together. Values from different flags never mix:
    a newer flag adds a new snapshot instead of overwriting fields of an older one."""

    event_id: UUID
    observation_id: UUID
    screening_run_id: UUID
    profile_id: str
    profile_version: int
    profile_fingerprint: str
    experimental: bool
    status: str
    flagged_at: datetime
    rule_evidence: list[dict] = Field(default_factory=list)
    context: PalmContext = Field(default_factory=PalmContext)
    attached_at: datetime


class ConversationTurn(Contract):
    message_id: UUID
    body: Text
    received_at: datetime
    reply: Text | None = None


class ToolStep(Contract):
    tool: Literal["read_case_history", "read_measurement_history", "inspect_photo"]
    summary: Text


class AgentRun(Contract):
    at: datetime
    message_id: UUID | None = None
    outcome: str
    steps: list[ToolStep] = Field(default_factory=list)


class InvestigationCase(Contract):
    case_id: UUID
    farm_id: UUID
    palm_id: UUID
    state: CaseState
    revision: Annotated[int, Field(ge=1)]
    # Ordered oldest to newest by flag time; the last one is the case's current basis.
    flags: Annotated[list[FlagSnapshot], Field(min_length=1)]
    requests: list[EvidenceRequest] = Field(default_factory=list)
    evidence: list[EvidenceRecord] = Field(default_factory=list)
    findings: list[Finding] = Field(default_factory=list)
    conversation: list[ConversationTurn] = Field(default_factory=list)
    agent_runs: list[AgentRun] = Field(default_factory=list)
    history: list[HistoryEntry] = Field(default_factory=list)
    # True from the moment work is owed to the investigator (new case, new evidence) until
    # its outcome is saved. A crash in between leaves this set, so the case can be resumed.
    evaluation_pending: bool = False
    last_failure: str | None = None
    resolution_note: str | None = None
    created_at: datetime
    updated_at: datetime

    @model_validator(mode="after")
    def check_flags(self) -> Self:
        ids = [f.event_id for f in self.flags]
        if len(set(ids)) != len(ids):
            raise ValueError("A flag can appear only once in a case.")
        if [f.flagged_at for f in self.flags] != sorted(f.flagged_at for f in self.flags):
            raise ValueError("Flags must be ordered by flag time.")
        return self

    @property
    def open_requests(self) -> list[EvidenceRequest]:
        return [r for r in self.requests if r.status == "open"]

    @property
    def current_flag(self) -> FlagSnapshot:
        return self.flags[-1]

    @property
    def flag_event_ids(self) -> list[UUID]:
        return [f.event_id for f in self.flags]


class CaseSummary(Contract):
    case_id: UUID
    farm_id: UUID
    palm_id: UUID
    palm_label: str | None
    state: CaseState
    revision: int
    flag_count: int
    flag_status: str
    experimental: bool
    open_request_count: int
    latest_next_action: str | None
    evaluation_pending: bool
    created_at: datetime
    updated_at: datetime


class ResolveRequest(Contract):
    expected_revision: Annotated[int, Field(ge=1)]
    note: Annotated[str | None, Field(max_length=2000)] = None


class SyncResult(Contract):
    opened: list[UUID] = Field(default_factory=list)
    attached: list[UUID] = Field(default_factory=list)
    resumed: list[UUID] = Field(default_factory=list)
    unchanged: int = 0


# ---- Investigator boundary (validated before persistence) ----


class RequestSpec(Contract):
    accepted_kinds: Annotated[list[EvidenceKind], Field(min_length=1)]
    instructions: Text
    reason: Text


class InvestigatorDecision(Contract):
    """What an investigator may return. The service validates and applies it."""

    outcome: Literal["request_evidence", "recommendation", "inconclusive", "specialist", "reply"]
    summary: Text
    request: RequestSpec | None = None
    observations: list[Text] = Field(default_factory=list)
    hypotheses: list[Text] = Field(default_factory=list)
    limitations: list[Text] = Field(default_factory=list)
    next_action: Text | None = None

    # Populated by the application from executed tools, never trusted from model output.
    tool_steps: list[ToolStep] = Field(default_factory=list)
