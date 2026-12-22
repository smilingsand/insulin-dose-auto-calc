# 开发指南：检查和修改程序

> 这份文档写给想检查或修改本项目的人。只是使用工具的话，不需要读这份，请看《使用指南》（[user-guide-CN.md](user-guide-CN.md)）。
> 想先了解整体结构，请看《系统是怎么搭起来的》（[architecture-CN.md](architecture-CN.md)）。

## 1. 先把程序装好、跑起来

下载代码、安装环境（uv、Node.js）、启动前后端、让手机连上来，这些步骤都写在《安装与运行指南》（[deployment-CN.md](deployment-CN.md)）里，请先按它完成。

下面是开发时额外要知道的：

- 后端地址 <http://localhost:8000>，前端地址 <http://localhost:5173>；前端会把 `/api` 开头的请求自动转给后端。
- 后端改代码后会自动重新加载；前端改代码后页面会自动刷新。
- 想只改界面，不用手机连接时，前端也可以不带 `--host` 启动：`npm run dev`。

## 2. 检查程序有没有问题

改动后建议运行这些检查，全部通过才算没问题：

```
uv run ruff check                    # 后端代码风格检查
uv run pytest                        # 后端自动测试
npm --prefix frontend run lint       # 前端代码风格检查
npm --prefix frontend run typecheck  # 前端类型检查
npm --prefix frontend run test       # 前端自动测试
```

快捷方式：`npm run lint` 和 `npm run test` 会把后端和前端的检查依次跑完。

**修改了剂量计算的相关代码，必须保证所有计算测试都通过。**

## 3. 常见修改怎么做

更详细的维护说明在 `docs/developers/`（只有中文版）：[params.json 参数说明](developers/params-guide-CN.md)、[scripts 脚本说明](developers/scripts-guide-CN.md)、[发布到互联网（Vercel）](developers/release-guide-CN.md)。

### 改某个数值（范围、低血糖界限、搜索条数、初始参数）

编辑根目录的 `params.json`，说明见《系统是怎么搭起来的》第 5 节；每个参数的详细含义和改法见 [params.json 参数说明](developers/params-guide-CN.md)。

- 重启后端、重新构建前端后生效。
- `input_ranges`（输入范围）、`safety`（低血糖界限）、`dose`（取整提示）属于安全规则，**修改前请先和医生确认**。

### 改界面文字

文字都在 `frontend/src/i18n/zh.json`（中文）和 `en.json`（英文）。新增一条时**两个文件都要加**，条目名要一致，测试会检查。
界面代码里不允许直接写文字，只能引用这些条目。

### 更新食品数据

1. 把新的 Excel 放到 `data/raw/`（该文件夹不随仓库提供，需要自己准备）。
2. 如有需要，修改 `data/translations/` 里的翻译表。
3. 运行 `uv run python scripts/build_food_data.py`，看输出的报告（丢弃条数、覆盖率）。
4. 把更新后的 `data/processed/` 里的文件提交。

### 重新生成手机图标

`uv run python scripts/make_icons.py`

## 4. 构建网站

`npm run build` 会把前端打包成可以放到网上的文件（放在 `frontend/dist/`）。
网站发布到互联网由项目的维护者自己负责，这里不展开。

`npm run dev` 和 `npm run build` 会先自动运行 `frontend/scripts/copy-recognition-assets.mjs`，把拍照识别要用的文件（读条码约 1 MB、文字识别约 30 MB）从已安装的组件复制到 `frontend/public/barcode/` 和 `frontend/public/ocr/`。这些文件不放进代码仓库；`params.json` 里关掉营养表识别时，不复制文字识别文件。

## 5. 常见问题

| 现象 | 处理 |
|---|---|
| 网页提示无法连接服务器 | 后端没启动，或者不在 8000 端口。先启动 `npm run dev:api` |
| 5173 或 8000 端口被占用 | 上一次没关干净的程序还在运行。在任务管理器里结束对应的 node 或 python 进程后再试 |
| 改了 `params.json` 没生效 | 后端要重启，前端要重新启动（或重新构建） |
| 拍照后提示“文字识别失败”或读不了条码 | 识别文件没复制好。先运行 `npm --prefix frontend install`，再重新启动前端 |
| 手机访问不了电脑上的页面 | 确认在同一个 Wi-Fi，前端用了 `--host` 启动，并放行了防火墙 |

## 6. 提交代码的约定

- 每次提交只做一件事，说明格式：`类型(范围): 摘要`，例如 `feat(calculator): add dose formula`。
- 不要提交密码、令牌等机密内容。`.gitignore` 已经排除了常见的机密文件和本地缓存。
- 不要手动编辑 `uv.lock`；增加后端组件用 `uv add`。
- 食品成分表可能有版权限制，原始 Excel 不要提交。
