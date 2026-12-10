"""Farmer interaction API. Loopback use only until authentication and farm access exist.

All routes are farm-scoped so a future farm-access check can guard them in one place.
Photos are sent as the raw request body (Content-Type image/jpeg, image/png or image/webp),
then referenced by `media_id` in a JSON submission. Splitting the two keeps large uploads
out of the submission retry, and needs no multipart parser.
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query, Request, Response
from starlette.concurrency import run_in_threadpool

from app.modules.farmer_interaction.schemas.records import (
    MediaRecord,
    Message,
    MessageCreate,
    Notification,
    NotificationList,
    SubmissionCreate,
    SubmissionRecord,
)
from app.modules.farmer_interaction.services.interaction import CaseUnavailable
from app.modules.farmer_interaction.services.photos import PhotoTooLarge
from app.modules.farmer_interaction.services.transcription import (
    AUDIO_TYPES,
    MAX_AUDIO_BYTES,
    Transcript,
)

router = APIRouter(prefix="/v1/farms/{farm_id}", tags=["Farmer interaction"])

PHOTO_BODY = {
    "requestBody": {
        "required": True,
        "content": {
            kind: {"schema": {"type": "string", "format": "binary"}}
            for kind in ("image/jpeg", "image/png", "image/webp")
        },
    }
}


def _service(request: Request):
    return request.app.state.interaction_service


@router.post(
    "/cases/{case_id}/requests/{request_id}/photos",
    response_model=MediaRecord,
    status_code=201,
    openapi_extra=PHOTO_BODY,
    responses={200: {"model": MediaRecord, "description": "Same photo already saved"}},
)
async def upload_photo(
    farm_id: UUID, case_id: UUID, request_id: UUID, request: Request, response: Response
):
    """Save a photo for an open request. Re-sending the same bytes returns the saved
    record (200). The photo becomes evidence only once it is submitted."""
    service = _service(request)
    limit = service.limits.max_bytes
    too_large = PhotoTooLarge(f"Photos can be at most {limit // (1024 * 1024)} MB.")
    declared = request.headers.get("content-length", "")
    if declared.isdigit() and int(declared) > limit:
        raise too_large
    chunks, size = [], 0
    async for chunk in request.stream():
        size += len(chunk)
        if size > limit:
            raise too_large
        chunks.append(chunk)
    media, created = await run_in_threadpool(
        service.upload_photo, farm_id, case_id, request_id, b"".join(chunks)
    )
    if not created:
        response.status_code = 200
    return media


@router.get(
    "/media/{media_id}",
    response_class=Response,
    responses={200: {"content": {"image/*": {"schema": {"type": "string", "format": "binary"}}}}},
)
def read_photo(farm_id: UUID, media_id: UUID, request: Request):
    media, data = _service(request).read_photo(farm_id, media_id)
    return Response(
        content=data,
        media_type=media.content_type,
        headers={
            "Cache-Control": "private, max-age=31536000, immutable",
            "X-Content-Type-Options": "nosniff",
            "Content-Disposition": "inline",
        },
    )


@router.post("/cases/{case_id}/submissions", response_model=SubmissionRecord)
def submit_evidence(farm_id: UUID, case_id: UUID, data: SubmissionCreate, request: Request):
    """Save evidence and hand it to the investigation. Retrying with the same
    `submission_id` and content returns the saved record without a duplicate."""
    return _service(request).submit(farm_id, case_id, data)


@router.get("/cases/{case_id}/submissions", response_model=list[SubmissionRecord])
def list_submissions(farm_id: UUID, case_id: UUID, request: Request):
    return _service(request).list_submissions(farm_id, case_id)


@router.get("/cases/{case_id}/messages", response_model=list[Message])
def list_messages(
    farm_id: UUID,
    case_id: UUID,
    request: Request,
    after: Annotated[int, Query(ge=0, description="Only messages after this sequence")] = 0,
    limit: Annotated[int, Query(ge=1, le=500)] = 200,
):
    return _service(request).list_messages(farm_id, case_id, after, limit)


@router.post("/cases/{case_id}/messages", response_model=Message)
def post_message(farm_id: UUID, case_id: UUID, data: MessageCreate, request: Request):
    """Save a farmer message. Retrying with the same `message_id` and body is safe."""
    return _service(request).post_message(farm_id, case_id, data)


@router.get("/notifications", response_model=NotificationList)
def list_notifications(
    farm_id: UUID,
    request: Request,
    unread_only: bool = False,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
):
    request.app.state.registration_service.get_farm(farm_id)
    return _service(request).notifications(farm_id, unread_only=unread_only, limit=limit)


@router.post("/notifications/{notification_id}/read", response_model=Notification)
def mark_notification_read(farm_id: UUID, notification_id: UUID, request: Request):
    """Idempotent: the first read time is kept."""
    return _service(request).mark_read(farm_id, notification_id)


@router.post(
    "/cases/{case_id}/transcription",
    response_model=Transcript,
    openapi_extra={
        "requestBody": {
            "required": True,
            "content": {
                kind: {"schema": {"type": "string", "format": "binary"}} for kind in AUDIO_TYPES
            },
        }
    },
)
async def transcribe_voice(farm_id: UUID, case_id: UUID, request: Request):
    """Turn a recording into an editable draft. Does not submit evidence or save audio."""
    case = await run_in_threadpool(request.app.state.investigation_service.get, case_id)
    if case is None or case.farm_id != farm_id:
        raise CaseUnavailable(case_id)
    if case.state == "resolved":
        raise HTTPException(409, "This case is resolved and no longer accepts responses.")
    content_type = request.headers.get("content-type", "").split(";")[0].strip()
    if content_type not in AUDIO_TYPES:
        raise HTTPException(415, "Use a WebM, Ogg, MP4 or WAV recording.")
    declared = request.headers.get("content-length", "")
    if declared.isdigit() and int(declared) > MAX_AUDIO_BYTES:
        raise HTTPException(413, "Recordings can be at most 8 MB.")
    chunks, size = [], 0
    async for chunk in request.stream():
        size += len(chunk)
        if size > MAX_AUDIO_BYTES:
            raise HTTPException(413, "Recordings can be at most 8 MB.")
        chunks.append(chunk)
    return await request.app.state.transcriber.transcribe(b"".join(chunks), content_type)
