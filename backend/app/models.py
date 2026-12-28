"""Pydantic 请求/响应模型（ARCHITECTURE 4.5）。

请求模型只做结构和类型校验（strict：不接受字符串数字、布尔值、NaN/Infinity）；
数值范围校验在 validation.py，以便返回统一的错误码。
"""

from __future__ import annotations

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

_REQUEST_CONFIG = ConfigDict(strict=True, allow_inf_nan=False)

Number = float  # strict 模式下 float 字段也接受 JSON 整数


class DatabaseItem(BaseModel):
    """数据库食品：碳水由后端按 food_id 查，前端即使传了 carb_per_100g 也会被忽略。"""

    model_config = _REQUEST_CONFIG
    source: Literal["database"]
    dataset: str
    food_id: str
    weight_g: Number


class LabelItem(BaseModel):
    """包装配比表：前端直接给出每 100g 碳水。"""

    model_config = _REQUEST_CONFIG
    source: Literal["label"]
    carb_per_100g: Number
    weight_g: Number
    name: str | None = None


class CarbItem(BaseModel):
    """直接输入碳水（PRD 3.10）：没有食品和重量，只有碳水克数。"""

    model_config = _REQUEST_CONFIG
    source: Literal["carb"]
    carb_g: Number


MealItem = Annotated[DatabaseItem | LabelItem | CarbItem, Field(discriminator="source")]


class CalculateRequest(BaseModel):
    model_config = _REQUEST_CONFIG
    items: list[MealItem]
    bg_mmol: Number
    icr: Number
    isf: Number
    target_bg: Number
    dose_min: Number | None = None
    dose_max: Number | None = None


class CalculatedItem(BaseModel):
    carb_per_100g: float | None  # 直接输入碳水的项没有这两个值
    weight_g: float | None
    carb_g: float


class CalculateResponse(BaseModel):
    items: list[CalculatedItem]
    total_carb_g: float
    meal_part: float
    correction_part: float
    raw_dose: float
    dose: int
    warnings: list[str]


class FoodOut(BaseModel):
    id: str
    name_en: str | None
    name_zh: str | None
    category: str | None
    aliases: list[str]
    carb_per_100g: float
    sugar_alcohol_flag: bool
    fiber_unknown_flag: bool
    nutrients: dict[str, float | None]


class FoodSearchHit(FoodOut):
    score: float
    match: Literal["substring", "fuzzy"]  # fuzzy = 不含关键字、只是相似的补充结果


class FoodSearchResponse(BaseModel):
    items: list[FoodSearchHit]
    match_count: int  # 子串命中总数（截断前），不含模糊补充
    warnings: list[str]  # 子串命中 > 50 时含 SEARCH_TOO_MANY_RESULTS


class BarcodeOut(BaseModel):
    """GET /api/barcode/{code}（T30.2）：用于预填“标签”的数值，缺失为 null；不含界面文案。"""

    code: str
    name: str | None
    brand: str | None
    carb_per_100g: float | None
    serving_weight_g: float | None
    carb_per_serving: float | None
    warnings: list[str]  # BARCODE_NO_CARB / BARCODE_CARB_OUT_OF_RANGE
