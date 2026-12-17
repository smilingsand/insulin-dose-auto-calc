import json

import pytest
from fastapi.testclient import TestClient

from backend.app import config
from backend.app.data_loader import load_dataset
from backend.app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


@pytest.mark.parametrize("dataset_id", list(config.DATASETS))
def test_item_count_matches_json_meta(dataset_id):
    path = config.DATASETS[dataset_id]
    meta = json.loads(path.read_text(encoding="utf-8"))["meta"]
    ds = load_dataset(dataset_id, path)
    assert len(ds.items) == meta["item_count"]
    assert len(ds.by_id) == meta["item_count"]  # id 无重复


def test_food_item_fields():
    ds = load_dataset("cn_food", config.DATASETS["cn_food"])
    assert any(i.aliases for i in ds.items)
    item = ds.items[0]
    assert set(item.nutrients) == {
        "energy_kj", "protein_g", "fat_g", "carb_g", "fiber_g", "sodium_mg"
    }
    aus = load_dataset("ausnut2023", config.DATASETS["ausnut2023"])
    assert sum(i.sugar_alcohol_flag for i in aus.items) == 69


def test_datasets_endpoint(client):
    r = client.get("/api/datasets")
    assert r.status_code == 200
    got = {d["id"]: d["item_count"] for d in r.json()}
    assert got == {"ausnut2023": 3741, "cn_food": 1354}


def test_dataset_not_found(client):
    r = client.get("/api/datasets/nope")
    assert r.status_code == 404
    assert r.json() == {"error_code": "DATASET_NOT_FOUND", "field": "dataset"}
