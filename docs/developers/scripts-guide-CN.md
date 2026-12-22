# scripts/ 目录说明

> 写给维护这个项目的人：什么时候要运行哪个脚本、怎么运行。

`scripts/` 下是开发时手动运行的小工具，**线上网站运行时不使用它们**。所有命令都在项目根目录运行，用 `uv run python …`。

| 文件 | 作用 | 什么时候运行 |
|---|---|---|
| `build_food_data.py` | 把两份原始 Excel + 翻译表整理成网站用的 JSON | 换了 Excel、改了翻译表、改了数据口径或阈值之后 |
| `nutrients.py` | 营养字段登记表（不单独运行，被上一个脚本引用） | 增减营养字段时修改 |
| `export_doctor_tables.py` | 把医生的剂量表转成测试用的 JSON | 医生表更新时（很少） |
| `make_icons.py` | 生成手机“添加到主屏幕”用的图标 | 想换图标时（很少） |

---

## 1. build_food_data.py：生成食品数据

### 功能

读取 `data/raw/` 里的两份 Excel 和 `data/translations/` 里的两份翻译表，整理成统一格式，写入 `data/processed/ausnut2023.json` 和 `data/processed/cn_food.json`。网站启动时读的就是这两个 JSON，**不直接读 Excel**。

### 用法

```
uv run python scripts/build_food_data.py
```

可选参数（一般不用，主要给测试用）：

| 参数 | 默认 | 含义 |
|---|---|---|
| `--raw-dir` | `data/raw` | 原始 Excel 所在目录 |
| `--translations-dir` | `data/translations` | 翻译表目录 |
| `--out-dir` | `data/processed` | 输出目录 |

### 输入文件

| 文件 | 说明 |
|---|---|
| `data/raw/ausnut2023_nutrient_profiles.xlsx` | AUSNUT 2023，sheet `Food nutrient profiles`，表头在第 3 行 |
| `data/raw/cn_food_nutrition.xlsx` | 中国食物成分表，sheet `食品营养成分`，表头在第 1 行，数值是带单位的字符串（如 `73.6g`） |
| `data/translations/ausnut2023_zh.csv` | AUSNUT 的中文名。列：`id,name_zh,review`，`id` 是 `Public food key` |
| `data/translations/cn_food_en.csv` | 中国表的英文名。列：`id,name_en,review`，`id` 是表里的 `ID` |

- `data/raw/` 被 .gitignore 忽略，**不会上传 GitHub**，只在你本机；原始文件只读，不要修改。
- 翻译表的 `review` 列：写 `?` 表示翻译把握不大、需要人工核对；脚本只统计带 `?` 的条数，不影响结果。直接改 CSV 里的名称即可，重跑脚本就生效，不会被覆盖。
- 翻译文件不存在时，对应的名称填空值，不会报错。

### 处理规则（口径）

| 规则 | 说明 |
|---|---|
| 计算用碳水 `carb_per_100g` | **剂量计算唯一使用的数值**。碳水缺失或无法解析的行直接丢弃，并在报告里列出，**绝不把缺失当 0** |
| 数值解析 | 去掉单位后缀；`Tr`（微量）记 0；`—` 和空值记空（null） |
| AUSNUT 的碳水 | 取 `Available carbohydrate, without sugar alcohols (g)`（不含糖醇） |
| 糖醇标记 `sugar_alcohol_flag` | 仅 AUSNUT：`含糖醇碳水 − 不含糖醇碳水 ≥ 阈值` 时为真（阈值见 `params.json` 的 `data_pipeline.sugar_alcohol_min_diff_g`，当前 1.0 g，命中 69 条）。只是提示，不改数值 |
| 中国表的碳水 | `碳水化合物 − 总膳食纤维`；纤维 > 0 才扣；扣后小于 0 取 0；纤维为空不扣 |
| 纤维缺失标记 `fiber_unknown_flag` | 仅中国表：没有纤维数据（空或“—”）且碳水 > 0 时为真（当前 1031 条）。只是提示，不改数值 |
| 别名 | 中国表从“食物名称”里 `[...]` 的内容拆出（按“，、,”），`name_zh` 去掉 `[...]` 部分；“别名或俗名”列不使用 |
| 营养字段 | 6 个：能量、蛋白质、脂肪、碳水、膳食纤维、钠。只用于显示；某项缺失记 null，**不会**导致整行被丢弃 |
| 计算精度 | 全程用 Decimal，避免 2.8 − 1.8 变成 0.9999… |
| 报错退出 | 缺少必需的列、id 重复时，脚本报错退出，不会写出残缺文件 |

