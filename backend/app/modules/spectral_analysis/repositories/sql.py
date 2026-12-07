"""Module-owned calculated indices, committed with the observation transaction."""

from sqlalchemy import JSON, String, select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.database.connection import Base
from app.modules.spectral_analysis.schemas.records import IndexResult


class IndexRow(Base):
    __tablename__ = "spectral_indices"
    observation_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    record: Mapped[dict] = mapped_column(JSON)


class IndexRepository:
    def __init__(self, engine: Engine):
        self.engine = engine

    def initialize(self):
        Base.metadata.create_all(self.engine, tables=[IndexRow.__table__])

    def save(self, session: Session, results: list[IndexResult]):
        session.add_all(
            [
                IndexRow(observation_id=str(r.observation_id), record=r.model_dump(mode="json"))
                for r in results
            ]
        )

    def for_observations(self, ids: list[str]) -> dict[str, IndexResult]:
        with Session(self.engine) as session:
            rows = session.scalars(select(IndexRow).where(IndexRow.observation_id.in_(ids))).all()
            return {r.observation_id: IndexResult.model_validate(r.record) for r in rows}
