"""Investigation workflow against the in-memory repository: no SQL, HTTP or AI credentials."""

import threading
from datetime import UTC, datetime, timedelta
from itertools import count
from uuid import UUID, uuid4

import pytest
from pydantic import ValidationError

from app.modules.health_screening.schemas.records import FlagEvent, RuleEvidence
from app.modules.investigation_agent.repositories.interface import (
    CaseConflict,
    MemoryCaseRepository,
)
from app.modules.investigation_agent.schemas.records import (
    EvidenceSubmission,
    InvestigatorDecision,
    PalmContext,
    ResolveRequest,
)
from app.modules.investigation_agent.services.investigator import FakeInvestigator
from app.modules.investigation_agent.services.workflow import (
    MAX_ATTEMPTS,
    CaseNotFound,
    EvidenceRejected,
    InvalidTransition,
    InvestigationService,
)

START = datetime(2026, 12, 7, 8, tzinfo=UTC)


def clock():
    ticks = count()
    return lambda: START + timedelta(seconds=next(ticks))


def flag(farm_id=None, palm_id=None, **updates) -> FlagEvent:
    return FlagEvent(
        event_id=uuid4(),
        farm_id=farm_id or uuid4(),
        palm_id=palm_id or uuid4(),
        observation_id=uuid4(),
        screening_run_id=uuid4(),
        profile_id="rgb-screening",
        profile_version=1,
        profile_fingerprint="f" * 64,
        experimental=True,
        status="high_priority",
        created_at=START,
        evidence=[
            RuleEvidence(
                rule_id="ndvi-high",
                index="ndvi",
                threshold=-0.55,
                priority="high_priority",
                value=-0.6,
                triggered=True,
            )
        ],
    ).model_copy(update=updates)


class Context:
    """Answers per observation, so tests can tell which measurement a case used."""

    def __init__(self, fail=False):
        self.fail = fail
        self.asked = []

    def context(self, farm_id, palm_id, observation_id):
        self.asked.append(observation_id)
        if self.fail:
            raise RuntimeError("registration unavailable")
        return PalmContext(
            observation_id=observation_id,
            palm_label="P-1",
            longitude=53.75,
            latitude=23.1,
            quality_status="usable",
            indices={"ndvi": -0.6},
        )


def service(repository=None, investigator=None, context=None):
    return InvestigationService(
        repository or MemoryCaseRepository(),
        investigator or FakeInvestigator(),
        context or Context(),
        clock=clock(),
    )


def photo(request_id: UUID, submission_id: UUID | None = None, **updates):
    fields = {
        "kind": "photo",
        "media_reference": "evidence/photo-1.jpg",
        "note": "Lower fronds yellow, no holes on trunk.",
        **updates,
    }
    return EvidenceSubmission(
        submission_id=submission_id or uuid4(), request_id=request_id, **fields
    )


def observation(request_id: UUID, note="Fronds look dry."):
    return EvidenceSubmission(
        submission_id=uuid4(), request_id=request_id, kind="observation", note=note
    )


def first_request(case):
    return case.open_requests[0].request_id


# ---- main flow ----


def test_flag_opens_case_with_photo_request_and_survives_restart():
    repository = MemoryCaseRepository()
    case, outcome = service(repository).open_from_flag(flag())
    assert outcome == "opened"
    assert case.state == "awaiting_farmer"
    assert case.evaluation_pending is False
    assert len(case.open_requests) == 1
    assert "photo" in case.open_requests[0].accepted_kinds
    assert case.current_flag.context.palm_label == "P-1"
    assert [h.kind for h in case.history][:2] == ["case_opened", "state_changed"]

    # "Restart": a new service over the same storage resumes the paused case.
    resumed = service(repository).submit_evidence(case.case_id, photo(first_request(case)))
    assert resumed.state == "recommendation_ready"
    finding = resumed.findings[-1]
    assert finding.confirmed is False
    assert all("unconfirmed" in h for h in finding.hypotheses)
    assert finding.evidence_ids == [resumed.evidence[0].submission_id]
    assert any("experimental" in limit for limit in finding.limitations)
    assert resumed.requests[0].status == "fulfilled"
    assert [c.palm_label for c in service(repository).list_for_farm(case.farm_id)] == ["P-1"]


