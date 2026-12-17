"""Calculator tests: ARCHITECTURE 4.4 cases, carb conversion and the doctor's tables.

The parameters here are test data only and must never become app defaults.
"""

import json
from decimal import Decimal
from functools import partial
from pathlib import Path

import pytest

from backend.app.calculator import (
    DOSE_ABOVE_MAX,
    DOSE_BELOW_MIN,
    DOSE_CLAMPED_TO_ZERO,
    DOSE_ROUNDED_DOWN,
    carbs_from_weight,
)
from backend.app.calculator import calculate_dose as _calculate_dose
from backend.app.params import PARAMS

# 用 params.json 中的取整提示阈值（当前 0.5，4.4 的用例按此设计）
calculate_dose = partial(_calculate_dose, rounded_down_hint=PARAMS.dose.rounded_down_hint)

ICR_STRONG = 10
ICR_WEAK = 15
ISF = 2
TARGET = 6.0

# (case, carb, bg, icr, isf, dose_max, raw_dose, dose, warnings)
CASES = [
    (1, 60, 8.0, ICR_STRONG, ISF, None, "7.0", 7, []),
    (2, 60, 8.0, ICR_WEAK, ISF, None, "5.0", 5, []),
    (3, 45, 6.0, ICR_STRONG, ISF, None, "4.5", 4, [DOSE_ROUNDED_DOWN]),
    (4, 20, 3.0, ICR_STRONG, ISF, None, "0.5", 0, [DOSE_ROUNDED_DOWN]),
    (5, 10, 3.0, ICR_STRONG, ISF, None, "-0.5", 0, [DOSE_CLAMPED_TO_ZERO]),
    (6, 30, 6.6, 10, 0.2, None, "6.0", 6, []),
    (7, 200, 12.0, ICR_STRONG, ISF, 20, "23.0", 23, [DOSE_ABOVE_MAX]),
    (8, 0, 6.0, ICR_STRONG, ISF, None, "0.0", 0, []),
    (9, 59, 6.0, ICR_STRONG, ISF, None, "5.9", 5, [DOSE_ROUNDED_DOWN]),
    (10, 54.9, 6.0, ICR_STRONG, ISF, None, "5.49", 5, []),
]


@pytest.mark.parametrize(
    "case,carb,bg,icr,isf,dose_max,raw,dose,warnings", CASES, ids=[f"#{c[0]}" for c in CASES]
)
def test_architecture_cases(case, carb, bg, icr, isf, dose_max, raw, dose, warnings):
    r = calculate_dose(carb, bg, icr, isf, TARGET, dose_max=dose_max)
    assert r.raw_dose == Decimal(raw)
    assert r.dose == dose
    assert r.warnings == warnings


def test_float_trap_case_6_would_fail_with_plain_float():
    # Documents why Decimal is required: float gives 5.999999999999998 -> floor 5.
    assert 30 / 10 + (6.6 - 6.0) / 0.2 < 6
    assert calculate_dose(30, 6.6, 10, 0.2, 6.0).dose == 6


def test_parts_breakdown():
    r = calculate_dose(Decimal("42.15"), 8.0, 10, 2, 6.0)
    assert r.total_carb_g == Decimal("42.15")
    assert r.meal_part == Decimal("4.215")
    assert r.correction_part == Decimal("1")
    assert r.raw_dose == Decimal("5.215")
    assert r.dose == 5
    assert r.warnings == []


def test_negative_correction_reduces_dose():
    # bg below target: correction is negative and simply subtracts (PRD 2.2).
    r = calculate_dose(60, 5.0, 10, 2, 6.0)
    assert r.correction_part == Decimal("-0.5")
    assert r.raw_dose == Decimal("5.5")
    assert r.dose == 5


def test_floor_applies_to_sum_not_parts():
    # 0.6 + 0.6 = 1.2 -> 1 (flooring each part would give 0).
    r = calculate_dose(6, 7.2, 10, 2, 6.0)
    assert r.dose == 1


def test_clamped_to_zero_has_no_rounded_down_warning():
    r = calculate_dose(0, 4.0, 10, 2, 6.0)  # raw -1.0
    assert r.dose == 0
    assert r.warnings == [DOSE_CLAMPED_TO_ZERO]


def test_limits_only_warn_never_clamp():
    r = calculate_dose(10, 6.0, 10, 2, 6.0, dose_min=2, dose_max=20)
    assert r.dose == 1
    assert r.warnings == [DOSE_BELOW_MIN]
    r = calculate_dose(300, 6.0, 10, 2, 6.0, dose_min=2, dose_max=20)
    assert r.dose == 30
    assert r.warnings == [DOSE_ABOVE_MAX]


