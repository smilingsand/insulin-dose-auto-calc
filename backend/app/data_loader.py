"""读取 data/processed/*.json，构造内存中的食品数据集。"""

import json
from collections.abc import Mapping
from dataclasses import dataclass, field
from pathlib import Path


@dataclass(frozen=True)
class FoodItem:
    id: str
    name_en: str | None
    name_zh: str | None
    carb_per_100g: float
    category: str | None
    aliases: tuple[str, ...] = ()
    nutrients: Mapping[str, float | None] = field(default_factory=dict)  # 只用于展示
    sugar_alcohol_flag: bool = False
    fiber_unknown_flag: bool = False  # 中国表：无纤维数据，碳水未扣纤维，可能偏高


@dataclass
class FoodDataset:
    id: str
    items: list[FoodItem]
    by_id: dict[str, FoodItem]


def load_dataset(dataset_id: str, path: Path) -> FoodDataset:
    with path.open(encoding="utf-8") as f:
        raw = json.load(f)
    items = [
        FoodItem(
            id=str(r["id"]),
            name_en=r.get("name_en"),
            name_zh=r.get("name_zh"),
            carb_per_100g=r["carb_per_100g"],
            category=r.get("category"),
            aliases=tuple(r.get("aliases") or ()),
            nutrients=dict(r.get("nutrients") or {}),
            sugar_alcohol_flag=bool(r.get("sugar_alcohol_flag", False)),
            fiber_unknown_flag=bool(r.get("fiber_unknown_flag", False)),
        )
        for r in raw["items"]
    ]
    return FoodDataset(id=dataset_id, items=items, by_id={i.id: i for i in items})


def load_all(registry: Mapping[str, Path]) -> dict[str, FoodDataset]:
    return {did: load_dataset(did, p) for did, p in registry.items()}
