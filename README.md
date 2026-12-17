# Mealtime_Insulin_Dose

根据食品碳水、当前血糖和用户设定的 ICR/ISF/目标血糖，计算餐时短效胰岛素剂量的轻量网页工具。
需求见 `proj-info/PRD.md`，架构见 `proj-info/ARCHITECTURE.md`，任务见 `proj-info/TASKS.md`。

> 本工具只是辅助计算，不能替代医生的建议。

## 本地运行

需要 [uv](https://docs.astral.sh/uv/) 和 Node.js LTS。

```bash
uv sync                      # 安装后端依赖（自动下载 .python-version 指定的 Python）
npm --prefix frontend install

npm run dev:api              # 终端 1：后端，http://localhost:8000
npm run dev                  # 终端 2：前端，http://localhost:5173（/api 代理到 8000）
```

## 检查

```bash
uv run ruff check && uv run pytest         # 后端
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend run test
```

根目录 `npm run lint` / `npm run test` 会依次运行上面两端的检查。

## 构建与部署

`npm run build` 构建前端静态资源。Vercel 部署说明在 T15 完成后补充。
