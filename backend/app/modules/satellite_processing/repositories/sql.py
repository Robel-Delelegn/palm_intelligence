"""Module-owned acquisition and observation persistence; public records omit local paths."""

from uuid import UUID

from sqlalchemy import JSON, String, select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.database.connection import Base
from app.modules.satellite_processing.schemas.records import AcquisitionRecord, SpectralObservation


class AcquisitionRow(Base):
    __tablename__ = "satellite_acquisitions"
    acquisition_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    record: Mapped[dict] = mapped_column(JSON)
    local_path: Mapped[str]


class RunRow(Base):
    __tablename__ = "satellite_runs"
    run_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    farm_id: Mapped[str] = mapped_column(String(36), index=True)
    acquisition_id: Mapped[str] = mapped_column(String(36))
    processed_at: Mapped[str] = mapped_column(String(40), index=True)
    observations: Mapped[list] = mapped_column(JSON)


class SatelliteRepository:
    def __init__(self, engine: Engine):
        self.engine = engine

    def initialize(self):
        Base.metadata.create_all(self.engine, tables=[AcquisitionRow.__table__, RunRow.__table__])

    def save_acquisition(self, session: Session, record: AcquisitionRecord, path: str):
        if session.get(AcquisitionRow, str(record.acquisition_id)):
            raise ValueError("An acquisition with this ID already exists")
        session.add(
            AcquisitionRow(
                acquisition_id=str(record.acquisition_id),
                record=record.model_dump(mode="json"),
                local_path=path,
            )
        )

    def acquisition(self, acquisition_id: UUID) -> tuple[AcquisitionRecord, str] | None:
        with Session(self.engine) as session:
            row = session.get(AcquisitionRow, str(acquisition_id))
            return (AcquisitionRecord.model_validate(row.record), row.local_path) if row else None

    def acquisitions(self) -> list[AcquisitionRecord]:
        with Session(self.engine) as session:
            rows = session.scalars(select(AcquisitionRow)).all()
            return [AcquisitionRecord.model_validate(row.record) for row in rows]

    def save_run(self, session: Session, observations: list[SpectralObservation]):
        first = observations[0]
        session.add(
            RunRow(
                run_id=str(first.run_id),
                farm_id=str(first.farm_id),
                acquisition_id=str(first.acquisition_id),
                processed_at=first.processed_at.isoformat(),
                observations=[o.model_dump(mode="json") for o in observations],
            )
        )

    def observation(self, farm_id: UUID, observation_id: UUID) -> SpectralObservation | None:
        """One saved observation of this farm, from whichever run produced it."""
        wanted = str(observation_id)
        with Session(self.engine) as session:
            rows = session.scalars(
                select(RunRow)
                .where(RunRow.farm_id == str(farm_id))
                .order_by(RunRow.processed_at.desc())
            )
            for row in rows:
                for item in row.observations:
                    if item.get("observation_id") == wanted:
                        return SpectralObservation.model_validate(item)
        return None

    def latest(self, farm_id: UUID) -> list[SpectralObservation]:
        with Session(self.engine) as session:
            row = session.scalar(
                select(RunRow)
                .where(RunRow.farm_id == str(farm_id))
                .order_by(RunRow.processed_at.desc())
                .limit(1)
            )
            return [SpectralObservation.model_validate(o) for o in row.observations] if row else []
