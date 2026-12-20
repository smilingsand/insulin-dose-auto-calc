"""扫条码（T30.2，PRD 3.4）：校验条码、把 Open Food Facts 的产品数据整理成“标签预填”用的数值。

纯函数，不联网（联网在 off_client.py）。只返回数值和代码，不含界面文案。
OFF 的碳水按“包装标签值”处理，不做纤维换算（T30 D3）；
碳水不在 input_ranges.carb_per_100g 内时不返回。
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from decimal import Decimal
from typing import Any

from backend.app.params import PARAMS

BARCODE_INVALID = "BARCODE_INVALID"
BARCODE_NOT_FOUND = "BARCODE_NOT_FOUND"
BARCODE_LOOKUP_FAILED = "BARCODE_LOOKUP_FAILED"
BARCODE_NO_CARB = "BARCODE_NO_CARB"
BARCODE_CARB_OUT_OF_RANGE = "BARCODE_CARB_OUT_OF_RANGE"

GTIN_LENGTHS = frozenset({8, 12, 13, 14})  # EAN-8、UPC-A、EAN-13、GTIN-14


def normalize_gtin(raw: str) -> str | None:
    """去掉首尾空格后，只含数字、长度 8/12/13/14 且校验位正确才返回条码，否则 None。"""
    code = raw.strip()
    if not (code.isascii() and code.isdigit()) or len(code) not in GTIN_LENGTHS:
        return None
    digits = [int(c) for c in code]
    body, check = digits[:-1], digits[-1]
    # 从校验位左边一位开始往左，权重依次为 3、1、3、1……
    total = sum(d * (3 if i % 2 == 0 else 1) for i, d in enumerate(reversed(body)))
    return code if (10 - total % 10) % 10 == check else None


@dataclass(frozen=True)
class BarcodeProduct:
    code: str
    name: str | None
    brand: str | None
    carb_per_100g: float | None
    serving_weight_g: float | None
    carb_per_serving: float | None
    warnings: list[str] = field(default_factory=list)


class ProductNotFound(Exception):
    pass


def _number(value: Any) -> float | None:
    """只接受 JSON 数字（不接受布尔、字符串、NaN/Infinity）。"""
    if isinstance(value, bool) or not isinstance(value, int | float):
        return None
    return float(value) if math.isfinite(value) else None


def _text(value: Any) -> str | None:
    return value.strip() or None if isinstance(value, str) else None


def _serving_weight(product: dict[str, Any]) -> float | None:
    """每份重量（g）。OFF 的 serving_quantity 可能是数字或数字字符串。

    单位不是 g 时不用（ml 不等于 g）。
    """
    unit = product.get("serving_quantity_unit")
    if unit not in (None, "", "g"):
        return None
    raw = product.get("serving_quantity")
    value = _number(raw)
    if value is None and isinstance(raw, str):
        try:
            value = float(raw.strip())
        except ValueError:
            return None
    if value is None or not math.isfinite(value) or value <= 0:
        return None
    return value


def parse_off_product(code: str, payload: Any) -> BarcodeProduct:
    """OFF /api/v2/product 的返回 → BarcodeProduct；未收录时抛 ProductNotFound。"""
    if not isinstance(payload, dict) or payload.get("status") != 1:
        raise ProductNotFound(code)
    product = payload.get("product")
    if not isinstance(product, dict):
        raise ProductNotFound(code)
    nutriments = product.get("nutriments")
    if not isinstance(nutriments, dict):
        nutriments = {}

    names = (_text(product.get(k)) for k in ("product_name", "product_name_en", "product_name_zh"))
    name = next((n for n in names if n), None)
    brands = _text(product.get("brands"))
    brand = _text(brands.split(",")[0]) if brands else None

    warnings: list[str] = []
    carb_100g = _number(nutriments.get("carbohydrates_100g"))
    carb_serving = _number(nutriments.get("carbohydrates_serving"))
    carb_range = PARAMS.input_ranges.carb_per_100g
    if carb_100g is not None and not carb_range.contains(Decimal(str(carb_100g))):
        # 数据明显有误：每 100 g 和每份都不返回，避免预填出前后矛盾的数值
        warnings.append(BARCODE_CARB_OUT_OF_RANGE)
        carb_100g = carb_serving = None
    elif carb_serving is not None and carb_serving < 0:
        carb_serving = None
    serving_weight = _serving_weight(product)
    if not warnings and carb_100g is None and (carb_serving is None or serving_weight is None):
        warnings.append(BARCODE_NO_CARB)

    return BarcodeProduct(
        code=code,
        name=name,
        brand=brand,
        carb_per_100g=carb_100g,
        serving_weight_g=serving_weight,
        carb_per_serving=carb_serving,
        warnings=warnings,
    )
