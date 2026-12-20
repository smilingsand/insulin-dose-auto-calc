"""拍照识别接口（Phase 3 扩展点，ARCHITECTURE 7）。

目前只有桩：调用即抛 NotImplementedError，路由返回 501 + NOT_IMPLEMENTED。
T30.4（大模型识别饭菜，以后做）返回食品表里的候选食品，
用户确认后在前端转成 source="database" 的 MealItem。
候选**不含重量**：重量永远由用户称重填写（PRD 3.4，T30 D2/D9）。
扫条码、拍营养表（T30.2/T30.3）不经过这里：前者是 /api/barcode，后者在浏览器里完成。
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class RecognitionCandidate:
    dataset: str
    food_id: str
    confidence: float


def recognize(image: bytes, dataset: str) -> list[RecognitionCandidate]:
    raise NotImplementedError("food photo recognition is planned for T30.4")
