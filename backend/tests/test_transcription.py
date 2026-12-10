"""Voice drafts must not mutate cases or leak provider errors."""

import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock
from uuid import uuid4

import httpx
import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from app.modules.farmer_interaction.api.routes import router
from app.modules.farmer_interaction.services.interaction import CaseUnavailable
from app.modules.farmer_interaction.services.transcription import (
    MAX_AUDIO_BYTES,
    OpenAITranscriber,
    Transcript,
)

AUDIO = b"\x1a\x45\xdf\xa3test-audio"


def test_transcription_multipart_and_trimmed_draft():
    def handle(request):
        assert request.url.path == "/v1/audio/transcriptions"
        assert request.headers["authorization"] == "Bearer test-key"
        content = request.read()
        assert b'filename="recording.webm"' in content
        assert b"audio/webm" in content
        assert b"gpt-transcribe" in content
        assert AUDIO in content
        return httpx.Response(200, json={"text": "  The lower leaves are yellow.  "})

    adapter = OpenAITranscriber("test-key", "gpt-transcribe", transport=httpx.MockTransport(handle))
    result = asyncio.run(adapter.transcribe(AUDIO, "audio/webm"))
    assert result.text == "The lower leaves are yellow."


@pytest.mark.parametrize("status", [400, 401, 403, 422, 429, 500])
def test_provider_errors_do_not_leak_details(status):
    adapter = OpenAITranscriber(
        "secret",
        "gpt-transcribe",
        transport=httpx.MockTransport(
            lambda _: httpx.Response(status, text="secret provider data")
        ),
    )
    with pytest.raises(HTTPException) as exc:
        asyncio.run(adapter.transcribe(AUDIO, "audio/webm"))
    assert exc.value.status_code in (422, 503)
    assert "secret" not in exc.value.detail


@pytest.mark.parametrize(
    "data, kind, status",
    [
        (b"", "audio/webm", 400),
        (b"not audio", "audio/webm", 400),
        (AUDIO, "text/plain", 415),
        (b"x" * (MAX_AUDIO_BYTES + 1), "audio/webm", 413),
    ],
)
def test_invalid_audio_never_contacts_provider(data, kind, status):
    transport = Mock()
    with pytest.raises(HTTPException) as exc:
        asyncio.run(OpenAITranscriber("key", "model", transport=transport).transcribe(data, kind))
    assert exc.value.status_code == status
    transport.assert_not_called()


@pytest.mark.parametrize("result", [{"text": " "}, {"text": None}, {"text": 4}, []])
def test_no_transcript_is_an_actionable_error(result):
    adapter = OpenAITranscriber(
        "key",
        "model",
        transport=httpx.MockTransport(lambda _: httpx.Response(200, json=result)),
    )
    with pytest.raises(HTTPException):
        asyncio.run(adapter.transcribe(AUDIO, "audio/webm"))


def test_missing_key_and_timeout_are_retryable():
    with pytest.raises(HTTPException) as exc:
        asyncio.run(OpenAITranscriber("", "model").transcribe(AUDIO, "audio/webm"))
    assert exc.value.status_code == 503

    def timeout(_):
        raise httpx.ReadTimeout("private details")

    adapter = OpenAITranscriber("key", "model", transport=httpx.MockTransport(timeout))
    with pytest.raises(HTTPException) as exc:
        asyncio.run(adapter.transcribe(AUDIO, "audio/webm"))
    assert exc.value.status_code == 503
    assert "private" not in exc.value.detail


def test_route_checks_scope_closed_case_size_and_keeps_draft_transient():
    farm, case_id = uuid4(), uuid4()
    case = SimpleNamespace(farm_id=farm, state="awaiting_evidence")
    app = FastAPI()
    app.include_router(router)
    app.state.investigation_service = SimpleNamespace(get=Mock(return_value=case))
    app.state.transcriber = SimpleNamespace(
        transcribe=AsyncMock(return_value=Transcript(text="Yellow leaves"))
    )

    @app.exception_handler(CaseUnavailable)
    async def missing(request, exc):
        from fastapi.responses import JSONResponse

        return JSONResponse({"detail": "Case not found"}, status_code=404)

    path = f"/v1/farms/{farm}/cases/{case_id}/transcription"
    with TestClient(app) as client:
        response = client.post(
            path, content=AUDIO, headers={"content-type": "audio/webm;codecs=opus"}
        )
        assert response.status_code == 200
        assert response.json() == {"text": "Yellow leaves"}
        app.state.transcriber.transcribe.assert_awaited_once_with(AUDIO, "audio/webm")
        app.state.transcriber.transcribe.reset_mock()
        assert client.post(path.replace(str(farm), str(uuid4())), content=AUDIO).status_code == 404
        assert (
            client.post(path, content=AUDIO, headers={"content-type": "text/plain"}).status_code
            == 415
        )
        assert (
            client.post(
                path,
                content=AUDIO,
                headers={"content-type": "audio/webm", "content-length": str(MAX_AUDIO_BYTES + 1)},
            ).status_code
            == 413
        )
        case.state = "resolved"
        assert (
            client.post(path, content=AUDIO, headers={"content-type": "audio/webm"}).status_code
            == 409
        )
        app.state.transcriber.transcribe.assert_not_awaited()
    # No submission service exists in this app: the draft route cannot accidentally submit.
