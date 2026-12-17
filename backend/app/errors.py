"""统一错误响应：{"error_code": ..., "field": ...}，不含任何界面文案。"""

from fastapi import Request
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
