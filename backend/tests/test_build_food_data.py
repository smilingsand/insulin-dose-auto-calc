"""Data pipeline tests using small generated Excel files (no dependency on data/raw)."""

import json
from decimal import Decimal

import openpyxl
import pytest

from scripts import build_food_data as b
from scripts.nutrients import NUTRIENT_KEYS

AU_HEADER = [
    "Survey ID", "Public food key", "Derivation", "Food name",
    "Energy with dietary fibre (kJ)", "Protein (g)", "Total fat (g)",
    "Available carbohydrate, with sugar alcohols (g)",
    "Available carbohydrate, without sugar alcohols (g)",
    "Dietary fibre (g)", "Sodium (Na) (mg)",
]  # fmt: skip

CN_HEADER = [
    "categoryOne", "categoryOne_Name", "categoryTwo", "categoryTwo_Name", "ID",
    "食物名称", "别名或俗名", "能量", "蛋白质", "脂肪", "碳水化合物", "总膳食纤维", "钠",
]  # fmt: skip


def write_au(path, rows):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = b.AUSNUT_SHEET
    ws.append(["AUSNUT 2023 - Food nutrient profiles (per 100 g)"])
    ws.append([])
    ws.append(AU_HEADER)
    for r in rows:
        ws.append(r)
    wb.save(path)


def write_cn(path, rows):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = b.CN_SHEET
    ws.append(CN_HEADER)
    for r in rows:
        ws.append(r)
    wb.save(path)


AU_ROWS = [
    # survey, id, derivation, name,          kJ,  prot,  fat, with, w/o,  fibre, Na
    [1, "F001", "A", "Rice, white, boiled", 512, 2.7, 0.3, 28.1, 28.1, 0.4, 1],
    [2, "F002", "A", "Celery, raw", 60, 0.6, 0.1, 2.8, 1.8, 1.5, 80],  # diff exactly 1.0
    [3, "F003", "A", "Chewing gum, sugar free", 600, 0, 0, 70, 5, 0, 1],
    [4, "F004", "A", "Some food", 100, 1, 1, 10.9, 10, 1, 1],  # diff 0.9 -> no flag
    [5, "F005", "A", "No carb value", 100, 1, 1, None, None, 1, 1],
    [6, "F006", "A", "Bad carb value", 100, 1, 1, "x", "x", 1, 1],
]

CN_ROWS = [
    [1, "谷类及制品", 30, "小麦", 259, "小麦粉(标准粉)", None,
     "1478kJ", "11.2g", "1.5g", "73.6g", "1.2g", "3.1mg"],
    [1, "谷类及制品", 31, "稻米", 300, "糯米[江米](均值)", "商品名：某某",
     "1464kJ", "Tr", None, "78.3g", "Tr", "—"],
    [1, "谷类及制品", 31, None, 301, "马铃薯[土豆，洋芋]", None,
     "343kJ", "2.0g", "0.2g", "17.2g", "0.00g", "2.7mg"],
    [2, "蔬菜类", 40, "其它", 302, "乌贼(鲜)[鱿鱼，台湾枪乌贼，枪", None,
     "352kJ", "17.4g", "1.6g", "Tr", "—", "165.5mg"],
    [2, "蔬菜类", 40, "其它", 303, "高纤维食物", None,
     "100kJ", "1.0g", "0.1g", "2.0g", "3.0g", "1mg"],
    [2, "蔬菜类", 40, "其它", 304, "无碳水", None,
     "100kJ", "1.0g", "0.1g", None, None, "1mg"],
    [2, "蔬菜类", 40, "其它", 305, "坏数据", None,
     "100kJ", "abc", "0.1g", "?g", None, "1mg"],
]  # fmt: skip


@pytest.fixture
def raw_dir(tmp_path):
    d = tmp_path / "raw"
    d.mkdir()
    write_au(d / b.AUSNUT_FILE, AU_ROWS)
    write_cn(d / b.CN_FILE, CN_ROWS)
    return d


@pytest.fixture
def tr_dir(tmp_path):
    d = tmp_path / "translations"
    d.mkdir()
    (d / "ausnut2023_zh.csv").write_text(
        "id,name_zh,review\nF001,白米饭（煮）,\nF002,芹菜（生）,?\nF999,不存在,\n",
        encoding="utf-8",
    )
    (d / "cn_food_en.csv").write_text(
        'id,name_en,review\n259,"Wheat flour, standard grade",\n300,,\n', encoding="utf-8"
    )
    return d


