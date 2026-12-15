"""Application orchestration across registration, imagery and index modules.

Module owners expose their own services/repositories. Only this composition layer
coordinates their transaction; no module reaches into another module's SQL tables.
"""

import shutil
from datetime import datetime
from pathlib import Path
from threading import Lock
from typing import Annotated, Literal
from uuid import UUID, uuid4

import rasterio
from pydantic import Field, model_validator
from sqlalchemy.orm import Session

from app.modules.farm_registration.schemas.records import Contract
from app.modules.satellite_processing.adapters.geotiff import (
    ImageryError,
    checksum,
    inspect_acquisition,
)
from app.modules.satellite_processing.adapters.rgb_map import build_rgb_acquisition
from app.modules.satellite_processing.repositories.sql import SatelliteRepository
from app.modules.satellite_processing.schemas.records import (
    AcquisitionManifest,
    AcquisitionRecord,
    CrownGeometry,
    SpectralObservation,
)
from app.modules.satellite_processing.services.extraction import extract_crown
from app.modules.spectral_analysis.repositories.sql import IndexRepository
from app.modules.spectral_analysis.schemas.records import IndexResult
from app.modules.spectral_analysis.services.indices import calculate_indices


class AnalysisRequest(Contract):
    source: Literal["rgb_preview", "acquisition"] = "rgb_preview"
    acquisition_id: UUID | None = None
    soil_adjustment_l: Annotated[float, Field(ge=0, le=1, allow_inf_nan=False)] = 0.5

    @model_validator(mode="after")
    def check_source(self):
        if (self.source == "acquisition") != (self.acquisition_id is not None):
            raise ValueError("An acquisition ID is required only for the acquisition source")
        return self


class PalmAnalysis(Contract):
    palm_id: UUID
    stale: bool
    observation: SpectralObservation
    calculation: IndexResult


class FarmAnalysis(Contract):
    farm_id: UUID
    run_id: UUID | None = None
    processed_at: datetime | None = None
    acquisition: AcquisitionRecord | None = None
    palms: list[PalmAnalysis] = Field(default_factory=list)


class AnalysisBusy(Exception):
    pass


class AnalysisService:
    def __init__(self, engine, registration, storage: Path):
        self.engine = engine
        self.registration = registration
        self.storage = storage
        self.satellite = SatelliteRepository(engine)
        self.indices = IndexRepository(engine)
        # Local MVP: bound raster/network work to one run per server process.
        self.lock = Lock()

    def initialize(self):
        self.satellite.initialize()
        self.indices.initialize()

    def import_acquisition(self, manifest: AcquisitionManifest, base: Path) -> AcquisitionRecord:
        record, path = inspect_acquisition(manifest, base)
        with Session(self.engine) as session, session.begin():
            self.satellite.save_acquisition(session, record, str(path))
        return record

    def latest(self, farm_id: UUID) -> FarmAnalysis:
        current = {p.palm_id: p for p in self.registration.list_palms(farm_id, limit=10000)}
        observations = self.satellite.latest(farm_id)
        if not observations:
            return FarmAnalysis(farm_id=farm_id)
        acquisition = self.satellite.acquisition(observations[0].acquisition_id)
        calculations = self.indices.for_observations([str(o.observation_id) for o in observations])
        results = []
        for o in observations:
            palm = current.get(o.palm_id)
            if palm is None:
                continue
            geometry = CrownGeometry(
                longitude=palm.longitude, latitude=palm.latitude, radius_m=palm.crown_radius_m
            )
            results.append(
                PalmAnalysis(
                    palm_id=palm.palm_id,
                    stale=geometry != o.geometry,
                    observation=o,
                    calculation=calculations[str(o.observation_id)],
                )
            )
        return FarmAnalysis(
            farm_id=farm_id,
            run_id=observations[0].run_id,
            processed_at=observations[0].processed_at,
            acquisition=acquisition[0] if acquisition else None,
            palms=results,
        )

    def observation(self, farm_id: UUID, observation_id: UUID) -> PalmAnalysis | None:
        """The saved measurement for one observation, even if newer runs exist.

        `stale` compares it with the palm's current geometry. Returns None when the
        observation is unknown for this farm or its palm is no longer registered."""
        observation = self.satellite.observation(farm_id, observation_id)
        if observation is None:
            return None
        palm = next(
            (
                p
                for p in self.registration.list_palms(farm_id, limit=10000)
                if p.palm_id == observation.palm_id
            ),
            None,
        )
        if palm is None:
            return None
        calculation = self.indices.for_observations([str(observation_id)]).get(str(observation_id))
        if calculation is None:
            return None
        geometry = CrownGeometry(
            longitude=palm.longitude, latitude=palm.latitude, radius_m=palm.crown_radius_m
        )
        return PalmAnalysis(
            palm_id=palm.palm_id,
            stale=geometry != observation.geometry,
            observation=observation,
            calculation=calculation,
        )

    def acquisition(self, acquisition_id: UUID):
        found = self.satellite.acquisition(acquisition_id)
        return found[0] if found else None

    def verified_source(self, acquisition_id: UUID) -> tuple[AcquisitionRecord, Path]:
        saved = self.satellite.acquisition(acquisition_id)
        if saved is None:
            raise ImageryError("This acquisition has not been imported")
        acquisition, path = saved
        source_path = Path(path)
        if not source_path.is_file() or checksum(source_path) != acquisition.source_sha256:
            raise ImageryError(
                "The source file has changed or is missing; import a new acquisition"
            )
        return acquisition, source_path

    def process(self, farm_id: UUID, request: AnalysisRequest) -> FarmAnalysis:
        palms = self.registration.list_palms(farm_id, limit=10000)
        if not palms:
            raise ImageryError("Mark and save at least one palm before calculating measurements")
        if len(palms) > 2000:
            raise ImageryError("Local analysis supports up to 2,000 palms per run")
        if not self.lock.acquire(blocking=False):
            raise AnalysisBusy("An analysis is already running. Please try again when it finishes.")
        run_id = uuid4()
        staging, output = self.storage / f".{run_id}.tmp", self.storage / str(run_id)
        committed = False
        try:
            staging.mkdir(parents=True)
            if request.source == "rgb_preview":
                manifest = build_rgb_acquisition(palms, staging)
                acquisition, source_path = inspect_acquisition(manifest, staging)
            else:
                acquisition, source_path = self.verified_source(request.acquisition_id)
            observations, results = [], []
            with rasterio.open(source_path) as source:
                for palm in palms:
                    pixels = extract_crown(source, acquisition, palm, run_id, staging)
                    observations.append(pixels.observation)
                    results.append(
                        calculate_indices(
                            pixels.observation.observation_id,
                            pixels.values,
                            pixels.valid,
                            quality_sufficient=pixels.observation.quality.status == "usable",
                            soil_adjustment_l=request.soil_adjustment_l,
                        )
                    )
            staging.rename(output)
            with Session(self.engine) as session, session.begin():
                if request.source == "rgb_preview":
                    self.satellite.save_acquisition(
                        session, acquisition, str((output / source_path.name).resolve())
                    )
                self.satellite.save_run(session, observations)
                self.indices.save(session, results)
            committed = True
            return self.latest(farm_id)
        finally:
            if not committed:
                shutil.rmtree(staging, ignore_errors=True)
                shutil.rmtree(output, ignore_errors=True)
            self.lock.release()