def test_observation_then_photo_follow_up():
    svc = service()
    case, _ = svc.open_from_flag(flag())
    case = svc.submit_evidence(case.case_id, observation(first_request(case)))
    assert case.state == "awaiting_farmer"
    assert len(case.requests) == 2
    follow_up = case.open_requests[0]
    assert follow_up.accepted_kinds == ["photo", "unable_to_provide"]
    case = svc.submit_evidence(case.case_id, photo(follow_up.request_id))
    assert case.state == "recommendation_ready"


def test_unable_to_provide_keeps_a_path_to_continue():
    svc = service()
    case, _ = svc.open_from_flag(flag())
    case = svc.submit_evidence(
        case.case_id,
        EvidenceSubmission(
            submission_id=uuid4(),
            request_id=first_request(case),
            kind="unable_to_provide",
            note="Palm is too tall to photograph the crown.",
        ),
    )
    assert case.state == "inconclusive"
    assert "written observation" in case.findings[-1].next_action


# ---- flag intake ----


def test_duplicate_flag_reuses_case_and_new_flag_attaches_to_open_case():
    svc = service()
    event = flag()
    first, _ = svc.open_from_flag(event)
    again, outcome = svc.open_from_flag(event)
    assert outcome == "unchanged" and again.case_id == first.case_id

    later = flag(farm_id=event.farm_id, palm_id=event.palm_id)
    attached, outcome = svc.open_from_flag(later)
    assert outcome == "attached"
    assert attached.case_id == first.case_id
    assert attached.flag_event_ids == [event.event_id, later.event_id]
    assert attached.current_flag.observation_id == later.observation_id
    assert svc.open_from_flag(later)[1] == "unchanged"
    assert len(svc.list_for_farm(event.farm_id)) == 1


def test_inconclusive_case_still_collects_new_flags():
    svc = service()
    event = flag()
    case, _ = svc.open_from_flag(event)
    case = svc.submit_evidence(
        case.case_id,
        EvidenceSubmission(
            submission_id=uuid4(),
            request_id=first_request(case),
            kind="unable_to_provide",
            note="Cannot reach the crown.",
        ),
    )
    assert case.state == "inconclusive"
    _, outcome = svc.open_from_flag(flag(farm_id=event.farm_id, palm_id=event.palm_id))
    assert outcome == "attached"
    assert len(svc.list_for_farm(event.farm_id)) == 1


def test_flag_after_resolution_opens_new_case():
    svc = service()
    event = flag()
    case, _ = svc.open_from_flag(event)
    svc.resolve(case.case_id, ResolveRequest(expected_revision=case.revision, note="Inspected."))
    second, outcome = svc.open_from_flag(flag(farm_id=event.farm_id, palm_id=event.palm_id))
    assert outcome == "opened" and second.case_id != case.case_id
    states = {c.state for c in svc.list_for_farm(event.farm_id)}
    assert states == {"resolved", "awaiting_farmer"}


def test_missing_context_still_opens_case_with_limitation():
    case, _ = service(context=Context(fail=True)).open_from_flag(flag())
    assert case.state == "awaiting_farmer"
    assert case.current_flag.context.missing == ["palm details", "measurements"]


# ---- evidence validation ----


def test_duplicate_submission_is_idempotent_and_cannot_cross_cases():
    svc = service()
    case, _ = svc.open_from_flag(flag())
    other, _ = svc.open_from_flag(flag())
    submission = photo(first_request(case))
    first = svc.submit_evidence(case.case_id, submission)
    second = svc.submit_evidence(case.case_id, submission)
    assert second.revision == first.revision
    assert len(second.evidence) == 1
    with pytest.raises(CaseConflict):
        svc.submit_evidence(other.case_id, submission)
    assert svc.get(other.case_id).evidence == []