### 运行后的报告怎么看

脚本会为每个数据集打印一段报告：

- `source rows / items / dropped`：原表行数、保留条数、丢弃条数及原因。
- `sugar_alcohol_flag_count`、`fiber_deducted_count`（扣了纤维的条数）、`fiber_unknown_flag_count`、`carb_floored_to_zero_count`、`items_with_aliases`。
- `nutrient coverage`：6 个营养字段各有多少条非空。中国表纤维只有约 18%。
- `translation`：翻译覆盖率、没有对上 id 的条数、带 `?` 的条数。

### 运行后要做的事

1. 看报告里丢弃数、覆盖率有没有异常变化。
2. `git diff --stat data/processed/`：每个食品占一行，改动应该和你的修改相符（每次运行 `generated_at` 时间戳都会变，属正常）。
3. 运行 `uv run pytest`，确认后端测试通过。
4. 提交并推送，Vercel 会自动重新发布。

---

## 2. nutrients.py：营养字段登记表

不单独运行。列出 6 个营养字段的 key、单位和两份 Excel 里对应的列名，供 `build_food_data.py` 使用。

增减营养字段的步骤：

1. 修改 `scripts/nutrients.py` 的 `NUTRIENTS` 列表。
2. 同步 `frontend/src/nutrients.ts` 里的 `NUTRIENT_KEYS`。
3. 在 `frontend/src/i18n/zh.json` 和 `en.json` 里都加上 `nutrient.<key>`。
4. 重跑 `build_food_data.py`，提交 JSON。

---

## 3. export_doctor_tables.py：导出医生的剂量表

### 功能

把医生给的剂量换算表（强、弱两张，每张血糖 4–25 × 碳水 0–110 g，共 506 格）转成 `backend/tests/fixtures/doctor_tables.json`。后端测试用它逐格核对计算引擎：1012 格必须全部一致。

### 用法

```
uv run python scripts/export_doctor_tables.py [xlsx 路径]
```

医生的剂量表 Excel 不在 GitHub 上（项目内部资料），运行时要给出它的路径；不带路径时脚本默认读 `proj-info/docs/Mealtime_Insulin_Dose_Tables_Claude.xlsx`。表格格式：sheet `表1-Strong`、`表2-Weak`，第 3 行是碳水列，A 列是血糖行，格子里是剂量，必须是整数。

### 注意

- 生成的 JSON 要提交（那份 Excel 不在 GitHub 上，别人和 Vercel 都读不到）。
- 测试里用的参数是 ICR 强 5、弱 7、ISF 2、目标血糖 7，只用于这个测试，不是应用的设置。
- 只有医生的表变了才需要重新导出；一旦变了，计算测试也要同步检查。

---

## 4. make_icons.py：生成手机图标

### 功能

只用 Python 标准库画出蓝底白水滴的 PNG 图标，写到 `frontend/public/`：

| 文件 | 尺寸 | 用途 |
|---|---|---|
| `icon-192.png` | 192×192 | 安卓主屏幕图标 |
| `icon-512.png` | 512×512 | 安卓大图标，也作 maskable |
| `apple-touch-icon.png` | 180×180 | iPhone/iPad 主屏幕图标（满铺蓝底，系统自动加圆角） |

### 用法

```
uv run python scripts/make_icons.py
```

想改颜色或图案：改脚本里的 `BLUE`（要与界面主色 `#185FA5` 一致）和 `_in_drop` 函数。图案保持在中间约 60% 的范围内，这样 maskable 图标被裁掉四周也不会切到图案。改完后提交图片，重新部署即可；手机上已添加的图标需要删除后重新添加才会更新。

## 附：frontend/scripts/copy-recognition-assets.mjs（拍照识别文件）

不在 `scripts/` 里，也不用手动运行：前端 `npm run dev` / `npm run build` 前会自动执行（`predev`、`prebuild`）。它从 `frontend/node_modules` 把读条码的 wasm 复制到 `frontend/public/barcode/`；`params.json` 的 `recognition.nutrition_photo_enabled` 为 true 时，再把文字识别的程序和 `ocr_languages` 列出的语言数据复制到 `frontend/public/ocr/`（为 false 时删除该目录）。这两个目录不进 git，Vercel 构建时会自动生成。
