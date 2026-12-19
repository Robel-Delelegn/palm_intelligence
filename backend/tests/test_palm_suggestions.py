"""Assisted registration must geolocate detections without saving unreviewed palms."""

import base64
import io
import json
import time

import httpx
import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image
from rasterio.io import MemoryFile
from rasterio.transform import from_origin

from app.core.config import Settings
from app.main import create_app
from app.modules.farm_registration.schemas.records import Boundary
from app.modules.farm_registration.services import suggestions
from app.modules.farm_registration.services.suggestions import (
    Detection,
    DetectorUnavailable,
    OpenAIPalmDetector,
    RoboflowPalmDetector,
    SuggestionError,
    suggest_palms,
)


class FakeDetector:
    model_id = "test-palms/1"

    def detect(self, jpeg):
        assert jpeg.startswith(b"\xff\xd8")
        return [
            Detection(x=50, y=50, width=7, height=7, confidence=0.91),
            Detection(x=110, y=110, width=7, height=7, confidence=0.88),
            Detection(x=70, y=70, width=7, height=7, confidence=0.2),
        ]


def geotiff(*, crs="EPSG:4326"):
    data = np.zeros((3, 120, 120), dtype=np.uint8)
    data[1] = 120
    with MemoryFile() as memory:
        with memory.open(
            driver="GTiff",
            width=120,
            height=120,
            count=3,
            dtype="uint8",
            crs=crs,
            transform=from_origin(53.75, 23.101, 0.00001, 0.00001),
        ) as raster:
            raster.write(data)
        return memory.read()


def test_suggestions_are_geolocated_previewed_and_not_saved(service, database_url, farm_document):
    app = create_app(Settings(database_url))
    with TestClient(app) as client:
        app.state.palm_detector = FakeDetector()
        response = client.post(
            "/v1/farms/palm-suggestions",
            content=geotiff(),
            headers={
                "Content-Type": "image/tiff",
                "X-Palm-Boundary": json.dumps(farm_document["farm"]["boundary"]),
            },
        )
        assert response.status_code == 200, response.text
        result = response.json()
        assert result["model_id"] == "test-palms/1"
        assert result["tile_count"] == 1
        assert result["coverage_percent"] == 100
        assert result["preview"]["data_url"].startswith("data:image/jpeg;base64,")
        assert len(result["preview"]["corners"]) == 4
        assert len(result["preview"]["review_tiles"]) == 1
        review_jpeg = base64.b64decode(
            result["preview"]["review_tiles"][0]["data_url"].split(",")[1]
        )
        assert Image.open(io.BytesIO(review_jpeg)).size == (120, 120)
        assert len(result["suggestions"]) == 1
        palm = result["suggestions"][0]
        assert abs(palm["longitude"] - 53.7505) < 0.00001
        assert abs(palm["latitude"] - 23.1005) < 0.00001
        assert 2 < palm["crown_radius_m"] < 6
        assert client.get("/v1/farms").json() == []


def test_invalid_image_and_missing_detector_do_not_create_records(
    service, database_url, farm_document
):
    boundary = json.dumps(farm_document["farm"]["boundary"])
    headers = {"Content-Type": "image/tiff", "X-Palm-Boundary": boundary}
    app = create_app(Settings(database_url))
    with TestClient(app) as client:
        assert (
            client.post("/v1/farms/palm-suggestions", content=b"bad", headers=headers).status_code
            == 422
        )
        response = client.post("/v1/farms/palm-suggestions", content=geotiff(), headers=headers)
        assert response.status_code == 503
        assert "ROBOFLOW_API_KEY" in response.json()["detail"]
        assert client.get("/v1/farms").json() == []


def test_detector_failure_has_actionable_status(database_url, farm_document):
    class BrokenDetector:
        model_id = "broken/1"

        def detect(self, _jpeg):
            raise DetectorUnavailable("Detector failed")

    app = create_app(Settings(database_url))
    with TestClient(app) as client:
        app.state.palm_detector = BrokenDetector()
        response = client.post(
            "/v1/farms/palm-suggestions",
            content=geotiff(),
            headers={
                "Content-Type": "image/tiff",
                "X-Palm-Boundary": json.dumps(farm_document["farm"]["boundary"]),
            },
        )
        assert response.status_code == 503
        assert response.json() == {"detail": "Detector failed"}


