"""Nutrient field registry (ARCHITECTURE 3.2.1).

Display-only fields; none of them is used for dose calculation. ``carb_g`` has no
source column of its own: it is always the same value as ``carb_per_100g``.

To add or remove a field: edit this list -> rerun build_food_data.py -> add the
frontend i18n key ``nutrient.<key>``.
"""

from __future__ import annotations

from typing import NamedTuple


class Nutrient(NamedTuple):
    key: str
    unit: str
    ausnut_column: str | None  # None = same as carb_per_100g
    cn_column: str | None


NUTRIENTS: list[Nutrient] = [
    Nutrient("energy_kj", "kJ", "Energy with dietary fibre (kJ)", "能量"),
    Nutrient("protein_g", "g", "Protein (g)", "蛋白质"),
    Nutrient("fat_g", "g", "Total fat (g)", "脂肪"),
    Nutrient("carb_g", "g", None, None),
    Nutrient("fiber_g", "g", "Dietary fibre (g)", "总膳食纤维"),
    Nutrient("sodium_mg", "mg", "Sodium (Na) (mg)", "钠"),
]

NUTRIENT_KEYS: list[str] = [n.key for n in NUTRIENTS]
