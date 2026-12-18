# 开发指南：在自己的电脑上运行和修改

> 这份文档写给想在自己电脑上运行、检查或修改本项目的人。只是使用工具的话，不需要读这份，请看《使用指南》（[user-guide-CN.md](user-guide-CN.md)）。
> 想先了解整体结构，请看《系统是怎么搭起来的》（[architecture-CN.md](architecture-CN.md)）。

## 1. 需要准备的环境

| 需要什么 | 说明 |
|---|---|
| 电脑 | Windows、macOS、Linux 都可以 |
| 浏览器 | Chrome、Edge、Safari 等常见浏览器的较新版本 |
| **uv** | 管理后端环境的工具，官网：<https://docs.astral.sh/uv/>。它会**自动下载**项目需要的 Python（最低 3.12），不需要你先装 Python |
| **Node.js**（选择 LTS 长期支持版） | 前端需要，官网：<https://nodejs.org/>。安装后自带 npm |
| Git（可选） | 用 Git 下载和提交代码；只下载压缩包的话不需要 |

不需要安装数据库，也不需要注册任何账号。

## 2. 下载代码并第一次运行

### 2.1 获取代码

项目放在 GitHub：<https://github.com/smilingsand/insulin-dose-auto-calc>。两种方式任选其一：

- **下载压缩包（不需要装 Git）**：打开上面的网址，点绿色的 **Code** 按钮，选 **Download ZIP**。下载后解压，得到一个文件夹，后面的命令都在这个文件夹里运行。
- **用 Git 下载**：在终端里运行
  ```
  git clone https://github.com/smilingsand/insulin-dose-auto-calc.git
  ```
  然后进入下载好的文件夹 `insulin-dose-auto-calc`。以后想更新到最新版，在该文件夹里运行 `git pull`。

> 提示：在文件夹里打开终端的方法——Windows 在文件夹空白处按住 Shift 点右键，选“在此处打开 PowerShell 窗口”（或“在终端中打开”）；macOS 在 Finder 里右键文件夹选“新建位于文件夹位置的终端窗口”。

### 2.2 安装组件

在项目根目录的终端里依次执行：

```
uv sync
npm --prefix frontend install
```

- 第一条安装后端需要的组件（也会自动准备好 Python）。
- 第二条安装前端需要的组件。

## 3. 启动

需要同时开**两个**终端窗口，都在项目根目录：

```
npm run dev:api     # 终端 1：启动后端，地址 http://localhost:8000
npm run dev         # 终端 2：启动前端，地址 http://localhost:5173
```

然后用浏览器打开 <http://localhost:5173> 就能使用。前端会自动把计算请求转给 8000 端口的后端。
检查后端是否正常：打开 <http://localhost:8000/api/health>，应该能看到两份食品数据的条数。

### 用手机试用本地版本

手机和电脑连同一个 Wi-Fi，把前端改成这样启动：

```
npm --prefix frontend run dev -- --host
```

然后在手机浏览器里打开 `http://<电脑的局域网地址>:5173`。如果打不开，请检查电脑防火墙是否放行了 5173 端口。
iPhone 在这种本地地址下可以“添加到主屏幕”；安卓的“安装应用”需要正式的网址（https），上线后可用。

## 4. 检查程序有没有问题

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

## 5. 常见修改怎么做

### 改某个数值（范围、低血糖界限、搜索条数、初始参数）

编辑根目录的 `params.json`，说明见《系统是怎么搭起来的》第 5 节。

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

## 6. 构建网站

`npm run build` 会把前端打包成可以放到网上的文件（放在 `frontend/dist/`）。
放到互联网上的步骤见《部署指南》（[deployment-CN.md](deployment-CN.md)）。

## 7. 常见问题

| 现象 | 处理 |
|---|---|
| 网页提示无法连接服务器 | 后端没启动，或者不在 8000 端口。先启动 `npm run dev:api` |
| 5173 或 8000 端口被占用 | 上一次没关干净的程序还在运行。在任务管理器里结束对应的 node 或 python 进程后再试 |
| 改了 `params.json` 没生效 | 后端要重启，前端要重新启动（或重新构建） |
| 手机访问不了电脑上的页面 | 确认在同一个 Wi-Fi，前端用了 `--host` 启动，并放行了防火墙 |

## 8. 提交代码的约定

- 每次提交只做一件事，说明格式：`类型(范围): 摘要`，例如 `feat(calculator): add dose formula`。
- 不要提交密码、令牌等机密内容。`.gitignore` 已经排除了常见的机密文件和本地缓存。
- 不要手动编辑 `uv.lock`；增加后端组件用 `uv add`。
- 食品成分表可能有版权限制，原始 Excel 不要提交。