def test_overlap_boxes_become_one_palm(farm_document):
    data = np.zeros((3, 640, 700), dtype=np.uint8)
    data[0] = np.arange(700, dtype=np.uint8)[None, :]
    with MemoryFile() as memory:
        with memory.open(
            driver="GTiff",
            width=700,
            height=640,
            count=3,
            dtype="uint8",
            crs="EPSG:4326",
            transform=from_origin(53.75, 23.101, 0.000001, 0.000001),
        ) as raster:
            raster.write(data)
        image = memory.read()

    limited = OpenAIPalmDetector("test-key", max_tiles=1)
    limited.detect = lambda _: pytest.fail("Request exceeded the limit before detection")
    with pytest.raises(SuggestionError, match="request limit"):
        suggest_palms(image, Boundary.model_validate(farm_document["farm"]["boundary"]), limited)

    class DuplicateDetector:
        model_id = "duplicate/1"

        def detect(self, jpeg):
            first_pixel = Image.open(io.BytesIO(jpeg)).getpixel((0, 0))[0]
            # Adjacent overlapping tiles contain the same crown at global x=600.
            return [Detection(600 - first_pixel, 320, 30, 30, 0.9)]

    result = suggest_palms(
        image,
        Boundary.model_validate(farm_document["farm"]["boundary"]),
        DuplicateDetector(),
    )
    assert result.tile_count == 2
    assert len(result.suggestions) == 1
    assert len(result.preview.review_tiles) == 2
    sizes = [
        Image.open(io.BytesIO(base64.b64decode(tile.data_url.split(",")[1]))).size
        for tile in result.preview.review_tiles
    ]
    assert sizes == [(640, 640), (60, 640)]
    assert result.preview.review_tiles[0].corners[1] == result.preview.review_tiles[1].corners[0]


def test_large_preview_keeps_native_resolution_review_windows():
    width, height = 1500, 700
    with MemoryFile() as memory:
        with memory.open(
            driver="GTiff",
            width=width,
            height=height,
            count=3,
            dtype="uint8",
            crs="EPSG:4326",
            transform=from_origin(53.75, 23.101, 0.0000005, 0.0000005),
        ) as raster:
            raster.write(np.full((3, height, width), 120, dtype=np.uint8))
        image = memory.read()

    class EmptyDetector:
        model_id = "empty/1"

        def detect(self, _jpeg):
            return []

    boundary = Boundary(
        coordinates=[
            [
                (53.75, 23.101),
                (53.75075, 23.101),
                (53.75075, 23.10065),
                (53.75, 23.10065),
                (53.75, 23.101),
            ]
        ]
    )
    result = suggest_palms(image, boundary, EmptyDetector())
    preview_jpeg = base64.b64decode(result.preview.data_url.split(",")[1])
    assert Image.open(io.BytesIO(preview_jpeg)).size[0] == 1400
    assert len(result.preview.review_tiles) == 6
    sizes = [
        Image.open(io.BytesIO(base64.b64decode(tile.data_url.split(",")[1]))).size
        for tile in result.preview.review_tiles
    ]
    assert sizes == [(640, 640), (640, 640), (220, 640), (640, 60), (640, 60), (220, 60)]


def test_hosted_adapter_keeps_key_in_header_and_reads_prediction(monkeypatch):
    captured = {}

    class Response:
        def raise_for_status(self):
            pass

        def json(self):
            return {
                "predictions": [{"x": 20, "y": 30, "width": 8, "height": 10, "confidence": 0.8}]
            }

    def fake_post(url, **kwargs):
        captured.update(url=url, **kwargs)
        return Response()

    monkeypatch.setattr("httpx.post", fake_post)
    detector = RoboflowPalmDetector("test-secret", "date-palm-crown/4")
    assert detector.detect(b"jpeg") == [Detection(20, 30, 8, 10, 0.8)]
    assert captured["url"] == "https://serverless.roboflow.com/date-palm-crown/4"
    assert captured["headers"]["Authorization"] == "Bearer test-secret"
    assert captured["content"] == base64.b64encode(b"jpeg")


