"""POST /api/calculate：校验 → 取碳水 → 调用计算引擎 → 追加数据警告。

剂量只来自 calculator.calculate_dose，这里不做任何截断或修改。
"""

from decimal import Decimal

from fastapi import APIRouter, Request

from backend.app.calculator import calculate_dose, carbs_from_weight, to_decimal
from backend.app.deps import get_dataset, get_food
from backend.app.models import (
    CalculatedItem,
    CalculateRequest,
    CalculateResponse,
    CarbItem,
    DatabaseItem,
)
from backend.app.params import PARAMS
from backend.app.validation import validate_calculate_request

router = APIRouter()

CARB_SUGAR_ALCOHOL = "CARB_SUGAR_ALCOHOL"
CARB_FIBER_UNKNOWN = "CARB_FIBER_UNKNOWN"


@router.post("/calculate")
def calculate(request: Request, req: CalculateRequest) -> CalculateResponse:
    validate_calculate_request(req)

    items: list[CalculatedItem] = []
    total = Decimal(0)
    data_warnings: list[str] = []
    for i, item in enumerate(req.items):
        if isinstance(item, CarbItem):  # 直接输入碳水：不经过重量换算
            total += to_decimal(item.carb_g, "carb_g")
            items.append(CalculatedItem(carb_per_100g=None, weight_g=None, carb_g=item.carb_g))
            continue
        if isinstance(item, DatabaseItem):
            ds = get_dataset(request, item.dataset, f"items.{i}.dataset")
            food = get_food(ds, item.food_id, f"items.{i}.food_id")
            carb_per_100g = food.carb_per_100g  # 不信任前端传值
            if food.sugar_alcohol_flag and CARB_SUGAR_ALCOHOL not in data_warnings:
                data_warnings.append(CARB_SUGAR_ALCOHOL)
            if food.fiber_unknown_flag and CARB_FIBER_UNKNOWN not in data_warnings:
                data_warnings.append(CARB_FIBER_UNKNOWN)
        else:
            carb_per_100g = item.carb_per_100g
        carb = carbs_from_weight(item.weight_g, carb_per_100g)
        total += carb
        items.append(
            CalculatedItem(carb_per_100g=carb_per_100g, weight_g=item.weight_g, carb_g=float(carb))
        )

    result = calculate_dose(
        total_carb_g=total,
        bg_mmol=req.bg_mmol,
        icr=req.icr,
        isf=req.isf,
        target_bg=req.target_bg,
        dose_min=req.dose_min,
        dose_max=req.dose_max,
        rounded_down_hint=PARAMS.dose.rounded_down_hint,
    )
    return CalculateResponse(
        items=items,
        total_carb_g=float(result.total_carb_g),
        meal_part=float(result.meal_part),
        correction_part=float(result.correction_part),
        raw_dose=float(result.raw_dose),
        dose=result.dose,
        warnings=[*result.warnings, *data_warnings],
    )
