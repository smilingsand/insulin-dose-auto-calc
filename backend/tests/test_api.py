"""T07：/api/foods/*、/api/calculate、/api/recognize。

医疗参数只是测试数据（同 ARCHITECTURE 4.4），不是应用默认值。
"""

import pytest
from fastapi.testclient import TestClient

from backend.app.main import app

NORMAL_FOOD = ("ausnut2023", "F003651")  # Dumpling, savoury, meat, fried：28.1 g/100g
SUGAR_ALCOHOL_FOOD = ("ausnut2023", "F004760")  # Juice, prune, commercial：带糖醇标记
CN_FOOD = ("cn_food", "259")  # 小麦粉(标准粉)：73.6 g/100g


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def db_item(food=NORMAL_FOOD, weight_g=150):
    return {"source": "database", "dataset": food[0], "food_id": food[1], "weight_g": weight_g}


def body(items=None, **overrides):
    b = {
        "items": items if items is not None else [db_item()],
        "bg_mmol": 8.0,
        "icr": 10,
        "isf": 2,
        "target_bg": 6.0,
        "dose_min": None,
        "dose_max": None,
    }
    b.update(overrides)
    return b


def assert_error(resp, status, code, field):
    assert resp.status_code == status, resp.text
    assert resp.json() == {"error_code": code, "field": field}


# ---------- /api/foods ----------


