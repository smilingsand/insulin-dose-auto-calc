"""Build data/processed/*.json from the raw Excel files and translation CSVs.

Usage:
    uv run python scripts/build_food_data.py

Rules (ARCHITECTURE 3.2-3.4, PRD 5):
- ``carb_per_100g`` is the only value used for dosing. Rows whose carb value is
  missing or not numeric are dropped and counted; missing is never treated as 0.
- Values: unit suffix stripped; "Tr" -> 0; "—"/empty -> null.
- ausnut2023: carb = "Available carbohydrate, without sugar alcohols (g)";
  ``sugar_alcohol_flag`` when (with - without) >= SUGAR_ALCOHOL_THRESHOLD_G
  (read from params.json: data_pipeline.sugar_alcohol_min_diff_g).
- cn_food: carb = 碳水化合物 − 总膳食纤维 (no deduction when fibre is null),
  floored at 0; aliases come from "[...]" in 食物名称 (the 别名或俗名 column is
  mostly "商品名：…" and is not used).
- A missing translation CSV gives null names, not an error.

All arithmetic uses Decimal so that e.g. 2.8 − 1.8 is exactly 1.0.
"""

from __future__ import annotations

import argparse
import csv
import json
import re
from dataclasses import dataclass, field
from datetime import UTC, datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any

import openpyxl

try:  # run as `python scripts/build_food_data.py`
    from nutrients import NUTRIENTS
except ImportError:  # imported as `scripts.build_food_data` (tests)
    from scripts.nutrients import NUTRIENTS

ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = ROOT / "data" / "raw"
TRANSLATIONS_DIR = ROOT / "data" / "translations"
OUT_DIR = ROOT / "data" / "processed"

PARAMS_FILE = ROOT / "params.json"


def _load_sugar_alcohol_threshold(path: Path = PARAMS_FILE) -> Decimal:
    """阈值来自根目录 params.json 的 data_pipeline.sugar_alcohol_min_diff_g。"""
    with path.open(encoding="utf-8") as f:
        params = json.load(f, parse_float=Decimal)
    return Decimal(str(params["data_pipeline"]["sugar_alcohol_min_diff_g"]))


SUGAR_ALCOHOL_THRESHOLD_G = _load_sugar_alcohol_threshold()

AUSNUT_FILE = "ausnut2023_nutrient_profiles.xlsx"
AUSNUT_SHEET = "Food nutrient profiles"
AUSNUT_HEADER_ROW = 3
AUSNUT_ID = "Public food key"
AUSNUT_NAME = "Food name"
AUSNUT_CARB = "Available carbohydrate, without sugar alcohols (g)"
AUSNUT_CARB_WITH_SA = "Available carbohydrate, with sugar alcohols (g)"

CN_FILE = "cn_food_nutrition.xlsx"
CN_SHEET = "食品营养成分"
CN_HEADER_ROW = 1
CN_ID = "ID"
CN_NAME = "食物名称"
CN_CARB = "碳水化合物"
CN_FIBER = "总膳食纤维"
CN_CATEGORY = "categoryTwo_Name"
CN_CATEGORY_FALLBACK = "categoryOne_Name"

NULL_MARKERS = {"", "—", "-", "–", "－"}
TRACE_MARKERS = {"tr"}
_NUMBER_RE = re.compile(r"^([+-]?\d+(?:\.\d+)?)\s*(?:g|mg|kj|μg|µg|ug|kcal)?$", re.IGNORECASE)
_ALIAS_RE = re.compile(r"\[([^\]]*)(?:\]|$)")
_ALIAS_SPLIT_RE = re.compile(r"[，,、;；]")


class UnparsableValue(ValueError):
    pass


def parse_value(raw: Any) -> Decimal | None:
    """Parse a cell: number / "73.6g" -> Decimal; "Tr" -> 0; "—" or empty -> None.

    Raises UnparsableValue for anything else (the caller decides how to count it).
    """
    if raw is None:
        return None
    if isinstance(raw, bool):
        raise UnparsableValue(repr(raw))
    if isinstance(raw, int | float):
        d = Decimal(str(raw))
        if not d.is_finite():
            raise UnparsableValue(repr(raw))
        return d
    s = str(raw).strip()
    if s in NULL_MARKERS:
        return None
    if s.lower() in TRACE_MARKERS:
        return Decimal(0)
    m = _NUMBER_RE.match(s)
    if not m:
        raise UnparsableValue(s)
    try:
        return Decimal(m.group(1))
    except InvalidOperation as e:  # pragma: no cover - regex guarantees a number
        raise UnparsableValue(s) from e


