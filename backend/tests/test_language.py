"""The farmer's interface language reaches the AI investigator, and only steers wording."""

import json

import httpx
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.language import current_language, reset_language, set_language
from app.main import LanguageMiddleware
from tests.test_openai_investigator import completed, setup_case


def test_header_reaches_sync_routes_and_unknown_values_fall_back_to_english():
    app = FastAPI()
    app.add_middleware(LanguageMiddleware)

    @app.get("/language")
    def language():  # sync, so it runs on a worker thread like the real routes
        return {"language": current_language()}

    with TestClient(app) as client:
        assert client.get("/language").json() == {"language": "en"}
        assert client.get("/language", headers={"X-Palm-Language": "ar"}).json() == {
            "language": "ar"
        }
        assert client.get("/language", headers={"X-Palm-Language": "fr"}).json() == {
            "language": "en"
        }
        # The language never leaks from one request into the next.
        assert client.get("/language").json() == {"language": "en"}


def run_review(language):
    workflow, case, submission, _ = setup_case()
    payloads = []

    def respond(request):
        payloads.append(json.loads(request.content))
        return httpx.Response(200, json=completed())

    workflow.investigator.transport = httpx.MockTransport(respond)
    token = set_language(language)
    try:
        workflow.submit_evidence(case.case_id, submission)
    finally:
        reset_language(token)
    return payloads[0]["instructions"]


def test_arabic_interface_asks_the_investigator_to_write_arabic():
    arabic = run_review("ar")
    english = run_review("en")
    assert "Modern Standard Arabic" in arabic
    assert "JSON keys" in arabic  # the structured contract itself stays in English
    assert "Arabic" not in english
    assert arabic.startswith(english)
