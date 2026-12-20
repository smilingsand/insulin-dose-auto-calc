# 餐时胰岛素剂量计算器（Mealtime Insulin Dose）

[English](README.md) | **中文**

> **⚠️ 仅为辅助计算，不替代医嘱。**
> 本工具不是医疗器械。所有参数（ICR、ISF、目标血糖、剂量上下限）必须由医生确认，设置前务必先咨询医生。

## 这是什么

一个轻量的网页小工具，用来帮助快速计算短效胰岛素注射剂量：选好食物、填上重量和当前血糖，按医生给定的参数，算出这一餐需要的**短效胰岛素剂量**。

- 一套网页，**电脑和手机都能用**，手机可“添加到主屏幕”，像 App 一样打开。
- 不用注册，没有账号，没有历史记录；你的设置只保存在自己的浏览器里。
- 中文、英文界面可以随时切换。

## 在线使用

直接用浏览器打开：**<https://insulin-dose-auto-calc.vercel.app/>**（电脑、手机都可以，不需要安装）。
第一次使用前，请先阅读[使用指南](docs/user-guide-CN.md)，并和医生确认设置页里的参数。

## 能做什么

| 功能 | 说明 |
| --- | --- |
| 查食物 | 当前提供两份食品成分表，可以选择一种按食品名称搜索：澳大利亚 AUSNUT 2023（约 3700 种）、中国食物成分表（约 1350 种）。中英文名称都能搜，拼错一点也能找到。 |
| 看包装标签 | 包装食品可直接按标签填写：每 100 g 含碳水，或每份重量和每份碳水。 |
| 扫条码 | 拍包装上的条形码（或手动输入条码数字），在 Open Food Facts 里查到碳水后自动填进“标签”，核对后再使用。照片不上传。 |
| 算剂量 | 公式：`剂量 = 向下取整（碳水 ÷ ICR + （当前血糖 − 目标血糖）÷ ISF）`，结果为负记为 0。ICR 分“强/弱”两档。 |
| 一餐多种食物 | 一餐最多 10 种，可随时添加、删除；各种食物的碳水自动加成“碳水合计”，再用它算剂量。没填好重量的食物不计入，并用红字提醒。 |
| 安全提醒 | 血糖低于 4.0 mmol/L 不给剂量；结果超出自己设的上下限只提醒不改；取整较多时提示；含糖醇食品提示。 |
| 营养信息 | 可选显示能量、蛋白质、脂肪、碳水、膳食纤维、钠，仅供参考。 |

## 待扩展工作

- 拍照识别营养成分表、拍照识别饭菜（第三阶段后续；营养表识别已做好但因免费文字识别会读丢小数点，暂未开放）。
- 账号登录、云同步、历史记录、手机原生 App。

## 想进一步了解，请看

| 文档 | 适合谁 | 内容 |
|---|---|---|
| [使用指南](docs/user-guide-CN.md) | 所有使用者 | 第一次怎么设置、每餐怎么算、提示是什么意思、添加到手机主屏幕 |
| [计算原理与安全规则](docs/how-it-works-CN.md) | 医生、家人、想弄清原理的人 | 公式、例子、安全限制、食品数据的口径、工具没有考虑的因素 |
| [系统是怎么搭起来的](docs/architecture-CN.md) | 想了解系统结构的人 | 整体结构、文件夹、食品数据来源、参数文件、以后的扩展 |
| [开发指南](docs/development-CN.md) | 想检查或修改程序的人 | 检查命令、常见修改、更新食品数据、提交约定 |
| [安装与运行指南](docs/deployment-CN.md) | 想装在自己电脑上用的人 | 如何下载、安装、启动，以及让电脑浏览器和手机连上来 |

英文版文档文件名去掉 `-CN` 即可（例如 `docs/user-guide.md`）。

## 快速开始（在自己的电脑上运行）

只是使用的话，打开上面的网址即可，不需要这一步。

1. **下载代码**：在 [GitHub 项目页](https://github.com/smilingsand/insulin-dose-auto-calc) 点绿色的 **Code** 按钮，选 **Download ZIP** 下载压缩包并解压；
   或者用 Git：`git clone https://github.com/smilingsand/insulin-dose-auto-calc.git`
2. 安装 [uv](https://docs.astral.sh/uv/) 和 [Node.js](https://nodejs.org/)（LTS 版）。
3. 在项目文件夹里打开终端，依次运行：

```
uv sync
npm --prefix frontend install
npm run dev:api     # 终端 1：后端
npm run dev         # 终端 2：前端，然后浏览器打开 http://localhost:5173
```

每一步的详细说明（含手机如何连接）见《安装与运行指南》（[docs/deployment-CN.md](docs/deployment-CN.md)）。

## 技术栈（一句话）

- 前端：React + TypeScript + Tailwind CSS；
- 后端：Python + FastAPI；部署在 Vercel（免费计划）。

## 数据来源

- AUSNUT 2023：澳大利亚食品标准局（FSANZ）发布的食品营养成分数据(https://www.foodstandards.gov.au/science-data/food-nutrient-databases/ausnut/data-files?utm_source=chatgpt.com) 。
- 中国食物成分表：中国营养学会的食物成分数据 (https://nlc.chinanutri.cn/fq) 。
- Open Food Facts：扫条码时查询的开放食品库（https://world.openfoodfacts.org），数据按 ODbL 许可使用，由志愿者录入。
- 食品名称的另一种语言由 AI 翻译，可能有个别不准确，不影响碳水数值。
- 原始表格不随仓库提供。碳水的取值口径见《计算原理与安全规则》第 4 节。

## 许可证

[MIT](LICENSE)。软件按“现状”提供，不对使用后果承担责任；食品数据的权利属于各自的来源方。
