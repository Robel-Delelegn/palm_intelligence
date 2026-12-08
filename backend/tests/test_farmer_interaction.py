"""Module 6: photo evidence, case conversation and notifications.

Service tests use the real investigation workflow (in memory) behind the same gateway the
app uses, a temporary SQL database and in-memory byte storage. The HTTP test at the end runs
a real screening flag through registration, analysis, screening, investigation and Module 6.
"""

from datetime import UTC, datetime, timedelta
from io import BytesIO
from uuid import uuid4

import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.analysis import AnalysisService
from app.core.config import Settings
from app.database.connection import build_engine
from app.interaction import InvestigationGateway, build_interaction_service
from app.investigation import build_investigation_service
from app.main import create_app
from app.modules.farm_registration.schemas.records import FarmImport
from app.modules.farmer_interaction.adapters.storage import (
    LocalMediaStorage,
    MediaMissing,
    MemoryMediaStorage,
)
from app.modules.farmer_interaction.repositories.sql import SqlInteractionRepository
from app.modules.farmer_interaction.schemas.records import MessageCreate, SubmissionCreate
from app.modules.farmer_interaction.services.interaction import (
    CaseUnavailable,
    DeliveryRejected,
    InteractionConflict,
    InteractionRejected,
    InteractionService,
    MediaNotFound,
    NotificationNotFound,
)
from app.modules.farmer_interaction.services.photos import (
    PhotoInvalid,
    PhotoLimits,
    PhotoTooLarge,
    inspect_photo,
)
from app.modules.investigation_agent.repositories.interface import (
    CaseConflict,
    MemoryCaseRepository,
)
from app.modules.investigation_agent.schemas.records import EvidenceSubmission
from app.modules.investigation_agent.services.investigator import FakeInvestigator
from app.modules.investigation_agent.services.workflow import (
    MAX_WRITE_ATTEMPTS,
    InvestigationService,
)
from app.screening import ScreeningService
from tests.test_investigation_workflow import flag


def photo(fmt="JPEG", size=(128, 96), color=(40, 120, 60)) -> bytes:
    buffer = BytesIO()
    Image.new("RGB", size, color).save(buffer, format=fmt)
    return buffer.getvalue()


# ---- photo validation and storage ----


def test_photo_validation_reads_the_bytes_not_the_name():
    limits = PhotoLimits()
    assert inspect_photo(photo("JPEG"), limits).content_type == "image/jpeg"
    assert inspect_photo(photo("PNG"), limits).content_type == "image/png"
    info = inspect_photo(photo("WEBP", (200, 100)), limits)
    assert (info.content_type, info.width, info.height) == ("image/webp", 200, 100)
    with pytest.raises(PhotoInvalid, match="readable"):
        inspect_photo(b"not an image, despite crown.jpg", limits)
    with pytest.raises(PhotoInvalid, match="readable"):
        inspect_photo(photo("JPEG")[:200], limits)  # truncated upload
    with pytest.raises(PhotoInvalid, match="JPEG, PNG or WebP"):
        inspect_photo(photo("GIF"), limits)
    with pytest.raises(PhotoInvalid, match="too small"):
        inspect_photo(photo("PNG", (20, 400)), limits)
    with pytest.raises(PhotoInvalid, match="empty"):
        inspect_photo(b"", limits)
    with pytest.raises(PhotoTooLarge):
        inspect_photo(photo("PNG"), PhotoLimits(max_bytes=100))
    with pytest.raises(PhotoTooLarge, match="pixels"):
        inspect_photo(photo("PNG", (300, 300)), PhotoLimits(max_pixels=1000))


def test_local_storage_is_atomic_and_rejects_foreign_keys(tmp_path):
    storage = LocalMediaStorage(tmp_path / "media")
    key = f"{uuid4()}/{uuid4()}.jpg"
    storage.put(key, b"bytes")
    assert storage.get(key) == b"bytes"
    assert storage.keys() == [key]
    assert not list((tmp_path / "media").glob("*/.upload-*"))
    storage.delete(key)
    with pytest.raises(MediaMissing):
        storage.get(key)
    with pytest.raises(ValueError):
        storage.put("../../etc/passwd", b"x")


# ---- service fixtures ----


