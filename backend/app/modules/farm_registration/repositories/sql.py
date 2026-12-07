"""SQL adapter for registration; imports are atomic and never overwrite records."""

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import JSON, ForeignKey, String, UniqueConstraint, delete, select, update
from sqlalchemy.engine import Engine
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.database.connection import Base
from app.modules.farm_registration.repositories.interface import ImportConflict
from app.modules.farm_registration.schemas.records import (
    FarmImport,
    FarmInput,
    FarmRecord,
    ImportResult,
    PalmInput,
    PalmRecord,
)


class FarmRow(Base):
    __tablename__ = "registration_farms"

    farm_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    record: Mapped[dict] = mapped_column(JSON)


class PalmRow(Base):
    __tablename__ = "registration_palms"
    __table_args__ = (UniqueConstraint("farm_id", "label"),)

    palm_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    farm_id: Mapped[str] = mapped_column(ForeignKey(FarmRow.farm_id), index=True)
    label: Mapped[str] = mapped_column(String(160))
    record: Mapped[dict] = mapped_column(JSON)


def initialize_registration(engine: Engine) -> None:
    """Create the initial local schema; schema upgrades will use migrations."""
    Base.metadata.create_all(engine, tables=[FarmRow.__table__, PalmRow.__table__])


class SqlRegistrationRepository:
    def __init__(self, engine: Engine):
        self.engine = engine

    def import_farm(self, data: FarmImport) -> ImportResult:
        try:
            with Session(self.engine) as session, session.begin():
                existing = session.get(FarmRow, str(data.farm.farm_id))
                if existing:
                    self._require_identical(session, existing, data)
                    return ImportResult(
                        farm_id=data.farm.farm_id, palm_count=len(data.palms), outcome="unchanged"
                    )

                now = datetime.now(UTC)
                farm = FarmRecord(**data.farm.model_dump(), registered_at=now)
                session.add(FarmRow(farm_id=str(farm.farm_id), record=farm.model_dump(mode="json")))
                session.flush()
                for item in data.palms:
                    palm = PalmRecord(
                        **item.model_dump(),
                        farm_id=farm.farm_id,
                        is_synthetic=farm.is_synthetic,
                        registered_at=now,
                    )
                    session.add(
                        PalmRow(
                            palm_id=str(palm.palm_id),
                            farm_id=str(farm.farm_id),
                            label=palm.label,
                            record=palm.model_dump(mode="json"),
                        )
                    )
            return ImportResult(
                farm_id=data.farm.farm_id, palm_count=len(data.palms), outcome="created"
            )
        except IntegrityError as exc:
            raise ImportConflict(
                "Farm or palm identity already exists; no records from this import were saved"
            ) from exc

    def update_registration(self, data: FarmImport, *, expected_revision: int) -> None:
        """Replace a reviewed registration atomically, retaining IDs and creation dates."""
        try:
            with Session(self.engine) as session, session.begin():
                row = session.get(FarmRow, str(data.farm.farm_id))
                if row is None:
                    raise ImportConflict("This farm no longer exists. Reload your records.")
                original = dict(row.record)
                saved = FarmRecord.model_validate(original)
                if saved.revision != expected_revision:
                    raise ImportConflict(
                        "This farm changed in another session. Reload before editing."
                    )
                if saved.is_synthetic or data.farm.is_synthetic:
                    raise ImportConflict("Demo records cannot be edited through registration.")
                farm = FarmRecord(
                    **data.farm.model_dump(),
                    registered_at=saved.registered_at,
                    revision=saved.revision + 1,
                )
                # Compare-and-swap also guards concurrent writers after the revision check.
                changed = session.execute(
                    update(FarmRow)
                    .where(FarmRow.farm_id == row.farm_id, FarmRow.record == original)
                    .values(record=farm.model_dump(mode="json"))
                    .execution_options(synchronize_session=False)
                )
                if changed.rowcount != 1:
                    raise ImportConflict(
                        "This farm changed in another session. Reload before editing."
                    )
                previous = {
                    p.palm_id: PalmRecord.model_validate(p.record)
                    for p in session.scalars(select(PalmRow).where(PalmRow.farm_id == row.farm_id))
                }
                session.execute(delete(PalmRow).where(PalmRow.farm_id == row.farm_id))
                now = datetime.now(UTC)
                for item in data.palms:
                    old = previous.get(str(item.palm_id))
                    palm = PalmRecord(
                        **item.model_dump(),
                        farm_id=farm.farm_id,
                        is_synthetic=False,
                        registered_at=old.registered_at if old else now,
                    )
                    session.add(
                        PalmRow(
                            palm_id=str(palm.palm_id),
                            farm_id=row.farm_id,
                            label=palm.label,
                            record=palm.model_dump(mode="json"),
                        )
                    )
        except IntegrityError as exc:
            raise ImportConflict(
                "A palm ID belongs to another farm. No changes were saved."
            ) from exc

    @staticmethod
    def _require_identical(session: Session, existing: FarmRow, data: FarmImport) -> None:
        farm = FarmRecord.model_validate(existing.record)
        farm_values = farm.model_dump(include=set(FarmInput.model_fields))
        rows = session.scalars(select(PalmRow).where(PalmRow.farm_id == existing.farm_id))
        saved_palms = {
            row.palm_id: PalmRecord.model_validate(row.record).model_dump(
                include=set(PalmInput.model_fields)
            )
            for row in rows
        }
        requested_palms = {str(p.palm_id): p.model_dump() for p in data.palms}
        if farm_values != data.farm.model_dump() or saved_palms != requested_palms:
            raise ImportConflict(
                "This farm ID exists with different data; import does not edit existing records"
            )

    def list_farms(self, *, offset: int, limit: int) -> list[FarmRecord]:
        with Session(self.engine) as session:
            rows = session.scalars(
                select(FarmRow).order_by(FarmRow.farm_id).offset(offset).limit(limit)
            )
            return [FarmRecord.model_validate(row.record) for row in rows]

    def get_farm(self, farm_id: UUID) -> FarmRecord | None:
        with Session(self.engine) as session:
            row = session.get(FarmRow, str(farm_id))
            return FarmRecord.model_validate(row.record) if row else None

    def list_palms(self, farm_id: UUID, *, offset: int, limit: int) -> list[PalmRecord]:
        with Session(self.engine) as session:
            rows = session.scalars(
                select(PalmRow)
                .where(PalmRow.farm_id == str(farm_id))
                .order_by(PalmRow.label, PalmRow.palm_id)
                .offset(offset)
                .limit(limit)
            )
            return [PalmRecord.model_validate(row.record) for row in rows]
