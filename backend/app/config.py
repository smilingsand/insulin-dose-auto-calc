"""数据集注册表：增加食品表时只需要在这里加一行。"""

from pathlib import Path

PROCESSED_DIR = Path(__file__).resolve().parents[2] / "data" / "processed"

# 数据集 id -> JSON 文件路径
DATASETS: dict[str, Path] = {
    "ausnut2023": PROCESSED_DIR / "ausnut2023.json",
    "cn_food": PROCESSED_DIR / "cn_food.json",
}
