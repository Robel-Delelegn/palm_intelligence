"""Shared finite numeric summaries for imagery and index contracts."""

import numpy as np
from numpy.typing import NDArray
from pydantic import BaseModel, ConfigDict


class Statistics(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    median: float
    mean: float
    std: float
    minimum: float
    maximum: float
    count: int


def summarize(values: NDArray) -> Statistics | None:
    finite = values[np.isfinite(values)]
    if not finite.size:
        return None
    return Statistics(
        median=float(np.median(finite)),
        mean=float(np.mean(finite)),
        std=float(np.std(finite)),
        minimum=float(np.min(finite)),
        maximum=float(np.max(finite)),
        count=int(finite.size),
    )
