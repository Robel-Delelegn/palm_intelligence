"""Exercise real vision payloads and workflow persistence without calling a paid API."""

import base64
import json
from io import BytesIO
from types import SimpleNamespace
from uuid import uuid4

import httpx
import pytest
from PIL import Image

from app.core.config import Settings
from app.investigation import configure_investigator
from app.modules.farmer_interaction.schemas.records import media_reference
from app.modules.investigation_agent.services.openai_investigator import (
    OpenAIInvestigator,
    OpenAIKeyMissing,
    OpenAIUnavailable,
    decision_schema,
)
from tests.test_investigation_workflow import flag, photo, service

DECISION = {
    "outcome": "recommendation",
    "summary": "The visible lower fronds appear yellow.",
    "request": None,
    "observations": ["Yellow lower fronds in the supplied photo."],
    "hypotheses": ["Possible water stress (unconfirmed)."],
    "limitations": ["RGB indices are not infrared; a photo cannot confirm the cause."],
    "next_action": "Check the irrigation outlet and record whether water reaches this palm.",
}


def completed(decision=None):
    return {
        "status": "completed",
        "output": [
            {
                "type": "message",
                "content": [{"type": "output_text", "text": json.dumps(decision or DECISION)}],
            }
        ],
    }


def jpeg():
    buffer = BytesIO()
    picture = Image.new("RGB", (3000, 2400), (50, 100, 30))
    exif = Image.Exif()
    exif[270] = "private metadata"
    picture.save(buffer, format="JPEG", exif=exif)
    return buffer.getvalue()


def setup_case():
    workflow = service()
    case, _ = workflow.open_from_flag(flag())
    media_id = uuid4()
    submission = photo(case.requests[0].request_id, media_reference=media_reference(media_id))
    record = SimpleNamespace(case_id=case.case_id, request_id=submission.request_id)
    interaction = SimpleNamespace(read_photo=lambda farm_id, photo_id: (record, jpeg()))
    configure_investigator(
        workflow,
        interaction,
        Settings("sqlite://", openai_api_key="test-key", openai_model="test-vision-model"),
    )
    return workflow, case, submission, record


def test_photo_bytes_context_and_validated_finding_are_connected():
    workflow, case, submission, _ = setup_case()
    requests = []

    def respond(request):
        requests.append(request)
        return httpx.Response(200, json=completed())

    workflow.investigator.transport = httpx.MockTransport(respond)
    result = workflow.submit_evidence(case.case_id, submission)
    assert result.state == "recommendation_ready"
    assert result.findings[-1].next_action == DECISION["next_action"]
    assert result.findings[-1].confirmed is False
    assert result.findings[-1].flag_event_id == case.current_flag.event_id
    payload = json.loads(requests[0].content)
    assert str(requests[0].url) == "https://api.openai.com/v1/responses"
    assert payload["model"] == "test-vision-model"
    assert payload["store"] is False
    assert payload["text"]["format"]["strict"] is True
    content = payload["input"][0]["content"]
    context = json.loads(content[0]["text"])
    assert context["current_flag"]["context"]["indices"] == {"ndvi": -0.6}
    assert "latitude" not in context["current_flag"]["context"]
    assert context["evidence"][0]["note"] == submission.note
    image = next(part for part in content if part["type"] == "input_image")
    with Image.open(BytesIO(base64.b64decode(image["image_url"].split(",")[1]))) as decoded:
        assert max(decoded.size) == 2048
        assert not decoded.getexif()
    workflow.submit_evidence(case.case_id, submission)
    assert len(requests) == 1  # an identical retry cannot bill or create a finding again


def test_missing_key_keeps_evidence_then_resume_uses_provider():
    workflow, case, submission, _ = setup_case()
    workflow.investigator.api_key = ""
    result = workflow.submit_evidence(case.case_id, submission)
    assert result.evaluation_pending
    assert result.last_failure == "OpenAIKeyMissing"
    assert len(result.evidence) == 1 and not result.findings
    workflow.investigator.api_key = "test-key"
    workflow.investigator.transport = httpx.MockTransport(
        lambda request: httpx.Response(200, json=completed())
    )
    result = workflow.resume(case.case_id)
    assert result.state == "recommendation_ready"
    assert not result.evaluation_pending


def test_text_follow_up_then_answer_can_lead_to_advice_without_a_photo():
    workflow, case, submission, _ = setup_case()
    workflow.investigator.model = "gpt-6-luna"
    submission.kind = "observation"
    submission.media_reference = None
    submission.note = "Some leaves are drying."
    follow_up = {
        **DECISION,
        "outcome": "request_evidence",
        "summary": "You said some leaves are drying. One detail would help.",
        "observations": ["You said some leaves are drying."],
        "next_action": None,
        "request": {
            "accepted_kinds": ["observation", "unable_to_provide"],
            "instructions": "Is water reaching this palm when you water the farm?",
            "reason": "A blocked outlet can leave this palm dry.",
        },
    }
    payloads = []

    def respond(request):
        payloads.append(json.loads(request.content))
        return httpx.Response(200, json=completed(follow_up))

    workflow.investigator.transport = httpx.MockTransport(respond)
    result = workflow.submit_evidence(case.case_id, submission)
    assert not result.evaluation_pending and not result.findings
    assert result.state == "awaiting_farmer"
    content = payloads[0]["input"][0]["content"]
    assert json.loads(content[0]["text"])["supplied_photo_count"] == 0
    assert not any(part["type"] == "input_image" for part in content)
    assert payloads[0]["reasoning"] == {"effort": "none"}
    reply = submission.model_copy(
        update={
            "submission_id": uuid4(),
            "request_id": result.open_requests[0].request_id,
            "note": "No, the outlet is blocked and the soil is dry.",
        }
    )
    advice = {
        **DECISION,
        "observations": ["You said the outlet is blocked and the soil is dry."],
        "next_action": "Clear the outlet and check that water reaches this palm.",
    }
    workflow.investigator.transport = httpx.MockTransport(
        lambda request: httpx.Response(200, json=completed(advice))
    )
    result = workflow.submit_evidence(case.case_id, reply)
    assert result.state == "recommendation_ready"
    assert len(result.requests) == 2
    assert result.findings[-1].next_action == advice["next_action"]


