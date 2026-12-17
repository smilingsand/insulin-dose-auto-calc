# CLAUDE.md

本文件是 Claude Code 在本仓库工作的入口说明。它只定义协作规则、文件边界、开发流程和提交约束。
产品需求以 `proj-info/PRD.md` 为准，架构设计以 `proj-info/ARCHITECTURE.md` 为准，任务拆分以 `proj-info/TASKS.md` 为准，跨 session 交接以 `proj-info/SESSION_SUMMARY.md` 为准。

## 项目一句话

Mealtime_Insulin_Dose：根据食品碳水、当前血糖和用户设定的 ICR/ISF/目标血糖，计算餐时短效胰岛素剂量的轻量网页工具。一套响应式网页同时服务电脑和手机（手机通过浏览器访问并"添加到主屏幕"），部署在 Vercel。

## 项目范围

- 当前阶段只做 Phase 1：单个食品、三种食品输入方式中的"名称模糊匹配"和"包装配比表输入"，拍照识别只留占位。
- 必须遵守 `proj-info/PRD.md` 中的 Phase 1 范围。
- 不实现：登录注册、账号、数据库、历史记录、云同步、多食品合计（Phase 2）、拍照识别（Phase 3）、原生 App。
- 架构必须为"多食品"和"拍照识别"预留接口（见 ARCHITECTURE.md 的扩展点），但不提前实现。

## 医疗安全红线（任何任务都不得违反）

- 计算公式只能是 PRD 中定义的公式，不得自行"改进"、加系数或改变取整方式。
- 剂量计算必须避免浮点误差导致的错误向下取整（见 ARCHITECTURE.md 计算引擎一节），并有对应单元测试。
- 代码中不得内置任何默认医疗参数（ICR、ISF、目标血糖、剂量上下限）。参数未设置时不允许计算，引导用户去设置页。
- 结果超出用户设置的剂量上下限时，只提示"请咨询医生"，**不得自动截断或修改剂量**。
- 结果页必须显示算式拆解和免责声明。
- 计算引擎的任何改动都必须跑通全部计算测试用例。

## 文档职责边界

- `CLAUDE.md`：给 Claude Code 看的工作规则。不放长篇产品说明或详细架构。
- `proj-info/PRD.md`：产品需求、公式、参数定义、范围。
- `proj-info/ARCHITECTURE.md`：目录结构、模块职责、API、数据管线、部署、扩展点。
- `proj-info/TASKS.md`：可执行任务清单。每个任务小、可验证、可回滚。
- `proj-info/SESSION_SUMMARY.md`：跨 session 交接记录。
- `docs/`：只放面向普通用户的说明文档（中英文使用指南）。
- `README.md`：项目介绍、本地运行、构建、部署说明，开发过程中逐步补齐。

## 技术栈

- 后端：Python（最低 3.12）+ FastAPI + Pydantic v2 + rapidfuzz；测试 pytest；lint ruff。
- Python 环境与依赖统一由 **uv** 管理：
  - 依赖写在根目录 `pyproject.toml`，`requires-python = ">=3.12"`，只规定最低版本，不锁死版本。
  - 本地默认版本写在 `.python-version`（当前为 `3.12`），uv 会自动下载所需 Python，不依赖系统已装的 Python。
  - 运行时依赖放 `[project.dependencies]`；开发工具（pytest、ruff）和数据预处理工具（openpyxl、pandas）放 `[dependency-groups]` 的 `dev` 组，不进入线上。
  - 安装用 `uv sync`，运行命令一律用 `uv run ...`；新增依赖用 `uv add`（开发依赖用 `uv add --dev`），不得手动编辑 `uv.lock`。
  - 不使用 pip、venv、conda 等其他方式管理环境。
- 前端：Vite + React + TypeScript + Tailwind CSS + react-i18next；设置用 React Context + 自写的 localStorage hook 保存（不引入 Zustand 等状态管理库）；测试 Vitest；lint ESLint。
- 前端依赖用 npm 安装，需要本机有 Node.js LTS。
- 部署：Vercel（前端静态资源 + Python Serverless Function 同域名）。
- 新增依赖前必须确认它解决真实问题，避免大型依赖。线上 Python 依赖尽量少，以控制冷启动时间。

## 仓库布局

- `pyproject.toml` / `uv.lock` / `.python-version`：Python 项目与依赖定义（根目录）。
- `backend/`：FastAPI 应用和测试。
- `frontend/`：React 应用和测试。
- `api/index.py`：Vercel 入口，只负责导入 `backend` 中的 app。
- `data/raw/`：用户提供的原始 Excel（只读，不得修改）。
- `data/processed/`：由脚本生成的 JSON，后端运行时读取。
- `data/translations/`：食品名称翻译表（人工可修正）。
- `scripts/`：数据预处理脚本。
- `proj-info/`：开发控制文档。

## 代码组织原则

- 计算引擎是纯函数模块，不做任何 I/O，不依赖 FastAPI。
- 搜索、数据加载、计算、API 路由分别模块化。
- 后端只返回数值和错误/警告码，不返回任何界面文案；所有文案由前端 i18n 翻译。
- 前端所有用户可见文字必须通过 i18n key，禁止硬编码文案（包括按钮、提示、错误、单位标签）。
- 新增 i18n key 时必须同时加入 `en.json` 和 `zh.json`（中文可先填英文原文并标 TODO），key 一致性由测试保证。
- 单个文件职责清晰，避免巨型文件和重复代码。

## 开发流程

1. 开始 session 前阅读 `proj-info/SESSION_SUMMARY.md`、`proj-info/TASKS.md`、`proj-info/ARCHITECTURE.md`，必要时再读 `proj-info/PRD.md`。
2. 从 `TASKS.md` 选择一个或少数几个状态为 `Todo` 且依赖已完成的任务。
3. 开发前说明本次 session 的任务编号和验收方式。
4. 小步修改，不跨越多个无关任务。
5. 每完成一个任务，更新 `TASKS.md` 的状态和验证记录。
6. session 结束前更新 `SESSION_SUMMARY.md`。
7. 不要悄悄扩大范围；遇到 PRD 没写清的问题（尤其涉及计算或数据口径），停下来问用户。

## 验证要求

- 后端：`uv run ruff check` + `uv run pytest` 全部通过。
- 前端：`npm run lint`、`npm run typecheck`、`npm run test` 全部通过。
- UI 任务需要本地运行并在浏览器中按手机宽度（375px）和桌面宽度各检查一次。
- 若无法运行某项验证，必须在最终回复和 `SESSION_SUMMARY.md` 中说明。

## Git 与提交规范

- 分支命名：`claude/<short-task-name>`，除非用户另有要求。
- 提交格式：`type(scope): summary`，例如 `feat(calculator): add dose formula`。
- 每次提交聚焦一个小任务或一组强相关改动。
- 不回滚用户已有改动，除非用户明确要求。
- 仓库保持私有（食品成分表可能有版权限制）。

## 可修改文件范围

- 可以修改：`backend/`、`frontend/`、`api/`、`scripts/`、`data/processed/`、`data/translations/`、`proj-info/`（PRD 除外）、`docs/`、`README.md`、`vercel.json`、`pyproject.toml`、`.python-version`、`requirements.txt`（仅由 `uv export` 生成，不手写）。`uv.lock` 只能通过 uv 命令更新。
- 谨慎修改：`proj-info/PRD.md`，只有用户明确要求时才改。
- 不应修改：`data/raw/` 下的原始文件、`.git/`、系统级配置。