def test_gpt_adapter_sends_jpeg_with_structured_boxes_and_no_fake_score(monkeypatch):
    captured = {}

    class Response:
        def raise_for_status(self):
            pass

        def json(self):
            return {
                "status": "completed",
                "output": [
                    {
                        "type": "message",
                        "content": [
                            {
                                "type": "output_text",
                                "text": json.dumps(
                                    {"detections": [{"x": 50, "y": 50, "width": 7, "height": 7}]}
                                ),
                            }
                        ],
                    }
                ],
            }

    def fake_post(url, **kwargs):
        captured.update(url=url, **kwargs)
        return Response()

    monkeypatch.setattr("httpx.post", fake_post)
    jpeg = io.BytesIO()
    Image.new("RGB", (120, 120), "green").save(jpeg, "JPEG")
    assert OpenAIPalmDetector("test-key").detect(jpeg.getvalue()) == [Detection(50, 50, 7, 7, None)]
    assert captured["url"] == "https://api.openai.com/v1/responses"
    assert captured["headers"]["Authorization"] == "Bearer test-key"
    assert captured["json"]["model"] == "gpt-6.3-astra"
    assert captured["json"]["store"] is False
    assert captured["json"]["input"][1]["content"][1]["image_url"].startswith(
        "data:image/jpeg;base64,"
    )
    assert captured["json"]["text"]["format"]["strict"] is True


def test_gpt_adapter_rejects_incomplete_response(monkeypatch):
    class Response:
        def raise_for_status(self):
            pass

        def json(self):
            return {"status": "incomplete", "output": []}

    monkeypatch.setattr("httpx.post", lambda *_args, **_kwargs: Response())
    jpeg = io.BytesIO()
    Image.new("RGB", (16, 16), "green").save(jpeg, "JPEG")

    with pytest.raises(DetectorUnavailable, match="incomplete"):
        OpenAIPalmDetector("test-key").detect(jpeg.getvalue())


@pytest.mark.parametrize(
    ("status", "code", "message"),
    [
        (401, None, "API key"),
        (429, "rate_limit_exceeded", "rate limit"),
        (429, "credit_balance_exhausted", "credits"),
    ],
)
def test_gpt_adapter_reports_safe_provider_failure(monkeypatch, status, code, message):
    request = httpx.Request("POST", "https://api.openai.com/v1/responses")
    response = httpx.Response(status, request=request, json={"error": {"code": code}})
    monkeypatch.setattr("httpx.post", lambda *_args, **_kwargs: response)
    jpeg = io.BytesIO()
    Image.new("RGB", (16, 16), "green").save(jpeg, "JPEG")

    with pytest.raises(DetectorUnavailable, match=message) as exc:
        OpenAIPalmDetector("test-key").detect(jpeg.getvalue())
    assert "test-key" not in str(exc.value)


def test_provider_switch_routes_to_selected_detector(database_url, farm_document):
    class GPTDetector:
        configured = True
        model_id = "gpt-6.2-sol"

        def detect(self, _jpeg):
            return [Detection(50, 50, 7, 7, None)]

    app = create_app(Settings(database_url))
    with TestClient(app) as client:
        app.state.analysis_service.initialize()
        app.state.palm_detector = FakeDetector()
        app.state.openai_palm_detector = GPTDetector()
        url = "/v1/farms/palm-suggestions"
        options = client.get(url).json()
        assert options["roboflow_configured"] is True
        assert options["openai_configured"] is True
        assert options["openai_model_id"] == "gpt-6.2-sol"
        headers = {
            "Content-Type": "image/tiff",
            "X-Palm-Boundary": json.dumps(farm_document["farm"]["boundary"]),
        }
        gpt = client.post(url + "?provider=openai", content=geotiff(), headers=headers)
        assert gpt.status_code == 200, gpt.text
        assert gpt.json()["model_id"] == "gpt-6.2-sol"
        assert gpt.json()["suggestions"][0]["confidence"] is None
        roboflow = client.post(url, content=geotiff(), headers=headers)
        assert roboflow.status_code == 200, roboflow.text
        assert roboflow.json()["model_id"] == "test-palms/1"
        invalid = client.post(url + "?provider=unknown", content=geotiff(), headers=headers)
        assert invalid.status_code == 422