def test_unvalidated_or_wrong_evidence_is_rejected():
    svc = service()
    case, _ = svc.open_from_flag(flag())
    valid = photo(first_request(case))
    bad = [
        valid.model_copy(update={"request_id": uuid4()}),  # unknown / other case's request
        valid.model_copy(update={"media_reference": None}),  # photo without stored media
        valid.model_copy(update={"kind": "observation", "note": " "}),  # empty note
        valid.model_copy(update={"captured_at": START + timedelta(hours=2)}),  # future
    ]
    for submission in bad:
        with pytest.raises(EvidenceRejected):
            svc.submit_evidence(case.case_id, submission)
    assert svc.get(case.case_id).evidence == []
    assert svc.get(case.case_id).revision == case.revision


@pytest.mark.parametrize(
    "fields",
    [
        {"kind": "photo"},
        {"kind": "observation"},
        {"kind": "observation", "note": "x", "media_reference": "a.jpg"},
        {"kind": "photo", "media_reference": "a.jpg", "captured_at": datetime(2026, 12, 1)},
        {"kind": "video", "media_reference": "a.mp4"},
    ],
)
def test_submission_contract_rejects_incomplete_shapes(fields):
    with pytest.raises(ValidationError):
        EvidenceSubmission(submission_id=uuid4(), request_id=uuid4(), **fields)


def test_evidence_for_fulfilled_request_or_resolved_case_is_rejected():
    svc = service()
    case, _ = svc.open_from_flag(flag())
    request_id = first_request(case)
    case = svc.submit_evidence(case.case_id, photo(request_id))
    with pytest.raises(EvidenceRejected, match="no longer open"):
        svc.submit_evidence(case.case_id, photo(request_id))
    case = svc.resolve(case.case_id, ResolveRequest(expected_revision=case.revision))
    with pytest.raises(EvidenceRejected, match="resolved"):
        svc.submit_evidence(case.case_id, photo(request_id))


def test_farmer_can_add_a_photo_when_no_request_is_open():
    svc = service()
    case, _ = svc.open_from_flag(flag())
    # An open investigator request is reused rather than stacked.
    same = svc.open_farmer_request(case.case_id)
    assert [r.request_id for r in same.open_requests] == [first_request(case)]

    case = svc.submit_evidence(case.case_id, photo(first_request(case)))
    assert case.open_requests == []

    case = svc.open_farmer_request(case.case_id)
    [request] = case.open_requests
    assert request.accepted_kinds == ["photo", "observation"]
    assert case.history[-1].kind == "request_created"
    assert svc.open_farmer_request(case.case_id).open_requests == [request]

    case = svc.submit_evidence(case.case_id, photo(request.request_id))
    assert len(case.evidence) == 2
    assert not case.evaluation_pending

    case = svc.resolve(case.case_id, ResolveRequest(expected_revision=case.revision))
    with pytest.raises(EvidenceRejected, match="resolved"):
        svc.open_farmer_request(case.case_id)


def test_kind_must_match_request():
    svc = service()
    case, _ = svc.open_from_flag(flag())
    case = svc.submit_evidence(case.case_id, observation(first_request(case)))
    with pytest.raises(EvidenceRejected, match="accepts photo"):
        svc.submit_evidence(case.case_id, observation(first_request(case)))


# ---- investigator failures and limits ----


class Flaky:
    def __init__(self, failures=0):
        self.failures = failures
        self.calls = 0
        self.fake = FakeInvestigator()

    def decide(self, case):
        self.calls += 1
        if self.calls <= self.failures:
            raise TimeoutError("provider unavailable")
        return self.fake.decide(case)


