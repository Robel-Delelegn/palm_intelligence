"""Pure index mathematics. No imagery, database, AI or screening dependency."""

from uuid import UUID

import numpy as np
from numpy.typing import NDArray

from app.core.statistics import summarize
from app.modules.spectral_analysis.schemas.records import IndexResult, IndexValue

FORMULAS = {
    "ndvi": "(NIR − Red) / (NIR + Red)",
    "ndre": "(NIR − Red edge) / (NIR + Red edge)",
    "gndvi": "(NIR − Green) / (NIR + Green)",
    "savi": "(1 + L) × (NIR − Red) / (NIR + Red + L)",
}


def calculate_indices(
    observation_id: UUID,
    reflectance: dict[str, NDArray],
    valid: NDArray,
    *,
    quality_sufficient: bool,
    soil_adjustment_l: float = 0.5,
) -> IndexResult:
    if not np.isfinite(soil_adjustment_l) or not 0 <= soil_adjustment_l <= 1:
        raise ValueError("SAVI L must be between 0 and 1")
    if any(values.shape != valid.shape for values in reflectance.values()):
        raise ValueError("Reflectance and mask arrays must be aligned")
    results = []
    for name, other in (("ndvi", "red"), ("ndre", "red_edge"), ("gndvi", "green"), ("savi", "red")):
        item = IndexValue(name=name, formula=FORMULAS[name])
        if "nir" not in reflectance or other not in reflectance:
            item.unavailable_reason = (
                f"Required band missing: NIR and {other.replace('_', ' ')} needed"
            )
        elif not quality_sufficient:
            item.unavailable_reason = "Insufficient usable crown pixels; value withheld"
        else:
            nir, band = reflectance["nir"], reflectance[other]
            denominator = nir + band + (soil_adjustment_l if name == "savi" else 0)
            mask = valid & np.isfinite(nir) & np.isfinite(band) & (np.abs(denominator) > 1e-12)
            numerator = nir - band
            if name == "savi":
                numerator = numerator * (1 + soil_adjustment_l)
            item.statistics = summarize(numerator[mask] / denominator[mask])
            if item.statistics is None:
                item.unavailable_reason = "No valid pixels with a non-zero denominator"
        results.append(item)
    return IndexResult(
        observation_id=observation_id, soil_adjustment_l=soil_adjustment_l, indices=results
    )
