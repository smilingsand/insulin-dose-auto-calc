from fastapi import APIRouter

from backend.app.errors import ApiError

router = APIRouter()


@router.post("/recognize")
def recognize_photo() -> None:
    # Phase 1：不读请求体，直接返回 501。Phase 3 改为调用 recognizer.recognize。
    raise ApiError("NOT_IMPLEMENTED", None, 501)