class Gateway(InvestigationGateway):
    """The app's gateway, with a switch to simulate an unavailable investigation."""

    def __init__(self, investigations):
        super().__init__(investigations)
        self.failures = 0
        self.refuse = False

    def submit_evidence(self, case_id, submission):
        if self.failures:
            self.failures -= 1
            raise RuntimeError("investigation unavailable")
        if self.refuse:
            raise DeliveryRejected("Refused for the test.")
        super().submit_evidence(case_id, submission)


@pytest.fixture
def world(database_url):
    engine = build_engine(database_url)
    investigations = InvestigationService(MemoryCaseRepository(), FakeInvestigator())
    gateway = Gateway(investigations)
    storage = MemoryMediaStorage()
    interaction = InteractionService(SqlInteractionRepository(engine), storage, gateway)
    interaction.initialize()
    event = flag()
    case, _ = investigations.open_from_flag(event)
    assert case.state == "awaiting_farmer"
    yield interaction, investigations, gateway, storage, case
    engine.dispose()


def photo_submission(case, media, **updates) -> SubmissionCreate:
    data = {
        "submission_id": uuid4(),
        "request_id": case.requests[0].request_id,
        "kind": "photo",
        "media_id": media.media_id,
        "note": "Lower fronds are yellow.",
    }
    return SubmissionCreate(**{**data, **updates})


# ---- the first complete result ----


def test_photo_request_to_resumed_case(world):
    interaction, investigations, _, storage, case = world
    request = case.requests[0]
    assert "photo" in request.accepted_kinds

    assert interaction.sync_notifications(case.farm_id) == 1
    assert interaction.sync_notifications(case.farm_id) == 0  # one per request, ever
    [requested] = interaction.notifications(case.farm_id).items
    assert requested.kind == "evidence_requested"
    assert requested.destination.request_id == request.request_id
    assert requested.body == request.instructions

    data = photo()
    media, created = interaction.upload_photo(case.farm_id, case.case_id, request.request_id, data)
    assert created and media.palm_id == case.palm_id and media.size_bytes == len(data)
    again, created = interaction.upload_photo(case.farm_id, case.case_id, request.request_id, data)
    assert again == media and not created
    assert len(storage.files) == 1

    submission = photo_submission(case, media)
    saved = interaction.submit(case.farm_id, case.case_id, submission)
    assert saved.status == "delivered" and saved.media == media
    assert saved.delivered_at and saved.submitted_at

    resumed = investigations.get(case.case_id)
    assert resumed.state == "recommendation_ready"
    assert [e.media_reference for e in resumed.evidence] == [f"media:{media.media_id}"]

    # Retrying is safe; reusing the ID for something else is not.
    assert interaction.submit(case.farm_id, case.case_id, submission) == saved
    assert len(investigations.get(case.case_id).evidence) == 1
    with pytest.raises(InteractionConflict, match="different content"):
        interaction.submit(
            case.farm_id, case.case_id, submission.model_copy(update={"note": "Other"})
        )

    assert interaction.list_submissions(case.farm_id, case.case_id) == [saved]
    stored, read = interaction.read_photo(case.farm_id, media.media_id)
    assert (stored, read) == (media, data)
    with pytest.raises(MediaNotFound):
        interaction.read_photo(uuid4(), media.media_id)  # another farm

    kinds = [n.kind for n in interaction.notifications(case.farm_id).items]
    assert sorted(kinds) == ["evidence_requested", "finding_recorded"]

    # The request is fulfilled: a new photo is refused, the same retried upload is not.
    with pytest.raises(InteractionRejected, match="no longer open"):
        interaction.upload_photo(
            case.farm_id, case.case_id, request.request_id, photo(color=(1, 2, 3))
        )
    assert interaction.upload_photo(case.farm_id, case.case_id, request.request_id, data)[0]


def test_observation_then_follow_up_photo(world):
    interaction, investigations, _, _, case = world
    request = case.requests[0]
    note = SubmissionCreate(
        submission_id=uuid4(),
        request_id=request.request_id,
        kind="observation",
        note="Fronds droop in the afternoon.",
        captured_at=datetime.now(UTC) - timedelta(hours=2),
    )
    assert interaction.submit(case.farm_id, case.case_id, note).status == "delivered"
    follow_up = investigations.get(case.case_id)
    assert follow_up.state == "awaiting_farmer" and len(follow_up.open_requests) == 1
    # The investigation asked again; delivery already told the farmer about the new request.
    [new_request] = follow_up.open_requests
    destinations = [n.destination.request_id for n in interaction.notifications(case.farm_id).items]
    assert destinations == [new_request.request_id]
    assert interaction.sync_notifications(case.farm_id) == 0


