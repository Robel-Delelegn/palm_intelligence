"""Compose public registration/measurement services with the independent screening module."""

from collections import Counter
from datetime import UTC, datetime
from threading import Lock
from uuid import UUID, uuid4

from sqlalchemy.exc import IntegrityError

from app.modules.health_screening.profiles.defaults import RGB_PROFILE
from app.modules.health_screening.repositories.sql import ScreeningRepository
from app.modules.health_screening.schemas.records import (
    FarmScreening,
    FlagEvent,
    ScreeningInput,
    ScreeningRequest,
)
from app.modules.health_screening.services.evaluation import evaluate, fingerprint


class ScreeningError(Exception):
    pass


class ScreeningService:
    def __init__(self, engine, registration, analysis):
        self.repository = ScreeningRepository(engine)
        self.registration = registration
        self.analysis = analysis
        self.lock = Lock()

    def initialize(self):
        self.repository.initialize()
        self.repository.save_profile(RGB_PROFILE)

    def inputs(self, farm_id: UUID):
        palms = self.registration.list_palms(farm_id, limit=10000)
        analysis = self.analysis.latest(farm_id)
        measurements = {r.palm_id: r for r in analysis.palms}
        source = analysis.acquisition
        inputs = []
        for palm in sorted(palms, key=lambda p: str(p.palm_id)):
            measurement = measurements.get(palm.palm_id)
            observation = measurement.observation if measurement else None
            quality = observation.quality if observation else None
            inputs.append(
                ScreeningInput(
                    farm_id=farm_id,
                    palm_id=palm.palm_id,
                    observation_id=observation.observation_id if observation else None,
                    acquisition_id=source.acquisition_id if source else None,
                    source_kind=source.source_kind if source else None,
                    acquired_at=source.acquired_at if source else None,
                    is_synthetic=palm.is_synthetic or bool(source and source.is_synthetic),
                    geometry=(palm.longitude, palm.latitude, palm.crown_radius_m),
                    stale=measurement.stale if measurement else False,
                    quality_usable=quality.status == "usable" if quality else False,
                    quality_reasons=quality.reasons if quality else [],
                    valid_pixels=quality.valid_pixel_count if quality else 0,
                    valid_fraction=quality.valid_fraction if quality else 0,
                    indices={
                        r.name: r.statistics.median if r.statistics else None
                        for r in measurement.calculation.indices
                    }
                    if measurement
                    else {},
                    index_pixel_counts={
                        r.name: r.statistics.count if r.statistics else 0
                        for r in measurement.calculation.indices
                    }
                    if measurement
                    else {},
                    calculation_version=measurement.calculation.calculation_version
                    if measurement
                    else None,
                )
            )
        return analysis, inputs

    def latest(self, farm_id: UUID) -> FarmScreening:
        _, inputs = self.inputs(farm_id)
        saved = self.repository.latest(farm_id)
        if saved is None:
            return FarmScreening(farm_id=farm_id)
        now = datetime.now(UTC)
        previous = {p.palm_id: p for p in saved.palms}
        results = []
        for item in inputs:
            old = previous.get(item.palm_id)
            current = evaluate(item, saved.profile, now)
            # Changes to measurements, geometry, quality or age invalidate saved priorities.
            if (
                old is None
                or old.input_fingerprint != current.input_fingerprint
                or old.status != current.status
            ):
                current = current.model_copy(
                    update={
                        "status": "insufficient_data",
                        "stale": True,
                        "evidence": [],
                        "investigation_eligible": False,
                        "summary": "This palm needs a fresh screening.",
                        "next_action": (
                            "Update measurements if the crown changed, then run screening again."
                        ),
                        "reasons": [
                            "The palm or its measurements changed after the saved screening."
                        ]
                        + current.reasons,
                    }
                )
                results.append(current)
            else:
                results.append(old)
        return saved.model_copy(
            update={
                "palms": results,
                "counts": dict(Counter(p.status for p in results)),
                "stale": any(p.stale for p in results)
                or set(previous) != {i.palm_id for i in inputs},
            }
        )

    def run(self, farm_id: UUID, request: ScreeningRequest) -> FarmScreening:
        with self.lock:
            analysis, inputs = self.inputs(farm_id)
            if not inputs:
                raise ScreeningError("Mark and save at least one palm before screening.")
            profile = self.repository.profile(request.profile_id, request.profile_version)
            if profile is None:
                raise ScreeningError("This rule set has not been imported.")
            now = datetime.now(UTC)
            results = [evaluate(item, profile, now) for item in inputs]
            profile_hash = fingerprint(profile.model_dump(mode="json"))
            # Include evaluation results so time-based quality expiry creates a new run.
            key = fingerprint(
                {
                    "profile": profile_hash,
                    "farm_id": str(farm_id),
                    "results": [r.model_dump(mode="json") for r in results],
                }
            )
            run = FarmScreening(
                farm_id=farm_id,
                run_id=uuid4(),
                evaluated_at=now,
                profile=profile,
                profile_fingerprint=profile_hash,
                source_kind=analysis.acquisition.source_kind if analysis.acquisition else None,
                acquired_at=analysis.acquisition.acquired_at if analysis.acquisition else None,
                stale=any(r.stale for r in results),
                counts=dict(Counter(r.status for r in results)),
                palms=results,
            )
            events = {}
            for result in results:
                if result.investigation_eligible:
                    event_key = fingerprint(
                        [
                            str(farm_id),
                            str(result.palm_id),
                            str(result.observation_id),
                            profile_hash,
                        ]
                    )
                    events[event_key] = FlagEvent(
                        event_id=uuid4(),
                        farm_id=farm_id,
                        palm_id=result.palm_id,
                        observation_id=result.observation_id,
                        screening_run_id=run.run_id,
                        profile_id=profile.profile_id,
                        profile_version=profile.version,
                        profile_fingerprint=profile_hash,
                        experimental=profile.validation != "validated",
                        status=result.status,
                        created_at=now,
                        evidence=result.evidence,
                    )
            try:
                return self.repository.save(key, run, events)
            except IntegrityError:
                # A concurrent process may have inserted the same run/events first.
                return self.repository.save(key, run, events)