def test_provider_failure_keeps_evidence_and_can_be_resumed():
    investigator = Flaky()
    svc = service(investigator=investigator)
    case, _ = svc.open_from_flag(flag())
    investigator.failures, investigator.calls = MAX_ATTEMPTS, 0
    case = svc.submit_evidence(case.case_id, photo(first_request(case)))
    assert investigator.calls == MAX_ATTEMPTS  # bounded attempts
    assert case.evaluation_pending is True
    assert case.last_failure == "TimeoutError"
    assert case.state == "awaiting_farmer"
    assert len(case.evidence) == 1
    assert case.history[-1].kind == "investigator_failed"
    case = svc.resume(case.case_id)
    assert case.evaluation_pending is False and case.last_failure is None
    assert case.state == "recommendation_ready"
    again = svc.resume(case.case_id)
    assert again.revision == case.revision  # nothing owed, nothing written


def test_one_transient_failure_is_absorbed():
    case, _ = service(investigator=Flaky(failures=1)).open_from_flag(flag())
    assert case.state == "awaiting_farmer" and case.last_failure is None


class AsksNewQuestion:
    def decide(self, case):
        return InvestigatorDecision(
            outcome="request_evidence",
            summary="More please.",
            request={
                "accepted_kinds": ["observation"],
                "instructions": f"Describe change number {len(case.requests) + 1}.",
                "reason": "New evidence opens a different question.",
            },
        )


def test_new_questions_can_continue_after_three_answers():
    svc = service(investigator=AsksNewQuestion())
    case, _ = svc.open_from_flag(flag())
    for _ in range(4):
        assert case.state == "awaiting_farmer"
        case = svc.submit_evidence(case.case_id, observation(first_request(case), "Same."))
    assert case.state == "awaiting_farmer"
    assert len(case.requests) == 5
    assert len(case.open_requests) == 1
    assert not case.findings


class Invalid:
    def decide(self, case):
        return InvestigatorDecision(outcome="recommendation", summary="No action given.")


def test_invalid_investigator_output_is_treated_as_failure():
    case, _ = service(investigator=Invalid()).open_from_flag(flag())
    assert case.state == "opened"
    assert case.evaluation_pending is True
    assert case.last_failure == "InvestigatorError"


class Meddler:
    def decide(self, case):
        case.evidence.clear()
        case.context.palm_label = "hacked"
        return FakeInvestigator().decide(case)


def test_investigator_cannot_mutate_stored_case():
    case, _ = service(investigator=Meddler()).open_from_flag(flag())
    assert case.current_flag.context.palm_label == "P-1"


# ---- crashes and restarts ----


class Crash:
    """Simulates the process dying while the investigator runs (not a normal exception)."""

    def decide(self, case):
        raise SystemExit("process killed")


def test_crash_after_case_creation_is_finished_by_next_delivery():
    repository = MemoryCaseRepository()
    event = flag()
    with pytest.raises(SystemExit):
        service(repository, investigator=Crash()).open_from_flag(event)
    stuck = repository.get(repository.case_for_flag(event.event_id))
    assert stuck.state == "opened" and stuck.evaluation_pending is True

    case, outcome = service(repository).open_from_flag(event)  # restart, sync again
    assert outcome == "resumed"
    assert case.state == "awaiting_farmer" and case.evaluation_pending is False
    assert service(repository).open_from_flag(event)[1] == "unchanged"


def test_crash_after_evidence_commit_is_finished_by_retry_or_resume():
    repository = MemoryCaseRepository()
    case, _ = service(repository).open_from_flag(flag())
    submission = photo(first_request(case))
    with pytest.raises(SystemExit):
        service(repository, investigator=Crash()).submit_evidence(case.case_id, submission)
    stuck = repository.get(case.case_id)
    assert len(stuck.evidence) == 1 and stuck.evaluation_pending is True
    assert stuck.open_requests == []

    # The sender retries the same submission after the restart: no duplicate, work finished.
    done = service(repository).submit_evidence(case.case_id, submission)
    assert done.state == "recommendation_ready"
    assert len(done.evidence) == 1


# ---- concurrency ----


