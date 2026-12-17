"""Dose calculation engine (pure functions, no I/O, no FastAPI).

Formula (PRD 2.2), the only one allowed:

    dose = floor( carb / ICR + (bg - target) / ISF )

- floor applies to the sum, not to each part.
- A negative sum gives dose 0 with DOSE_CLAMPED_TO_ZERO.
- Dose limits only add warnings; the dose is never clamped to them.

All arithmetic uses ``decimal.Decimal`` built from ``str(x)`` so that float
artefacts (e.g. 30/10 + (6.6-6.0)/0.2 == 5.999999999999998 in float) cannot
cause a wrong floor. The sum is quantized to 6 decimal places before floor
(ARCHITECTURE 4.3).
"""

from __future__ import annotations

from dataclasses import dataclass, field
from decimal import ROUND_FLOOR, ROUND_HALF_EVEN, Decimal, localcontext

Number = Decimal | int | float | str

QUANT = Decimal("0.000001")  # 防浮点误差的量化精度（实现细节，不是可调阈值）

DOSE_CLAMPED_TO_ZERO = "DOSE_CLAMPED_TO_ZERO"
DOSE_ABOVE_MAX = "DOSE_ABOVE_MAX"
DOSE_BELOW_MIN = "DOSE_BELOW_MIN"
DOSE_ROUNDED_DOWN = "DOSE_ROUNDED_DOWN"


@dataclass(frozen=True)
class DoseResult:
    """Values are Decimals quantized to 6 decimal places; ``dose`` is the final integer."""

    total_carb_g: Decimal
    meal_part: Decimal
    correction_part: Decimal
    raw_dose: Decimal
    dose: int
    warnings: list[str] = field(default_factory=list)


def to_decimal(value: Number, name: str = "value") -> Decimal:
    """Convert via ``str`` so a float like 6.6 becomes Decimal('6.6'), not its binary value."""
    if isinstance(value, bool):
        raise TypeError(f"{name} must be a number, not bool")
    if isinstance(value, Decimal):
        d = value
    elif isinstance(value, int | float | str):
        d = Decimal(str(value).strip())
    else:
        raise TypeError(f"{name} must be a number")
    if not d.is_finite():
        raise ValueError(f"{name} must be finite")
    return d


def _q(value: Decimal) -> Decimal:
    q = value.quantize(QUANT, rounding=ROUND_HALF_EVEN)
    return q.copy_abs() if q.is_zero() else q  # avoid "-0.000000"


def carbs_from_weight(weight_g: Number, carb_per_100g: Number) -> Decimal:
    """carb = weight * carb_per_100g / 100, quantized to 6 decimal places."""
    weight = to_decimal(weight_g, "weight_g")
    per100 = to_decimal(carb_per_100g, "carb_per_100g")
    if weight < 0 or per100 < 0:
        raise ValueError("weight_g and carb_per_100g must be >= 0")
    with localcontext() as ctx:
        ctx.prec = 34
        return _q(weight * per100 / Decimal(100))


def calculate_dose(
    total_carb_g: Number,
    bg_mmol: Number,
    icr: Number,
    isf: Number,
    target_bg: Number,
    dose_min: Number | None = None,
    dose_max: Number | None = None,
    *,
    rounded_down_hint: Number,
) -> DoseResult:
    """``rounded_down_hint`` 来自 params.json 的 dose.rounded_down_hint（由调用方传入，
    本模块不读文件）。它只决定是否给出 DOSE_ROUNDED_DOWN 提示，不影响剂量。"""
    hint = to_decimal(rounded_down_hint, "rounded_down_hint")
    carb = to_decimal(total_carb_g, "total_carb_g")
    bg = to_decimal(bg_mmol, "bg_mmol")
    icr_d = to_decimal(icr, "icr")
    isf_d = to_decimal(isf, "isf")
    target = to_decimal(target_bg, "target_bg")
    if icr_d <= 0 or isf_d <= 0:
        raise ValueError("icr and isf must be > 0")
    if carb < 0:
        raise ValueError("total_carb_g must be >= 0")

    with localcontext() as ctx:
        ctx.prec = 34
        meal_exact = carb / icr_d
        correction_exact = (bg - target) / isf_d
        raw = _q(meal_exact + correction_exact)

    warnings: list[str] = []
    if raw < 0:
        dose = 0
        warnings.append(DOSE_CLAMPED_TO_ZERO)
    else:
        floored = raw.to_integral_value(rounding=ROUND_FLOOR)
        dose = int(floored)
        if raw - floored >= hint:
            warnings.append(DOSE_ROUNDED_DOWN)

    if dose_max is not None and dose > to_decimal(dose_max, "dose_max"):
        warnings.append(DOSE_ABOVE_MAX)
    if dose_min is not None and dose < to_decimal(dose_min, "dose_min"):
        warnings.append(DOSE_BELOW_MIN)

    return DoseResult(
        total_carb_g=_q(carb),
        meal_part=_q(meal_exact),
        correction_part=_q(correction_exact),
        raw_dose=raw,
        dose=dose,
        warnings=warnings,
    )