def to_json_number(d: Decimal | None) -> int | float | None:
    if d is None:
        return None
    if d == d.to_integral_value():
        return int(d)
    return float(d)


def split_cn_name(name: str) -> tuple[str, list[str]]:
    """'糯米[江米](均值)' -> ('糯米(均值)', ['江米']). An unclosed '[' runs to the end."""
    aliases: list[str] = []
    for inner in _ALIAS_RE.findall(name):
        for part in _ALIAS_SPLIT_RE.split(inner):
            part = part.strip()
            if part and part not in aliases:
                aliases.append(part)
    display = _ALIAS_RE.sub("", name).strip()
    return display, aliases


@dataclass
class Translations:
    names: dict[str, str]
    file_found: bool
    review_count: int = 0


def load_translations(path: Path, name_column: str) -> Translations:
    if not path.exists():
        return Translations({}, file_found=False)
    names: dict[str, str] = {}
    review = 0
    with path.open(encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            key = (row.get("id") or "").strip()
            value = (row.get(name_column) or "").strip()
            if not key:
                continue
            if value:
                names[key] = value
            if (row.get("review") or "").strip() == "?":
                review += 1
    return Translations(names, file_found=True, review_count=review)


@dataclass
class Report:
    dataset_id: str
    source_rows: int = 0
    dropped: list[dict[str, Any]] = field(default_factory=list)
    unparsed_nutrients: dict[str, int] = field(default_factory=dict)
    extra: dict[str, Any] = field(default_factory=dict)

    def drop(self, row_id: Any, reason: str, value: Any = None) -> None:
        self.dropped.append({"id": row_id, "reason": reason, "value": value})


def _read_sheet(path: Path, sheet: str, header_row: int) -> list[dict[str, Any]]:
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    try:
        rows = wb[sheet].iter_rows(min_row=header_row, values_only=True)
        header = [str(h).strip() if h is not None else None for h in next(rows)]
        out = []
        for r in rows:
            if r is None or all(v is None for v in r):
                continue
            out.append({h: v for h, v in zip(header, r, strict=False) if h})
        return out
    finally:
        wb.close()


def _nutrients(
    row: dict[str, Any], column_attr: str, carb: Decimal, report: Report
) -> dict[str, int | float | None]:
    out: dict[str, int | float | None] = {}
    for n in NUTRIENTS:
        col = getattr(n, column_attr)
        if col is None:
            out[n.key] = to_json_number(carb)
            continue
        try:
            out[n.key] = to_json_number(parse_value(row.get(col)))
        except UnparsableValue:
            report.unparsed_nutrients[n.key] = report.unparsed_nutrients.get(n.key, 0) + 1
            out[n.key] = None
    return out


def _require_columns(rows: list[dict[str, Any]], columns: list[str], source: str) -> None:
    if not rows:
        raise ValueError(f"{source}: no data rows")
    missing = [c for c in columns if c not in rows[0]]
    if missing:
        raise ValueError(f"{source}: missing columns {missing}")


def _check_unique(items: list[dict[str, Any]], source: str) -> None:
    seen: set[str] = set()
    for item in items:
        if item["id"] in seen:
            raise ValueError(f"{source}: duplicate id {item['id']}")
        seen.add(item["id"])


def build_ausnut(xlsx: Path, translations: Translations) -> tuple[list[dict], Report]:
    rows = _read_sheet(xlsx, AUSNUT_SHEET, AUSNUT_HEADER_ROW)
    cols = [AUSNUT_ID, AUSNUT_NAME, AUSNUT_CARB, AUSNUT_CARB_WITH_SA]
    cols += [n.ausnut_column for n in NUTRIENTS if n.ausnut_column]
    _require_columns(rows, cols, xlsx.name)
    report = Report("ausnut2023", source_rows=len(rows))
    items = []
    for idx, row in enumerate(rows):
        raw_id = row.get(AUSNUT_ID)
        item_id = str(raw_id).strip() if raw_id not in (None, "") else f"row{idx + 1}"
        try:
            carb = parse_value(row.get(AUSNUT_CARB))
        except UnparsableValue:
            report.drop(item_id, "carb_unparsable", row.get(AUSNUT_CARB))
            continue
        if carb is None:
            report.drop(item_id, "carb_missing")
            continue
        if carb < 0:
            report.drop(item_id, "carb_negative", str(carb))
            continue
        try:
            with_sa = parse_value(row.get(AUSNUT_CARB_WITH_SA))
        except UnparsableValue:
            with_sa = None
        flag = with_sa is not None and (with_sa - carb) >= SUGAR_ALCOHOL_THRESHOLD_G
        name_en = row.get(AUSNUT_NAME)
        items.append(
            {
                "id": item_id,
                "name_en": str(name_en).strip() if name_en else None,
                "name_zh": translations.names.get(item_id),
                "category": None,
                "aliases": [],
                "carb_per_100g": to_json_number(carb),
                "sugar_alcohol_flag": flag,
                "fiber_unknown_flag": False,
                "nutrients": _nutrients(row, "ausnut_column", carb, report),
            }
        )
    _check_unique(items, xlsx.name)
    report.extra["sugar_alcohol_flag_count"] = sum(i["sugar_alcohol_flag"] for i in items)
    return items, report


def build_cn(xlsx: Path, translations: Translations) -> tuple[list[dict], Report]:
    rows = _read_sheet(xlsx, CN_SHEET, CN_HEADER_ROW)
    cols = [CN_ID, CN_NAME, CN_CARB, CN_FIBER, CN_CATEGORY, CN_CATEGORY_FALLBACK]
    cols += [n.cn_column for n in NUTRIENTS if n.cn_column]
    _require_columns(rows, cols, xlsx.name)
    report = Report("cn_food", source_rows=len(rows))
    fiber_deducted = 0
    floored_to_zero = 0
    items = []
    for idx, row in enumerate(rows):
        raw_id = row.get(CN_ID)
        item_id = str(raw_id).strip() if raw_id not in (None, "") else f"row{idx + 1}"
        try:
            carb_total = parse_value(row.get(CN_CARB))
        except UnparsableValue:
            report.drop(item_id, "carb_unparsable", row.get(CN_CARB))
            continue
        if carb_total is None:
            report.drop(item_id, "carb_missing")
            continue
        if carb_total < 0:
            report.drop(item_id, "carb_negative", str(carb_total))
            continue
        try:
            fiber = parse_value(row.get(CN_FIBER))
        except UnparsableValue:
            fiber = None  # counted via nutrient report below
        carb = carb_total
        if fiber is not None and fiber > 0:
            carb = carb_total - fiber
            fiber_deducted += 1
            if carb < 0:
                carb = Decimal(0)
                floored_to_zero += 1
        name_raw = str(row.get(CN_NAME) or "").strip()
        name_zh, aliases = split_cn_name(name_raw)
        category = row.get(CN_CATEGORY) or row.get(CN_CATEGORY_FALLBACK)
        items.append(
            {
                "id": item_id,
                "name_en": translations.names.get(item_id),
                "name_zh": name_zh or None,
                "category": str(category).strip() if category else None,
                "aliases": aliases,
                "carb_per_100g": to_json_number(carb),
                "sugar_alcohol_flag": False,
                # 碳水是总碳水（含纤维），而该食品没有纤维数据、无法扣除：碳水可能偏高
                "fiber_unknown_flag": fiber is None and carb_total > 0,
                "nutrients": _nutrients(row, "cn_column", carb, report),
            }
        )
    _check_unique(items, xlsx.name)
    report.extra["fiber_deducted_count"] = fiber_deducted
    report.extra["fiber_unknown_flag_count"] = sum(i["fiber_unknown_flag"] for i in items)
    report.extra["carb_floored_to_zero_count"] = floored_to_zero
    report.extra["items_with_aliases"] = sum(1 for i in items if i["aliases"])
    return items, report


def _coverage(items: list[dict]) -> dict[str, int]:
    return {
        n.key: sum(1 for i in items if i["nutrients"][n.key] is not None) for n in NUTRIENTS
    }


def _translation_stats(
    items: list[dict], translations: Translations, name_field: str, path: Path
) -> dict[str, Any]:
    ids = {i["id"] for i in items}
    return {
        "file": path.name,
        "file_found": translations.file_found,
        "translated": sum(1 for i in items if i[name_field]),
        "missing": sum(1 for i in items if not i[name_field]),
        "unmatched_ids": sorted(set(translations.names) - ids),
        "review_flagged": translations.review_count,
    }


def make_dataset(
    dataset_id: str,
    source: Path,
    carb_column: str,
    nutrient_columns: dict[str, str],
    items: list[dict],
    report: Report,
    translation: dict[str, Any],
) -> dict[str, Any]:
    meta: dict[str, Any] = {
        "dataset_id": dataset_id,
        "source_file": source.name,
        "carb_column": carb_column,
        "nutrient_columns": nutrient_columns,
        "generated_at": datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "item_count": len(items),
        "source_rows": report.source_rows,
        "dropped_count": len(report.dropped),
        "nutrient_coverage": _coverage(items),
        "translation": {k: v for k, v in translation.items() if k != "unmatched_ids"},
    }
    meta["translation"]["unmatched_id_count"] = len(translation["unmatched_ids"])
    meta.update(report.extra)
    if dataset_id == "ausnut2023":
        meta["sugar_alcohol_threshold_g"] = float(SUGAR_ALCOHOL_THRESHOLD_G)
    return {"meta": meta, "items": items}


def build_all(raw_dir: Path, translations_dir: Path) -> list[tuple[dict, Report, dict]]:
    results = []

    au_tr_path = translations_dir / "ausnut2023_zh.csv"
    au_tr = load_translations(au_tr_path, "name_zh")
    au_items, au_report = build_ausnut(raw_dir / AUSNUT_FILE, au_tr)
    au_trans = _translation_stats(au_items, au_tr, "name_zh", au_tr_path)
    au_nut_cols = {n.key: n.ausnut_column or AUSNUT_CARB for n in NUTRIENTS}
    results.append(
        (
            make_dataset(
                "ausnut2023", raw_dir / AUSNUT_FILE, AUSNUT_CARB, au_nut_cols,
                au_items, au_report, au_trans,
            ),
            au_report,
            au_trans,
        )
    )

    cn_tr_path = translations_dir / "cn_food_en.csv"
    cn_tr = load_translations(cn_tr_path, "name_en")
    cn_items, cn_report = build_cn(raw_dir / CN_FILE, cn_tr)
    cn_trans = _translation_stats(cn_items, cn_tr, "name_en", cn_tr_path)
    cn_carb = f"{CN_CARB} − {CN_FIBER}"
    cn_nut_cols = {n.key: n.cn_column or cn_carb for n in NUTRIENTS}
    results.append(
        (
            make_dataset(
                "cn_food", raw_dir / CN_FILE, cn_carb, cn_nut_cols,
                cn_items, cn_report, cn_trans,
            ),
            cn_report,
            cn_trans,
        )
    )
    return results


def write_dataset(data: dict, out_dir: Path) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    path = out_dir / f"{data['meta']['dataset_id']}.json"
    # Readable meta, one item per line: small diffs when data or translations change.
    meta = json.dumps(data["meta"], ensure_ascii=False, indent=2)
    items = ",\n".join(
        "    " + json.dumps(i, ensure_ascii=False, separators=(",", ":")) for i in data["items"]
    )
    meta_block = meta.replace("\n", "\n  ")
    path.write_text(
        f'{{\n  "meta": {meta_block},\n  "items": [\n{items}\n  ]\n}}\n', encoding="utf-8"
    )
    return path


def print_report(data: dict, report: Report, trans: dict) -> None:
    meta = data["meta"]
    n = meta["item_count"]
    print(f"== {meta['dataset_id']} ({meta['source_file']})")
    print(f"  source rows: {meta['source_rows']}  items: {n}  dropped: {meta['dropped_count']}")
    for d in report.dropped[:20]:
        print(f"    dropped {d['id']}: {d['reason']} {d['value'] if d['value'] else ''}")
    for key in ("sugar_alcohol_flag_count", "fiber_deducted_count", "fiber_unknown_flag_count",
                "carb_floored_to_zero_count", "items_with_aliases"):
        if key in meta:
            print(f"  {key}: {meta[key]}")
    print("  nutrient coverage (non-null):")
    for key, count in meta["nutrient_coverage"].items():
        pct = count / n * 100 if n else 0
        unparsed = report.unparsed_nutrients.get(key, 0)
        extra = f"  (unparsable -> null: {unparsed})" if unparsed else ""
        print(f"    {key:<10} {count:>5}/{n} ({pct:.1f}%){extra}")
    if not trans["file_found"]:
        print(f"  translation: {trans['file']} not found, names left null")
    else:
        print(
            f"  translation ({trans['file']}): {trans['translated']}/{n} translated, "
            f"missing {trans['missing']}, unmatched ids {len(trans['unmatched_ids'])}, "
            f"review '?' {trans['review_flagged']}"
        )
        if trans["unmatched_ids"]:
            print(f"    unmatched: {trans['unmatched_ids'][:20]}")


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--raw-dir", type=Path, default=RAW_DIR)
    parser.add_argument("--translations-dir", type=Path, default=TRANSLATIONS_DIR)
    parser.add_argument("--out-dir", type=Path, default=OUT_DIR)
    args = parser.parse_args(argv)
    for data, report, trans in build_all(args.raw_dir, args.translations_dir):
        path = write_dataset(data, args.out_dir)
        print_report(data, report, trans)
        print(f"  wrote {path}")


if __name__ == "__main__":
    main()
