"""SQL persistence for farmer interaction. Tables are owned by this module (`interaction_*`).

Each record is stored whole as JSON next to the columns used for lookup and uniqueness.
Records and the outbox events that announce them are written in one transaction, so a
saved submission or message is never missing its delivery, and vice versa.
"""

from datetime import datetime
from uuid import UUID

from sqlalchemy import JSON, Integer, String, UniqueConstraint, func, select, update
from sqlalchemy.engine import Engine
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.database.connection import Base
from app.modules.farmer_interaction.schemas.records import (
    MediaRecord,
    Message,
    Notification,
    OutboxEvent,
    SubmissionRecord,
)

MAX_SEQUENCE_ATTEMPTS = 5


class Duplicate(Exception):
    """A record with this identity already exists; the caller decides if it is a retry."""


class MediaRow(Base):
    __tablename__ = "interaction_media"
    __table_args__ = (UniqueConstraint("request_id", "sha256"),)
    media_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    farm_id: Mapped[str] = mapped_column(String(36), index=True)
    case_id: Mapped[str] = mapped_column(String(36), index=True)
    request_id: Mapped[str] = mapped_column(String(36))
    sha256: Mapped[str] = mapped_column(String(64))
    storage_key: Mapped[str] = mapped_column(String(120), unique=True)
    record: Mapped[dict] = mapped_column(JSON)


class SubmissionRow(Base):
    __tablename__ = "interaction_submissions"
    submission_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    farm_id: Mapped[str] = mapped_column(String(36), index=True)
    case_id: Mapped[str] = mapped_column(String(36), index=True)
    submitted_at: Mapped[str] = mapped_column(String(40))
    record: Mapped[dict] = mapped_column(JSON)


class MessageRow(Base):
    __tablename__ = "interaction_messages"
    __table_args__ = (UniqueConstraint("case_id", "sequence"),)
    message_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    farm_id: Mapped[str] = mapped_column(String(36), index=True)
    case_id: Mapped[str] = mapped_column(String(36), index=True)
    sequence: Mapped[int] = mapped_column(Integer)
    record: Mapped[dict] = mapped_column(JSON)


class NotificationRow(Base):
    __tablename__ = "interaction_notifications"
    notification_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    farm_id: Mapped[str] = mapped_column(String(36), index=True)
    source_key: Mapped[str] = mapped_column(String(200), unique=True)
    created_at: Mapped[str] = mapped_column(String(40), index=True)
    read_at: Mapped[str | None] = mapped_column(String(40), nullable=True)
    record: Mapped[dict] = mapped_column(JSON)


class OutboxRow(Base):
    __tablename__ = "interaction_outbox"
    __table_args__ = (UniqueConstraint("kind", "subject_id"),)
    event_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    kind: Mapped[str] = mapped_column(String(40))
    subject_id: Mapped[str] = mapped_column(String(36))
    farm_id: Mapped[str] = mapped_column(String(36), index=True)
    status: Mapped[str] = mapped_column(String(16), index=True)
    created_at: Mapped[str] = mapped_column(String(40))
    record: Mapped[dict] = mapped_column(JSON)


TABLES = [
    MediaRow.__table__,
    SubmissionRow.__table__,
    MessageRow.__table__,
    NotificationRow.__table__,
    OutboxRow.__table__,
]


def _json(model) -> dict:
    return model.model_dump(mode="json")


