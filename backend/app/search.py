"""食品名称搜索（ARCHITECTURE 4.2）。

- 含中文字符的查询：先做子串匹配（完全相等 > 前缀 > 包含，命中排前），
  再用 rapidfuzz 对中文名和别名补充；
- 英文查询：rapidfuzz WRatio（不区分大小写），低于阈值的过滤掉。
- 名称列表在启动时按数据集预先建好，每次请求不重复处理。
"""

from __future__ import annotations

import re
from collections.abc import Mapping
from dataclasses import dataclass

from rapidfuzz import fuzz, process

from backend.app.data_loader import FoodDataset, FoodItem

DEFAULT_LIMIT = 10
MAX_LIMIT = 30

ENGLISH_SCORE_CUTOFF = 60  # 英文 WRatio 阈值，可调
CHINESE_FUZZY_CUTOFF = 60  # 中文模糊补充阈值，可调
FUZZY_SCORE_CAP = 79  # 模糊分数封顶，保证不盖过子串命中

SCORE_EXACT = 100
SCORE_PREFIX = 95
SCORE_CONTAINS = 90
ALIAS_PENALTY = 5  # 别名命中比主名称命中略低

_CJK = re.compile(r"[㐀-鿿豈-﫿]")


def has_chinese(text: str) -> bool:
    return _CJK.search(text) is not None


@dataclass(frozen=True)
class SearchHit:
    item: FoodItem
    score: float


class SearchIndex:
    """一个数据集的预处理名称列表。"""

    def __init__(self, dataset: FoodDataset):
        self.items = dataset.items
        # 英文：只收有英文名的条目，idx 指回 items
        self.en_idx: list[int] = []
        self.en_names: list[str] = []
        # 中文：名称和别名各占一条，entries 的第三项标记是否来自别名
        self.zh_idx: list[int] = []
        self.zh_names: list[str] = []
        self.zh_is_alias: list[bool] = []
        for i, item in enumerate(dataset.items):
            if item.name_en:
                self.en_idx.append(i)
                self.en_names.append(item.name_en.lower())
            if item.name_zh:
                self._add_zh(i, item.name_zh, False)
            for alias in item.aliases:
                if alias:
                    self._add_zh(i, alias, True)

    def _add_zh(self, idx: int, name: str, is_alias: bool) -> None:
        self.zh_idx.append(idx)
        self.zh_names.append(name.lower())
        self.zh_is_alias.append(is_alias)

    def search(self, query: str, limit: int = DEFAULT_LIMIT) -> list[SearchHit]:
        q = query.strip().lower()
        limit = max(1, min(limit, MAX_LIMIT))
        if not q:
            return []
        scored = self._search_zh(q) if has_chinese(q) else self._search_en(q)
        # 分数高优先，同分时名称短的优先，再按原表顺序保证稳定
        ranked = sorted(scored.items(), key=lambda kv: (-kv[1][0], kv[1][1], kv[0]))
        return [SearchHit(self.items[i], score) for i, (score, _) in ranked[:limit]]

    def _search_en(self, q: str) -> dict[int, tuple[float, int]]:
        scored: dict[int, tuple[float, int]] = {}
        for _, score, pos in process.extract(
            q, self.en_names, scorer=fuzz.WRatio, score_cutoff=ENGLISH_SCORE_CUTOFF, limit=None
        ):
            scored[self.en_idx[pos]] = (float(score), len(self.en_names[pos]))
        return scored

    def _search_zh(self, q: str) -> dict[int, tuple[float, int]]:
        scored: dict[int, tuple[float, int]] = {}

        def keep(idx: int, score: float, length: int) -> None:
            cur = scored.get(idx)
            if cur is None or (score, -length) > (cur[0], -cur[1]):
                scored[idx] = (score, length)

        # 1. 子串匹配
        for pos, name in enumerate(self.zh_names):
            if q not in name:
                continue
            if name == q:
                score = SCORE_EXACT
            elif name.startswith(q):
                score = SCORE_PREFIX
            else:
                score = SCORE_CONTAINS
            if self.zh_is_alias[pos]:
                score -= ALIAS_PENALTY
            keep(self.zh_idx[pos], score, len(name))

        # 2. 模糊补充
        for _, score, pos in process.extract(
            q, self.zh_names, scorer=fuzz.WRatio, score_cutoff=CHINESE_FUZZY_CUTOFF, limit=None
        ):
            # keep 只会取更高分，子串命中的分数（≥ 85）不会被封顶后的模糊分数降低
            keep(self.zh_idx[pos], min(float(score), FUZZY_SCORE_CAP), len(self.zh_names[pos]))
        return scored


def build_indexes(datasets: Mapping[str, FoodDataset]) -> dict[str, SearchIndex]:
    return {did: SearchIndex(ds) for did, ds in datasets.items()}