def by_id(data):
    return {i["id"]: i for i in data["items"]}


# --- parse_value ---


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("73.6g", Decimal("73.6")),
        ("1478kJ", Decimal("1478")),
        ("165.5mg", Decimal("165.5")),
        ("5.40μg", Decimal("5.40")),
        ("Tr", Decimal(0)),
        ("tr", Decimal(0)),
        (28.1, Decimal("28.1")),
        (0, Decimal(0)),
        (None, None),
        ("", None),
        ("—", None),
    ],
)
def test_parse_value(raw, expected):
    assert b.parse_value(raw) == expected


@pytest.mark.parametrize("raw", ["abc", "?g", "1.2.3g", True, float("nan")])
def test_parse_value_rejects(raw):
    with pytest.raises(b.UnparsableValue):
        b.parse_value(raw)


def test_split_cn_name():
    assert b.split_cn_name("糯米[江米](均值)") == ("糯米(均值)", ["江米"])
    assert b.split_cn_name("马铃薯[土豆，洋芋]") == ("马铃薯", ["土豆", "洋芋"])
    assert b.split_cn_name("黄秋葵[黄秋葵、羊角豆]") == ("黄秋葵", ["黄秋葵", "羊角豆"])
    assert b.split_cn_name("乌贼(鲜)[鱿鱼，台湾枪乌贼，枪") == (
        "乌贼(鲜)",
        ["鱿鱼", "台湾枪乌贼", "枪"],
    )
    assert b.split_cn_name("小麦粉(标准粉)") == ("小麦粉(标准粉)", [])


# --- AUSNUT ---


def test_ausnut_build(raw_dir, tr_dir):
    results = b.build_all(raw_dir, tr_dir)
    data, report, trans = results[0]
    items = by_id(data)

    assert data["meta"]["item_count"] == 4
    assert data["meta"]["dropped_count"] == 2
    assert {d["id"]: d["reason"] for d in report.dropped} == {
        "F005": "carb_missing",
        "F006": "carb_unparsable",
    }
    rice = items["F001"]
    assert rice["carb_per_100g"] == 28.1
    assert rice["name_en"] == "Rice, white, boiled"
    assert rice["name_zh"] == "白米饭（煮）"
    assert rice["nutrients"] == {
        "energy_kj": 512, "protein_g": 2.7, "fat_g": 0.3,
        "carb_g": 28.1, "fiber_g": 0.4, "sodium_mg": 1,
    }  # fmt: skip
    # Uses the "without sugar alcohols" column.
    assert items["F003"]["carb_per_100g"] == 5
    # Sugar alcohol flag: >= 1.0 exactly (2.8 - 1.8 is 0.999... in float).
    assert items["F002"]["sugar_alcohol_flag"] is True
    assert items["F003"]["sugar_alcohol_flag"] is True
    assert items["F004"]["sugar_alcohol_flag"] is False
    assert data["meta"]["sugar_alcohol_flag_count"] == 2
    # Translations: missing -> null; unknown id reported; review flag counted.
    assert items["F004"]["name_zh"] is None
    assert trans["unmatched_ids"] == ["F999"]
    assert trans["review_flagged"] == 1
    assert data["meta"]["translation"]["missing"] == 2


# --- cn_food ---


