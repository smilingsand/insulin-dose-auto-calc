# 部署指南：把它放到互联网上

> 这份文档写给想自己发布一份、或者想弄明白“网站是怎么上线的”的人。
> 只是使用工具，请直接打开 <https://insulin-dose-auto-calc.vercel.app/>，不需要看这份。

本项目的发布方式很简单：**代码放在 GitHub，Vercel 自动取走并发布**。以后每次把新代码推送到 GitHub，网站几十秒到一两分钟内自动更新。
整个过程**不需要任何密码、令牌或密钥**，也不需要付费（使用 Vercel 的免费 Hobby 计划）。

## 1. 需要准备

- 一个 GitHub 账号，项目代码已经放在你自己的 GitHub 仓库里（可以先把本项目的仓库复制/下载后上传到你的账号，见《开发指南》第 2.1 节）。
- 一个 Vercel 账号：<https://vercel.com/>，可以直接用 GitHub 账号登录。
- Hobby 计划只能用于个人、非商业用途。

## 2. 发布步骤

1. 登录 Vercel，打开 <https://vercel.com/new>。
2. 在 “Import Git Repository” 处点 **Continue with GitHub**（或 Adjust GitHub App Permissions），进入 GitHub 的授权页。
3. 授权范围选 **Only select repositories**，只勾选本项目的仓库，保存。这样 Vercel 只能看到这一个仓库。
4. 回到 Vercel，在列表里找到本项目，点 **Import**。
5. 在配置页按下表填写，其余保持默认：

| 选项 | 填什么 |
|---|---|
| Project Name | 随意，会成为网址的一部分（`项目名.vercel.app`） |
| Framework Preset | **Other** |
| Root Directory | 保持默认 `./`，不要改成 `frontend`（前端构建要读取根目录的 `params.json`） |
| Build / Output / Install Command | 不要覆盖，已经写在项目的 `vercel.json` 里 |
| Environment Variables | 不用填，运行时不需要任何密钥 |

6. 点 **Deploy**，等一两分钟，完成后页面会给出网址。

## 3. 检查是否成功

1. 浏览器打开 `你的网址/api/health`，应该看到类似下面的内容，说明两份食品数据都已加载：
   ```
   {"status":"ok","datasets":{"ausnut2023":3741,"cn_food":1354}}
   ```
2. 打开网址本身，在手机和电脑上各完整算一次（设置 → 搜索食品 → 填重量和血糖 → 计算）。
3. 手机上试一下“添加到主屏幕”（见《使用指南》第 5 节）。

## 4. 以后怎么更新

把修改推送到 GitHub 的 `main` 分支，Vercel 会自动重新发布。推送到其他分支会生成一个临时的预览网址，不影响正式网站。
如果更新后出了问题，可以在 Vercel 项目的 Deployments 页面把上一个正常的版本设为正式版本（Instant Rollback）。

## 5. 部署相关文件

| 文件 | 作用 |
|---|---|
| `vercel.json` | 告诉 Vercel：前端怎么构建、打包成什么、`/api` 交给后端、其他网址都回到首页（页面内跳转用）；并把食品数据和 `params.json` 一起打包给后端 |
| `api/index.py` | 后端的入口，只有一行，指向 `backend/` |
| `pyproject.toml`、`uv.lock` | 后端需要哪些组件，Vercel 据此自动安装；开发用的组件不会上线 |
| `.python-version` | Python 版本（Vercel 支持 3.12 及以上） |

## 6. 注意事项

- **网址默认是公开的**：知道网址的人都能打开，也能通过接口取到食品数据。工具里没有个人信息，设置只保存在使用者自己的浏览器里。如果希望限制访问，可以在 Vercel 的 Settings → Deployment Protection 里开启保护，之后访问者需要登录 Vercel。
- 食品数据的版权属于各自的来源方，请在公开发布前确认使用许可。
- **免费计划有额度和限制**（函数运行时间、冷启动较慢等）。一段时间没人访问后，第一次打开可能会慢几秒，属于正常现象。
- 如果以后把 GitHub 仓库从私有改为公开，不影响已发布的网站。
- 拍照识别用的文件（读条码约 1 MB、文字识别约 30 MB）在 Vercel 构建前端时自动从组件里复制到网站上，不需要手动上传；它们只在用户第一次拍照时下载（文字识别只在找不到条码时才下载）。

## 7. 常见问题

| 现象 | 处理 |
|---|---|
| 部署失败 | 在 Vercel 的 Deployments 里点进失败的那次，看 Build Logs 里第一条红色报错 |
| 网址能打开，但提示无法连接服务器 | 打开 `网址/api/health` 看后端是否正常；不正常看该部署的 Runtime Logs |
| Vercel 的导入列表里看不到仓库 | 回到 GitHub → Settings → Applications → Installed GitHub Apps → Vercel → Configure，在 Repository access 里勾选该仓库 |
| 推送后网站没更新 | 看 Deployments 里是否有新的部署；确认推送的是 `main` 分支 |
