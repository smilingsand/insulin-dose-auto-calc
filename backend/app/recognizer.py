"""拍照识别接口（Phase 3 扩展点，ARCHITECTURE 7）。

Phase 1 只有桩：调用即抛 NotImplementedError，路由返回 501 + NOT_IMPLEMENTED。
Phase 3 返回候选食品，用户确认后在前端转成 source="database" 的 MealItem。
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class RecognitionCandidate:
    dataset: str
    food_id: str
    confidence: float
    estimated_weight_g: float | None = None


def recognize(image: bytes, dataset: str) -> list[RecognitionCandidate]:
    raise NotImplementedError("photo recognition is planned for Phase 3")
