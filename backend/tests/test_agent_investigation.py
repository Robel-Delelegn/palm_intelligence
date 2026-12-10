"""Bounded tool use and durable, responsive investigation conversations."""

import json
from uuid import uuid4

import httpx
import pytest

from app.core.config import Settings
from app.investigation import configure_investigator
from app.modules.farmer_interaction.schemas.records import MessageCreate
from app.modules.investigation_agent.schemas.records import InvestigatorDecision, RequestSpec
from app.modules.investigation_agent.services.agent_tools import CaseTools
from app.modules.investigation_agent.services.investigator import InvestigatorError
from app.modules.investigation_agent.services.openai_investigator import OpenAIUnavailable
from app.modules.investigation_agent.services.workflow import EvidenceRejected
from tests.test_farmer_interaction import world  # noqa: F401
from tests.test_investigation_workflow import flag, service
from tests.test_openai_investigator import DECISION, completed, setup_case


def tool_call(name, args=None):
    return {
        "status": "completed",
        "output": [
            {
                "type": "function_call",
                "call_id": str(uuid4()),
                "name": name,
                "arguments": json.dumps(args or {}),
            }
        ],
    }


def test_tool_outputs_feed_back_and_only_executed_actions_are_recorded():
    workflow, case, submission, _ = setup_case()
    payloads = []

    def respond(request):
        payload = json.loads(request.content)
        payloads.append(payload)
        if len(payloads) == 1:
            return httpx.Response(200, json=tool_call("read_measurement_history"))
        if len(payloads) == 2:
            output = json.loads(payload["input"][-1]["output"])
            assert len(output["measurements"]) == 1
            assert "latitude" not in output["measurements"][0]
            return httpx.Response(
                200,
                json=tool_call(
                    "inspect_photo",
                    {
                        "submission_id": str(submission.submission_id),
                        "region": "bottom",
                    },
                ),
            )
        assert payload["input"][-1]["output"][0]["type"] == "input_image"
        return httpx.Response(
            200,
            json=completed(
                {
                    **DECISION,
                    "tool_steps": [{"tool": "read_case_history", "summary": "Invented action"}],
                }
            ),
        )

    workflow.investigator.transport = httpx.MockTransport(respond)
    result = workflow.submit_evidence(case.case_id, submission)
    assert not result.evaluation_pending
    assert [s.tool for s in result.agent_runs[-1].steps] == [
        "read_measurement_history",
        "inspect_photo",
    ]
    assert len(payloads) == 3
    assert workflow.submit_evidence(case.case_id, submission) == result
    assert len(payloads) == 3


def test_unknown_tools_and_foreign_photos_cannot_execute():
    case, _ = service().open_from_flag(flag())
    executor = CaseTools(case, {})
    for name, args in [
        ("delete_farm", {}),
        ("read_case_history", {"farm_id": str(uuid4())}),
        ("inspect_photo", {"submission_id": str(uuid4()), "region": "whole"}),
    ]:
        with pytest.raises(ValueError):
            executor.execute(name, args)
    assert executor.steps == []


def test_infinite_tool_loop_is_bounded_and_never_creates_findings():
    workflow, case, _, _ = setup_case()
    calls = []

    def respond(request):
        calls.append(request)
        return httpx.Response(200, json=tool_call("read_case_history"))

    workflow.investigator.transport = httpx.MockTransport(respond)
    with pytest.raises(OpenAIUnavailable):
        workflow.investigator.decide(case)
    assert len(calls) == 5
    assert not workflow.get(case.case_id).findings


class Scripted:
    def __init__(self, decisions):
        self.decisions = iter(decisions)
        self.calls = []

    def decide(self, case):
        self.calls.append(case)
        value = next(self.decisions)
        if isinstance(value, Exception):
            raise value
        return value


def test_explanation_preserves_plan_correction_opens_question_and_answer_updates_finding():
    workflow = service()
    case, _ = workflow.open_from_flag(flag())
    explanation = InvestigatorDecision(
        outcome="reply", summary="The map raised a flag; it cannot identify a disease."
    )
    question = InvestigatorDecision(
        outcome="request_evidence",
        summary="The soil is wet; a dry outlet is not supported.",
        request=RequestSpec(
            accepted_kinds=["observation", "unable_to_provide"],
            instructions="Are only the oldest outer leaves drying, or are new leaves affected too?",
            reason="This distinguishes older leaves from new damage.",
        ),
    )
    recommendation = InvestigatorDecision(
        outcome="recommendation",
        summary="You said only the oldest outer leaves are dry.",
        observations=["You said the new leaves are green."],
        next_action=(
            "Leave the healthy green leaves in place. Check again if new leaves start drying."
        ),
    )
    scripted = Scripted([explanation, question, recommendation])
    workflow.investigator = scripted
    first_id = uuid4()
    first = workflow.receive_message(
        case.case_id, first_id, "Why was this palm flagged?", case.created_at
    )
    assert first == explanation.summary
    after = workflow.get(case.case_id)
    assert after.requests == case.requests and after.state == case.state
    assert not after.findings
    assert (
        workflow.receive_message(
            case.case_id, first_id, "Why was this palm flagged?", case.created_at
        )
        == first
    )
    assert len(scripted.calls) == 1
    workflow.receive_message(
        case.case_id, uuid4(), "I checked watering. The soil is wet.", case.created_at
    )
    assert workflow.get(case.case_id).open_requests[0].instructions == question.request.instructions
    workflow.receive_message(
        case.case_id, uuid4(), "Only old outer leaves. New leaves are green.", case.created_at
    )
    final = workflow.get(case.case_id)
    assert final.state == "recommendation_ready" and not final.open_requests
    assert final.findings[-1].next_action == recommendation.next_action
    assert len(final.findings[-1].message_ids) == 3
    assert len(scripted.calls[-1].conversation) == 3
    assert len(final.agent_runs) == 4  # includes original flag evaluation
    with pytest.raises(EvidenceRejected):
        workflow.receive_message(case.case_id, first_id, "Changed content", case.created_at)


def test_message_delivery_and_reply_survive_failure_without_duplicates(world):  # noqa: F811
    interaction, workflow, _, _, case = world
    configure_investigator(workflow, interaction, Settings("sqlite://", openai_api_key="test"))
    scripted = Scripted(
        [
            InvestigatorError("offline"),
            InvestigatorError("offline"),
            InvestigatorDecision(outcome="reply", summary="The map cannot tell us the cause."),
        ]
    )
    workflow.investigator = scripted
    message = MessageCreate(message_id=uuid4(), body="What does the map tell you?")
    interaction.post_message(case.farm_id, case.case_id, message)
    assert workflow.get(case.case_id).evaluation_pending
    assert len(interaction.list_messages(case.farm_id, case.case_id)) == 1
    interaction.post_message(case.farm_id, case.case_id, message)
    messages = interaction.list_messages(case.farm_id, case.case_id)
    assert [m.sender_role for m in messages] == ["farmer", "investigator"]
    assert messages[-1].body == "The map cannot tell us the cause."
    assert len(workflow.get(case.case_id).conversation) == 1
    # Simulate retry after the case/reply saved but outbox confirmation did not.
    interaction.message_consumer(messages[0])
    assert len(interaction.list_messages(case.farm_id, case.case_id)) == 2
    assert len(scripted.calls) == 3
