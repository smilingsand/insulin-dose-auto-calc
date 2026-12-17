import pytest

from backend.app import config
from backend.app.data_loader import FoodDataset, FoodItem, load_dataset
from backend.app.params import PARAMS
from backend.app.search import (
    ALIAS_PENALTY,
    DEFAULT_LIMIT,
    FUZZY_MAX,
    FUZZY_SCORE_CAP,
    FUZZY_SCORE_CUTOFF,
    MAX_LIMIT,
    SCORE_CONTAINS,
    TOO_MANY_MATCHES,
    SearchIndex,
    has_chinese,
)


def _item(id_, en=None, zh=None, aliases=()):
    return FoodItem(
        id=id_, name_en=en, name_zh=zh, carb_per_100g=10.0, category=None, aliases=tuple(aliases)
    )


def _index(*items):
    return SearchIndex(FoodDataset("t", list(items), {i.id: i for i in items}))


@pytest.fixture(scope="module")
def au_index():
    return SearchIndex(load_dataset("ausnut2023", config.DATASETS["ausnut2023"]))


@pytest.fixture(scope="module")
def cn_index():
    return SearchIndex(load_dataset("cn_food", config.DATASETS["cn_food"]))


def test_has_chinese():
    assert has_chinese("苹果")
    assert has_chinese("apple苹")
    assert not has_chinese("apple")


def test_english_partial_word_hits_banana(au_index):
    hits = au_index.search("banan")
    assert hits
    assert "banana" in (hits[0].item.name_en or "").lower()


def test_english_case_insensitive(au_index):
    lower = [h.item.id for h in au_index.search("banana")]
    upper = [h.item.id for h in au_index.search("BANANA")]
    assert lower == upper


def test_english_misspelling_found_by_fuzzy(au_index):
    hits = au_index.search("bananna")  # 拼写错误，没有子串命中
    assert all(h.match == "fuzzy" for h in hits)
    assert any("banana" in (h.item.name_en or "").lower() for h in hits)


def _like(index, q):
    """相当于 like '%q%'（不区分大小写）的食品 id 集合，作为对照。"""
    q = q.lower()
    if has_chinese(q):
        return {
            i.id for i in index.items
            if q in (i.name_zh or "").lower() or any(q in a.lower() for a in i.aliases)
        }
    return {i.id for i in index.items if q in (i.name_en or "").lower()}


@pytest.mark.parametrize(
    ("index_name", "q"),
    [
        ("cn_index", "米"),
        ("au_index", "米"),  # 158 条，验证上限足够列出全部
        ("cn_index", "米饭"),
        ("au_index", "egg"),
        ("au_index", "rice"),
        ("au_index", "Bread"),
        ("cn_index", "banana"),
    ],
)
def test_all_like_hits_listed_before_fuzzy(request, index_name, q):
    index = request.getfixturevalue(index_name)
    like = _like(index, q)
    hits = index.search(q)
    substring = [h for h in hits if h.match == "substring"]
    assert {h.item.id for h in substring} == like  # 一个不漏，也不多
    assert hits[: len(substring)] == substring  # 全部排在模糊结果前面
    assert len(hits) - len(substring) <= FUZZY_MAX


def test_chinese_substring_on_real_data(cn_index):
    hits = [h for h in cn_index.search("苹果") if h.match == "substring"]
    assert hits
    assert all("苹果" in (h.item.name_zh or "") for h in hits)


def test_chinese_matches_alias(cn_index):
    # 糯米(均值) 的别名是"江米"，主名称里没有"江米"
    hits = cn_index.search("江米")
    assert any(h.item.name_zh == "糯米(均值)" for h in hits)


def test_chinese_substring_ranks_above_fuzzy():
    idx = _index(
        _item("a", zh="红烧牛肉"),
        _item("b", zh="牛肉面"),
        _item("c", zh="牛奶肉"),  # 只能模糊命中
        _item("d", zh="牛肉"),
    )
    hits = idx.search("牛肉")
    ids = [h.item.id for h in hits]
    assert ids[0] == "d"  # 完全相等
    assert ids[1] == "b"  # 前缀
    assert ids[2] == "a"  # 包含
    assert [h.match for h in hits[:3]] == ["substring"] * 3
    assert all(h.match == "fuzzy" for h in hits[3:])


