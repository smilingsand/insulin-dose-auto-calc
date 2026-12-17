"""食品名称搜索（ARCHITECTURE 4.2）。

- 按查询文字选字段：含中文字符搜 name_zh + aliases，否则搜 name_en（不看界面语言设置）。
- 规则相当于 like '%关键字%'（不区分大小写）：所有子串命中全部列出并排在前面，
  完全相等 > 前缀 > 包含，同级名称短的优先。
- 模糊匹配只作补充：排在所有子串命中之后，最多 FUZZY_MAX 条，标记 match="fuzzy"。
  英文用 rapidfuzz WRatio，用来容忍拼写错误（如 "banan"）。
- 子串命中超过 TOO_MANY_MATCHES 条时，接口返回警告码 SEARCH_TOO_MANY_RESULTS，
  前端提示用户输入更多内容；结果照常返回。
- 名称列表在启动时按数据集预先建好，每次请求不重复处理。
"""

from __future__ import annotations

import re
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Literal

from rapidfuzz import fuzz, process

from backend.app.data_loader import FoodDataset, FoodItem
from backend.app.params import PARAMS

# 可调阈值全部来自 params.json 的 search 段
MAX_LIMIT = PARAMS.search.max_results
DEFAULT_LIMIT = MAX_LIMIT
TOO_MANY_MATCHES = PARAMS.search.too_many_matches
FUZZY_SCORE_CUTOFF = PARAMS.search.fuzzy_score_cutoff
FUZZY_MAX = PARAMS.search.fuzzy_max

SEARCH_TOO_MANY_RESULTS = "SEARCH_TOO_MANY_RESULTS"

# 排序分档（算法本身的结构，不是可调阈值）：完全相等 > 前缀 > 包含，别名略低
SCORE_EXACT = 100
SCORE_PREFIX = 95
SCORE_CONTAINS = 90
ALIAS_PENALTY = 5
# 模糊分数封顶在最低子串分数之下，保证模糊结果永远排在子串命中之后
FUZZY_SCORE_CAP = SCORE_CONTAINS - ALIAS_PENALTY - 1

_CJK = re.compile(r"[㐀-鿿豈-﫿]")

Match = Literal["substring", "fuzzy"]


def has_chinese(text: str) -> bool:
    return _CJK.search(text) is not None


@dataclass(frozen=True)
class SearchHit:
    item: FoodItem
    score: float
    match: Match


@dataclass
class _Names:
    """一组小写名称；idx 指回数据集 items，is_alias 标记来自别名的条目。"""

    idx: list[int]
    names: list[str]
    is_alias: list[bool]

    def add(self, item_idx: int, name: str, is_alias: bool = False) -> None:
        self.idx.append(item_idx)
        self.names.append(name.lower())
        self.is_alias.append(is_alias)


def _new_names() -> _Names:
    return _Names([], [], [])


class SearchIndex:
    """一个数据集的预处理名称列表。"""

    def __init__(self, dataset: FoodDataset):
        self.items = dataset.items
        self.en = _new_names()
        self.zh = _new_names()  # 中文名和别名各占一条
        for i, item in enumerate(dataset.items):
            if item.name_en:
                self.en.add(i, item.name_en)
            if item.name_zh:
                self.zh.add(i, item.name_zh)
            for alias in item.aliases:
                if alias:
                    self.zh.add(i, alias, is_alias=True)

    def search(self, query: str, limit: int = DEFAULT_LIMIT) -> list[SearchHit]:
        return self.search_with_count(query, limit)[0]

    def search_with_count(
        self, query: str, limit: int = DEFAULT_LIMIT
    ) -> tuple[list[SearchHit], int]:
        """返回 (结果, 子串命中总数)。总数是截断前的数量，可能大于 limit。"""
        q = query.strip().lower()
        limit = max(1, min(limit, MAX_LIMIT))
        if not q:
            return [], 0
        names = self.zh if has_chinese(q) else self.en

        # item idx -> (score, 名称长度)
        substring = _substring_hits(q, names)
        fuzzy = _fuzzy_hits(q, names, exclude=substring)

        def ranked(scored: dict[int, tuple[float, int]]) -> list[tuple[int, float]]:
            order = sorted(scored.items(), key=lambda kv: (-kv[1][0], kv[1][1], kv[0]))
            return [(i, s) for i, (s, _) in order]

        hits = [SearchHit(self.items[i], s, "substring") for i, s in ranked(substring)]
        hits += [SearchHit(self.items[i], s, "fuzzy") for i, s in ranked(fuzzy)[:FUZZY_MAX]]
        return hits[:limit], len(substring)


def _keep(scored: dict[int, tuple[float, int]], idx: int, score: float, length: int) -> None:
    """同一食品多个名称命中时，取分数高的；同分取名称短的。"""
    cur = scored.get(idx)
    if cur is None or (score, -length) > (cur[0], -cur[1]):
        scored[idx] = (score, length)


def _substring_hits(q: str, names: _Names) -> dict[int, tuple[float, int]]:
    scored: dict[int, tuple[float, int]] = {}
    for pos, name in enumerate(names.names):
        if q not in name:
            continue
        if name == q:
            score = SCORE_EXACT
        elif name.startswith(q):
            score = SCORE_PREFIX
        else:
            score = SCORE_CONTAINS
        if names.is_alias[pos]:
            score -= ALIAS_PENALTY
        _keep(scored, names.idx[pos], score, len(name))
    return scored


def _fuzzy_hits(
    q: str, names: _Names, exclude: Mapping[int, object]
) -> dict[int, tuple[float, int]]:
    scored: dict[int, tuple[float, int]] = {}
    for _, score, pos in process.extract(
        q, names.names, scorer=fuzz.WRatio, score_cutoff=FUZZY_SCORE_CUTOFF, limit=None
    ):
        idx = names.idx[pos]
        if idx not in exclude:
            _keep(scored, idx, min(float(score), FUZZY_SCORE_CAP), len(names.names[pos]))
    return scored


def build_indexes(datasets: Mapping[str, FoodDataset]) -> dict[str, SearchIndex]:
    return {did: SearchIndex(ds) for did, ds in datasets.items()}
