"""Public persistence boundary for registration; consumers use the service."""

from typing import Protocol
from uuid import UUID

from app.modules.farm_registration.schemas.records import (
    FarmImport,
    FarmRecord,
    ImportResult,
    PalmRecord,
)


class ImportConflict(Exception):
    """An existing identity would be overwritten by this import."""


class RegistrationRepository(Protocol):
    def import_farm(self, data: FarmImport) -> ImportResult: ...

    def update_registration(self, data: FarmImport, *, expected_revision: int) -> None: ...

    def list_farms(self, *, offset: int, limit: int) -> list[FarmRecord]: ...

    def get_farm(self, farm_id: UUID) -> FarmRecord | None: ...

    def list_palms(self, farm_id: UUID, *, offset: int, limit: int) -> list[PalmRecord]: ...
