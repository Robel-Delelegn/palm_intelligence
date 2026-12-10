"""Transient voice-to-text drafts. Audio is never added to the evidence store."""

import httpx
from fastapi import HTTPException
from pydantic import BaseModel

MAX_AUDIO_BYTES = 8 * 1024 * 1024
AUDIO_TYPES = {"audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "mp4", "audio/wav": "wav"}


class Transcript(BaseModel):
    text: str


def validate_audio(data: bytes, content_type: str) -> None:
    if content_type not in AUDIO_TYPES:
        raise HTTPException(415, "Use a WebM, Ogg, MP4 or WAV recording.")
    if len(data) > MAX_AUDIO_BYTES:
        raise HTTPException(413, "Recordings can be at most 8 MB.")
    signatures = {
        "audio/webm": data.startswith(b"\x1a\x45\xdf\xa3"),
        "audio/ogg": data.startswith(b"OggS"),
        "audio/mp4": len(data) >= 12 and data[4:8] == b"ftyp",
        "audio/wav": data.startswith(b"RIFF") and data[8:12] == b"WAVE",
    }
    if not data or not signatures[content_type]:
        raise HTTPException(400, "This recording could not be read. Please record it again.")


class OpenAITranscriber:
    def __init__(self, api_key: str, model: str, *, transport=None):
        self.api_key = api_key
        self.model = model
        self.transport = transport

    async def transcribe(self, data: bytes, content_type: str) -> Transcript:
        validate_audio(data, content_type)
        if not self.api_key:
            raise HTTPException(503, "Voice transcription needs an OpenAI API key on the server.")
        try:
            async with httpx.AsyncClient(timeout=40, transport=self.transport) as client:
                response = await client.post(
                    "https://api.openai.com/v1/audio/transcriptions",
                    headers={"Authorization": f"Bearer {self.api_key}"},
                    data={"model": self.model, "response_format": "json"},
                    files={"file": (f"recording.{AUDIO_TYPES[content_type]}", data, content_type)},
                )
                response.raise_for_status()
                result = response.json().get("text")
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code in (400, 422):
                raise HTTPException(
                    422, "The recording could not be transcribed. Try again."
                ) from None
            raise HTTPException(
                503, "Voice transcription is unavailable. Try again shortly."
            ) from None
        except (httpx.RequestError, ValueError, AttributeError):
            raise HTTPException(
                503, "Voice transcription could not finish. Please retry."
            ) from None
        if not isinstance(result, str) or not result.strip():
            raise HTTPException(422, "No speech was detected. Please try speaking again.")
        return Transcript(text=result.strip())
