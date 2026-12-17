import pytest

from backend.app import config
from backend.app.data_loader import FoodDataset, FoodItem, load_dataset
from backend.app.search import (
    ENGLISH_SCORE_CUTOFF,
    MAX_LIMIT,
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


def test_english_typo_hits_banana(au_index):
    hits = au_index.search("banan")
    assert hits
    assert "banana" in (hits[0].item.name_en or "").lower()


def test_english_case_insensitive(au_index):
    lower = [h.item.id for h in au_index.search("banana")]
    upper = [h.item.id for h in au_index.search("BANANA")]
    assert lower == upper


def test_english_misspelling_with_real_data(au_index):
    hits = au_index.search("bananna")
    assert any("banana" in (h.item.name_en or "").lower() for h in hits)


def test_chinese_substring_on_real_data(cn_index):
    hits = cn_index.search("苹果")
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
    assert "c" not in ids[:3]


def test_chinese_fuzzy_supplements_substring():
    idx = _index(_item("a", zh="西红柿炒鸡蛋"), _item("b", zh="西红柿炒鸡蛋汤"))
    hits = idx.search("西红柿炒鸡旦")  # 错别字，没有子串命中
    assert {h.item.id for h in hits} == {"a", "b"}
    assert all(h.score < 80 for h in hits)


def test_alias_ranks_below_main_name_on_equal_match():
    idx = _index(_item("a", zh="米饭", aliases=["白饭"]), _item("b", zh="白饭"))
    hits = idx.search("白饭")
    assert [h.item.id for h in hits] == ["b", "a"]
    assert hits[0].score > hits[1].score


def test_limit_default_and_custom(au_index):
    assert len(au_index.search("rice")) == 10
    assert len(au_index.search("rice", limit=3)) == 3


def test_limit_capped_at_max(au_index):
    assert len(au_index.search("rice", limit=1000)) == MAX_LIMIT


def test_limit_at_least_one(au_index):
    assert len(au_index.search("rice", limit=0)) == 1


def test_empty_query_returns_nothing(au_index):
    assert au_index.search("") == []
    assert au_index.search("   ") == []


def test_unrelated_query_filtered_by_cutoff():
    idx = _index(_item("a", en="Banana, raw"))
    assert idx.search("zzzzqqqq") == []
    assert ENGLISH_SCORE_CUTOFF == 60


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
    scores = [h.score for h in au_index.search("bread", limit=30)]
    assert scores == sorted(scores, reverse=True)