def test_imported_scene_uses_mapped_color_bands_and_checks_integrity(
    service, database_url, farm_document, tmp_path
):
    import rasterio
    from sqlalchemy.orm import Session

    from app.modules.satellite_processing.adapters.geotiff import inspect_acquisition
    from app.modules.satellite_processing.schemas.records import AcquisitionManifest

    path = tmp_path / "scene.tif"
    with rasterio.open(
        path,
        "w",
        driver="GTiff",
        width=350,
        height=350,
        count=8,
        dtype="uint16",
        crs="EPSG:4326",
        transform=from_origin(53.749, 23.102, 0.00001, 0.00001),
    ) as dataset:
        for index, value in enumerate([0, 400, 1600, 0, 6400, 0, 10000, 0], start=1):
            dataset.write(np.full((350, 350), value, dtype=np.uint16), index)
    manifest = AcquisitionManifest(
        name="Farm scene",
        provider="test",
        sensor="test",
        acquired_at="2026-01-01T00:00:00Z",
        processing_level="surface_reflectance",
        native_resolution_m=1,
        calibration_reference="test",
        raster_path=path.name,
        bands={
            name: dict(index=index, scale=0.0001, offset=0)
            for name, index in [("red", 5), ("green", 3), ("blue", 2), ("nir", 7)]
        },
    )
    record, source = inspect_acquisition(manifest, tmp_path)

    class ColorDetector(FakeDetector):
        def detect(self, jpeg):
            image = Image.open(io.BytesIO(jpeg))
            assert 100 <= image.width <= 102 and 100 <= image.height <= 102
            np.testing.assert_allclose(image.getpixel((50, 50)), [204, 102, 51], atol=3)
            return super().detect(jpeg)

    app = create_app(Settings(database_url))
    with TestClient(app) as client:
        app.state.analysis_service.initialize()
        endpoint = "/v1/farms/palm-suggestions"
        assert client.get(endpoint).json() == {
            "configured": False,
            "roboflow_configured": False,
            "openai_configured": False,
            "openai_model_id": "gpt-6.3-astra",
            "images": [],
        }
        with Session(app.state.engine) as session:
            app.state.analysis_service.satellite.save_acquisition(session, record, str(source))
            session.commit()
        app.state.palm_detector = ColorDetector()
        assert client.get(endpoint).json() == {
            "configured": True,
            "roboflow_configured": True,
            "openai_configured": False,
            "openai_model_id": "gpt-6.3-astra",
            "images": [{"acquisition_id": str(record.acquisition_id), "name": record.name}],
        }
        boundary = farm_document["farm"]["boundary"]
        url = f"{endpoint}/{record.acquisition_id}"
        response = client.post(url, json=boundary)
        assert response.status_code == 200, response.text
        (palm,) = response.json()["suggestions"]
        assert abs(palm["longitude"] - 53.7505) < 0.00002
        assert abs(palm["latitude"] - 23.1005) < 0.00002

        class GPTColorDetector(ColorDetector):
            model_id = "gpt-6.3-astra"

        app.state.openai_palm_detector = GPTColorDetector()
        gpt_response = client.post(url + "?provider=openai", json=boundary)
        assert gpt_response.status_code == 200, gpt_response.text
        assert gpt_response.json()["model_id"] == "gpt-6.3-astra"
        assert client.get("/v1/farms").json() == []
        source.write_bytes(b"changed")
        assert client.post(url, json=boundary).status_code == 422


def test_farm_scale_rgb_upload_and_no_pixels_outside_farm():
    side = 3334
    with MemoryFile() as memory:
        with memory.open(
            driver="GTiff",
            width=side,
            height=side,
            count=3,
            dtype="uint8",
            crs="EPSG:4326",
            transform=from_origin(53.75, 23.101, 0.000003, 0.0000027),
        ) as raster:
            raster.write(np.full((3, side, side), 150, dtype=np.uint8))
        data = memory.read()
    assert len(data) > 32_000_000
    boundary = Boundary(
        coordinates=[
            [
                [53.75025, 23.101],
                [53.761, 23.101],
                [53.761, 23.091],
                [53.75025, 23.091],
                [53.75025, 23.101],
            ]
        ]
    )

    class MaskDetector:
        model_id = "mask/1"

        def __init__(self):
            self.edges = []

        def detect(self, jpeg):
            image = Image.open(io.BytesIO(jpeg))
            self.edges.append(image.getpixel((0, 100))[0])
            assert image.getpixel((320, 320))[0] > 140
            return []

    detector = MaskDetector()
    result = suggest_palms(data, boundary, detector)
    assert result.tile_count == 36
    assert detector.edges.count(0) == 6


def test_slow_detector_fails_without_returning_partial_results(farm_document, monkeypatch):
    class Slow(FakeDetector):
        def detect(self, jpeg):
            time.sleep(0.05)
            return super().detect(jpeg)

    monkeypatch.setattr(suggestions, "DETECTION_SECONDS", 0.001)
    with pytest.raises(DetectorUnavailable, match="timed out"):
        suggest_palms(geotiff(), Boundary.model_validate(farm_document["farm"]["boundary"]), Slow())
