"""RGB-only workflow rules, deliberately separate from agricultural thresholds."""

from app.modules.health_screening.schemas.records import ScreeningProfile, ScreeningRule

RGB_PROFILE = ScreeningProfile(
    profile_id="rgb-screening",
    version=1,
    name="RGB screening",
    source_kind="rgb_proxy",
    description=(
        "Experimental rules for testing the inspection workflow with RGB-derived indices. "
        "These cutoffs are demonstration settings, not validated agricultural thresholds. "
        "Flags indicate rule matches, not a disease diagnosis. Imagery capture date is unknown."
    ),
    rules=[
        ScreeningRule(
            rule_id="ndvi-priority", index="ndvi", threshold=-0.55, priority="high_priority"
        ),
        ScreeningRule(
            rule_id="ndre-priority", index="ndre", threshold=-0.45, priority="high_priority"
        ),
        ScreeningRule(rule_id="ndvi-watch", index="ndvi", threshold=-0.48, priority="warning"),
        ScreeningRule(rule_id="ndre-watch", index="ndre", threshold=-0.36, priority="warning"),
    ],
)
