"""统一错误响应：{"error_code": ..., "field": ...}，不含任何界面文案。"""

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class ApiError(Exception):
    def __init__(self, error_code: str, field: str | None = None, status_code: int = 400):
        self.error_code = error_code
        self.field = field
        self.status_code = status_code


async def api_error_handler(_: Request, exc: ApiError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={"error_code": exc.error_code, "field": exc.field},
    )


_LOC_ROOTS = {"body", "query", "path"}
_ITEM_SOURCES = {"database", "label", "carb"}  # 判别联合的标签，不属于字段路径


def _field_from_loc(loc: tuple) -> str | None:
    parts: list[str] = []
    for i, part in enumerate(loc):
        if i == 0 and part in _LOC_ROOTS:
            continue
        if part in _ITEM_SOURCES and i > 0 and isinstance(loc[i - 1], int):
            continue
        parts.append(str(part))
    return ".".join(parts) or None


async def validation_error_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
    """缺字段、类型不对（含字符串数字、NaN）等结构错误：统一为 INVALID_REQUEST。"""
    errors = exc.errors()
    field = _field_from_loc(tuple(errors[0]["loc"])) if errors else None
    return JSONResponse(status_code=422, content={"error_code": "INVALID_REQUEST", "field": field})
