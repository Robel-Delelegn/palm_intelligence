"""SQL persistence for cases. Revision checks keep concurrent writers from losing updates;
link tables make flag events and evidence submissions map to exactly one case."""

from uuid import UUID

from sqlalchemy import JSON, ForeignKey, Integer, String, select, update
from sqlalchemy.engine import Engine
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.database.connection import Base
from app.modules.investigation_agent.repositories.interface import CaseConflict
from app.modules.investigation_agent.schemas.records import OPEN_STATES, InvestigationCase


class CaseRow(Base):
    __tablename__ = "investigation_cases"
    case_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    farm_id: Mapped[str] = mapped_column(String(36), index=True)
    palm_id: Mapped[str] = mapped_column(String(36), index=True)
    state: Mapped[str] = mapped_column(String(32), index=True)
    revision: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[str] = mapped_column(String(40))
    record: Mapped[dict] = mapped_column(JSON)


class CaseFlagRow(Base):
    __tablename__ = "investigation_case_flags"
    event_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    case_id: Mapped[str] = mapped_column(ForeignKey("investigation_cases.case_id"), index=True)


class CaseSubmissionRow(Base):
    __tablename__ = "investigation_case_submissions"
    submission_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    case_id: Mapped[str] = mapped_column(ForeignKey("investigation_cases.case_id"), index=True)


TABLES = [CaseRow.__table__, CaseFlagRow.__table__, CaseSubmissionRow.__table__]


def _load(row: CaseRow | None) -> InvestigationCase | None:
    return InvestigationCase.model_validate(row.record) if row else None


class SqlCaseRepository:
    def __init__(self, engine: Engine):
        self.engine = engine

    def initialize(self) -> None:
        Base.metadata.create_all(self.engine, tables=TABLES)

    def get(self, case_id: UUID) -> InvestigationCase | None:
        with Session(self.engine) as session:
            return _load(session.get(CaseRow, str(case_id)))

    def case_for_flag(self, event_id: UUID) -> UUID | None:
        with Session(self.engine) as session:
            row = session.get(CaseFlagRow, str(event_id))
            return UUID(row.case_id) if row else None

    def case_for_submission(self, submission_id: UUID) -> UUID | None:
        with Session(self.engine) as session:
            row = session.get(CaseSubmissionRow, str(submission_id))
            return UUID(row.case_id) if row else None

    def open_case_for_palm(self, farm_id: UUID, palm_id: UUID) -> InvestigationCase | None:
        with Session(self.engine) as session:
            row = session.scalars(
                select(CaseRow)
                .where(
                    CaseRow.farm_id == str(farm_id),
                    CaseRow.palm_id == str(palm_id),
                    CaseRow.state.in_(sorted(OPEN_STATES)),
                )
                .order_by(CaseRow.created_at.desc())
                .limit(1)
            ).first()
            return _load(row)

    def list_for_farm(self, farm_id: UUID) -> list[InvestigationCase]:
        with Session(self.engine) as session:
            rows = session.scalars(
                select(CaseRow)
                .where(CaseRow.farm_id == str(farm_id))
                .order_by(CaseRow.created_at.desc())
            )
            return [_load(row) for row in rows]

    def create(self, case: InvestigationCase) -> None:
        try:
            with Session(self.engine) as session, session.begin():
                session.add(
                    CaseRow(
                        case_id=str(case.case_id),
                        farm_id=str(case.farm_id),
                        palm_id=str(case.palm_id),
                        state=case.state,
                        revision=case.revision,
                        created_at=case.created_at.isoformat(),
                        record=case.model_dump(mode="json"),
                    )
                )
                session.flush()
                for event_id in case.flag_event_ids:
                    session.add(CaseFlagRow(event_id=str(event_id), case_id=str(case.case_id)))
        except IntegrityError as exc:
            raise CaseConflict("This flag already has a case.") from exc

    def update(
        self,
        case: InvestigationCase,
        *,
        new_flag_ids: list[UUID] = (),
        new_submission_ids: list[UUID] = (),
    ) -> None:
        try:
            with Session(self.engine) as session, session.begin():
                result = session.execute(
                    update(CaseRow)
                    .where(
                        CaseRow.case_id == str(case.case_id),
                        CaseRow.revision == case.revision - 1,
                    )
                    .values(
                        state=case.state,
                        revision=case.revision,
                        record=case.model_dump(mode="json"),
                    )
                )
                if result.rowcount != 1:
                    raise CaseConflict("The case changed. Reload it and try again.")
                for event_id in new_flag_ids:
                    session.add(CaseFlagRow(event_id=str(event_id), case_id=str(case.case_id)))
                for submission_id in new_submission_ids:
                    session.add(
                        CaseSubmissionRow(
                            submission_id=str(submission_id), case_id=str(case.case_id)
                        )
                    )
        except IntegrityError as exc:
            raise CaseConflict("This flag or submission is already linked to a case.") from exc