def test_search_returns_fields_and_score(client):
    resp = client.get("/api/foods/search", params={"dataset": "ausnut2023", "q": "banan"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["warnings"] == []
    hits = data["items"]
    assert hits
    first = hits[0]
    assert "banana" in first["name_en"].lower()
    assert set(first) >= {
        "id", "name_en", "name_zh", "category", "carb_per_100g",
        "sugar_alcohol_flag", "nutrients", "score", "match",
    }
    assert set(first["nutrients"]) == {
        "energy_kj", "protein_g", "fat_g", "carb_g", "fiber_g", "sodium_mg",
    }


def test_search_chinese_and_limit(client):
    resp = client.get("/api/foods/search", params={"dataset": "cn_food", "q": "米", "limit": 5})
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["items"]) == 5
    assert data["match_count"] == 66  # 总数不受 limit 影响
    assert data["warnings"] == ["SEARCH_TOO_MANY_RESULTS"]


def test_search_empty_query(client):
    resp = client.get("/api/foods/search", params={"dataset": "cn_food", "q": " "})
    assert resp.json() == {"items": [], "match_count": 0, "warnings": []}


@pytest.mark.parametrize(
    ("dataset", "q", "count", "warn"),
    [
        ("ausnut2023", "米", 158, True),
        ("ausnut2023", "egg", 56, True),
        ("ausnut2023", "banana", 14, False),
        ("ausnut2023", "bananna", 0, False),  # 只有模糊补充，不算命中
    ],
)
def test_search_too_many_results_warning(client, dataset, q, count, warn):
    data = client.get("/api/foods/search", params={"dataset": dataset, "q": q}).json()
    assert data["match_count"] == count
    assert data["warnings"] == (["SEARCH_TOO_MANY_RESULTS"] if warn else [])
    assert len(data["items"]) >= min(count, 200)  # 提示不影响结果照常返回


@pytest.mark.parametrize("limit", [0, 201])
def test_search_limit_out_of_range(client, limit):
    resp = client.get("/api/foods/search", params={"dataset": "cn_food", "q": "米", "limit": limit})
    assert_error(resp, 422, "VALUE_OUT_OF_RANGE", "limit")


def test_search_unknown_dataset(client):
    resp = client.get("/api/foods/search", params={"dataset": "nope", "q": "rice"})
    assert_error(resp, 404, "DATASET_NOT_FOUND", "dataset")


def test_search_missing_dataset_param(client):
    resp = client.get("/api/foods/search", params={"q": "rice"})
    assert_error(resp, 422, "INVALID_REQUEST", "dataset")


def test_food_detail(client):
    resp = client.get("/api/foods/ausnut2023/F004760")
    assert resp.status_code == 200
    data = resp.json()
    assert data["id"] == "F004760"
    assert data["carb_per_100g"] == 12.3
    assert data["sugar_alcohol_flag"] is True
    assert "nutrients" in data


def test_food_detail_not_found(client):
    assert_error(client.get("/api/foods/ausnut2023/NOPE"), 404, "FOOD_NOT_FOUND", "id")


def test_food_detail_unknown_dataset(client):
    assert_error(client.get("/api/foods/nope/F004760"), 404, "DATASET_NOT_FOUND", "dataset")


# ---------- /api/calculate：正常 ----------


def test_calculate_database_item(client):
    resp = client.post("/api/calculate", json=body())
    assert resp.status_code == 200, resp.text
    assert resp.json() == {
        "items": [{"carb_per_100g": 28.1, "weight_g": 150, "carb_g": 42.15}],
        "total_carb_g": 42.15,
        "meal_part": 4.215,
        "correction_part": 1.0,
        "raw_dose": 5.215,
        "dose": 5,
        "warnings": [],
    }


def test_calculate_ignores_client_carb_for_database_item(client):
    item = db_item() | {"carb_per_100g": 99}
    resp = client.post("/api/calculate", json=body([item]))
    assert resp.status_code == 200
    assert resp.json()["items"][0]["carb_per_100g"] == 28.1
    assert resp.json()["dose"] == 5


def test_calculate_cn_food(client):
    resp = client.post("/api/calculate", json=body([db_item(CN_FOOD, 100)], bg_mmol=6.0))
    data = resp.json()
    assert data["total_carb_g"] == 73.6
    assert data["raw_dose"] == 7.36
    assert data["dose"] == 7


def test_calculate_label_item(client):
    item = {"source": "label", "carb_per_100g": 60, "weight_g": 100, "name": "cereal"}
    resp = client.post("/api/calculate", json=body([item]))
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_carb_g"] == 60
    assert data["dose"] == 7


def test_calculate_float_trap(client):
    # ARCHITECTURE 4.4 #6：30/10 + (6.6-6.0)/0.2 = 6，不能因浮点误差变成 5
    item = {"source": "label", "carb_per_100g": 30, "weight_g": 100}
    resp = client.post("/api/calculate", json=body([item], bg_mmol=6.6, isf=0.2))
    assert resp.json()["dose"] == 6
    assert resp.json()["raw_dose"] == 6.0


def test_calculate_rounded_down_warning(client):
    item = {"source": "label", "carb_per_100g": 59, "weight_g": 100}
    resp = client.post("/api/calculate", json=body([item], bg_mmol=6.0))
    data = resp.json()
    assert (data["raw_dose"], data["dose"]) == (5.9, 5)
    assert data["warnings"] == ["DOSE_ROUNDED_DOWN"]


def test_calculate_clamped_to_zero(client):
    item = {"source": "label", "carb_per_100g": 0, "weight_g": 100}
    resp = client.post("/api/calculate", json=body([item], bg_mmol=4.0))
    data = resp.json()
    assert data["raw_dose"] == -1.0
    assert data["dose"] == 0
    assert data["warnings"] == ["DOSE_CLAMPED_TO_ZERO"]


# ---------- 剂量上下限：只提示，不截断 ----------


def test_dose_above_max_not_truncated(client):
    item = {"source": "label", "carb_per_100g": 100, "weight_g": 200}
    resp = client.post("/api/calculate", json=body([item], bg_mmol=12.0, dose_max=20))
    data = resp.json()
    assert data["dose"] == 23
    assert data["warnings"] == ["DOSE_ABOVE_MAX"]


def test_dose_below_min_not_raised(client):
    item = {"source": "label", "carb_per_100g": 20, "weight_g": 100}
    resp = client.post("/api/calculate", json=body([item], bg_mmol=6.0, dose_min=3))
    data = resp.json()
    assert data["dose"] == 2
    assert data["warnings"] == ["DOSE_BELOW_MIN"]


# ---------- 糖醇警告 ----------


def test_sugar_alcohol_warning(client):
    resp = client.post("/api/calculate", json=body([db_item(SUGAR_ALCOHOL_FOOD, 100)]))
    data = resp.json()
    assert data["items"][0]["carb_per_100g"] == 12.3
    assert "CARB_SUGAR_ALCOHOL" in data["warnings"]


def test_no_sugar_alcohol_warning_for_label_or_normal_food(client):
    assert "CARB_SUGAR_ALCOHOL" not in client.post("/api/calculate", json=body()).json()["warnings"]


# ---------- 纤维缺失警告（中国表） ----------

CN_FIBER_UNKNOWN_FOOD = ("cn_food", "259")  # 小麦粉(标准粉)：无纤维数据，碳水未扣纤维
CN_FIBER_KNOWN_FOOD = ("cn_food", "284")  # 有纤维数据，已扣除


def test_fiber_unknown_warning_and_flag(client):
    data = client.post("/api/calculate", json=body([db_item(CN_FIBER_UNKNOWN_FOOD, 100)])).json()
    assert "CARB_FIBER_UNKNOWN" in data["warnings"]
    hit = client.get(f"/api/foods/{CN_FIBER_UNKNOWN_FOOD[0]}/{CN_FIBER_UNKNOWN_FOOD[1]}").json()
    assert hit["fiber_unknown_flag"] is True


def test_no_fiber_warning_when_fiber_known_or_other_dataset_or_label(client):
    items = (
        db_item(CN_FIBER_KNOWN_FOOD, 100),
        db_item(NORMAL_FOOD, 100),
        {"source": "label", "carb_per_100g": 20, "weight_g": 100},
    )
    for item in items:
        warnings = client.post("/api/calculate", json=body([item])).json()["warnings"]
        assert "CARB_FIBER_UNKNOWN" not in warnings
    known = client.get(f"/api/foods/{CN_FIBER_KNOWN_FOOD[0]}/{CN_FIBER_KNOWN_FOOD[1]}").json()
    assert known["fiber_unknown_flag"] is False


# ---------- BG_HYPO 边界 ----------


def test_bg_3_9_rejected_as_hypo(client):
    resp = client.post("/api/calculate", json=body(bg_mmol=3.9))
    assert_error(resp, 422, "BG_HYPO", "bg_mmol")


def test_bg_4_0_calculates(client):
    resp = client.post("/api/calculate", json=body(bg_mmol=4.0))
    assert resp.status_code == 200
    assert resp.json()["correction_part"] == -1.0


def test_bg_1_0_is_hypo_not_out_of_range(client):
    assert_error(client.post("/api/calculate", json=body(bg_mmol=1.0)), 422, "BG_HYPO", "bg_mmol")


def test_hypo_reported_before_other_range_errors(client):
    resp = client.post("/api/calculate", json=body(bg_mmol=3.0, icr=0))
    assert_error(resp, 422, "BG_HYPO", "bg_mmol")


# ---------- 越界（PRD 2.4） ----------

OUT_OF_RANGE = [
    ({"bg_mmol": 0.9}, "bg_mmol"),
    ({"bg_mmol": 33.4}, "bg_mmol"),
    ({"icr": 0}, "icr"),
    ({"icr": -1}, "icr"),
    ({"icr": 100.1}, "icr"),
    ({"isf": 0}, "isf"),
    ({"isf": 20.1}, "isf"),
    ({"target_bg": 2.9}, "target_bg"),
    ({"target_bg": 15.1}, "target_bg"),
    ({"dose_min": -1}, "dose_min"),
    ({"dose_max": 100.5}, "dose_max"),
    ({"dose_min": 10, "dose_max": 5}, "dose_min"),
]


@pytest.mark.parametrize(("overrides", "field"), OUT_OF_RANGE)
def test_param_out_of_range(client, overrides, field):
    resp = client.post("/api/calculate", json=body(**overrides))
    assert_error(resp, 422, "VALUE_OUT_OF_RANGE", field)


IN_RANGE_BOUNDARIES = [
    {"bg_mmol": 33.3},
    {"icr": 100},
    {"isf": 20},
    {"target_bg": 3.0},
    {"target_bg": 15.0},
    {"dose_min": 0, "dose_max": 0},
    {"dose_min": 100, "dose_max": 100},
]


@pytest.mark.parametrize("overrides", IN_RANGE_BOUNDARIES)
def test_param_boundaries_accepted(client, overrides):
    assert client.post("/api/calculate", json=body(**overrides)).status_code == 200


@pytest.mark.parametrize("weight", [0.9, 3000.1])
def test_weight_out_of_range(client, weight):
    resp = client.post("/api/calculate", json=body([db_item(weight_g=weight)]))
    assert_error(resp, 422, "VALUE_OUT_OF_RANGE", "items.0.weight_g")


@pytest.mark.parametrize("weight", [1, 3000])
def test_weight_boundaries_accepted(client, weight):
    assert client.post("/api/calculate", json=body([db_item(weight_g=weight)])).status_code == 200


@pytest.mark.parametrize(("carb", "ok"), [(-0.1, False), (0, True), (100, True), (100.1, False)])
def test_label_carb_range(client, carb, ok):
    item = {"source": "label", "carb_per_100g": carb, "weight_g": 100}
    resp = client.post("/api/calculate", json=body([item], bg_mmol=6.0))
    if ok:
        assert resp.status_code == 200
    else:
        assert_error(resp, 422, "VALUE_OUT_OF_RANGE", "items.0.carb_per_100g")


# ---------- 食品/数据集不存在 ----------


def test_calculate_food_not_found(client):
    resp = client.post("/api/calculate", json=body([db_item(("ausnut2023", "NOPE"))]))
    assert_error(resp, 404, "FOOD_NOT_FOUND", "items.0.food_id")


def test_calculate_dataset_not_found(client):
    resp = client.post("/api/calculate", json=body([db_item(("nope", "F003651"))]))
    assert_error(resp, 404, "DATASET_NOT_FOUND", "items.0.dataset")


# ---------- 多项 / 空 items ----------


def label_item(carb_per_100g, weight_g):
    return {"source": "label", "carb_per_100g": carb_per_100g, "weight_g": weight_g}


def test_multi_item_sums_carbs_before_floor(client):
    # T20：150 g × 28.1 = 42.15，加标签食品 7.85 g × 10 = 0.785，合计 42.935
    resp = client.post("/api/calculate", json=body([db_item(), label_item(10, 7.85)]))
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert [it["carb_g"] for it in data["items"]] == [42.15, 0.785]
    assert data["total_carb_g"] == 42.935
    assert data["meal_part"] == 4.2935
    assert data["correction_part"] == 1.0
    assert data["raw_dose"] == 5.2935
    assert data["dose"] == 5


def test_multi_item_sum_is_float_safe(client):
    # float 下 0.7 + 0.1 = 0.7999999999999999，÷ 0.1 后 floor 会错成 7；Decimal 合计为 0.8 → 8
    resp = client.post(
        "/api/calculate",
        json=body([label_item(70, 1), label_item(10, 1)], icr=0.1, bg_mmol=6.0, target_bg=6.0),
    )
    data = resp.json()
    assert data["total_carb_g"] == 0.8
    assert data["dose"] == 8
    assert "DOSE_ROUNDED_DOWN" not in data["warnings"]


def test_multi_item_floor_applies_to_total_only(client):
    # 每项单独取整会得到 0 + 0 = 0；合计后 9 g ÷ 10 + 1.0 = 1.9 → 1
    resp = client.post("/api/calculate", json=body([label_item(100, 4.5), label_item(100, 4.5)]))
    data = resp.json()
    assert data["raw_dose"] == 1.9
    assert data["dose"] == 1
    assert "DOSE_ROUNDED_DOWN" in data["warnings"]


def test_same_food_twice_allowed(client):
    resp = client.post("/api/calculate", json=body([db_item(weight_g=100), db_item(weight_g=50)]))
    assert resp.json()["total_carb_g"] == 42.15


def test_data_warnings_once_per_meal(client):
    items = [db_item(SUGAR_ALCOHOL_FOOD, 100), db_item(SUGAR_ALCOHOL_FOOD, 50), db_item()]
    warnings = client.post("/api/calculate", json=body(items)).json()["warnings"]
    assert warnings.count("CARB_SUGAR_ALCOHOL") == 1


def test_multi_item_error_field_has_index(client):
    resp = client.post("/api/calculate", json=body([db_item(), db_item(weight_g=0)]))
    assert_error(resp, 422, "VALUE_OUT_OF_RANGE", "items.1.weight_g")
    resp = client.post("/api/calculate", json=body([db_item(), label_item(101, 10)]))
    assert_error(resp, 422, "VALUE_OUT_OF_RANGE", "items.1.carb_per_100g")
    resp = client.post("/api/calculate", json=body([db_item(), db_item(("ausnut2023", "NOPE"))]))
    assert_error(resp, 404, "FOOD_NOT_FOUND", "items.1.food_id")


def test_max_items_boundary(client):
    from backend.app.params import PARAMS

    n = PARAMS.meal.max_items
    ok = client.post("/api/calculate", json=body([label_item(10, 10)] * n))
    assert ok.status_code == 200
    assert ok.json()["total_carb_g"] == n
    too_many = client.post("/api/calculate", json=body([label_item(10, 10)] * (n + 1)))
    assert_error(too_many, 400, "TOO_MANY_ITEMS", "items")


def test_empty_items_rejected(client):
    assert_error(client.post("/api/calculate", json=body([])), 422, "INVALID_REQUEST", "items")


# ---------- 结构错误：不得有默认医疗参数 ----------


@pytest.mark.parametrize("missing", ["bg_mmol", "icr", "isf", "target_bg"])
def test_missing_medical_param_rejected(client, missing):
    b = body()
    del b[missing]
    assert_error(client.post("/api/calculate", json=b), 422, "INVALID_REQUEST", missing)


def test_string_number_rejected(client):
    resp = client.post("/api/calculate", json=body(icr="10"))
    assert_error(resp, 422, "INVALID_REQUEST", "icr")


def test_missing_item_field_path(client):
    item = {"source": "database", "dataset": "ausnut2023", "food_id": "F003651"}
    resp = client.post("/api/calculate", json=body([item]))
    assert_error(resp, 422, "INVALID_REQUEST", "items.0.weight_g")


def test_unknown_source_rejected(client):
    item = {"source": "photo", "weight_g": 100}
    resp = client.post("/api/calculate", json=body([item]))
    assert resp.status_code == 422
    assert resp.json()["error_code"] == "INVALID_REQUEST"


def test_error_response_has_no_text(client):
    data = client.post("/api/calculate", json=body(bg_mmol=3.9)).json()
    assert set(data) == {"error_code", "field"}


# ---------- /api/recognize ----------


def test_recognize_not_implemented(client):
    assert_error(client.post("/api/recognize"), 501, "NOT_IMPLEMENTED", None)


def test_nan_rejected(client):
    raw = '{"items":[{"source":"label","carb_per_100g":10,"weight_g":100}],' \
        '"bg_mmol":NaN,"icr":10,"isf":2,"target_bg":6}'
    resp = client.post("/api/calculate", content=raw, headers={"content-type": "application/json"})
    assert_error(resp, 422, "INVALID_REQUEST", "bg_mmol")


def test_bool_rejected(client):
    assert_error(client.post("/api/calculate", json=body(isf=True)), 422, "INVALID_REQUEST", "isf")


# ---------- 直接输入碳水（T50，PRD 3.10） ----------


def carb_item(carb_g):
    return {"source": "carb", "carb_g": carb_g}


def test_direct_carb_item(client):
    # 医生参数：60 / 5 + (8 - 7) / 2 = 12.5 -> 12
    params = {"icr": 5, "isf": 2, "target_bg": 7}
    data = client.post("/api/calculate", json=body([carb_item(60)], **params)).json()
    assert data == {
        "items": [{"carb_per_100g": None, "weight_g": None, "carb_g": 60}],
        "total_carb_g": 60,
        "meal_part": 12,
        "correction_part": 0.5,
        "raw_dose": 12.5,
        "dose": 12,
        "warnings": ["DOSE_ROUNDED_DOWN"],
    }
    # 与碳水相同的标签食品结果一致
    label = client.post("/api/calculate", json=body([label_item(60, 100)], **params)).json()
    assert {**label, "items": None} == {**data, "items": None}


def test_direct_carb_mixed_with_foods_is_float_safe(client):
    # 0.1 + 0.2（标签 0.2 g/100 g × 100 g）+ 29.7 = 30；30 / 10 + (6.6 - 6) / 0.2 = 6
    items = [carb_item(0.1), label_item(0.2, 100), carb_item(29.7)]
    data = client.post("/api/calculate", json=body(items, bg_mmol=6.6, isf=0.2)).json()
    assert data["total_carb_g"] == 30
    assert data["dose"] == 6


@pytest.mark.parametrize(
    ("carb", "ok"), [(-0.1, False), (0, True), (0.5, True), (300, True), (300.1, False)]
)
def test_direct_carb_range(client, carb, ok):
    resp = client.post("/api/calculate", json=body([db_item(), carb_item(carb)]))
    if ok:
        assert resp.status_code == 200
    else:
        assert_error(resp, 422, "VALUE_OUT_OF_RANGE", "items.1.carb_g")


def test_direct_carb_still_blocked_by_hypo(client):
    resp = client.post("/api/calculate", json=body([carb_item(60)], bg_mmol=3.9))
    assert_error(resp, 422, "BG_HYPO", "bg_mmol")


def test_direct_carb_missing_value(client):
    resp = client.post("/api/calculate", json=body([{"source": "carb"}]))
    assert_error(resp, 422, "INVALID_REQUEST", "items.0.carb_g")
