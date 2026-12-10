"""Investigator boundary and explicit offline test double.

The application uses OpenAIInvestigator; FakeInvestigator is for tests/offline demos only.
"""

from typing import Protocol

from app.modules.investigation_agent.schemas.records import (
    InvestigationCase,
    InvestigatorDecision,
    RequestSpec,
)


class InvestigatorError(Exception):
    """The investigator could not produce a decision (provider outage, invalid output...)."""


class Investigator(Protocol):
    def decide(self, case: InvestigationCase) -> InvestigatorDecision: ...


CROWN_PHOTO = RequestSpec(
    accepted_kinds=["photo", "observation", "unable_to_provide"],
    instructions=(
        "Take one clear daylight photo of the whole crown of this palm from a few metres away, "
        "and add a short note: are fronds yellowing, drying or drooping, is there frass, "
        "oozing or holes on the trunk, and when was the palm last irrigated?"
    ),
    reason=(
        "Screening flagged this palm from imagery. A current photo and field notes are needed "
        "before any cause can be suggested."
    ),
)

PHOTO_FOLLOW_UP = RequestSpec(
    accepted_kinds=["photo", "unable_to_provide"],
    instructions=(
        "Thank you for the note. Please also add a clear daylight photo of the whole crown, "
        "so the fronds can be compared with the screening result."
    ),
    reason="A written observation alone cannot be compared with the imagery flag.",
)


class FakeInvestigator:
    """Deterministic stand-in that exercises every workflow branch without AI credentials.

    It never inspects photo content and never claims a diagnosis."""

    def decide(self, case: InvestigationCase) -> InvestigatorDecision:
        kinds = {e.kind for e in case.evidence}
        flag = case.current_flag  # always reason from one flag's profile and measurement
        limitations = [
            "Screening uses an experimental profile; its thresholds are not agronomic."
            if flag.experimental
            else "Screening thresholds come from a validated profile but remain indicative."
        ]
        if flag.context.missing:
            limitations.append("Missing context: " + ", ".join(flag.context.missing) + ".")
        if flag.context.measurement_stale:
            limitations.append("The palm was moved or resized after this measurement.")

        if "unable_to_provide" in kinds:
            return InvestigatorDecision(
                outcome="inconclusive",
                summary="The farmer cannot provide the requested evidence.",
                observations=[e.note for e in case.evidence if e.note][-3:],
                limitations=limitations,
                next_action=(
                    "When you can see this palm, describe which leaves have changed and when "
                    "you first noticed it. A written observation can help without a photo."
                ),
            )
        if "photo" in kinds:
            notes = [e.note for e in case.evidence if e.note]
            return InvestigatorDecision(
                outcome="recommendation",
                summary="Crown photo received; recording a provisional next action.",
                observations=[
                    f"{sum(e.kind == 'photo' for e in case.evidence)} crown photo(s) received.",
                    *notes[-3:],
                ],
                hypotheses=[
                    "Possible water or heat stress (unconfirmed).",
                    "Possible pest damage such as red palm weevil (unconfirmed).",
                ],
                limitations=[
                    *limitations,
                    "The placeholder investigator does not analyse photo content.",
                ],
                next_action=(
                    "Walk to the palm, check the trunk base and crown for weevil signs, check "
                    "irrigation, then re-screen after the next imagery update."
                ),
            )
        if "observation" in kinds:
            return InvestigatorDecision(
                outcome="request_evidence",
                summary="Observation received; a crown photo is still needed.",
                request=PHOTO_FOLLOW_UP,
            )
        return InvestigatorDecision(
            outcome="request_evidence",
            summary="Requesting a crown photo and field observation.",
            request=CROWN_PHOTO,
        )
