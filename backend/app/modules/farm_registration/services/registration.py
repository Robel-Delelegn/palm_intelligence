"""Public farm registration operations, independent of the SQL adapter."""

from uuid import UUID

from app.modules.farm_registration.repositories.interface import RegistrationRepository
from app.modules.farm_registration.schemas.records import (
    FarmFeature,
    FarmImport,
    FarmMap,
    FarmRecord,
    ImportResult,
    PalmFeature,
    PalmRecord,
    PointGeometry,
)


class FarmNotFound(Exception):
    pass


class RegistrationService:
    def __init__(self, repository: RegistrationRepository):
        self.repository = repository

    def import_farm(self, data: FarmImport) -> ImportResult:
        return self.repository.import_farm(data)

    def update_registration(self, data: FarmImport, *, expected_revision: int) -> FarmRecord:
        self.get_farm(data.farm.farm_id)
        self.repository.update_registration(data, expected_revision=expected_revision)
        return self.get_farm(data.farm.farm_id)

    def list_farms(self, *, offset: int = 0, limit: int = 100) -> list[FarmRecord]:
        return self.repository.list_farms(offset=offset, limit=limit)

    def get_farm(self, farm_id: UUID) -> FarmRecord:
        farm = self.repository.get_farm(farm_id)
        if farm is None:
            raise FarmNotFound(str(farm_id))
        return farm

    def list_palms(self, farm_id: UUID, *, offset: int = 0, limit: int = 100) -> list[PalmRecord]:
        self.get_farm(farm_id)
        return self.repository.list_palms(farm_id, offset=offset, limit=limit)

    def get_map(self, farm_id: UUID) -> FarmMap:
        farm = self.get_farm(farm_id)
        palms = self.repository.list_palms(farm_id, offset=0, limit=10000)
        return FarmMap(
            features=[
                FarmFeature(id=farm.farm_id, geometry=farm.boundary, properties=farm),
                *[
                    PalmFeature(
                        id=p.palm_id,
                        geometry=PointGeometry(coordinates=(p.longitude, p.latitude)),
                        properties=p,
                    )
                    for p in palms
                ],
            ]
        )