def test_limits_are_inclusive():
    r = calculate_dose(20, 6.0, 10, 2, 6.0, dose_min=2, dose_max=2)
    assert r.dose == 2
    assert r.warnings == []


def test_rounded_down_threshold_uses_quantized_decimal():
    # 0.1 * 3 style inputs: 0.45/0.1 = 4.5 exactly in Decimal, float would give 4.499999...
    r = calculate_dose(0.45, 6.0, 0.1, 2, 6.0)
    assert r.raw_dose == Decimal("4.5")
    assert r.warnings == [DOSE_ROUNDED_DOWN]


def test_repeating_fraction_quantized_before_floor():
    # 20/3 + 1/3 = 7 exactly; unquantized repeating decimals must not floor to 6.
    r = calculate_dose(20, Decimal(19) / Decimal(3), 3, 1, 6)
    assert r.raw_dose == Decimal("7")
    assert r.dose == 7


def test_accepts_str_and_decimal_inputs():
    a = calculate_dose("30", "6.6", "10", "0.2", "6.0")
    b = calculate_dose(Decimal("30"), Decimal("6.6"), Decimal(10), Decimal("0.2"), Decimal(6))
    assert a.dose == b.dose == 6


@pytest.mark.parametrize("icr,isf", [(0, 2), (10, 0), (-1, 2), (10, -2)])
def test_rejects_non_positive_icr_isf(icr, isf):
    with pytest.raises(ValueError):
        calculate_dose(30, 6.0, icr, isf, 6.0)


@pytest.mark.parametrize("bad", [float("nan"), float("inf"), "abc"])
def test_rejects_non_finite_or_invalid(bad):
    with pytest.raises((ValueError, ArithmeticError)):
        calculate_dose(bad, 6.0, 10, 2, 6.0)


def test_rejects_bool():
    with pytest.raises(TypeError):
        calculate_dose(True, 6.0, 10, 2, 6.0)


def test_rejects_negative_carb():
    with pytest.raises(ValueError):
        calculate_dose(-1, 6.0, 10, 2, 6.0)


# --- carb conversion ---


def test_carbs_from_weight_reference_case():
    assert carbs_from_weight(150, 28.1) == Decimal("42.15")


def test_carbs_from_weight_float_safe():
    # float: 3 * 0.1 = 0.30000000000000004
    assert carbs_from_weight(100, 0.3) == Decimal("0.3")
    assert carbs_from_weight(0, 28.1) == Decimal("0")


def test_carbs_from_weight_rejects_negative():
    with pytest.raises(ValueError):
        carbs_from_weight(-1, 10)


# --- doctor's original tables ---

FIXTURE = json.loads(
    (Path(__file__).parent / "fixtures" / "doctor_tables.json").read_text(encoding="utf-8")
)


def _cells():
    isf, target = FIXTURE["params"]["isf"], FIXTURE["params"]["target_bg"]
    for name, table in FIXTURE["tables"].items():
        for row in table["rows"]:
            for carb, expected in zip(table["carbs"], row["doses"], strict=True):
                yield name, table["icr"], isf, target, row["bg"], carb, expected


def test_doctor_fixture_shape():
    tables = FIXTURE["tables"]
    assert tables["strong"]["icr"] == 5
    assert tables["weak"]["icr"] == 7
    assert FIXTURE["params"] == {"isf": 2, "target_bg": 7}
    for table in tables.values():
        assert len(table["rows"]) == 22  # bg 4..25
        assert len(table["carbs"]) == 23  # carb 0..110 step 5
        assert [r["bg"] for r in table["rows"]] == list(range(4, 26))
        assert table["carbs"] == list(range(0, 115, 5))
    assert sum(1 for _ in _cells()) == FIXTURE["cell_count"] == 1012


def test_doctor_tables_reproduced():
    mismatches = []
    for name, icr, isf, target, bg, carb, expected in _cells():
        got = calculate_dose(carb, bg, icr, isf, target).dose
        if got != expected:
            mismatches.append((name, bg, carb, expected, got))
    assert mismatches == []


def test_rounded_down_hint_comes_from_caller():
    # 阈值只影响提示，不影响剂量
    a = _calculate_dose(54.9, 6.0, 10, 2, 6.0, rounded_down_hint="0.4")
    b = _calculate_dose(54.9, 6.0, 10, 2, 6.0, rounded_down_hint="0.5")
    assert (a.dose, a.warnings) == (5, [DOSE_ROUNDED_DOWN])
    assert (b.dose, b.warnings) == (5, [])


def test_rounded_down_hint_is_required():
    with pytest.raises(TypeError):
        _calculate_dose(60, 8.0, 10, 2, 6.0)
