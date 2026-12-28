"""计算请求的输入范围校验（PRD 2.4、2.5）。纯函数，不依赖 FastAPI。

范围和低血糖阈值全部来自 params.json（见 params.py），这里不写死数值。
所有比较用 Decimal(str(x))，避免浮点误差影响边界判断（如 4.0、33.3）。
不得在这里放任何默认医疗参数：缺参数由请求模型直接拒绝。
"""

from __future__ import annotations

from decimal import Decimal

from backend.app.errors import ApiError
from backend.app.models import CalculateRequest, CarbItem, LabelItem
from backend.app.params import PARAMS, Params, Range

VALUE_OUT_OF_RANGE = "VALUE_OUT_OF_RANGE"
BG_HYPO = "BG_HYPO"
TOO_MANY_ITEMS = "TOO_MANY_ITEMS"
INVALID_REQUEST = "INVALID_REQUEST"


def _d(value: float) -> Decimal:
    return Decimal(str(value))


def _check(value: float, rng: Range, field: str) -> None:
    if not rng.contains(_d(value)):
        raise ApiError(VALUE_OUT_OF_RANGE, field, 422)


def validate_calculate_request(req: CalculateRequest, params: Params = PARAMS) -> None:
    """按顺序校验，遇到第一个错误即抛 ApiError。

    顺序：items 数量 → 血糖（范围、低血糖）→ 个人参数 → 剂量上下限 → 各食品项。
    低血糖排在个人参数前面，保证用户先看到最重要的安全提示。
    食品是否存在在路由中查（需要数据集）。
    """
    ranges = params.input_ranges
    if not req.items:
        raise ApiError(INVALID_REQUEST, "items", 422)
    if len(req.items) > params.meal.max_items:
        raise ApiError(TOO_MANY_ITEMS, "items", 400)

    _check(req.bg_mmol, ranges.bg_mmol, "bg_mmol")
    if _d(req.bg_mmol) < params.safety.bg_hypo_below:
        raise ApiError(BG_HYPO, "bg_mmol", 422)

    _check(req.icr, ranges.icr, "icr")
    _check(req.isf, ranges.isf, "isf")
    _check(req.target_bg, ranges.target_bg, "target_bg")
    if req.dose_min is not None:
        _check(req.dose_min, ranges.dose_limit, "dose_min")
    if req.dose_max is not None:
        _check(req.dose_max, ranges.dose_limit, "dose_max")
    if (
        req.dose_min is not None
        and req.dose_max is not None
        and _d(req.dose_min) > _d(req.dose_max)
    ):
        raise ApiError(VALUE_OUT_OF_RANGE, "dose_min", 422)

    for i, item in enumerate(req.items):
        if isinstance(item, CarbItem):
            _check(item.carb_g, ranges.carb_g, f"items.{i}.carb_g")
            continue
        _check(item.weight_g, ranges.weight_g, f"items.{i}.weight_g")
        if isinstance(item, LabelItem):
            _check(item.carb_per_100g, ranges.carb_per_100g, f"items.{i}.carb_per_100g")
