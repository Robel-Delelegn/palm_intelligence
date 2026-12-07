"""Hand-computed pixel math, extraction geometry and persisted API behavior."""

from datetime import UTC, datetime
from uuid import uuid4

import httpx
import numpy as np
import pytest
import rasterio
from fastapi.testclient import TestClient
from pyproj import Transformer
from rasterio.transform import from_origin
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.analysis import AnalysisRequest, AnalysisService
from app.core.config import Settings
from app.database.connection import build_engine
from app.main import create_app
from app.modules.farm_registration.schemas.records import FarmImport, PalmRecord
from app.modules.satellite_processing.adapters.geotiff import ImageryError, inspect_acquisition
from app.modules.satellite_processing.adapters.rgb_map import fetch_tile, proxy_bands
from app.modules.satellite_processing.repositories.sql import RunRow
from app.modules.satellite_processing.schemas.records import AcquisitionManifest, BandDefinition
from app.modules.satellite_processing.services.extraction import extract_crown
from app.modules.spectral_analysis.services.indices import calculate_indices


def raster_fixture(tmp_path, *, pixel_size=0.5, nodata=False):
    x, y = Transformer.from_crs(4326, 32639, always_xy=True).transform(53.7502, 23.1002)
    path = tmp_path / "scene.tif"
    pixels = np.empty((4, 80, 80), dtype=np.uint16)
    # Deliberately shuffled bands; scale + offset must both be applied.
    pixels[0], pixels[1], pixels[2], pixels[3] = 3000, 7000, 4000, 5000
    if nodata:
        pixels[:] = 65535
    with rasterio.open(
        path,
        "w",
        driver="GTiff",
        count=4,
        width=80,
        height=80,
        dtype="uint16",
        crs=32639,
        transform=from_origin(x - 40 * pixel_size, y + 40 * pixel_size, pixel_size, pixel_size),
        nodata=65535,
    ) as dst:
        dst.write(pixels)
    return AcquisitionManifest(
        name="Known reflectance test",
        provider="Test fixture",
        sensor="Test",
        acquired_at=datetime(2024, 5, 3, tzinfo=UTC),
        is_synthetic=True,
        source_kind="synthetic",
        processing_level="surface_reflectance",
        native_resolution_m=pixel_size,
        calibration_reference="Synthetic DN * 0.0001 - 0.1",
        raster_path=str(path),
        bands={
            name: BandDefinition(index=index, scale=0.0001, offset=-0.1)
            for name, index in [("red", 1), ("nir", 2), ("green", 3), ("red_edge", 4)]
        },
    )


def palm_fixture():
    return PalmRecord(
        palm_id=uuid4(),
        farm_id=uuid4(),
        label="P001",
        longitude=53.7502,
        latitude=23.1002,
        crown_radius_m=3,
        crown_radius_source="estimated",
        is_synthetic=True,
        registered_at=datetime.now(UTC),
    )


def test_indices_are_calculated_per_pixel_before_aggregation():
    values = {
        "nir": np.array([0.6, 0.3, 0.9]),
        "red": np.array([0.2, 0.2, 0.1]),
        "green": np.array([0.3, 0.1, 0.3]),
        "red_edge": np.array([0.4, 0.2, 0.3]),
    }
    result = calculate_indices(uuid4(), values, np.ones(3, dtype=bool), quality_sufficient=True)
    actual = {item.name: item.statistics for item in result.indices}
    assert actual["ndvi"].median == pytest.approx(0.5)
    assert actual["ndvi"].mean == pytest.approx((0.5 + 0.2 + 0.8) / 3)
    assert actual["ndre"].median == pytest.approx(0.2)
    assert actual["gndvi"].median == pytest.approx(0.5)
    assert actual["savi"].median == pytest.approx(1.5 * 0.4 / 1.3)
    assert actual["ndvi"].mean != pytest.approx((0.6 - 0.1666667) / (0.6 + 0.1666667))


