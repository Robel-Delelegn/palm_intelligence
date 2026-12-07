"""Pure deterministic evaluation: gate quality first, then preserve every rule comparison."""

import hashlib
import json
import operator
from datetime import datetime

from app.modules.health_screening.schemas.records import (
    RuleEvidence,
    ScreeningInput,
    ScreeningProfile,
    ScreeningResult,
)

COMPARISONS = {"lt": operator.lt, "lte": operator.le, "gt": operator.gt, "gte": operator.ge}
SYMBOLS = {"lt": "<", "lte": "≤", "gt": ">", "gte": "≥"}
PRIORITY = {"insufficient_data": 0, "no_anomaly": 1, "warning": 2, "high_priority": 3}


def comparison_numbers(value: float, threshold: float) -> tuple[str, str]:
    """Never display unequal boundary values as the same rounded number."""
    for digits in range(3, 13):
        actual, cutoff = f"{value:.{digits}f}", f"{threshold:.{digits}f}"
        if float(cutoff) == threshold and (value == threshold or actual != cutoff):
            return actual, cutoff
    return repr(value), repr(threshold)


def fingerprint(value) -> str:
    return hashlib.sha256(
        json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()
    ).hexdigest()


def evaluate(item: ScreeningInput, profile: ScreeningProfile, now: datetime) -> ScreeningResult:
    reasons = []
    if item.observation_id is None:
        reasons.append("No measurements are saved for this palm.")
    if item.stale:
        reasons.append("The crown has changed since these measurements were calculated.")
    if item.source_kind is not None and item.source_kind != profile.source_kind:
        reasons.append("This rule set does not apply to the measurement source.")
    if not item.quality_usable:
        reasons.extend(item.quality_reasons or ["The observation did not pass its quality checks."])
    if item.valid_pixels < profile.minimum_pixels:
        reasons.append(f"At least {profile.minimum_pixels} usable pixels are required.")
    if item.valid_fraction < profile.minimum_valid_fraction:
        reasons.append(
            f"At least {profile.minimum_valid_fraction:.0%} usable crown coverage is required."
        )
    if profile.validation == "validated" and item.is_synthetic:
        reasons.append("Synthetic observations cannot receive a validated screening result.")
    if profile.source_kind == "multispectral":
        if item.acquired_at is None:
            reasons.append("A verified imagery capture date is required.")
        else:
            age = (now - item.acquired_at).total_seconds() / 86400
            if age < 0 or age > profile.maximum_age_days:
                reasons.append(f"Imagery must be within the last {profile.maximum_age_days} days.")
    for name in sorted({rule.index for rule in profile.rules}):
        if item.indices.get(name) is None:
            reasons.append(f"{name.upper()} has no usable measurement.")
        elif item.index_pixel_counts.get(name, 0) < profile.minimum_pixels:
            reasons.append(f"{name.upper()} has too few usable pixels.")
    result = ScreeningResult(
        palm_id=item.palm_id,
        observation_id=item.observation_id,
        input_fingerprint=fingerprint(item.model_dump(mode="json")),
        status="insufficient_data",
        stale=item.stale,
        summary="More data is needed before screening.",
        next_action=(
            "Review the data checks below, then update measurements or choose a matching rule set."
        ),
        reasons=reasons,
    )
    if reasons:
        return result
    evidence = [
        RuleEvidence(
            **rule.model_dump(),
            value=item.indices[rule.index],
            triggered=COMPARISONS[rule.operator](item.indices[rule.index], rule.threshold),
        )
        for rule in profile.rules
    ]
    triggered = [rule for rule in evidence if rule.triggered]
    status = max((rule.priority for rule in triggered), key=PRIORITY.get, default="no_anomaly")
    top = sorted(triggered, key=lambda rule: -PRIORITY[rule.priority])
    summary = "No configured screening rule was triggered."
    if top:
        rule = top[0]
        actual, cutoff = comparison_numbers(rule.value, rule.threshold)
        summary = (
            f"{rule.index.upper()} {actual} {SYMBOLS[rule.operator]} "
            f"{cutoff} — {rule.priority.replace('_', ' ')} rule triggered."
        )
    actions = {
        "high_priority": "Prioritize this palm for a field inspection and record what you find.",
        "warning": "Check this palm during your next field round and record any visible changes.",
        "no_anomaly": (
            "Continue routine observation. Passing these rules does not confirm palm health."
        ),
    }
    return result.model_copy(
        update={
            "status": status,
            "summary": summary,
            "next_action": actions[status],
            "evidence": evidence,
            "investigation_eligible": status in profile.investigation_statuses,
        }
    )
