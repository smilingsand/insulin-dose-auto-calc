"""params.json：阈值的唯一来源。"""

import json
from decimal import Decimal

import pytest
from pydantic import ValidationError

from backend.app.errors import ApiError
from backend.app.models import CalculateRequest
from backend.app.params import PARAMS, PARAMS_FILE, load_params
from backend.app.validation import validate_calculate_request
from scripts import build_food_data


def _raw():
    return json.loads(PARAMS_FILE.read_text(encoding="utf-8"))


def _write(tmp_path, data):
    p = tmp_path / "params.json"
    p.write_text(json.dumps(data), encoding="utf-8")
    return p


def test_current_values_match_prd():
    """PRD 2.4 / 2.5 / 2.2 的约定值；改 params.json 前应先改 PRD。"""
    r = PARAMS.input_ranges
    assert (r.bg_mmol.min, r.bg_mmol.max) == (Decimal("1.0"), Decimal("33.3"))
    assert (r.weight_g.min, r.weight_g.max) == (1, 3000)
    assert (r.carb_g.min, r.carb_g.min_inclusive, r.carb_g.max) == (0, True, 110)
    assert (r.icr.min, r.icr.min_inclusive, r.icr.max) == (0, False, 100)
    assert PARAMS.safety.bg_hypo_below == Decimal("4.0")
    assert PARAMS.dose.rounded_down_hint == Decimal("0.5")
    assert PARAMS.search.debounce_ms == 300  # PRD 3.2：搜索防抖 300ms
    assert PARAMS.meal.max_items == 10  # T20：一餐最多 10 种食品（2026-12-19 用户确认）


def test_initial_settings_are_doctors_values():
    """医生给的初始值（PRD 2.6），与医生原表夹具的参数一致。"""
    s = PARAMS.initial_settings
    assert (s.icr_strong, s.icr_weak, s.isf, s.target_bg) == (5, 7, 2, 7)
    assert (s.dose_min, s.dose_max) == (0, 31)


@pytest.mark.parametrize(
    ("key", "value"),
    [("icr_strong", 0), ("icr_weak", 101), ("isf", 21), ("target_bg", 2.9), ("dose_max", 101)],
)
def test_initial_settings_must_be_inside_input_ranges(tmp_path, key, value):
    data = _raw()
    data["initial_settings"][key] = value
    with pytest.raises(ValidationError):
        load_params(_write(tmp_path, data))


def test_initial_dose_min_above_max_rejected(tmp_path):
    data = _raw()
    data["initial_settings"]["dose_min"] = 32
    with pytest.raises(ValidationError):
        load_params(_write(tmp_path, data))


def test_values_are_decimal():
    assert isinstance(PARAMS.input_ranges.bg_mmol.max, Decimal)
    assert str(PARAMS.input_ranges.bg_mmol.max) == "33.3"


def test_comment_keys_ignored(tmp_path):
    data = _raw()
    data["search"]["_note"] = "anything"
    assert load_params(_write(tmp_path, data)).search == PARAMS.search


def test_unknown_key_rejected(tmp_path):
    data = _raw()
    data["search"]["too_many_matchs"] = 50  # 拼写错误不能被悄悄忽略
    with pytest.raises(ValidationError):
        load_params(_write(tmp_path, data))


def test_missing_key_rejected(tmp_path):
    data = _raw()
    del data["safety"]["bg_hypo_below"]
    with pytest.raises(ValidationError):
        load_params(_write(tmp_path, data))


def test_range_min_above_max_rejected(tmp_path):
    data = _raw()
    data["input_ranges"]["isf"]["min"] = 30
    with pytest.raises(ValidationError):
        load_params(_write(tmp_path, data))


def test_validation_uses_params(tmp_path):
    """改参数文件即可改变校验，不需要改代码。"""
    data = _raw()
    data["safety"]["bg_hypo_below"] = 5.0
    params = load_params(_write(tmp_path, data))
    req = CalculateRequest.model_validate({
        "items": [{"source": "label", "carb_per_100g": 10, "weight_g": 100}],
        "bg_mmol": 4.5, "icr": 10, "isf": 2, "target_bg": 6.0,
    })
    validate_calculate_request(req)  # 默认参数：4.5 正常
    with pytest.raises(ApiError) as exc:
        validate_calculate_request(req, params)
    assert exc.value.error_code == "BG_HYPO"


def test_pipeline_reads_sugar_alcohol_threshold():
    expected = PARAMS.data_pipeline.sugar_alcohol_min_diff_g
    assert build_food_data.SUGAR_ALCOHOL_THRESHOLD_G == expected