def run_together(target, n=8):
    barrier = threading.Barrier(n)
    results, errors = [], []

    def worker():
        barrier.wait()
        try:
            results.append(target())
        except Exception as exc:  # noqa: BLE001
            errors.append(exc)

    threads = [threading.Thread(target=worker) for _ in range(n)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    return results, errors


def test_concurrent_delivery_of_one_flag_opens_one_case():
    svc = service()
    event = flag()
    results, errors = run_together(lambda: svc.open_from_flag(event))
    assert errors == []
    assert len({case.case_id for case, _ in results}) == 1
    assert sorted(outcome for _, outcome in results).count("opened") == 1
    case = results[0][0]
    assert len(svc.get(case.case_id).requests) == 1


def test_concurrent_identical_submissions_store_one_record():
    svc = service()
    case, _ = svc.open_from_flag(flag())
    submission = photo(first_request(case))
    results, errors = run_together(lambda: svc.submit_evidence(case.case_id, submission))
    assert errors == []
    final = svc.get(case.case_id)
    assert len(final.evidence) == 1
    assert len(final.findings) == 1
    assert final.state == "recommendation_ready"


def test_other_process_writing_during_evaluation_is_not_overwritten():
    """Two services over one store stand in for two server processes (separate locks)."""
    repository = MemoryCaseRepository()
    event = flag()
    other = service(repository)
    late_flag = flag(farm_id=event.farm_id, palm_id=event.palm_id)

    class Interleaving:
        fired = False

        def decide(self, case):
            if not self.fired and case.evidence:
                self.fired = True
                other.open_from_flag(late_flag)  # the other process attaches a flag now
            return FakeInvestigator().decide(case)

    svc = service(repository, investigator=Interleaving())
    case, _ = svc.open_from_flag(event)
    case = svc.submit_evidence(case.case_id, photo(first_request(case)))
    # The stale decision was not applied over the other process's write...
    assert late_flag.event_id in case.flag_event_ids
    assert case.evaluation_pending is True
    # ...and the owed evaluation completes on resume.
    case = svc.resume(case.case_id)
    assert case.state == "recommendation_ready"
    assert late_flag.event_id in case.flag_event_ids


# ---- resolution and storage ----


def test_resolve_checks_revision_and_state():
    svc = service()
    case, _ = svc.open_from_flag(flag())
    with pytest.raises(CaseConflict):
        svc.resolve(case.case_id, ResolveRequest(expected_revision=case.revision - 1))
    case = svc.resolve(case.case_id, ResolveRequest(expected_revision=case.revision))
    assert case.state == "resolved"
    assert all(r.status == "cancelled" for r in case.requests)
    with pytest.raises(InvalidTransition):
        svc.resolve(case.case_id, ResolveRequest(expected_revision=case.revision))
    with pytest.raises(CaseNotFound):
        svc.get(uuid4())
    with pytest.raises(CaseNotFound):
        svc.submit_evidence(uuid4(), photo(uuid4()))


def test_stale_write_is_refused_by_repository():
    repository = MemoryCaseRepository()
    case, _ = service(repository).open_from_flag(flag())
    stale = case.model_copy(update={"revision": case.revision})  # not revision + 1
    with pytest.raises(CaseConflict):
        repository.update(stale)


def test_history_is_ordered_and_records_every_step():
    svc = service()
    case, _ = svc.open_from_flag(flag())
    case = svc.submit_evidence(case.case_id, photo(first_request(case)))
    kinds = [h.kind for h in case.history]
    assert kinds == [
        "case_opened",
        "state_changed",
        "request_created",
        "state_changed",
        "evidence_received",
        "state_changed",
        "finding_recorded",
        "state_changed",
    ]
    times = [h.at for h in case.history]
    assert times == sorted(times)


# ---- review fixes: one flag's data never mixes with another's ----


def test_new_flag_brings_its_own_profile_measurement_and_context():
    context = Context()
    svc = service(context=context)
    first = flag()
    case, _ = svc.open_from_flag(first)
    second = flag(
        farm_id=first.farm_id,
        palm_id=first.palm_id,
        profile_id="multispectral-screening",
        profile_version=2,
        profile_fingerprint="a" * 64,
        experimental=False,
        status="warning",
        created_at=START + timedelta(days=7),
    )
    case, _ = svc.open_from_flag(second)
    old, new = case.flags
    # The newer flag is current, and every one of its values comes from that flag.
    assert case.current_flag is new or case.current_flag == new
    assert (new.event_id, new.observation_id, new.profile_id, new.profile_version) == (
        second.event_id,
        second.observation_id,
        "multispectral-screening",
        2,
    )
    assert new.experimental is False and new.status == "warning"
    assert new.profile_fingerprint == "a" * 64
    assert new.context.observation_id == second.observation_id
    # The older flag's snapshot is kept intact, not overwritten.
    assert (old.event_id, old.profile_id, old.experimental) == (
        first.event_id,
        "rgb-screening",
        True,
    )
    assert old.context.observation_id == first.observation_id
    assert context.asked == [first.observation_id, second.observation_id]
    summary = svc.list_for_farm(first.farm_id)[0]
    assert (summary.flag_count, summary.flag_status, summary.experimental) == (2, "warning", False)

    # The finding names the flag it reasoned from, and uses that flag's profile.
    case = svc.submit_evidence(case.case_id, photo(first_request(case)))
    finding = case.findings[-1]
    assert finding.flag_event_id == second.event_id
    assert not any("experimental profile" in limit for limit in finding.limitations)


def test_older_flag_delivered_late_does_not_become_current():
    svc = service()
    newer = flag(created_at=START + timedelta(days=7))
    case, _ = svc.open_from_flag(newer)
    older = flag(farm_id=newer.farm_id, palm_id=newer.palm_id, created_at=START)
    case, outcome = svc.open_from_flag(older)
    assert outcome == "attached"
    assert [f.event_id for f in case.flags] == [older.event_id, newer.event_id]
    assert case.current_flag.event_id == newer.event_id
    assert "older" in case.history[-1].summary


def test_case_uses_the_flagged_measurement_not_a_newer_one():
    class LatestOnly(Context):
        """A reader that wrongly answers with some other (newer) observation."""

        def context(self, farm_id, palm_id, observation_id):
            return PalmContext(observation_id=uuid4(), palm_label="P-1", indices={"ndvi": 0.4})

    event = flag()
    case, _ = service(context=LatestOnly()).open_from_flag(event)
    context = case.current_flag.context
    assert context.observation_id == event.observation_id
    assert context.indices == {}
    assert context.missing == ["palm details", "measurements"]


def test_reused_submission_id_with_different_content_is_refused():
    svc = service()
    case, _ = svc.open_from_flag(flag())
    original = photo(first_request(case))
    case = svc.submit_evidence(case.case_id, original)
    changes = [
        {"media_reference": "evidence/another-photo.jpg"},
        {"note": "Different note."},
        {"captured_at": START},
    ]
    for change in changes:
        with pytest.raises(CaseConflict, match="different content"):
            svc.submit_evidence(case.case_id, original.model_copy(update=change))
    # The exact same submission is still an accepted retry.
    again = svc.submit_evidence(case.case_id, original)
    assert again.revision == case.revision
    assert [e.media_reference for e in again.evidence] == ["evidence/photo-1.jpg"]


def test_concurrent_same_id_different_photos_store_one_and_refuse_the_rest():
    svc = service()
    case, _ = svc.open_from_flag(flag())
    request_id = first_request(case)
    submission_id = uuid4()
    variants = iter(range(100))
    lock = threading.Lock()

    def send():
        with lock:
            n = next(variants)
        return svc.submit_evidence(
            case.case_id,
            photo(request_id, submission_id, media_reference=f"evidence/photo-{n}.jpg"),
        )

    results, errors = run_together(send)
    stored = svc.get(case.case_id).evidence
    assert len(stored) == 1
    assert len(results) == 1
    assert len(errors) == 7 and all(isinstance(e, CaseConflict) for e in errors)