def test_chinese_fuzzy_supplements_substring():
    idx = _index(_item("a", zh="西红柿炒鸡蛋"), _item("b", zh="西红柿炒鸡蛋汤"))
    hits = idx.search("西红柿炒鸡旦")  # 错别字，没有子串命中
    assert {h.item.id for h in hits} == {"a", "b"}
    assert all(h.score <= FUZZY_SCORE_CAP and h.match == "fuzzy" for h in hits)


def test_english_substring_ranks_above_fuzzy():
    idx = _index(_item("a", en="Rice cake"), _item("b", en="Rce"), _item("c", en="Fried rice"))
    hits = idx.search("RICE")
    assert [(h.item.id, h.match) for h in hits[:2]] == [("a", "substring"), ("c", "substring")]
    assert all(h.match == "fuzzy" for h in hits[2:])


def test_fuzzy_supplements_capped():
    items = [_item(f"x{i}", en=f"Ric{i:02d}") for i in range(30)]
    hits = _index(*items).search("rice")
    assert 0 < len(hits) <= FUZZY_MAX


def test_alias_ranks_below_main_name_on_equal_match():
    idx = _index(_item("a", zh="米饭", aliases=["白饭"]), _item("b", zh="白饭"))
    hits = idx.search("白饭")
    assert [h.item.id for h in hits] == ["b", "a"]
    assert hits[0].score > hits[1].score


def test_limit_default_and_custom(au_index):
    assert DEFAULT_LIMIT == MAX_LIMIT
    assert len(au_index.search("rice", limit=3)) == 3


def test_limit_capped_at_max():
    items = [_item(f"x{i}", en=f"Rice {i}") for i in range(MAX_LIMIT + 50)]
    assert len(_index(*items).search("rice", limit=1000)) == MAX_LIMIT


def test_limit_at_least_one(au_index):
    assert len(au_index.search("rice", limit=0)) == 1


def test_empty_query_returns_nothing(au_index):
    assert au_index.search("") == []
    assert au_index.search("   ") == []


def test_unrelated_query_filtered_by_cutoff():
    idx = _index(_item("a", en="Banana, raw"))
    assert idx.search("zzzzqqqq") == []
    assert FUZZY_SCORE_CUTOFF == PARAMS.search.fuzzy_score_cutoff


def test_search_constants_come_from_params():
    assert (MAX_LIMIT, TOO_MANY_MATCHES, FUZZY_MAX) == (
        PARAMS.search.max_results, PARAMS.search.too_many_matches, PARAMS.search.fuzzy_max,
    )
    # 模糊分数封顶必须低于最低的子串分数（包含 + 别名）
    assert FUZZY_SCORE_CAP < SCORE_CONTAINS - ALIAS_PENALTY


def test_items_without_names_are_skipped():
    idx = _index(_item("a", en=None, zh=None), _item("b", en="Apple", zh=None))
    assert [h.item.id for h in idx.search("apple")] == ["b"]
    assert idx.search("苹果") == []


def test_ties_prefer_shorter_name():
    idx = _index(
        _item("long", en="Rice, white, boiled with salt"),
        _item("short", en="Rice, white"),
    )
    hits = idx.search("rice")
    assert hits[0].item.id == "short"


def test_results_sorted_by_score_desc(au_index):
    scores = [h.score for h in au_index.search("bread")]
    assert scores == sorted(scores, reverse=True)


def test_search_with_count_threshold_boundary():
    at = _index(*[_item(f"x{i}", en=f"Rice {i}") for i in range(TOO_MANY_MATCHES)])
    over = _index(*[_item(f"x{i}", en=f"Rice {i}") for i in range(TOO_MANY_MATCHES + 1)])
    assert at.search_with_count("rice", 5)[1] == TOO_MANY_MATCHES
    hits, count = over.search_with_count("rice", 5)
    assert (len(hits), count) == (5, TOO_MANY_MATCHES + 1)
