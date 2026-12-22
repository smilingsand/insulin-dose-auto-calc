"""Convert the doctor's dose tables (xlsx) into the committed test fixture.

Usage:
    uv run python scripts/export_doctor_tables.py [xlsx_path]

Default source: proj-info/source/Mealtime_Insulin_Dose_Tables_Claude.xlsx (proj-info/ is gitignored,
so the fixture JSON is what the tests use). Sheets "表1-Strong" and "表2-Weak":
row 3 holds carb columns, column A holds blood glucose rows, cells are units.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_SRC = ROOT / "proj-info" / "source" / "Mealtime_Insulin_Dose_Tables_Claude.xlsx"
OUT = ROOT / "backend" / "tests" / "fixtures" / "doctor_tables.json"

SHEETS = {"strong": ("表1-Strong", 5), "weak": ("表2-Weak", 7)}
HEADER_ROW = 3


def read_table(ws) -> dict:
    header = [c.value for c in ws[HEADER_ROW]]
    carbs = [int(v) for v in header[1:] if v is not None]
    rows = []
    for row in ws.iter_rows(min_row=HEADER_ROW + 1, values_only=True):
        if row[0] is None:
            continue
        doses = list(row[1 : 1 + len(carbs)])
        if any(not isinstance(d, int) for d in doses):
            raise ValueError(f"{ws.title}: non-integer cell in row bg={row[0]}")
        rows.append({"bg": row[0], "doses": doses})
    return {"carbs": carbs, "rows": rows}


def _format(data: dict) -> str:
    """Pretty JSON, but keep each list of numbers on one line (one table row per line)."""
    text = json.dumps(data, ensure_ascii=False, indent=2)
    lines: list[str] = []
    buf: list[str] | None = None
    for line in text.splitlines():
        stripped = line.strip()
        if buf is None and stripped.endswith("[") and not stripped.startswith("{"):
            buf = [line]
        elif buf is not None:
            if stripped.rstrip(",") == "]":
                head = buf[0]
                nums = " ".join(s.strip() for s in buf[1:])
                lines.append(f"{head}{nums}{stripped}")
                buf = None
            elif stripped.startswith(("{", "[")):
                lines.extend(buf)
                lines.append(line)
                buf = None
            else:
                buf.append(line)
        else:
            lines.append(line)
    return "\n".join(lines) + "\n"


def main(src: Path) -> None:
    wb = openpyxl.load_workbook(src, data_only=True)
    out = {
        "source": src.name,
        "params": {"isf": 2, "target_bg": 7},
        "tables": {},
    }
    total = 0
    for key, (sheet, icr) in SHEETS.items():
        table = read_table(wb[sheet])
        table["icr"] = icr
        out["tables"][key] = table
        total += len(table["carbs"]) * len(table["rows"])
    out["cell_count"] = total
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(_format(out), encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)}: {total} cells")


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SRC)