# ---- rejected input ----


def test_requests_that_do_not_fit_the_case(world):
    interaction, investigations, _, _, case = world
    request_id = case.requests[0].request_id
    with pytest.raises(CaseUnavailable):
        interaction.upload_photo(uuid4(), case.case_id, request_id, photo())
    with pytest.raises(CaseUnavailable):
        interaction.upload_photo(case.farm_id, uuid4(), request_id, photo())
    with pytest.raises(InteractionRejected, match="does not belong"):
        interaction.upload_photo(case.farm_id, case.case_id, uuid4(), photo())
    with pytest.raises(PhotoInvalid):
        interaction.upload_photo(case.farm_id, case.case_id, request_id, b"text")

    media, _ = interaction.upload_photo(case.farm_id, case.case_id, request_id, photo())
    other, _ = investigations.open_from_flag(flag(farm_id=case.farm_id))
    with pytest.raises(InteractionRejected, match="not uploaded for this request"):
        interaction.submit(
            case.farm_id,
            other.case_id,
            photo_submission(other, media),
        )
    with pytest.raises(InteractionRejected, match="does not belong"):
        interaction.submit(
            case.farm_id, case.case_id, photo_submission(case, media, request_id=uuid4())
        )
    with pytest.raises(InteractionRejected, match="future"):
        interaction.submit(
            case.farm_id,
            case.case_id,
            photo_submission(case, media, captured_at=datetime.now(UTC) + timedelta(days=1)),
        )
    with pytest.raises(InteractionRejected, match="not uploaded"):
        interaction.submit(
            case.farm_id, case.case_id, photo_submission(case, media, media_id=uuid4())
        )
    with pytest.raises(ValueError, match="media_id"):
        SubmissionCreate(submission_id=uuid4(), request_id=request_id, kind="photo")
    with pytest.raises(ValueError, match="note"):
        SubmissionCreate(submission_id=uuid4(), request_id=request_id, kind="observation")
    with pytest.raises(ValueError, match="time zone"):
        photo_submission(case, media, captured_at=datetime(2026, 12, 1, 8))

    # A submission ID cannot move to another case.
    submission = photo_submission(case, media)
    interaction.submit(case.farm_id, case.case_id, submission)
    with pytest.raises(InteractionConflict, match="another case"):
        interaction.submit(case.farm_id, other.case_id, submission)
    assert not interaction.list_submissions(case.farm_id, other.case_id)


# ---- failures ----


def test_failed_delivery_is_kept_and_retried(world):
    interaction, investigations, gateway, _, case = world
    media, _ = interaction.upload_photo(
        case.farm_id, case.case_id, case.requests[0].request_id, photo()
    )
    gateway.failures = 2
    submission = photo_submission(case, media)
    saved = interaction.submit(case.farm_id, case.case_id, submission)
    assert saved.status == "pending_delivery"
    assert (saved.delivery_attempts, saved.last_delivery_error) == (1, "RuntimeError")
    assert investigations.get(case.case_id).state == "awaiting_farmer"

    # The farmer's retry (same submission ID) tries again; still failing.
    assert interaction.submit(case.farm_id, case.case_id, submission).delivery_attempts == 2
    # A later sync delivers it.
    result = interaction.deliver_pending(case.farm_id)
    assert result.delivered == [submission.submission_id]
    assert interaction.deliver_pending().delivered == []  # nothing left
    delivered = interaction.list_submissions(case.farm_id, case.case_id)[0]
    assert delivered.status == "delivered" and delivered.delivery_attempts == 3
    assert investigations.get(case.case_id).state == "recommendation_ready"


def test_refused_delivery_is_final(world):
    interaction, _, gateway, _, case = world
    media, _ = interaction.upload_photo(
        case.farm_id, case.case_id, case.requests[0].request_id, photo()
    )
    gateway.refuse = True
    saved = interaction.submit(case.farm_id, case.case_id, photo_submission(case, media))
    assert saved.status == "rejected" and saved.rejection_reason == "Refused for the test."
    assert interaction.deliver_pending().rejected == []