class SqlInteractionRepository:
    def __init__(self, engine: Engine):
        self.engine = engine

    def initialize(self) -> None:
        Base.metadata.create_all(self.engine, tables=TABLES)

    # ---- media ----

    def add_media(self, media: MediaRecord, storage_key: str) -> None:
        try:
            with Session(self.engine) as session, session.begin():
                session.add(
                    MediaRow(
                        media_id=str(media.media_id),
                        farm_id=str(media.farm_id),
                        case_id=str(media.case_id),
                        request_id=str(media.request_id),
                        sha256=media.sha256,
                        storage_key=storage_key,
                        record=_json(media),
                    )
                )
        except IntegrityError as exc:
            raise Duplicate("This photo was already uploaded for the request.") from exc

    def get_media(self, media_id: UUID) -> tuple[MediaRecord, str] | None:
        with Session(self.engine) as session:
            row = session.get(MediaRow, str(media_id))
            return (MediaRecord.model_validate(row.record), row.storage_key) if row else None

    def media_by_content(self, request_id: UUID, sha256: str) -> MediaRecord | None:
        with Session(self.engine) as session:
            row = session.scalars(
                select(MediaRow).where(
                    MediaRow.request_id == str(request_id), MediaRow.sha256 == sha256
                )
            ).first()
            return MediaRecord.model_validate(row.record) if row else None

    def storage_keys(self) -> set[str]:
        with Session(self.engine) as session:
            return set(session.scalars(select(MediaRow.storage_key)))

    # ---- submissions ----

    def add_submission(self, submission: SubmissionRecord, event: OutboxEvent) -> None:
        try:
            with Session(self.engine) as session, session.begin():
                session.add(
                    SubmissionRow(
                        submission_id=str(submission.submission_id),
                        farm_id=str(submission.farm_id),
                        case_id=str(submission.case_id),
                        submitted_at=submission.submitted_at.isoformat(),
                        record=_json(submission),
                    )
                )
                session.add(self._event_row(event))
        except IntegrityError as exc:
            raise Duplicate("This submission ID was already used.") from exc

    def get_submission(self, submission_id: UUID) -> SubmissionRecord | None:
        with Session(self.engine) as session:
            row = session.get(SubmissionRow, str(submission_id))
            return SubmissionRecord.model_validate(row.record) if row else None

    def list_submissions(self, case_id: UUID) -> list[SubmissionRecord]:
        with Session(self.engine) as session:
            rows = session.scalars(
                select(SubmissionRow)
                .where(SubmissionRow.case_id == str(case_id))
                .order_by(SubmissionRow.submitted_at, SubmissionRow.submission_id)
            )
            return [SubmissionRecord.model_validate(row.record) for row in rows]

    # ---- outbox ----

    @staticmethod
    def _event_row(event: OutboxEvent) -> OutboxRow:
        return OutboxRow(
            event_id=str(event.event_id),
            kind=event.kind,
            subject_id=str(event.subject_id),
            farm_id=str(event.farm_id),
            status=event.status,
            created_at=event.created_at.isoformat(),
            record=_json(event),
        )

    def event_for(self, kind: str, subject_id: UUID) -> OutboxEvent | None:
        with Session(self.engine) as session:
            row = session.scalars(
                select(OutboxRow).where(
                    OutboxRow.kind == kind, OutboxRow.subject_id == str(subject_id)
                )
            ).first()
            return OutboxEvent.model_validate(row.record) if row else None

    def pending_events(self, farm_id: UUID | None = None) -> list[OutboxEvent]:
        with Session(self.engine) as session:
            query = select(OutboxRow).where(OutboxRow.status == "pending")
            if farm_id is not None:
                query = query.where(OutboxRow.farm_id == str(farm_id))
            rows = session.scalars(query.order_by(OutboxRow.created_at, OutboxRow.event_id))
            return [OutboxEvent.model_validate(row.record) for row in rows]

    def save_event(self, event: OutboxEvent, submission: SubmissionRecord | None = None) -> bool:
        """Store an event's new delivery state (and its submission's) if it is still pending.
        Returns False when another writer already finished it."""
        with Session(self.engine) as session, session.begin():
            result = session.execute(
                update(OutboxRow)
                .where(OutboxRow.event_id == str(event.event_id), OutboxRow.status == "pending")
                .values(status=event.status, record=_json(event))
            )
            if result.rowcount != 1:
                return False
            if submission is not None:
                session.execute(
                    update(SubmissionRow)
                    .where(SubmissionRow.submission_id == str(submission.submission_id))
                    .values(record=_json(submission))
                )
            return True

    # ---- messages ----

    def add_message(
        self,
        message: Message,
        *,
        event: OutboxEvent | None = None,
        notification: Notification | None = None,
    ) -> Message:
        """Assign the next per-case sequence and save the message with its event and
        notification in one transaction. Raises Duplicate if the message ID exists."""
        for _ in range(MAX_SEQUENCE_ATTEMPTS):
            try:
                with Session(self.engine) as session, session.begin():
                    if session.get(MessageRow, str(message.message_id)) is not None:
                        raise Duplicate("This message ID was already used.")
                    last = session.scalar(
                        select(func.max(MessageRow.sequence)).where(
                            MessageRow.case_id == str(message.case_id)
                        )
                    )
                    saved = message.model_copy(update={"sequence": (last or 0) + 1})
                    session.add(
                        MessageRow(
                            message_id=str(saved.message_id),
                            farm_id=str(saved.farm_id),
                            case_id=str(saved.case_id),
                            sequence=saved.sequence,
                            record=_json(saved),
                        )
                    )
                    if event is not None:
                        session.add(self._event_row(event))
                    if notification is not None:
                        session.add(self._notification_row(notification))
                return saved
            except IntegrityError as exc:
                if self.get_message(message.message_id) is not None:
                    raise Duplicate("This message ID was already used.") from exc
                # Another writer took this sequence number; try the next one.
        raise Duplicate("The conversation is busy. Try again.")

    def get_message(self, message_id: UUID) -> Message | None:
        with Session(self.engine) as session:
            row = session.get(MessageRow, str(message_id))
            return Message.model_validate(row.record) if row else None

    def list_messages(self, case_id: UUID, after: int = 0, limit: int = 200) -> list[Message]:
        with Session(self.engine) as session:
            rows = session.scalars(
                select(MessageRow)
                .where(MessageRow.case_id == str(case_id), MessageRow.sequence > after)
                .order_by(MessageRow.sequence)
                .limit(limit)
            )
            return [Message.model_validate(row.record) for row in rows]

    # ---- notifications ----

    @staticmethod
    def _notification_row(notification: Notification) -> NotificationRow:
        return NotificationRow(
            notification_id=str(notification.notification_id),
            farm_id=str(notification.destination.farm_id),
            source_key=notification.source_key,
            created_at=notification.created_at.isoformat(),
            read_at=None,
            record=_json(notification),
        )

    def add_notifications(self, notifications: list[Notification]) -> int:
        """Save the notifications whose source is new; returns how many were created."""
        created = 0
        for notification in notifications:
            try:
                with Session(self.engine) as session, session.begin():
                    exists = session.scalar(
                        select(NotificationRow.notification_id).where(
                            NotificationRow.source_key == notification.source_key
                        )
                    )
                    if exists is not None:
                        continue
                    session.add(self._notification_row(notification))
            except IntegrityError:
                continue  # a concurrent sync saved the same source first
            created += 1
        return created

    def list_notifications(
        self, farm_id: UUID, *, unread_only: bool = False, limit: int = 50
    ) -> list[Notification]:
        with Session(self.engine) as session:
            query = select(NotificationRow).where(NotificationRow.farm_id == str(farm_id))
            if unread_only:
                query = query.where(NotificationRow.read_at.is_(None))
            rows = session.scalars(
                query.order_by(
                    NotificationRow.created_at.desc(), NotificationRow.notification_id
                ).limit(limit)
            )
            return [Notification.model_validate(row.record) for row in rows]

    def unread_count(self, farm_id: UUID) -> int:
        with Session(self.engine) as session:
            return session.scalar(
                select(func.count()).where(
                    NotificationRow.farm_id == str(farm_id), NotificationRow.read_at.is_(None)
                )
            )

    def mark_read(self, farm_id: UUID, notification_id: UUID, now: datetime) -> Notification | None:
        """Idempotent: the first read time is kept."""
        with Session(self.engine) as session, session.begin():
            row = session.get(NotificationRow, str(notification_id))
            if row is None or row.farm_id != str(farm_id):
                return None
            notification = Notification.model_validate(row.record)
            if notification.read_at is None:
                notification = notification.model_copy(update={"read_at": now})
                row.read_at = now.isoformat()
                row.record = _json(notification)
            return notification
