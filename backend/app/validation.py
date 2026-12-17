"""计算请求的输入范围校验（PRD 2.4、2.5）。纯函数，不依赖 FastAPI。

所有比较用 Decimal(str(x))，避免浮点误差影响边界判断（如 4.0、33.3）。
不得在这里放任何默认医疗参数：缺参数由请求模型直接拒绝。
"""

from __future__ import annotations

from decimal import Decimal

from backend.app.errors import ApiError
from backend.app.models import CalculateRequest, LabelItem

VALUE_OUT_OF_RANGE = "VALUE_OUT_OF_RANGE"
BG_HYPO = "BG_HYPO"
MULTI_ITEM_NOT_SUPPORTED = "MULTI_ITEM_NOT_SUPPORTED"
INVALID_REQUEST = "INVALID_REQUEST"

D = Decimal

# (下限, 下限是否可取等号, 上限) —— 上限都含等号
WEIGHT_G = (D("1"), True, D("3000"))
CARB_PER_100G = (D("0"), True, D("100"))
BG_MMOL = (D("1.0"), True, D("33.3"))
BG_HYPO_BELOW = D("4.0")  # < 4.0 拒绝，4.0 正常计算
ICR = (D("0"), False, D("100"))
ISF = (D("0"), False, D("20"))
TARGET_BG = (D("3.0"), True, D("15.0"))
DOSE_LIMIT = (D("0"), True, D("100"))

MAX_ITEMS_PHASE1 = 1


def _d(value: float) -> Decimal:
    return Decimal(str(value))


def _in_range(value: float, rng: tuple[Decimal, bool, Decimal]) -> bool:
    low, low_inclusive, high = rng
    v = _d(value)
    above_low = v >= low if low_inclusive else v > low
    return above_low and v <= high


def _check(value: float, rng: tuple[Decimal, bool, Decimal], field: str) -> None:
    if not _in_range(value, rng):
        raise ApiError(VALUE_OUT_OF_RANGE, field, 422)


def validate_calculate_request(req: CalculateRequest) -> None:
    """按顺序校验，遇到第一个错误即抛 ApiError。

    顺序：items 数量 → 血糖（范围、低血糖）→ 个人参数 → 剂量上下限 → 各食品项。
    低血糖排在个人参数前面，保证用户先看到最重要的安全提示。
    食品是否存在在路由中查（需要数据集）。
    """
    if not req.items:
        raise ApiError(INVALID_REQUEST, "items", 422)
    if len(req.items) > MAX_ITEMS_PHASE1:
        raise ApiError(MULTI_ITEM_NOT_SUPPORTED, "items", 400)

    _check(req.bg_mmol, BG_MMOL, "bg_mmol")
    if _d(req.bg_mmol) < BG_HYPO_BELOW:
        raise ApiError(BG_HYPO, "bg_mmol", 422)

    _check(req.icr, ICR, "icr")
    _check(req.isf, ISF, "isf")
    _check(req.target_bg, TARGET_BG, "target_bg")
    if req.dose_min is not None:
        _check(req.dose_min, DOSE_LIMIT, "dose_min")
    if req.dose_max is not None:
        _check(req.dose_max, DOSE_LIMIT, "dose_max")
    if (
        req.dose_min is not None
        and req.dose_max is not None
        and _d(req.dose_min) > _d(req.dose_max)
    ):
        raise ApiError(VALUE_OUT_OF_RANGE, "dose_min", 422)

    for i, item in enumerate(req.items):
        _check(item.weight_g, WEIGHT_G, f"items.{i}.weight_g")
        if isinstance(item, LabelItem):
            _check(item.carb_per_100g, CARB_PER_100G, f"items.{i}.carb_per_100g")