def test_failed_metadata_write_removes_the_bytes(world, monkeypatch):
    interaction, _, _, storage, case = world

    def broken(*_args):
        raise RuntimeError("database unavailable")

    monkeypatch.setattr(interaction.repository, "add_media", broken)
    with pytest.raises(RuntimeError):
        interaction.upload_photo(case.farm_id, case.case_id, case.requests[0].request_id, photo())
    assert storage.files == {}


def test_orphaned_bytes_are_cleaned_up(world):
    interaction, _, _, storage, case = world
    media, _ = interaction.upload_photo(
        case.farm_id, case.case_id, case.requests[0].request_id, photo()
    )
    orphan = f"{case.farm_id}/{uuid4()}.jpg"
    storage.put(orphan, b"left by a crash")
    assert interaction.remove_orphan_media() == [orphan]
    assert interaction.read_photo(case.farm_id, media.media_id)[0] == media


# ---- conversation and notifications ----


def test_conversation_order_roles_and_retries(world):
    interaction, investigations, _, _, case = world
    first = MessageCreate(message_id=uuid4(), body="Is the yellowing serious?")
    saved = interaction.post_message(case.farm_id, case.case_id, first)
    assert (saved.sequence, saved.sender_role) == (1, "farmer")
    assert interaction.post_message(case.farm_id, case.case_id, first) == saved
    with pytest.raises(InteractionConflict):
        interaction.post_message(
            case.farm_id, case.case_id, first.model_copy(update={"body": "Edited"})
        )
    # Module 5 does not read messages yet: the event waits in the outbox.
    assert interaction.deliver_pending().waiting == 1

    reply_id = uuid4()
    reply = interaction.post_reply(case.case_id, reply_id, "A photo will tell us more.")
    assert (reply.sequence, reply.sender_role) == (2, "investigator")
    assert interaction.post_reply(case.case_id, reply_id, "A photo will tell us more.") == reply
    with pytest.raises(InteractionConflict):  # a farmer cannot reuse the reply's ID
        interaction.post_message(
            case.farm_id, case.case_id, MessageCreate(message_id=reply_id, body="x")
        )

    messages = interaction.list_messages(case.farm_id, case.case_id)
    assert [m.message_id for m in messages] == [first.message_id, reply_id]
    assert interaction.list_messages(case.farm_id, case.case_id, after=1) == [reply]
    [note] = interaction.notifications(case.farm_id).items
    assert note.kind == "investigator_reply" and note.destination.message_id == reply_id

    # Once a consumer is wired, waiting messages are delivered.
    received = []
    interaction.message_consumer = received.append
    assert len(interaction.deliver_pending().delivered) == 1
    assert received == [saved]

    from app.modules.investigation_agent.schemas.records import ResolveRequest

    resolved = investigations.get(case.case_id)
    investigations.resolve(case.case_id, ResolveRequest(expected_revision=resolved.revision))
    with pytest.raises(InteractionRejected, match="resolved"):
        interaction.post_message(
            case.farm_id, case.case_id, MessageCreate(message_id=uuid4(), body="Hello?")
        )


def test_notification_read_state(world):
    interaction, _, _, _, case = world
    interaction.sync_notifications(case.farm_id)
    listing = interaction.notifications(case.farm_id)
    assert listing.unread_count == 1
    note = listing.items[0]
    read = interaction.mark_read(case.farm_id, note.notification_id)
    assert read.read_at is not None
    assert interaction.mark_read(case.farm_id, note.notification_id).read_at == read.read_at
    assert interaction.notifications(case.farm_id).unread_count == 0
    assert interaction.notifications(case.farm_id, unread_only=True).items == []
    with pytest.raises(NotificationNotFound):
        interaction.mark_read(uuid4(), note.notification_id)


# ---- over HTTP, with a restart ----


@pytest.fixture
def flagged_app(service, database_url, farm_document, tmp_path, monkeypatch):
    from app.modules.satellite_processing.adapters import rgb_map

    registration = FarmImport.model_validate(farm_document)
    registration.farm.is_synthetic = False
    service.import_farm(registration)
    engine = build_engine(database_url)
    settings = Settings(database_url, tmp_path / "analysis", investigator_provider="fake")
    AnalysisService(engine, service, settings.imagery_directory).initialize()
    ScreeningService(engine, service, None).initialize()
    build_investigation_service(engine, None, None).initialize()
    build_interaction_service(engine, None, settings.media_root).initialize()
    rgb = np.broadcast_to(np.array([51, 102, 204], dtype=np.uint8), (256, 256, 3))
    monkeypatch.setattr(rgb_map, "fetch_tile", lambda *args: rgb)
    with TestClient(create_app(settings)) as client:
        farm = f"/v1/farms/{registration.farm.farm_id}"
        assert client.post(f"{farm}/analysis", json={}).status_code == 200
        assert client.post(f"{farm}/screening", json={}).json()["counts"]["high_priority"] > 0
    yield settings, registration.farm.farm_id
    engine.dispose()


