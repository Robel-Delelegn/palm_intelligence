"""Screening-owned contracts. No dependency on imagery files or a model provider."""

from datetime import datetime
from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

Status = Literal["no_anomaly", "warning", "high_priority", "insufficient_data"]
IndexName = Literal["ndvi", "ndre", "gndvi", "savi"]
Finite = Annotated[float, Field(allow_inf_nan=False)]


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class ScreeningRule(Contract):
    rule_id: Annotated[str, Field(min_length=1, max_length=80)]
    index: IndexName
    operator: Literal["lt", "lte", "gt", "gte"] = "lt"
    threshold: Annotated[float, Field(ge=-1, le=1)]
    priority: Literal["warning", "high_priority"]


class ScreeningProfile(Contract):
    profile_id: Annotated[str, Field(pattern=r"^[a-z0-9-]{1,80}$")]
    version: Annotated[int, Field(ge=1)]
    name: Annotated[str, Field(min_length=1, max_length=100)]
    source_kind: Literal["rgb_proxy", "multispectral", "synthetic"]
    validation: Literal["experimental", "validated"] = "experimental"
    description: Annotated[str, Field(min_length=1, max_length=2000)]
    minimum_pixels: Annotated[int, Field(ge=3)] = 3
    minimum_valid_fraction: Annotated[float, Field(ge=0.5, le=1)] = 0.5
    maximum_age_days: Annotated[int, Field(ge=1)] = 90
    rules: Annotated[list[ScreeningRule], Field(min_length=1, max_length=20)]
    investigation_statuses: list[Literal["warning", "high_priority"]] = Field(
        default_factory=lambda: ["high_priority"]
    )

    @model_validator(mode="after")
    def check_rules(self) -> Self:
        if len({r.rule_id for r in self.rules}) != len(self.rules):
            raise ValueError("Rule IDs must be unique within a profile")
        if self.validation == "validated" and self.source_kind != "multispectral":
            raise ValueError("RGB and synthetic profiles must remain experimental")
        return self


class ScreeningInput(Contract):
    farm_id: UUID
    palm_id: UUID
    observation_id: UUID | None = None
    acquisition_id: UUID | None = None
    source_kind: str | None = None
    acquired_at: datetime | None = None
    is_synthetic: bool = False
    geometry: tuple[float, float, float | None]
    stale: bool = False
    quality_usable: bool = False
    quality_reasons: list[str] = Field(default_factory=list)
    valid_pixels: int = 0
    valid_fraction: float = 0
    indices: dict[IndexName, Finite | None] = Field(default_factory=dict)
    index_pixel_counts: dict[IndexName, int] = Field(default_factory=dict)
    calculation_version: str | None = None


class RuleEvidence(ScreeningRule):
    value: float
    triggered: bool


class ScreeningResult(Contract):
    palm_id: UUID
    observation_id: UUID | None
    input_fingerprint: str
    status: Status
    stale: bool = False
    summary: str
    next_action: str
    reasons: list[str] = Field(default_factory=list)
    evidence: list[RuleEvidence] = Field(default_factory=list)
    investigation_eligible: bool = False


class FarmScreening(Contract):
    farm_id: UUID
    run_id: UUID | None = None
    evaluated_at: datetime | None = None
    profile: ScreeningProfile | None = None
    profile_fingerprint: str | None = None
    source_kind: str | None = None
    acquired_at: datetime | None = None
    stale: bool = False
    counts: dict[Status, int] = Field(default_factory=dict)
    palms: list[ScreeningResult] = Field(default_factory=list)


class ScreeningRequest(Contract):
    profile_id: str = "rgb-screening"
    profile_version: int = 1


class FlagEvent(Contract):
    event_id: UUID
    type: Literal["palm.flagged"] = "palm.flagged"
    schema_version: Literal["1.0"] = "1.0"
    farm_id: UUID
    palm_id: UUID
    observation_id: UUID
    screening_run_id: UUID
    profile_id: str
    profile_version: int
    profile_fingerprint: str
    experimental: bool
    status: Status
    created_at: datetime
    evidence: list[RuleEvidence]