def test_missing_bands_masks_and_zero_denominators_are_not_fake_values():
    values = {"nir": np.array([0.0, 0.6, np.nan]), "red": np.array([0.0, 0.2, 0.1])}
    result = calculate_indices(
        uuid4(), values, np.array([True, False, True]), quality_sufficient=True
    )
    assert result.indices[0].statistics is None
    assert "denominator" in result.indices[0].unavailable_reason
    assert "missing" in result.indices[1].unavailable_reason
    assert result.indices[3].statistics.median == 0  # SAVI denominator includes L.
    assert all(
        i.statistics is None
        for i in calculate_indices(
            uuid4(), values, np.ones(3, dtype=bool), quality_sufficient=False
        ).indices
    )
    with pytest.raises(ValueError):
        calculate_indices(uuid4(), values, np.ones(2, dtype=bool), quality_sufficient=True)


def test_rgb_substitutions_use_actual_channels_not_random_numbers():
    values = proxy_bands(np.array([[[204, 102, 51]]], dtype=np.uint8))
    assert values[:, 0, 0] == pytest.approx([0.8, 0.2, 0.4, 0.6])
    indices = calculate_indices(
        uuid4(),
        dict(zip(["nir", "red", "green", "red_edge"], values, strict=True)),
        np.ones((1, 1), bool),
        quality_sufficient=True,
    )
    assert [i.statistics.median for i in indices.indices] == pytest.approx([0.6, 1 / 7, 1 / 3, 0.6])


def test_map_placeholder_tiles_are_rejected_even_with_http_200():
    def handler(request):
        return httpx.Response(200, json={"data": [0]})

    with (
        httpx.Client(transport=httpx.MockTransport(handler)) as client,
        pytest.raises(ImageryError, match="unavailable"),
    ):
        fetch_tile(client, 1, 1)


def test_metric_circle_calibration_and_saved_pixel_artifact(tmp_path):
    manifest = raster_fixture(tmp_path)
    acquisition, path = inspect_acquisition(manifest, tmp_path)
    palm = palm_fixture()
    with rasterio.open(path) as raster:
        pixels = extract_crown(raster, acquisition, palm, uuid4(), tmp_path)
    quality = pixels.observation.quality
    assert quality.status == "usable"
    assert quality.valid_pixel_count == quality.crown_pixel_count
    assert quality.valid_pixel_count == pytest.approx(np.pi * 3**2 / 0.5**2, abs=6)
    assert pixels.observation.band_values["nir"].median == pytest.approx(0.6)
    assert pixels.observation.band_values["red"].median == pytest.approx(0.2)
    assert quality.pixel_size_m == pytest.approx((0.5, 0.5), rel=0.01)
    artifact = tmp_path / f"{pixels.observation.observation_id}.npz"
    with np.load(artifact) as persisted:
        assert np.array_equal(persisted["valid_mask"], pixels.valid)
    result = calculate_indices(
        pixels.observation.observation_id, pixels.values, pixels.valid, quality_sufficient=True
    )
    assert result.indices[0].statistics.median == pytest.approx(0.5)


@pytest.mark.parametrize("mode", ["nodata", "outside", "coarse", "unknown_radius"])
def test_insufficient_crowns_withhold_numbers(tmp_path, mode):
    manifest = raster_fixture(
        tmp_path, pixel_size=10 if mode == "coarse" else 0.5, nodata=mode == "nodata"
    )
    acquisition, path = inspect_acquisition(manifest, tmp_path)
    palm = palm_fixture()
    if mode == "outside":
        palm = palm.model_copy(update={"latitude": 23.11})
    if mode == "unknown_radius":
        palm = palm.model_copy(update={"crown_radius_m": None, "crown_radius_source": None})
    with rasterio.open(path) as raster:
        pixels = extract_crown(raster, acquisition, palm, uuid4(), tmp_path)
    assert pixels.observation.quality.status == "insufficient_data"
    assert pixels.observation.quality.reasons
    result = calculate_indices(
        pixels.observation.observation_id, pixels.values, pixels.valid, quality_sufficient=False
    )
    assert all(i.statistics is None for i in result.indices)