def test_photo_evidence_over_http_across_restart(flagged_app):
    settings, farm_id = flagged_app
    farm = f"/v1/farms/{farm_id}"
    data = photo()
    with TestClient(create_app(settings)) as client:
        # Screening delivered flags, which opened cases and notified the farmer.
        notes = client.get(f"{farm}/notifications").json()
        cases = client.get(f"{farm}/cases").json()
        assert notes["unread_count"] == len(cases) > 0
        note = next(n for n in notes["items"] if n["kind"] == "evidence_requested")
        case_id = note["destination"]["case_id"]
        request_id = note["destination"]["request_id"]
        photos = f"{farm}/cases/{case_id}/requests/{request_id}/photos"

        upload = client.post(photos, content=data, headers={"Content-Type": "image/jpeg"})
        assert upload.status_code == 201, upload.text
        media = upload.json()
        assert client.post(photos, content=data).status_code == 200
        assert client.post(photos, content=b"GIF89a broken").status_code == 422
        assert client.post(photos, content=b"x" * (16 * 1024 * 1024)).status_code == 413
        assert (
            client.post(
                f"{farm}/cases/{uuid4()}/requests/{request_id}/photos", content=data
            ).status_code
            == 404
        )
        assert (
            client.post(
                f"/v1/farms/{uuid4()}/cases/{case_id}/requests/{request_id}/photos", content=data
            ).status_code
            == 404
        )

        submission = {
            "submission_id": str(uuid4()),
            "request_id": request_id,
            "kind": "photo",
            "media_id": media["media_id"],
            "captured_at": "2026-12-01T07:30:00+04:00",
        }
        saved = client.post(f"{farm}/cases/{case_id}/submissions", json=submission)
        assert saved.status_code == 200, saved.text
        assert saved.json()["status"] == "delivered"
        assert client.post(f"{farm}/cases/{case_id}/submissions", json=submission).json() == (
            saved.json()
        )
        conflict = client.post(
            f"{farm}/cases/{case_id}/submissions", json={**submission, "note": "changed"}
        )
        assert conflict.status_code == 409
        message = {"message_id": str(uuid4()), "body": "Thanks, I'll check the trunk."}
        posted = client.post(f"{farm}/cases/{case_id}/messages", json=message)
        assert posted.status_code == 200 and posted.json()["sender_role"] == "farmer"
        forged = client.post(
            f"{farm}/cases/{case_id}/messages", json={**message, "sender_role": "investigator"}
        )
        assert forged.status_code == 422  # roles come from the server
        read = client.post(f"{farm}/notifications/{note['notification_id']}/read")
        assert read.status_code == 200

    with TestClient(create_app(settings)) as client:  # restart
        case = client.get(f"/v1/cases/{case_id}").json()
        assert case["state"] == "recommendation_ready"
        assert case["evidence"][0]["media_reference"] == f"media:{media['media_id']}"
        assert case["evidence"][0]["captured_at"]

        image = client.get(f"{farm}/media/{media['media_id']}")
        assert image.status_code == 200 and image.content == data
        assert image.headers["content-type"] == "image/jpeg"
        assert image.headers["x-content-type-options"] == "nosniff"
        assert client.get(f"/v1/farms/{uuid4()}/media/{media['media_id']}").status_code == 404

        [listed] = client.get(f"{farm}/cases/{case_id}/submissions").json()
        assert listed["media"]["media_id"] == media["media_id"]
        assert listed["captured_at"] != listed["submitted_at"]
        [kept] = client.get(f"{farm}/cases/{case_id}/messages").json()
        assert kept["message_id"] == message["message_id"] and kept["sequence"] == 1

        notes = client.get(f"{farm}/notifications").json()
        mine = {n["notification_id"]: n for n in notes["items"]}
        assert mine[note["notification_id"]]["read_at"] is not None
        assert any(
            n["kind"] == "finding_recorded" and n["destination"]["case_id"] == case_id
            for n in notes["items"]
        )
        # Syncing again creates nothing new.
        before = len(notes["items"])
        assert client.post(f"{farm}/cases/sync").status_code == 200
        assert len(client.get(f"{farm}/notifications").json()["items"]) == before
        assert client.get(f"/v1/farms/{uuid4()}/notifications").status_code == 404
        assert client.post(f"{farm}/notifications/{uuid4()}/read").status_code == 404