def test_repeated_question_is_not_sent_to_the_farmer_again():
    workflow, case, submission, _ = setup_case()
    repeated = {
        **DECISION,
        "outcome": "request_evidence",
        "next_action": None,
        "request": {
            "accepted_kinds": ["observation", "unable_to_provide"],
            "instructions": case.requests[0].instructions,
            "reason": "More details needed.",
        },
    }
    workflow.investigator.transport = httpx.MockTransport(
        lambda request: httpx.Response(200, json=completed(repeated))
    )
    result = workflow.submit_evidence(case.case_id, submission)
    assert result.evaluation_pending
    assert len(result.requests) == 1


@pytest.mark.parametrize(
    "response",
    [
        {"status": "incomplete", "output": []},
        {
            "status": "completed",
            "output": [
                {"type": "message", "content": [{"type": "refusal", "refusal": "Cannot assess"}]}
            ],
        },
        completed({**DECISION, "next_action": None}),
        completed({**DECISION, "next_action": ":["}),
        completed({**DECISION, "outcome": "request_evidence"}),
    ],
)
def test_invalid_or_refused_outputs_do_not_become_findings(response):
    workflow, case, submission, _ = setup_case()
    workflow.investigator.transport = httpx.MockTransport(
        lambda request: httpx.Response(200, json=response)
    )
    result = workflow.submit_evidence(case.case_id, submission)
    assert result.evaluation_pending and not result.findings
    assert result.last_failure == "OpenAIUnavailable"


def test_provider_outage_and_timeout_are_sanitized():
    workflow, case, _, _ = setup_case()
    for status in (401, 429, 500):
        workflow.investigator.transport = httpx.MockTransport(
            lambda request, status=status: httpx.Response(status, text="private provider error")
        )
        with pytest.raises(OpenAIUnavailable, match="Retry later") as error:
            workflow.investigator.decide(case)
        assert "private" not in str(error.value)

    def timeout(request):
        raise httpx.ReadTimeout("private request", request=request)

    workflow.investigator.transport = httpx.MockTransport(timeout)
    with pytest.raises(OpenAIUnavailable):
        workflow.investigator.decide(case)


def test_model_can_request_a_specific_follow_up():
    workflow, case, submission, _ = setup_case()
    decision = {
        **DECISION,
        "outcome": "request_evidence",
        "next_action": None,
        "request": {
            "accepted_kinds": ["photo", "unable_to_provide"],
            "instructions": "Photograph the damaged trunk base in daylight.",
            "reason": "The crown photo does not show the reported trunk damage.",
        },
    }
    workflow.investigator.transport = httpx.MockTransport(
        lambda request: httpx.Response(200, json=completed(decision))
    )
    result = workflow.submit_evidence(case.case_id, submission)
    assert result.state == "awaiting_farmer"
    assert result.open_requests[0].instructions == decision["request"]["instructions"]


@pytest.mark.parametrize("foreign", ["case_id", "request_id"])
def test_photo_from_another_case_or_request_is_never_sent(foreign):
    workflow, case, submission, record = setup_case()
    setattr(record, foreign, uuid4())
    calls = []
    workflow.investigator.transport = httpx.MockTransport(lambda request: calls.append(request))
    result = workflow.submit_evidence(case.case_id, submission)
    assert result.evaluation_pending and not calls


def test_external_media_url_is_not_fetched():
    workflow, case, submission, _ = setup_case()
    submission.media_reference = "https://example.com/private.jpg"
    result = workflow.submit_evidence(case.case_id, submission)
    assert result.evaluation_pending and not result.findings


def test_schema_and_provider_configuration():
    schema = decision_schema()
    assert set(schema["required"]) == set(schema["properties"])
    assert schema["additionalProperties"] is False
    workflow = service()
    configure_investigator(workflow, None, Settings("sqlite://"))
    assert isinstance(workflow.investigator, OpenAIInvestigator)
    case, _ = service().open_from_flag(flag())
    with pytest.raises(OpenAIKeyMissing):
        workflow.investigator.decide(case)
    with pytest.raises(ValueError, match="PALM_INVESTIGATOR"):
        configure_investigator(workflow, None, Settings("sqlite://", investigator_provider="bad"))
    assert "secret-value" not in repr(Settings("sqlite://", openai_api_key="secret-value"))


def test_model_cannot_create_a_specialist_handoff():
    assert "specialist" not in decision_schema()["properties"]["outcome"]["enum"]
    workflow, case, submission, _ = setup_case()
    workflow.investigator.transport = httpx.MockTransport(
        lambda request: httpx.Response(200, json=completed({**DECISION, "outcome": "specialist"}))
    )
    result = workflow.submit_evidence(case.case_id, submission)
    assert result.evaluation_pending
    assert result.last_failure == "OpenAIUnavailable"
    assert not result.findings
    assert len(result.evidence) == 1
