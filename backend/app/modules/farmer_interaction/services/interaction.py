"""Farmer interaction: photo evidence, case conversations and in-app notifications.

Reliability rules:
- Photos: bytes are written under a fresh key, then the metadata row. If the row cannot be
  saved the bytes are deleted, so a failed upload leaves nothing behind. Re-uploading the
  same photo for the same request returns the saved record.
- Evidence: the submission and its `evidence.submitted` outbox event are saved in one
  transaction, then delivered to the investigation after commit. The app-chosen
  `submission_id` makes retries safe; reusing it with different content is a conflict.
  A failed delivery stays pending and is retried by the next submission retry or a sync.
- Messages: a farmer message is saved with its `message.posted` event before any
  investigation work is scheduled. Sequence numbers and sender roles come from the server.
- Notifications: derived from case state with one source key per request, finding or
  reply, so repeated syncs never notify twice.

This module never decides whether evidence satisfies a request: the investigation does.
"""

import hashlib
import logging
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from typing import Literal, Protocol
from uuid import UUID, uuid4

from app.modules.farmer_interaction.adapters.storage import MediaMissing, MediaStorage
from app.modules.farmer_interaction.repositories.sql import Duplicate, SqlInteractionRepository
from app.modules.farmer_interaction.schemas.records import (
    DeliveryResult,
    MediaRecord,
    Message,
    MessageCreate,
    Notification,
    NotificationDestination,
    NotificationList,
    OutboxEvent,
    SubmissionCreate,
    SubmissionRecord,
    media_reference,
)
from app.modules.farmer_interaction.services.photos import PhotoLimits, inspect_photo
from app.modules.investigation_agent.schemas.records import (
    EvidenceRequest,
    EvidenceSubmission,
    InvestigationCase,
)

logger = logging.getLogger(__name__)

CLOCK_SKEW = timedelta(minutes=5)
DEFAULT_LIMITS = PhotoLimits()
SUBMISSION_FIELDS = set(SubmissionCreate.model_fields)

Outcome = Literal["delivered", "rejected", "failed", "waiting"]


class CaseUnavailable(Exception):
    """No such case for this farm. Reported as 'not found' so other farms' IDs leak nothing."""


class MediaNotFound(Exception):
    pass


class NotificationNotFound(Exception):
    pass


class InteractionRejected(Exception):
    """The request does not fit the case (closed request, wrong kind, foreign photo...)."""


class InteractionConflict(Exception):
    """An app-chosen ID was already used for different content or another case."""


class DeliveryRejected(Exception):
    """Raised by a gateway when the investigation refuses the evidence for good."""


class CaseGateway(Protocol):
    """What this module needs from the investigation (Module 5), adapted by the app."""

    def get(self, case_id: UUID) -> InvestigationCase | None: ...

    def cases_for_farm(self, farm_id: UUID) -> list[InvestigationCase]: ...

    def submit_evidence(self, case_id: UUID, submission: EvidenceSubmission) -> None:
        """Hand evidence to the case. Idempotent per submission ID. Raises DeliveryRejected
        when the case refuses it; any other error is treated as temporary."""


