"""读取根目录 params.json（应用阈值的唯一来源）。

- 数值按 Decimal 解析，避免 33.3、4.0 这类边界在比较时受浮点误差影响。
- 以 "_" 开头的键是说明文字，忽略；其他未知键或缺键直接报错（启动失败），
  防止拼错的参数被悄悄忽略。
"""

from __future__ import annotations

import json
from decimal import Decimal
from pathlib import Path
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, model_validator

PARAMS_FILE = Path(__file__).resolve().parents[2] / "params.json"


class _Section(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    @model_validator(mode="before")
    @classmethod
    def _drop_comments(cls, data: Any) -> Any:
        if isinstance(data, dict):
            return {k: v for k, v in data.items() if not str(k).startswith("_")}
        return data


class Range(_Section):
    min: Decimal
    min_inclusive: bool
    max: Decimal  # 含等号

    @model_validator(mode="after")
    def _check(self) -> Range:
        if self.min > self.max:
            raise ValueError("min must be <= max")
        return self

    def contains(self, value: Decimal) -> bool:
        above_min = value >= self.min if self.min_inclusive else value > self.min
        return above_min and value <= self.max


class InputRanges(_Section):
    weight_g: Range
    carb_per_100g: Range
    bg_mmol: Range
    icr: Range
    isf: Range
    target_bg: Range
    dose_limit: Range


class Safety(_Section):
    bg_hypo_below: Decimal


class Dose(_Section):
    rounded_down_hint: Decimal = Field(gt=0, lt=1)


class Meal(_Section):
    max_items: int = Field(ge=1)


class Search(_Section):
    max_results: int = Field(ge=1)
    too_many_matches: int = Field(ge=1)
    fuzzy_score_cutoff: int = Field(ge=0, le=100)
    fuzzy_max: int = Field(ge=0)
    debounce_ms: int = Field(ge=0)  # 只有前端使用，放在这里是为了保持单一来源


class Recognition(_Section):
    """拍照识别（T30）。只有前端使用，放在这里是为了保持单一来源并在启动时校验。"""

    nutrition_photo_enabled: bool
    food_photo_enabled: bool
    image_max_px: int = Field(ge=200)
    ocr_languages: tuple[str, ...] = Field(min_length=1)
    ocr_page_seg_mode: int = Field(ge=0, le=13)  # tesseract PSM，只有前端使用


class Barcode(_Section):
    lookup_timeout_s: Decimal = Field(gt=0, le=30)


class DataPipeline(_Section):
    sugar_alcohol_min_diff_g: Decimal = Field(gt=0)


class InitialSettings(_Section):
    """医生提供的初始设置值，只有前端设置页使用（后端计算不用任何默认值）。"""

    icr_strong: Decimal
    icr_weak: Decimal
    isf: Decimal
    target_bg: Decimal
    dose_min: Decimal
    dose_max: Decimal


class Params(_Section):
    version: int
    input_ranges: InputRanges
    safety: Safety
    dose: Dose
    meal: Meal
    search: Search
    recognition: Recognition
    barcode: Barcode
    initial_settings: InitialSettings
    data_pipeline: DataPipeline

    @model_validator(mode="after")
    def _initial_settings_valid(self) -> Params:
        r, s = self.input_ranges, self.initial_settings
        checks = [
            ("icr_strong", r.icr, s.icr_strong),
            ("icr_weak", r.icr, s.icr_weak),
            ("isf", r.isf, s.isf),
            ("target_bg", r.target_bg, s.target_bg),
            ("dose_min", r.dose_limit, s.dose_min),
            ("dose_max", r.dose_limit, s.dose_max),
        ]
        for name, rng, value in checks:
            if not rng.contains(value):
                raise ValueError(f"initial_settings.{name} is outside input_ranges")
        if s.dose_min > s.dose_max:
            raise ValueError("initial_settings.dose_min must be <= dose_max")
        return self


def load_params(path: Path = PARAMS_FILE) -> Params:
    with path.open(encoding="utf-8") as f:
        return Params.model_validate(json.load(f, parse_float=Decimal))


PARAMS = load_params()
