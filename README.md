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

### 用手机访问本地开发服务

手机和电脑在同一个 Wi-Fi 下，前端用 `--host` 启动，再用手机浏览器打开电脑的局域网地址（`http://<电脑IP>:5173`）：

```bash
npm --prefix frontend run dev -- --host
```

`/api` 仍由 Vite 代理到电脑上的 8000 端口，手机不需要直接访问后端。电脑防火墙可能需要放行 5173 端口。
"添加到主屏幕"后以独立窗口打开（PWA：`frontend/public/manifest.webmanifest`，图标由 `uv run python scripts/make_icons.py` 生成）。
本地 http 地址在 iOS 上可以添加到主屏幕；Android Chrome 的"安装应用"需要 https，线上部署后可用。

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