class InteractionService:
    def __init__(
        self,
        repository: SqlInteractionRepository,
        storage: MediaStorage,
        cases: CaseGateway,
        *,
        message_consumer: Callable[[Message], None] | None = None,
        limits: PhotoLimits = DEFAULT_LIMITS,
        clock: Callable[[], datetime] = lambda: datetime.now(UTC),
    ):
        self.repository = repository
        self.storage = storage
        self.cases = cases
        # Module 5 does not read farmer messages yet. Until it does, `message.posted`
        # events stay pending in the outbox and are delivered once a consumer is wired.
        self.message_consumer = message_consumer
        self.limits = limits
        self.clock = clock

    def initialize(self) -> None:
        self.repository.initialize()

    # ---- shared checks ----

    def _case(self, farm_id: UUID, case_id: UUID) -> InvestigationCase:
        case = self.cases.get(case_id)
        if case is None or case.farm_id != farm_id:
            raise CaseUnavailable(case_id)
        return case

    @staticmethod
    def _open_request(case: InvestigationCase, request_id: UUID, kind: str) -> EvidenceRequest:
        request = next((r for r in case.requests if r.request_id == request_id), None)
        if request is None:
            raise InteractionRejected("This evidence request does not belong to the case.")
        if case.state == "resolved":
            raise InteractionRejected("This case is resolved and no longer accepts evidence.")
        if request.status != "open":
            raise InteractionRejected("This evidence request is no longer open.")
        if kind not in request.accepted_kinds:
            accepted = ", ".join(k.replace("_", " ") for k in request.accepted_kinds)
            raise InteractionRejected(f"This request accepts {accepted}, not {kind}.")
        return request

    # ---- photos ----

    def upload_photo(
        self, farm_id: UUID, case_id: UUID, request_id: UUID, data: bytes
    ) -> tuple[MediaRecord, bool]:
        """Validate and save a photo for an open request. Returns (record, created)."""
        case = self._case(farm_id, case_id)
        digest = hashlib.sha256(data).hexdigest()
        existing = self.repository.media_by_content(request_id, digest)
        if existing is not None and existing.case_id == case_id:
            return existing, False  # a retried upload, even if the request has since closed
        self._open_request(case, request_id, "photo")
        info = inspect_photo(data, self.limits)
        media = MediaRecord(
            media_id=uuid4(),
            farm_id=farm_id,
            palm_id=case.palm_id,
            case_id=case_id,
            request_id=request_id,
            content_type=info.content_type,
            size_bytes=len(data),
            width=info.width,
            height=info.height,
            sha256=digest,
            uploaded_at=self.clock(),
        )
        key = f"{farm_id}/{media.media_id}.{info.extension}"
        self.storage.put(key, data)
        try:
            self.repository.add_media(media, key)
        except Duplicate:
            self.storage.delete(key)
            existing = self.repository.media_by_content(request_id, digest)
            if existing is None:
                raise
            return existing, False
        except BaseException:
            self.storage.delete(key)
            raise
        return media, True

    def read_photo(self, farm_id: UUID, media_id: UUID) -> tuple[MediaRecord, bytes]:
        found = self.repository.get_media(media_id)
        if found is None or found[0].farm_id != farm_id:
            raise MediaNotFound(media_id)
        media, key = found
        try:
            return media, self.storage.get(key)
        except MediaMissing as exc:
            logger.error("Media %s has a record but no bytes at %s", media_id, key)
            raise MediaNotFound(media_id) from exc

    def remove_orphan_media(self) -> list[str]:
        """Delete stored files that have no record (left by a crash between the byte write
        and the database write). Run only while no uploads are in progress."""
        known = self.repository.storage_keys()
        orphans = [key for key in self.storage.keys() if key not in known]
        for key in orphans:
            self.storage.delete(key)
        return orphans

    # ---- evidence submissions ----

    def submit(self, farm_id: UUID, case_id: UUID, data: SubmissionCreate) -> SubmissionRecord:
        stored = self.repository.get_submission(data.submission_id)
        if stored is None:
            stored = self._save_submission(farm_id, case_id, data)
        if stored.case_id != case_id or stored.farm_id != farm_id:
            raise InteractionConflict("This submission ID was already used for another case.")
        if stored.model_dump(include=SUBMISSION_FIELDS) != data.model_dump():
            raise InteractionConflict(
                "This submission ID was already used with different content. "
                "Send new evidence with a new submission ID."
            )
        event = self.repository.event_for("evidence.submitted", data.submission_id)
        if event is not None and event.status == "pending":
            self._deliver(event)
        return self.repository.get_submission(data.submission_id)

    def _save_submission(
        self, farm_id: UUID, case_id: UUID, data: SubmissionCreate
    ) -> SubmissionRecord:
        case = self._case(farm_id, case_id)
        self._open_request(case, data.request_id, data.kind)
        now = self.clock()
        if data.captured_at is not None and data.captured_at > now + CLOCK_SKEW:
            raise InteractionRejected("The capture time is in the future.")
        media = None
        if data.media_id is not None:
            found = self.repository.get_media(data.media_id)
            media = found[0] if found else None
            if media is None or media.case_id != case_id or media.request_id != data.request_id:
                raise InteractionRejected("This photo was not uploaded for this request.")
        record = SubmissionRecord(
            **data.model_dump(),
            farm_id=farm_id,
            palm_id=case.palm_id,
            case_id=case_id,
            media=media,
            status="pending_delivery",
            submitted_at=now,
        )
        event = OutboxEvent(
            event_id=uuid4(),
            kind="evidence.submitted",
            farm_id=farm_id,
            case_id=case_id,
            subject_id=data.submission_id,
            created_at=now,
        )
        try:
            self.repository.add_submission(record, event)
        except Duplicate:
            stored = self.repository.get_submission(data.submission_id)  # a concurrent retry
            if stored is None:
                raise
            return stored
        return record

    def list_submissions(self, farm_id: UUID, case_id: UUID) -> list[SubmissionRecord]:
        self._case(farm_id, case_id)
        return self.repository.list_submissions(case_id)

    # ---- delivery ----

    def _deliver(self, event: OutboxEvent) -> Outcome:
        submission = None
        try:
            if event.kind == "evidence.submitted":
                submission = self.repository.get_submission(event.subject_id)
                self.cases.submit_evidence(
                    submission.case_id,
                    EvidenceSubmission(
                        submission_id=submission.submission_id,
                        request_id=submission.request_id,
                        kind=submission.kind,
                        note=submission.note,
                        media_reference=(
                            media_reference(submission.media_id) if submission.media_id else None
                        ),
                        captured_at=submission.captured_at,
                    ),
                )
            elif self.message_consumer is None:
                return "waiting"
            else:
                self.message_consumer(self.repository.get_message(event.subject_id))
        except DeliveryRejected as exc:
            now = self.clock()
            reason = str(exc) or "The investigation refused this evidence."
            self.repository.save_event(
                event.model_copy(
                    update={
                        "status": "rejected",
                        "attempts": event.attempts + 1,
                        "last_error": reason,
                        "delivered_at": now,
                    }
                ),
                submission
                and submission.model_copy(
                    update={
                        "status": "rejected",
                        "rejection_reason": reason,
                        "delivery_attempts": submission.delivery_attempts + 1,
                    }
                ),
            )
            return "rejected"
        except Exception as exc:  # noqa: BLE001 - stays pending; retried by the next sync
            logger.warning("Delivery of %s %s failed: %r", event.kind, event.subject_id, exc)
            error = type(exc).__name__
            self.repository.save_event(
                event.model_copy(update={"attempts": event.attempts + 1, "last_error": error}),
                submission
                and submission.model_copy(
                    update={
                        "delivery_attempts": submission.delivery_attempts + 1,
                        "last_delivery_error": error,
                    }
                ),
            )
            return "failed"
        now = self.clock()
        self.repository.save_event(
            event.model_copy(
                update={
                    "status": "delivered",
                    "attempts": event.attempts + 1,
                    "last_error": None,
                    "delivered_at": now,
                }
            ),
            submission
            and submission.model_copy(
                update={
                    "status": "delivered",
                    "delivered_at": now,
                    "last_delivery_error": None,
                    "delivery_attempts": submission.delivery_attempts + 1,
                }
            ),
        )
        if event.kind in {"evidence.submitted", "message.posted"}:
            # The investigation may have asked for more evidence or recorded a finding.
            self._notify_safely(event.farm_id)
        return "delivered"

    def deliver_pending(
        self, farm_id: UUID | None = None, case_id: UUID | None = None
    ) -> DeliveryResult:
        """Retry every pending outbox event (optionally for one farm). Safe to repeat."""
        result = DeliveryResult()
        for event in self.repository.pending_events(farm_id):
            if case_id is not None and event.case_id != case_id:
                continue
            outcome = self._deliver(event)
            if outcome == "waiting":
                result.waiting += 1
            else:
                getattr(result, outcome).append(event.subject_id)
        return result

    # ---- conversation ----

    @staticmethod
    def _same_message(existing: Message, case_id: UUID, role: str, body: str) -> Message:
        if existing.case_id != case_id or existing.sender_role != role or existing.body != body:
            raise InteractionConflict(
                "This message ID was already used with different content. "
                "Send a new message with a new message ID."
            )
        return existing

    def post_message(self, farm_id: UUID, case_id: UUID, data: MessageCreate) -> Message:
        """Save a farmer message, then hand it to the investigation if it reads messages."""
        existing = self.repository.get_message(data.message_id)
        if existing is not None:
            if existing.farm_id != farm_id:
                raise InteractionConflict("This message ID was already used for another case.")
            result = self._same_message(existing, case_id, "farmer", data.body)
            self.deliver_pending(farm_id, case_id)
            return result
        case = self._case(farm_id, case_id)
        if case.state == "resolved":
            raise InteractionRejected("This case is resolved; its conversation is closed.")
        now = self.clock()
        message = Message(
            message_id=data.message_id,
            farm_id=farm_id,
            palm_id=case.palm_id,
            case_id=case_id,
            sequence=1,  # replaced by the repository inside the write
            sender_role="farmer",
            body=data.body,
            created_at=now,
        )
        event = OutboxEvent(
            event_id=uuid4(),
            kind="message.posted",
            farm_id=farm_id,
            case_id=case_id,
            subject_id=data.message_id,
            created_at=now,
        )
        try:
            saved = self.repository.add_message(message, event=event)
        except Duplicate as exc:
            existing = self.repository.get_message(data.message_id)
            if existing is None:
                raise InteractionConflict(str(exc)) from exc
            return self._same_message(existing, case_id, "farmer", data.body)
        self._deliver(event)
        return saved

    def post_reply(self, case_id: UUID, message_id: UUID, body: str) -> Message:
        """In-process entry point for the investigation to answer the farmer. The reply and
        its notification are saved together; repeating the same reply is a no-op."""
        existing = self.repository.get_message(message_id)
        if existing is not None:
            return self._same_message(existing, case_id, "investigator", body)
        case = self.cases.get(case_id)
        if case is None:
            raise CaseUnavailable(case_id)
        now = self.clock()
        message = Message(
            message_id=message_id,
            farm_id=case.farm_id,
            palm_id=case.palm_id,
            case_id=case_id,
            sequence=1,
            sender_role="investigator",
            body=body,
            created_at=now,
        )
        notification = Notification(
            notification_id=uuid4(),
            kind="investigator_reply",
            title=f"New reply about {_palm_label(case)}",
            body=body,
            destination=_destination(case, message_id=message_id),
            source_key=f"message:{message_id}",
            created_at=now,
        )
        try:
            return self.repository.add_message(message, notification=notification)
        except Duplicate as exc:
            existing = self.repository.get_message(message_id)
            if existing is None:
                raise InteractionConflict(str(exc)) from exc
            return self._same_message(existing, case_id, "investigator", body)

    def list_messages(
        self, farm_id: UUID, case_id: UUID, after: int = 0, limit: int = 200
    ) -> list[Message]:
        self._case(farm_id, case_id)
        return self.repository.list_messages(case_id, after, limit)

    # ---- notifications ----

    def sync_notifications(self, farm_id: UUID) -> int:
        """Create notifications for open evidence requests and recorded findings of the
        farm's unresolved cases. Each source is notified once; returns how many are new."""
        now = self.clock()
        pending: list[Notification] = []
        for case in self.cases.cases_for_farm(farm_id):
            if case.state == "resolved":
                continue
            label = _palm_label(case)
            for request in case.open_requests:
                pending.append(
                    Notification(
                        notification_id=uuid4(),
                        kind="evidence_requested",
                        title=f"Evidence needed for {label}",
                        body=request.instructions,
                        destination=_destination(case, request_id=request.request_id),
                        source_key=f"request:{request.request_id}",
                        created_at=now,
                    )
                )
            for finding in case.findings:
                pending.append(
                    Notification(
                        notification_id=uuid4(),
                        kind="finding_recorded",
                        title=f"Next step for {label}",
                        body=finding.next_action,
                        destination=_destination(case),
                        source_key=f"finding:{case.case_id}:{finding.created_at.isoformat()}",
                        created_at=now,
                    )
                )
        return self.repository.add_notifications(pending)

    def _notify_safely(self, farm_id: UUID) -> None:
        try:
            self.sync_notifications(farm_id)
        except Exception:  # noqa: BLE001 - the next sync creates them
            logger.exception("Notification sync failed for farm %s", farm_id)

    def notifications(
        self, farm_id: UUID, *, unread_only: bool = False, limit: int = 50
    ) -> NotificationList:
        return NotificationList(
            items=self.repository.list_notifications(farm_id, unread_only=unread_only, limit=limit),
            unread_count=self.repository.unread_count(farm_id),
        )

    def mark_read(self, farm_id: UUID, notification_id: UUID) -> Notification:
        notification = self.repository.mark_read(farm_id, notification_id, self.clock())
        if notification is None:
            raise NotificationNotFound(notification_id)
        return notification


def _palm_label(case: InvestigationCase) -> str:
    label = case.current_flag.context.palm_label
    return f"palm {label}" if label else "a palm"


def _destination(case: InvestigationCase, **references) -> NotificationDestination:
    return NotificationDestination(
        farm_id=case.farm_id, palm_id=case.palm_id, case_id=case.case_id, **references
    )
