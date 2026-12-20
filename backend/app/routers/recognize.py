from fastapi import APIRouter

from backend.app.errors import ApiError

router = APIRouter()


@router.post("/recognize")
def recognize_photo() -> None:
    # 预留给 T30.4（大模型识别饭菜）：现在不读请求体，直接返回 501；
    # 实现时改为调用 recognizer.recognize。
    raise ApiError("NOT_IMPLEMENTED", None, 501)
