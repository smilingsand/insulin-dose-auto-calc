"""T30.2 扫条码：GET /api/barcode/{code}、条码校验、OFF 数据整理、OFF 请求。

测试编号见 proj-info/T30-spec-CN.md 3.1。

全部不联网：路由用 dependency_overrides 换掉查询函数，off_client 用 monkeypatch 换掉 urlopen。
"""

import copy
import io
import json
from pathlib import Path
from urllib.error import HTTPError, URLError

import pytest
from fastapi.testclient import TestClient

from backend.app import off_client
from backend.app.barcode import ProductNotFound, normalize_gtin, parse_off_product
from backend.app.main import app
from backend.app.params import PARAMS
from backend.app.routers.barcode import get_product_fetcher

SAMPLE_CODE = "9300650430419"
SAMPLE = json.loads(
    (Path(__file__).parent / "fixtures" / "off_philly_cream_cheese.json").read_text("utf-8")
)


def sample(**nutriments):
    """样例数据的副本，可覆盖/删除营养字段（值为 ... 表示删除）。"""
    data = copy.deepcopy(SAMPLE)
    n = data["product"]["nutriments"]
    for k, v in nutriments.items():
        if v is ...:
            n.pop(k, None)
        else:
            n[k] = v
    return data


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def use_fetch(fn):
    calls = []

    def fetch(code):
        calls.append(code)
        return fn(code)

    app.dependency_overrides[get_product_fetcher] = lambda: fetch
    return calls


# ---------- B01–B03 条码校验 ----------


def test_b01_sample_barcode_is_valid():
    assert normalize_gtin(SAMPLE_CODE) == SAMPLE_CODE


@pytest.mark.parametrize(
    "raw", ["9300650430418", "93006504304a9", "9300650", "930065043041900", "", "   "]
)
def test_b02_invalid_barcodes(raw):
    assert normalize_gtin(raw) is None


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("012345678905", "012345678905"),
        ("96385074", "96385074"),
        (f"  {SAMPLE_CODE} ", SAMPLE_CODE),
    ],
)
def test_b03_upc_ean8_and_spaces(raw, expected):
    assert normalize_gtin(raw) == expected


def test_b03_non_ascii_digits_rejected():
    assert normalize_gtin("９３００６５０４３０４１９") is None  # 全角数字


def test_b02_invalid_barcode_api(client):
    calls = use_fetch(lambda c: SAMPLE)
    resp = client.get("/api/barcode/9300650430418")
    assert resp.status_code == 400
    assert resp.json() == {"error_code": "BARCODE_INVALID", "field": "code"}
    assert calls == []  # 不合法的条码不去查询


# ---------- B04–B09 OFF 数据整理 ----------


def test_b04_sample_product(client):
    calls = use_fetch(lambda c: SAMPLE)
    resp = client.get(f"/api/barcode/{SAMPLE_CODE}")
    assert resp.status_code == 200
    assert resp.json() == {
        "code": SAMPLE_CODE,
        "name": "CREAM CHEESE",
        "brand": "PHILADELPHIA",
        "carb_per_100g": 2.5,
        "serving_weight_g": 25.0,
        "carb_per_serving": 0.625,
        "warnings": [],
    }
    assert calls == [SAMPLE_CODE]


def test_b05_not_found(client):
    use_fetch(lambda c: {"status": 0, "status_verbose": "product not found"})
    resp = client.get(f"/api/barcode/{SAMPLE_CODE}")
    assert resp.status_code == 404
    assert resp.json() == {"error_code": "BARCODE_NOT_FOUND", "field": "code"}


@pytest.mark.parametrize("payload", [{"status": 1}, {"status": 1, "product": None}, [], None])
def test_b05_malformed_payload_is_not_found(payload):
    with pytest.raises(ProductNotFound):
        parse_off_product(SAMPLE_CODE, payload)


def test_b06_no_carb():
    p = parse_off_product(SAMPLE_CODE, sample(carbohydrates_100g=..., carbohydrates_serving=...))
    assert p.carb_per_100g is None and p.carb_per_serving is None
    assert p.warnings == ["BARCODE_NO_CARB"]


def test_b06_per_serving_only_is_usable():
    """没有每 100 g、但有每份碳水和每份重量时可以按“每份”预填，不算没有碳水。"""
    p = parse_off_product(SAMPLE_CODE, sample(carbohydrates_100g=...))
    assert (p.carb_per_100g, p.carb_per_serving, p.serving_weight_g) == (None, 0.625, 25.0)
    assert p.warnings == []


@pytest.mark.parametrize("value", [120, -1, 100.01])
def test_b07_carb_out_of_range(value):
    p = parse_off_product(SAMPLE_CODE, sample(carbohydrates_100g=value))
    assert p.carb_per_100g is None and p.carb_per_serving is None
    assert p.warnings == ["BARCODE_CARB_OUT_OF_RANGE"]


@pytest.mark.parametrize("value", [0, 100])
def test_b08_range_boundaries_are_valid(value):
    p = parse_off_product(SAMPLE_CODE, sample(carbohydrates_100g=value))
    assert p.carb_per_100g == value
    assert p.warnings == []


