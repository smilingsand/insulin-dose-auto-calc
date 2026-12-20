"""向 Open Food Facts 查询产品（T30.2）。只负责联网，数据整理在 barcode.py。

- 只发送条码和需要的字段名，User-Agent 是通用名称，不含任何个人信息。
- 用标准库 urllib，不增加线上依赖。超时来自 params.json 的 barcode.lookup_timeout_s。
"""

from __future__ import annotations

import json
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from backend.app.params import PARAMS

OFF_PRODUCT_URL = "https://world.openfoodfacts.org/api/v2/product/{code}.json"
OFF_FIELDS = (
    "product_name,product_name_en,product_name_zh,brands,"
    "serving_quantity,serving_quantity_unit,nutriments"
)
USER_AGENT = "MealtimeInsulinDose/1.0"


class LookupFailed(Exception):
    """网络错误、超时、OFF 返回异常。"""


def product_url(code: str) -> str:
    return f"{OFF_PRODUCT_URL.format(code=code)}?{urlencode({'fields': OFF_FIELDS})}"


def fetch_product(code: str) -> Any:
    """返回 OFF 的 JSON。OFF 对未收录的条码返回 HTTP 404 + {"status": 0}，这里照常返回该 JSON。"""
    headers = {"User-Agent": USER_AGENT, "Accept": "application/json"}
    req = Request(product_url(code), headers=headers)
    timeout = float(PARAMS.barcode.lookup_timeout_s)
    try:
        with urlopen(req, timeout=timeout) as resp:  # noqa: S310 - 固定的 https 地址
            body = resp.read()
    except HTTPError as e:
        if e.code == 404:
            return {"status": 0}
        raise LookupFailed(f"HTTP {e.code}") from e
    except (URLError, TimeoutError, OSError) as e:
        raise LookupFailed(str(e)) from e
    try:
        return json.loads(body)
    except ValueError as e:
        raise LookupFailed("invalid JSON") from e
