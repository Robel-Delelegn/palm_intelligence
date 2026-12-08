"""Farmer-interaction contracts: saved photos, evidence submissions, case conversations and
in-app notifications. No dependency on HTTP, SQL or storage.

Module 6 owns the bytes, message history and notification delivery. Module 5 owns cases,
request definitions and conclusions: a saved submission only proposes evidence, and the
investigation decides whether it satisfies its request.
"""

from datetime import datetime
from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

EvidenceKind = Literal["photo", "observation", "unable_to_provide"]
PhotoType = Literal["image/jpeg", "image/png", "image/webp"]
Note = Annotated[str | None, Field(max_length=2000)]
Body = Annotated[str, Field(min_length=1, max_length=2000)]

# The reference Module 5 stores for a photo. It names the saved media, never a file path.
MEDIA_REFERENCE_PREFIX = "media:"


def media_reference(media_id: UUID) -> str:
    return f"{MEDIA_REFERENCE_PREFIX}{media_id}"


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


# ---- photos ----


class MediaRecord(Contract):
    """A validated photo saved for one open request of one case."""

    media_id: UUID
    farm_id: UUID
    palm_id: UUID
    case_id: UUID
    request_id: UUID
    content_type: PhotoType
    size_bytes: Annotated[int, Field(gt=0)]
    width: Annotated[int, Field(gt=0)]
    height: Annotated[int, Field(gt=0)]
    sha256: Annotated[str, Field(pattern=r"^[0-9a-f]{64}$")]
    uploaded_at: datetime


# ---- evidence submissions ----


class SubmissionCreate(Contract):
    """What the farmer app sends. `submission_id` is chosen by the app and reused on retry."""

    submission_id: UUID
    request_id: UUID
    kind: EvidenceKind
    media_id: UUID | None = None
    note: Note = None
    captured_at: datetime | None = None

    @model_validator(mode="after")
    def check_kind(self) -> Self:
        if self.kind == "photo" and self.media_id is None:
            raise ValueError("A photo submission needs the media_id of an uploaded photo.")
        if self.kind != "photo" and self.media_id is not None:
            raise ValueError("Only photo submissions carry a media_id.")
        if self.kind != "photo" and not (self.note and self.note.strip()):
            raise ValueError("Observations and 'unable to provide' answers need a note.")
        if self.captured_at is not None and self.captured_at.tzinfo is None:
            raise ValueError("captured_at needs a time zone, for example 2026-12-07T08:00:00Z.")
        return self


SubmissionStatus = Literal["pending_delivery", "delivered", "rejected"]


class SubmissionRecord(SubmissionCreate):
    """Saved evidence. `delivered` means the investigation accepted it, not that the request
    is satisfied; `rejected` is final and carries the investigation's reason."""

    farm_id: UUID
    palm_id: UUID
    case_id: UUID
    media: MediaRecord | None = None
    status: SubmissionStatus
    submitted_at: datetime
    delivered_at: datetime | None = None
    delivery_attempts: int = 0
    last_delivery_error: str | None = None
    rejection_reason: str | None = None


# ---- conversation ----

SenderRole = Literal["farmer", "investigator"]


class MessageCreate(Contract):
    """A farmer message. `message_id` is chosen by the app and reused on retry."""

    message_id: UUID
    body: Body


class Message(Contract):
    message_id: UUID
    farm_id: UUID
    palm_id: UUID
    case_id: UUID
    # Assigned by the server, per case, starting at 1. Defines display order.
    sequence: Annotated[int, Field(ge=1)]
    # Assigned by the server from the route or caller, never taken from the request body.
    sender_role: SenderRole
    body: Body
    created_at: datetime


# ---- notifications ----

NotificationKind = Literal["evidence_requested", "finding_recorded", "investigator_reply"]


class NotificationDestination(Contract):
    """Where the app should take the farmer when the notification is opened."""

    farm_id: UUID
    palm_id: UUID
    case_id: UUID
    request_id: UUID | None = None
    message_id: UUID | None = None


class Notification(Contract):
    notification_id: UUID
    # No user accounts exist yet; the farm's farmer is the recipient.
    recipient: Literal["farmer"] = "farmer"
    kind: NotificationKind
    title: Body
    body: Body
    destination: NotificationDestination
    # Identifies the source event; one notification per source, however often it is synced.
    source_key: Annotated[str, Field(min_length=1, max_length=200)]
    created_at: datetime
    read_at: datetime | None = None


class NotificationList(Contract):
    items: list[Notification]
    unread_count: int


# ---- delivery to the investigation ----

OutboxKind = Literal["evidence.submitted", "message.posted"]


class OutboxEvent(Contract):
    """Saved in the same transaction as the record it announces, delivered after commit."""

    event_id: UUID
    kind: OutboxKind
    farm_id: UUID
    case_id: UUID
    subject_id: UUID  # submission_id or message_id
    status: Literal["pending", "delivered", "rejected"] = "pending"
    attempts: int = 0
    last_error: str | None = None
    created_at: datetime
    delivered_at: datetime | None = None


class DeliveryResult(Contract):
    delivered: list[UUID] = Field(default_factory=list)
    rejected: list[UUID] = Field(default_factory=list)
    failed: list[UUID] = Field(default_factory=list)
    # Events with no consumer yet (farmer messages until Module 5 reads them).
    waiting: int = 0
    notifications_created: int = 0
