"""Assisted registration must geolocate detections without saving unreviewed palms."""

import base64
import io
import json

import numpy as np
from fastapi.testclient import TestClient
from PIL import Image
from rasterio.io import MemoryFile
from rasterio.transform import from_origin

from app.core.config import Settings
from app.main import create_app
from app.modules.farm_registration.schemas.records import Boundary
from app.modules.farm_registration.services.suggestions import (
    Detection,
    DetectorUnavailable,
    RoboflowPalmDetector,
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
            raster.write(np.zeros((3, height, width), dtype=np.uint8))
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