# ---- temporary save conflicts in the investigation (review regression) ----


class FlakyCases(MemoryCaseRepository):
    """Lets `allow` case saves through, then makes the next `fail` saves lose the revision
    race, as concurrent writers in another process would."""

    def __init__(self):
        super().__init__()
        self.allow, self.fail = 0, 0

    def arm(self, *, allow=0, fail=MAX_WRITE_ATTEMPTS):
        self.allow, self.fail = allow, fail

    def update(self, case, **links):
        if self.allow:
            self.allow -= 1
        elif self.fail:
            self.fail -= 1
            raise CaseConflict("The case changed. Reload it and try again.")
        super().update(case, **links)


@pytest.fixture
def flaky(database_url):
    engine = build_engine(database_url)
    cases = FlakyCases()
    investigations = InvestigationService(cases, FakeInvestigator())
    interaction = InteractionService(
        SqlInteractionRepository(engine), MemoryMediaStorage(), InvestigationGateway(investigations)
    )
    interaction.initialize()
    case, _ = investigations.open_from_flag(flag())
    media, _ = interaction.upload_photo(
        case.farm_id, case.case_id, case.requests[0].request_id, photo()
    )
    yield interaction, investigations, cases, case, photo_submission(case, media)
    engine.dispose()


def test_conflict_before_acceptance_stays_pending(flaky):
    interaction, investigations, cases, case, submission = flaky
    cases.arm()  # every save attempt of the acceptance loses the race
    saved = interaction.submit(case.farm_id, case.case_id, submission)
    assert saved.status == "pending_delivery" and saved.last_delivery_error == "CaseBusy"
    unchanged = investigations.get(case.case_id)
    assert unchanged.evidence == [] and unchanged.state == "awaiting_farmer"

    # The conflict has cleared: retrying the same submission finishes the delivery.
    retried = interaction.submit(case.farm_id, case.case_id, submission)
    assert retried.status == "delivered" and retried.rejection_reason is None
    resumed = investigations.get(case.case_id)
    assert resumed.state == "recommendation_ready"
    assert [e.submission_id for e in resumed.evidence] == [submission.submission_id]


def test_conflict_after_acceptance_is_finished_by_sync(flaky):
    interaction, investigations, cases, case, submission = flaky
    cases.arm(allow=1)  # the evidence is saved, the investigator's result is not
    saved = interaction.submit(case.farm_id, case.case_id, submission)
    assert saved.status == "pending_delivery"
    accepted = investigations.get(case.case_id)
    assert len(accepted.evidence) == 1 and accepted.evaluation_pending

    result = interaction.deliver_pending(case.farm_id)
    assert result.delivered == [submission.submission_id] and result.rejected == []
    resumed = investigations.get(case.case_id)
    assert resumed.state == "recommendation_ready" and not resumed.evaluation_pending
    assert [e.submission_id for e in resumed.evidence] == [submission.submission_id]
    assert interaction.submit(case.farm_id, case.case_id, submission).status == "delivered"
    assert len(investigations.get(case.case_id).evidence) == 1


def test_permanent_conflict_is_still_rejected(flaky):
    interaction, investigations, _, case, submission = flaky
    # The same submission ID was already used on another case (e.g. by an operator).
    other, _ = investigations.open_from_flag(flag(farm_id=case.farm_id))
    investigations.submit_evidence(
        other.case_id,
        EvidenceSubmission(
            submission_id=submission.submission_id,
            request_id=other.requests[0].request_id,
            kind="observation",
            note="Recorded on the other case.",
        ),
    )
    saved = interaction.submit(case.farm_id, case.case_id, submission)
    assert saved.status == "rejected" and "another case" in saved.rejection_reason
    assert investigations.get(case.case_id).evidence == []
    assert interaction.deliver_pending().delivered == []
