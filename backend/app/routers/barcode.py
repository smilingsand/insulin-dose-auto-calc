from collections.abc import Callable
from typing import Annotated, Any

from fastapi import APIRouter, Depends

from backend.app import off_client
from backend.app.barcode import (
    BARCODE_INVALID,
    BARCODE_LOOKUP_FAILED,
    BARCODE_NOT_FOUND,
    ProductNotFound,
    normalize_gtin,
    parse_off_product,
)
from backend.app.errors import ApiError
from backend.app.models import BarcodeOut

router = APIRouter()


def get_product_fetcher() -> Callable[[str], Any]:
    """测试时用 app.dependency_overrides 换成假实现，不联网。"""
    return off_client.fetch_product


@router.get("/barcode/{code}")
def lookup_barcode(
    code: str, fetch: Annotated[Callable[[str], Any], Depends(get_product_fetcher)]
) -> BarcodeOut:
    normalized = normalize_gtin(code)
    if normalized is None:
        raise ApiError(BARCODE_INVALID, "code", 400)
    try:
        payload = fetch(normalized)
    except off_client.LookupFailed as e:
        raise ApiError(BARCODE_LOOKUP_FAILED, None, 502) from e
    try:
        product = parse_off_product(normalized, payload)
    except ProductNotFound as e:
        raise ApiError(BARCODE_NOT_FOUND, "code", 404) from e
    return BarcodeOut(**product.__dict__)