def test_cn_build(raw_dir, tr_dir):
    data, report, trans = b.build_all(raw_dir, tr_dir)[1]
    items = by_id(data)

    assert data["meta"]["item_count"] == 5
    assert {d["id"]: d["reason"] for d in report.dropped} == {
        "304": "carb_missing",
        "305": "carb_unparsable",
    }
    # Fibre deducted: 73.6 - 1.2 = 72.4 (exact, not 72.39999...).
    flour = items["259"]
    assert flour["carb_per_100g"] == 72.4
    assert flour["nutrients"]["carb_g"] == 72.4
    assert flour["nutrients"]["fiber_g"] == 1.2
    assert flour["name_en"] == "Wheat flour, standard grade"
    assert flour["category"] == "小麦"
    # Tr fibre -> 0, nothing deducted; Tr protein -> 0; missing fat and "—" sodium -> null.
    rice = items["300"]
    assert rice["carb_per_100g"] == 78.3
    assert rice["nutrients"]["fiber_g"] == 0
    assert rice["nutrients"]["protein_g"] == 0
    assert rice["nutrients"]["fat_g"] is None
    assert rice["nutrients"]["sodium_mg"] is None
    assert rice["name_zh"] == "糯米(均值)"
    assert rice["aliases"] == ["江米"]  # 别名或俗名 column ignored
    assert rice["name_en"] is None  # empty translation -> null
    # Category falls back to categoryOne_Name.
    assert items["301"]["category"] == "谷类及制品"
    assert items["301"]["aliases"] == ["土豆", "洋芋"]
    # Tr carb -> 0 (kept, not dropped); "—" fibre -> null.
    squid = items["302"]
    assert squid["carb_per_100g"] == 0
    assert squid["nutrients"]["fiber_g"] is None
    # Fibre larger than carb -> floored at 0.
    assert items["303"]["carb_per_100g"] == 0
    assert data["meta"]["fiber_deducted_count"] == 2  # 259 and 303
    assert data["meta"]["carb_floored_to_zero_count"] == 1
    # fiber_unknown_flag: no fibre data and carb > 0 (squid has carb 0 -> not flagged).
    assert items["302"]["fiber_unknown_flag"] is False
    assert items["259"]["fiber_unknown_flag"] is False  # fibre known and deducted
    flagged = sum(i["fiber_unknown_flag"] for i in data["items"])
    assert data["meta"]["fiber_unknown_flag_count"] == flagged
    assert all(i["sugar_alcohol_flag"] is False for i in data["items"])
    assert data["meta"]["carb_column"] == "碳水化合物 − 总膳食纤维"


def test_unparsable_nutrient_becomes_null_without_dropping_row(raw_dir, tr_dir, tmp_path):
    rows = [r[:] for r in CN_ROWS[:1]]
    rows[0][8] = "abc"  # 蛋白质
    write_cn(raw_dir / b.CN_FILE, rows)
    data, report, _ = b.build_all(raw_dir, tr_dir)[1]
    assert data["meta"]["item_count"] == 1
    assert data["items"][0]["nutrients"]["protein_g"] is None
    assert report.unparsed_nutrients == {"protein_g": 1}


def test_missing_translation_files_give_null_names(raw_dir, tmp_path):
    empty = tmp_path / "none"
    empty.mkdir()
    (au, _, au_tr), (cn, _, cn_tr) = b.build_all(raw_dir, empty)
    assert all(i["name_zh"] is None for i in au["items"])
    assert all(i["name_en"] is None for i in cn["items"])
    assert au_tr["file_found"] is False and cn_tr["file_found"] is False


def test_duplicate_id_is_an_error(raw_dir, tr_dir):
    write_au(raw_dir / b.AUSNUT_FILE, [AU_ROWS[0], AU_ROWS[0]])
    with pytest.raises(ValueError, match="duplicate id"):
        b.build_all(raw_dir, tr_dir)


def test_missing_column_is_an_error(raw_dir, tr_dir):
    wb = openpyxl.load_workbook(raw_dir / b.CN_FILE)
    wb.active["K1"] = "碳水"  # rename 碳水化合物
    wb.save(raw_dir / b.CN_FILE)
    with pytest.raises(ValueError, match="missing columns"):
        b.build_all(raw_dir, tr_dir)


def test_written_json_round_trips(raw_dir, tr_dir, tmp_path):
    out = tmp_path / "out"
    b.main(["--raw-dir", str(raw_dir), "--translations-dir", str(tr_dir), "--out-dir", str(out)])
    for name in ("ausnut2023", "cn_food"):
        data = json.loads((out / f"{name}.json").read_text(encoding="utf-8"))
        assert data["meta"]["dataset_id"] == name
        assert data["meta"]["item_count"] == len(data["items"])
        for item in data["items"]:
            assert list(item["nutrients"]) == NUTRIENT_KEYS
            assert item["nutrients"]["carb_g"] == item["carb_per_100g"]
            assert isinstance(item["carb_per_100g"], int | float)
