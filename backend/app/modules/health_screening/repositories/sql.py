"""Immutable profiles/runs and transactional, deduplicated investigation outbox."""

from sqlalchemy import JSON, String, select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.database.connection import Base
from app.modules.health_screening.schemas.records import FarmScreening, FlagEvent, ScreeningProfile


class ProfileRow(Base):
    __tablename__ = "screening_profiles"
    key: Mapped[str] = mapped_column(String(100), primary_key=True)
    record: Mapped[dict] = mapped_column(JSON)


class ScreeningRunRow(Base):
    __tablename__ = "screening_runs"
    fingerprint: Mapped[str] = mapped_column(String(64), primary_key=True)
    record: Mapped[dict] = mapped_column(JSON)


class ScreeningHeadRow(Base):
    __tablename__ = "screening_heads"
    farm_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    fingerprint: Mapped[str] = mapped_column(String(64))


class FlagEventRow(Base):
    __tablename__ = "screening_outbox"
    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    record: Mapped[dict] = mapped_column(JSON)


class ScreeningRepository:
    def __init__(self, engine: Engine):
        self.engine = engine

    def initialize(self):
        Base.metadata.create_all(
            self.engine,
            tables=[
                model.__table__
                for model in (ProfileRow, ScreeningRunRow, ScreeningHeadRow, FlagEventRow)
            ],
        )

    def save_profile(self, profile: ScreeningProfile):
        key = f"{profile.profile_id}:{profile.version}"
        with Session(self.engine) as session, session.begin():
            existing = session.get(ProfileRow, key)
            document = profile.model_dump(mode="json")
            if existing and existing.record != document:
                raise ValueError(
                    "This profile version already exists. Increment its version to change rules."
                )
            if not existing:
                session.add(ProfileRow(key=key, record=document))

    def profile(self, profile_id: str, version: int) -> ScreeningProfile | None:
        with Session(self.engine) as session:
            row = session.get(ProfileRow, f"{profile_id}:{version}")
            return ScreeningProfile.model_validate(row.record) if row else None

    def latest(self, farm_id) -> FarmScreening | None:
        with Session(self.engine) as session:
            head = session.get(ScreeningHeadRow, str(farm_id))
            row = session.get(ScreeningRunRow, head.fingerprint) if head else None
            return FarmScreening.model_validate(row.record) if row else None

    def save(self, key: str, run: FarmScreening, events: dict[str, FlagEvent]) -> FarmScreening:
        with Session(self.engine) as session, session.begin():
            existing = session.get(ScreeningRunRow, key)
            if existing:
                run = FarmScreening.model_validate(existing.record)
            else:
                session.add(ScreeningRunRow(fingerprint=key, record=run.model_dump(mode="json")))
                for event_key, event in events.items():
                    if not session.get(FlagEventRow, event_key):
                        session.add(
                            FlagEventRow(key=event_key, record=event.model_dump(mode="json"))
                        )
            session.merge(ScreeningHeadRow(farm_id=str(run.farm_id), fingerprint=key))
        return run

    def events(self) -> list[FlagEvent]:
        with Session(self.engine) as session:
            return [
                FlagEvent.model_validate(r.record) for r in session.scalars(select(FlagEventRow))
            ]