@pytest.mark.parametrize("value", ["2.5", "2,5", True, None, float("nan")])
def test_b09_non_numeric_carb_is_missing(value):
    p = parse_off_product(SAMPLE_CODE, sample(carbohydrates_100g=value, carbohydrates_serving=...))
    assert p.carb_per_100g is None
    assert p.warnings == ["BARCODE_NO_CARB"]


@pytest.mark.parametrize(
    ("quantity", "unit", "expected"),
    [(25, "g", 25.0), ("25", None, 25.0), ("25", "ml", None), ("abc", "g", None), (0, "g", None)],
)
def test_serving_weight_only_in_grams(quantity, unit, expected):
    data = sample()
    data["product"]["serving_quantity"] = quantity
    data["product"]["serving_quantity_unit"] = unit
    assert parse_off_product(SAMPLE_CODE, data).serving_weight_g == expected


def test_name_and_brand_fallbacks():
    data = sample()
    data["product"].update(
        product_name="  ", product_name_en="Cream cheese", brands="Philadelphia, Mondelez"
    )
    p = parse_off_product(SAMPLE_CODE, data)
    assert (p.name, p.brand) == ("Cream cheese", "Philadelphia")


# ---------- B10–B11 OFF 请求 ----------


def test_b10_lookup_failed(client):
    def boom(code):
        raise off_client.LookupFailed("timeout")

    use_fetch(boom)
    resp = client.get(f"/api/barcode/{SAMPLE_CODE}")
    assert resp.status_code == 502
    assert resp.json() == {"error_code": "BARCODE_LOOKUP_FAILED", "field": None}


class _Resp(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


def test_b11_request_has_only_code_fields_and_generic_agent(monkeypatch):
    seen = {}

    def fake_urlopen(req, timeout):
        seen["url"], seen["headers"], seen["timeout"] = (
            req.full_url,
            dict(req.header_items()),
            timeout,
        )
        return _Resp(json.dumps(SAMPLE).encode())

    monkeypatch.setattr(off_client, "urlopen", fake_urlopen)
    assert off_client.fetch_product(SAMPLE_CODE) == SAMPLE
    assert seen["url"].startswith(
        f"https://world.openfoodfacts.org/api/v2/product/{SAMPLE_CODE}.json?fields="
    )
    assert "nutriments" in seen["url"]
    assert seen["headers"]["User-agent"] == "MealtimeInsulinDose/1.0"
    assert seen["timeout"] == float(PARAMS.barcode.lookup_timeout_s)


def _raise(exc):
    def fake_urlopen(req, timeout):
        raise exc

    return fake_urlopen


def test_b10_off_404_means_not_found(monkeypatch):
    err = HTTPError("u", 404, "Not Found", {}, io.BytesIO(b"{}"))
    monkeypatch.setattr(off_client, "urlopen", _raise(err))
    assert off_client.fetch_product(SAMPLE_CODE) == {"status": 0}


@pytest.mark.parametrize(
    "exc",
    [HTTPError("u", 500, "err", {}, io.BytesIO(b"")), URLError("offline"), TimeoutError()],
)
def test_b10_network_errors(monkeypatch, exc):
    monkeypatch.setattr(off_client, "urlopen", _raise(exc))
    with pytest.raises(off_client.LookupFailed):
        off_client.fetch_product(SAMPLE_CODE)


def test_b10_invalid_json(monkeypatch):
    monkeypatch.setattr(off_client, "urlopen", lambda req, timeout: _Resp(b"<html>"))
    with pytest.raises(off_client.LookupFailed):
        off_client.fetch_product(SAMPLE_CODE)


# ---------- B12–B14 ----------


def test_b12_response_has_codes_only(client):
    use_fetch(lambda c: sample(carbohydrates_100g=..., carbohydrates_serving=...))
    body = client.get(f"/api/barcode/{SAMPLE_CODE}").json()
    assert body["warnings"] == ["BARCODE_NO_CARB"]
    assert set(body) == {
        "code",
        "name",
        "brand",
        "carb_per_100g",
        "serving_weight_g",
        "carb_per_serving",
        "warnings",
    }


def test_b13_recognize_still_not_implemented(client):
    resp = client.post("/api/recognize")
    assert resp.status_code == 501
    assert resp.json() == {"error_code": "NOT_IMPLEMENTED", "field": None}


def test_b14_recognition_and_barcode_params():
    assert PARAMS.recognition.food_photo_enabled is False  # T30.4 之前不显示“拍食物”
    # 第二版（2026-12-21）：找不到条码时识别营养表，预填后须用户勾选“已核对”
    assert PARAMS.recognition.nutrition_photo_enabled is True
    assert PARAMS.recognition.image_max_px >= 200
    assert set(PARAMS.recognition.ocr_languages) == {"eng", "chi_sim"}
    assert PARAMS.recognition.ocr_page_seg_mode == 4  # 整张图当一栏逐行读（2026-12-22）
    assert PARAMS.barcode.lookup_timeout_s > 0
