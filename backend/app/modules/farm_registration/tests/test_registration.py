from copy import deepcopy

import pytest
from pydantic import ValidationError

from app.modules.farm_registration.repositories.interface import ImportConflict
from app.modules.farm_registration.schemas.records import FarmImport


def test_import_retries_preserve_ids_timestamps_and_synthetic_provenance(service, farm_document):
    data = FarmImport.model_validate(farm_document)
    assert service.import_farm(data).outcome == "created"
    original_farm = service.get_farm(data.farm.farm_id)
    original_palms = service.list_palms(data.farm.farm_id)
    reversed_data = data.model_copy(update={"palms": list(reversed(data.palms))})
    assert service.import_farm(reversed_data).outcome == "unchanged"
    assert service.get_farm(data.farm.farm_id) == original_farm
    assert service.list_palms(data.farm.farm_id) == original_palms
    assert len(original_palms) == 5
    assert all(p.is_synthetic and p.farm_id == original_farm.farm_id for p in original_palms)
    assert original_palms[0].crown_radius_source == "estimated"
    assert original_palms[2].crown_radius_m is None
    assert original_farm.registered_at.utcoffset().total_seconds() == 0


def test_modified_existing_import_is_rejected_without_changes(service, farm_document):
    original = FarmImport.model_validate(farm_document)
    service.import_farm(original)
    farm_document["palms"][0]["longitude"] = 53.7503
    with pytest.raises(ImportConflict, match="different data"):
        service.import_farm(FarmImport.model_validate(farm_document))
    assert service.list_palms(original.farm.farm_id)[0].longitude == 53.7502


def test_duplicate_palm_id_in_another_farm_rolls_back_entire_import(service, farm_document):
    original = FarmImport.model_validate(farm_document)
    service.import_farm(original)
    farm_document["farm"]["farm_id"] = "00000000-0000-4000-8000-000000000002"
    farm_document["palms"][0]["palm_id"] = "00000000-0000-4000-8000-000000000999"
    with pytest.raises(ImportConflict):
        service.import_farm(FarmImport.model_validate(farm_document))
    assert len(service.list_farms()) == 1
    assert len(service.list_palms(original.farm.farm_id)) == 5


@pytest.mark.parametrize(
    "coordinate,value",
    [
        ("longitude", 181),
        ("latitude", -91),
        ("latitude", float("nan")),
        ("longitude", float("inf")),
        ("latitude", 53.7502),
    ],
)
def test_invalid_or_out_of_farm_coordinates_are_rejected(farm_document, coordinate, value):
    farm_document["palms"][0][coordinate] = value
    with pytest.raises(ValidationError):
        FarmImport.model_validate(farm_document)


def test_palm_on_outer_boundary_is_included(farm_document):
    farm_document["palms"][0].update(longitude=53.75, latitude=23.1)
    assert FarmImport.model_validate(farm_document)


def test_palm_in_polygon_hole_is_excluded(farm_document):
    farm_document["farm"]["boundary"]["coordinates"].append(
        [
            [53.7501, 23.1001],
            [53.7503, 23.1001],
            [53.7503, 23.1003],
            [53.7501, 23.1003],
            [53.7501, 23.1001],
        ]
    )
    with pytest.raises(ValidationError, match="outside farm boundary"):
        FarmImport.model_validate(farm_document)


@pytest.mark.parametrize(
    "ring",
    [
        [[53, 23], [54, 23], [54, 24], [53, 24]],  # Not closed.
        [[53, 23], [54, 24], [53, 24], [54, 23], [53, 23]],  # Self intersection.
        [[53, 23], [53.5, 23], [54, 23], [53, 23]],  # Zero area.
        [[181, 23], [182, 23], [182, 24], [181, 23]],  # Invalid longitude.
    ],
)
def test_invalid_boundaries_are_rejected(farm_document, ring):
    farm_document["farm"]["boundary"]["coordinates"] = [ring]
    with pytest.raises(ValidationError):
        FarmImport.model_validate(farm_document)


@pytest.mark.parametrize(
    "change",
    [
        {"crown_radius_m": 0},
        {"crown_radius_m": -3},
        {"crown_radius_source": None},
        {"crown_radius_m": None},
        {"crown_radius_m": float("inf")},
    ],
)
def test_crown_radius_requires_valid_value_and_provenance(farm_document, change):
    farm_document["palms"][0].update(change)
    with pytest.raises(ValidationError):
        FarmImport.model_validate(farm_document)


@pytest.mark.parametrize("field", ["palm_id", "label"])
def test_duplicate_ids_or_labels_in_file_are_rejected(farm_document, field):
    farm_document["palms"][1][field] = farm_document["palms"][0][field]
    with pytest.raises(ValidationError, match="duplicate"):
        FarmImport.model_validate(farm_document)


def test_missing_provenance_and_unknown_fields_are_rejected(farm_document):
    missing = deepcopy(farm_document)
    del missing["farm"]["is_synthetic"]
    with pytest.raises(ValidationError):
        FarmImport.model_validate(missing)
    farm_document["palms"][0]["health_status"] = "healthy"
    with pytest.raises(ValidationError):
        FarmImport.model_validate(farm_document)