def test_api_persists_results_and_marks_changed_geometry_stale(
    service, database_url, farm_document, tmp_path
):
    data = FarmImport.model_validate(farm_document)
    data.farm.is_synthetic = False
    service.import_farm(data)
    engine = build_engine(database_url)
    analysis = AnalysisService(engine, service, tmp_path / "analysis")
    analysis.initialize()
    acquisition = analysis.import_acquisition(raster_fixture(tmp_path), tmp_path)
    path = f"/v1/farms/{data.farm.farm_id}/analysis"
    with TestClient(create_app(Settings(database_url, tmp_path / "analysis"))) as client:
        assert client.get(path).json()["run_id"] is None
        assert (
            client.post(
                path, json={"source": "acquisition", "raster_path": "/tmp/secret.tif"}
            ).status_code
            == 422
        )
        response = client.post(
            path, json={"source": "acquisition", "acquisition_id": str(acquisition.acquisition_id)}
        )
        assert response.status_code == 200, response.text
        result = response.json()
        assert len(result["palms"]) == 5
        assert "local_path" not in response.text and "raster_path" not in response.text
        assert result["palms"][0]["stale"] is False
    with TestClient(create_app(Settings(database_url, tmp_path / "analysis"))) as client:
        assert client.get(path).json() == result
        data.palms[0].crown_radius_m = 4
        data.palms[0].crown_radius_source = "estimated"
        service.update_registration(data, expected_revision=1)
        refreshed = client.get(path).json()
        assert refreshed["palms"][0]["stale"] is True
        assert all(not r["stale"] for r in refreshed["palms"][1:])
    # A changed source must never silently recompute under the old source identity.
    with (tmp_path / "scene.tif").open("ab") as stream:
        stream.write(b"changed")
    with pytest.raises(ImageryError, match="changed"):
        analysis.process(
            data.farm.farm_id,
            AnalysisRequest(source="acquisition", acquisition_id=acquisition.acquisition_id),
        )
    with Session(engine) as session:
        assert len(session.scalars(select(RunRow)).all()) == 1
    assert not list((tmp_path / "analysis").glob(".*.tmp"))
    engine.dispose()


def test_failed_run_rolls_back_files_and_keeps_previous_results(
    service, database_url, farm_document, tmp_path, monkeypatch
):
    data = FarmImport.model_validate(farm_document)
    data.farm.is_synthetic = False
    service.import_farm(data)
    engine = build_engine(database_url)
    analysis = AnalysisService(engine, service, tmp_path / "analysis")
    analysis.initialize()
    acquisition = analysis.import_acquisition(raster_fixture(tmp_path), tmp_path)

    def fail(*args):
        raise RuntimeError("simulated persistence failure")

    monkeypatch.setattr(analysis.indices, "save", fail)
    with pytest.raises(RuntimeError, match="simulated"):
        analysis.process(
            data.farm.farm_id,
            AnalysisRequest(source="acquisition", acquisition_id=acquisition.acquisition_id),
        )
    assert analysis.latest(data.farm.farm_id).run_id is None
    assert list((tmp_path / "analysis").iterdir()) == []
    engine.dispose()


def test_rgb_pipeline_extracts_and_persists_the_same_source_pixels(
    service, database_url, farm_document, tmp_path, monkeypatch
):
    from app.modules.satellite_processing.adapters import rgb_map

    data = FarmImport.model_validate(farm_document)
    service.import_farm(data)
    engine = build_engine(database_url)
    analysis = AnalysisService(engine, service, tmp_path / "analysis")
    analysis.initialize()
    rgb = np.broadcast_to(np.array([204, 102, 51], dtype=np.uint8), (256, 256, 3))
    monkeypatch.setattr(rgb_map, "fetch_tile", lambda *args: rgb)
    result = analysis.process(data.farm.farm_id, AnalysisRequest())
    assert result.acquisition.source_kind == "rgb_proxy"
    assert result.acquisition.acquired_at is None
    assert result.acquisition.native_resolution_m is None
    assert result.acquisition.processing_level == "normalized_rgb_proxy"
    first = result.palms[0]
    assert first.observation.quality.valid_fraction == 1
    assert [i.statistics.median for i in first.calculation.indices] == pytest.approx(
        [0.6, 1 / 7, 1 / 3, 0.6]
    )
    assert analysis.latest(data.farm.farm_id) == result
    saved = analysis.satellite.acquisition(result.acquisition.acquisition_id)
    from pathlib import Path

    assert Path(saved[1]).is_file()
    assert Path(saved[1]).parent.name == str(result.run_id)
    engine.dispose()
