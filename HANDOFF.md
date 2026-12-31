# dsh-workspace-cleaner AI 接手文档

更新时间：2026-12-31

给新上下文里的 AI：先读完这一页，再打开 `lib/` 下的源码。不要只凭文件名猜行为，尤其是破坏性删除逻辑。

## 1. 项目是什么

`dsh-workspace-cleaner` 是给 DeepSeek Harness（DSH）做的第三方插件，在「设置 → 工作区清理」里列出当前 profile 的所有工作区、对话、子代理及磁盘占用，勾选后一次删掉。删除会清理会话日志、投影缓存与工作区登记，不可恢复。

- GitHub：https://github.com/sleeepingbeee/dsh-workspace-cleaner
- npm：https://www.npmjs.com/package/dsh-workspace-cleaner
- 本机仓库：`D:\zjh\github-repositories\dsh-workspace-cleaner`
- DSH 数据目录：默认 `C:\Users\zjh\.dsh`，可用 `DSH_HOME` 或插件配置的 `dshHome` 覆盖
- 本机 profile：`C:\Users\zjh\.dsh\profiles\desktop`

## 2. 当前状态（0.4.0 已发布）

- 发布 commit：`32af2de`；标签：`v0.4.0`
- npm `latest` = `0.4.0`，发布时间 2026-12-31T12:21:01Z：https://www.npmjs.com/package/dsh-workspace-cleaner/v/0.4.0
- GitHub Release：`v0.4.0`（id `505330050`，2026-12-31T12:22:46Z，非 draft、非 prerelease，正文取 CHANGELOG 0.4.0 段并附 compare 链接）：https://github.com/sleeepingbeee/dsh-workspace-cleaner/releases/tag/v0.4.0
- Release 工作流运行 `52963355030` 成功（GitHub Actions 跑完 check、test，并经 npm Trusted Publishing / OIDC 发布）；CI 工作流运行 `52963346522` 成功
- 2026-12-31 已把本机桌面 profile 从本地 link 切回 npm `0.4.0`：`package.json` 依赖 `"dsh-workspace-cleaner": "0.4.0"`，`node_modules/dsh-workspace-cleaner` 为普通安装目录（非 Junction），安装版本及 `lib/index.js`、`lib/store.js`、`lib/client.js` 等文件哈希与仓库发布 commit 一致
- 更新完成后需刷新或重启 DSH，让 Host 和浏览器端插件加载新版本
- dshmarket 已收录；条目位于 `awesome-dsh-plugin` 仓库的 `data/plugins/sleeepingbeee__dsh-workspace-cleaner.yml`。2026-12-31 核对 `main` 条目简介仍与 0.4.0 能力相符，无需更新（上次简介更新 PR #27524 已于 2026-12-28 合并）

## 3. 先看这些文件

- `package.json`：版本、入口、npm 文件白名单、`dsh.bundle` / `dsh.client` 声明、check/test 脚本。没有第三方依赖、没有构建步骤。
- `CHANGELOG.md`：每个版本的变更。发版前先改 `package.json` 版本并补这里。
- `README.md`：用户向的功能、安装、使用与删除范围说明。
- `lib/store.js`：纯文件系统层。读取 `~/.dsh`：`sessions/`、`storages/workspace.json`、`storages/session_projcache/sessions`；计算大小/时间、区分空对话、生成标题、归属关系（父对话下的子代理、独立的 fork）、生成删除计划和修改 workspace 登记。
- `lib/index.js`：Cordis Host 插件。`export const name = 'workspace-cleaner'`、`export const inject = ['webServer']`；注册 `/api/workspace-cleaner` 前缀路由；执行停止运行中会话、删文件、移除登记、发 `api-session/removed`。
- `lib/client.js`：浏览器端。以 `window.__ModuleLoader__.load(...)` 形式加载，只用 `require('react')`，通过 `h = React.createElement` 渲染，没有 JSX 构建。`apply(ctx)` 注册设置页、全局确认弹层和可选右键菜单。
- `lib/locale/`、`locale/` 与 `cordis.patch.yml`：DSH bundle 的文案与挂载声明，修改文案时注意中英字典测试。
- `test/`：`node:test` 测试。`client.behavior.test.mjs` 用 fake React runtime 直接测页面结构、选择/筛选/排序/折叠和右键确认流程。
- `.github/workflows/ci.yml`：push/PR 跑 Node 22、24 的 check/test。
- `.github/workflows/release.yml`：push `v*` tag 时跑 check/test 并发布 npm。

### Host API

- `GET /api/workspace-cleaner/health`
- `GET /api/workspace-cleaner/inventory`
- `POST /api/workspace-cleaner/delete-sessions`：`{ sessionIds, force? }`
- `POST /api/workspace-cleaner/delete-workspaces`：`{ workspaceIds, force? }`
- `POST /api/workspace-cleaner/delete`：`{ workspaceIds?, sessionIds?, force? }`（页面批量删除用）

`trusted(req)` 要求 loopback 同源界面。运行中会话或默认工作区需要 `force`。删除顺序是：取消并等待 agent 空闲 → flush 后从 SessionStore 释放实时会话条目（宿主触发 `session/disposed → api-session/removed`）→ 删日志和投影缓存 → 从工作区登记摘除 → 移除工作区或环境登记；冷会话最后由插件补发 `api-session/removed`。释放必须在删文件之前，否则后台 writer/投影缓存会写回，且宿主 `session.list` 会继续返回旧会话。不要调换这个顺序，否则「删工作区」会变成留下会话。只有界面上的按钮/右键菜单能删除，没有面向 agent 的删除工具。

### Client 注册点

- `settings.section`：id `workspace-cleaner`，页面组件 `WorkspaceCleanerPage`
- `shell.overlay`：id `workspace-cleaner.session-delete`，承载右键「删除对话」的确认弹层
- `ctx.inject(['contextMenus'], ...)` 注册侧栏会话右键项 `workspace-cleaner.delete-session`，`order: 900`、`danger: true`、`separatorBefore: true`、`afterContent: true`；旧宿主没有该服务时可降级跳过

## 4. 用户已经确定、不要改回去的界面习惯

- 顶部标题、统计、已选汇总、刷新/删除所选、搜索与筛选条固定在设置面板顶部；只让中间列表 `.wscl-scroll` 滚动，不依赖外层 sticky。
- 每条对话行保持一行横向布局：左侧是展开箭头/复选框和标题、Session ID，右侧依次是 `全选子代理（N）`、状态标签（运行中/已归档/子代理等）、占用大小。标题限宽 `min(320px, 100%)`，不要再变回按钮在上、状态/大小掉到下面的右侧栏布局。
- 标题太长时在 hover 时横向滚动，只对真实溢出的标题启动；离开复位；`prefers-reduced-motion` 时关闭动画。时长公式：`Math.max(1.8, Math.min(6.5, 1.2 + distance / 48)).toFixed(2)`，距离 300 对应 `6.50s`。这是用户要求「稍微再快一点」后调的值。
- 子代理默认折叠；工作区默认展开整块对话；工作区行首是文件夹图标加旋转箭头，用的是 DSH 侧栏同款 `folder-open` / `folder-close` SVG。不要换成别的图标。
- 工作区排序和对话排序是两个独立下拉：默认顺序 / 最近活跃 / 占用大小 / 名称。
- 每行「全选子代理」只勾这一条对话的子代理（不勾主对话），第二次点取消；若整块工作区之前被勾选，先取消工作区勾选。当这条对话本身已经勾选且子代理全选时，「取消全选子代理」按钮必须禁用，且操作逻辑也要拦住，不能出现主对话仍勾选但子代理被取消的状态。
- fork（分叉）对话在工作区里作为独立根行显示，不再挂在原对话下缩进；仍带「分叉」标注，不随原对话删除，自己的子代理仍缩进显示在它下面。
- 单独删对话后必须留下空白工作区：保留空的 `sessions/<projectKey>/` 目录与工作区登记，不能因为删了工作区里最后一条对话就顺手移除工作区；只有显式勾选并删除工作区时，才清理空目录并移除登记。
- 只有一个顶层对话的工作区，勾选该对话（连同它的子 agent）时工作区复选框必须保持未勾选、也不显示半选；只有点工作区自己的复选框才把工作区选上。工作区有多个顶层对话时，全选所有对话仍可派生工作区勾选。
- 行首/卡片分隔线、样式都用了 DSH 的 CSS 变量（`--dsw-alias-*`），尽量沿用，别自造一套主题颜色。
- 侧栏右键「删除对话」在菜单最底部、危险色、和「归档会话」之间有分隔线，确认框复用现有删除对话框。

## 5. 运行与验证

要求 Node.js 22+，无第三方依赖，无需构建。

```powershell
cd "D:\zjh\github-repositories\dsh-workspace-cleaner"
npm run check
npm test
```

当前共 92 项测试：package 5、store 27、http 34、client smoke 2、client behavior 24。

- `npm run check` 只是 `node --check lib/index.js && node --check lib/store.js && node --check lib/client.js`。
- 测试全部在临时 DSH home 上运行，不会动真实 `~/.dsh`。**不要在验证时对真实 `~/.dsh` 发 `/delete` 或 `/delete-sessions` 请求**。
- 优先用 `npm test`。早先使用 `pnpm test` 会在仓库根生成一个无用的未跟踪 `pnpm-lock.yaml`，本项目不维护它。
- 改 `lib/client.js` 后刷新页面即可（若样式看起来还是旧的，完整重启 DSH / 刷新页面，缓存会让旧 code 继续显示）；改 `lib/index.js`、`lib/store.js` 需要重启 DSH 或重新挂载 Host 插件。
- 本机桌面 profile 现在使用 npm 安装的 0.4.0；刷新或重启 DSH 后加载。若以后为了预览改回本地 link，且 Host 是在切换前启动的，刷新页面可能 404（客户端 bundle 的 rev 与磁盘不一致），且 Host 仍在跑旧代码，需重启 DSH 才能加载新代码；预览结束后按第 6 节改回 npm 新版本并重新安装。2026-12-31 从本地 link 切回 npm 时，pnpm 首次重装因旧 Junction 残留报 `ERR_PNPM_EPERM`，随后发现仓库的 `.git` 元数据与 `.editorconfig` 被清理（已从 GitHub 远端克隆补齐，发布内容无丢失）。切换前应先执行 `remove_bundle`，确认 `node_modules/dsh-workspace-cleaner` 的 Junction 已移除，再安装 npm 版本；若遇到 `ERR_PNPM_EPERM` 不要直接反复重试，先检查仓库 `.git` 与已跟踪文件是否完整。

## 6. 发版流程（本仓库已走通）

1. 更新 `package.json` 的版本号与 `CHANGELOG.md`；需要时更新 `README.md`。
2. 本地 `npm run check` 和 `npm test` 全绿，`git status --short` 只包含本次改动（不要提交生成的 tgz 与临时锁文件）。
3. 提交、打 tag、推送（此前轻量 tag 用 `--follow-tags` 不会跟着走，必须显式推 tag）：
   ```powershell
   git add package.json CHANGELOG.md README.md lib/client.js test/client.behavior.test.mjs
   git commit -m "feat: ..."
   git tag v0.3.2
   git push origin main
   git push origin v0.3.2
   ```
4. tag 触发 `.github/workflows/release.yml`：Node 24、`npm run check`、`npm test`，再通过 npm Trusted Publishing（OIDC，不需要在仓库里放 token）发布公开包 `dsh-workspace-cleaner`。npm 包的 Trusted Publisher 已指向仓库 `sleeepingbeee/dsh-workspace-cleaner` 与 `release.yml`；部署时必须保持 `package.json` 的 `repository.url` 指向该仓库。
5. 用 GitHub Actions 核实成功，并确认 npm `latest` 等于新版本。注意 `npm view` 可能短暂读到旧缓存，必要时直接带时间戳请求 `https://registry.npmjs.org/dsh-workspace-cleaner` 查 `dist-tags.latest` 与 `time.<version>`。
6. 更新本机桌面 profile：把 `C:\Users\zjh\.dsh\profiles\desktop\package.json` 里的 `"dsh-workspace-cleaner"` 改为新版本，再在该目录执行 `pnpm install`；确认 `node_modules/dsh-workspace-cleaner/package.json` 版本和 `lib/client.js` hash 正确，最后刷新/重启 DSH。

## 7. 常见坑 / 注意

- 删除是真实的、不可逆的：`delete-sessions` 会连同子代理；`delete-workspaces` 会对整块工作区及其所有对话做清理并在确认框强制提示；默认工作区与运行中会话需要 `force`。测试时只用临时目录。
- `deleteSessionArtifacts` 只删会话日志和投影缓存，不删空的 `sessions/<projectKey>/` 目录；`deleteWorkspaces` 在删完工作区会话后才调用 `pruneEmptyProjectDirs` 清理空目录并移除工作区登记。不要把空目录清理放回 `deleteSessionArtifacts`，否则删最后一条对话会连带删掉空白工作区。
- 删掉对话后左侧栏残留为「未分组」的根因：插件旧流程只 archive+cancel 并手动 `api-session/removed`，没有从 DSH SessionStore 释放 live 会话；`session.list` 合并 `ctx.sessions.list()` 会继续返回它，刷新后复活。现在 `stopLiveSession` 用 `ctx.agents.get(id)` + `cancel({kind:'user'})` + `whenIdle()`（5 秒超时，失败不删文件），`releaseLiveSession` 调 `sessions.flush(session)` 后 `entry.detach()`（轮询确认并从 store 消失，留 80ms 给投影缓存收尾），由 DSH SessionController 正常广播移除；冷会话才走 `notifySessionsRemoved`。测试里的 fake `sessions.store` / `agents` 模拟了这条契约。删除工作区时如果任一对话未能释放，整个工作区保持原样（不删任何文件、不动登记、不发移除事件）并报告失败，避免部分删除把残留对话变成「未分组」。
- fork（分叉）是独立对话，带「分叉」标注，不随原对话删除；子代理才靠 `parentSession` 归属并随父对话删除。这是既有语义，别弄混。
- DSH 0.2+ 的工作区目录在 `tables.environments[defaultEnvironmentId].resources`，不是旧的单一 `path`；`summarizeWorkspaceState` 保留旧 `path` 和磁盘快照兜底。工作区可拥有多个目录，搜索要匹配所有目录，缺失要区分「部分目录缺失」与「全部缺失」。
- 标题 marquee 的测试在 `test/client.behavior.test.mjs`：溢出的 180px 窗口 / 480px 文本对应距离 300px、时长 `6.50s`，改公式时同步改测试。
- `locale/zh.json`、`locale/en.json` 与 `.github/workflows` YAML 改后保留 UTF-8 无 BOM（package test 会检查 BOM/入口）。
- `package.json` 的 `files` 白名单只打包运行所需文件（`lib`, `locale`, `icon.svg`, `cordis.patch.yml`, README, LICENSE, CHANGELOG），不要把 `HANDOFF.md` 或测试/临时文件加入发布包，除非确有需要。
- 当前没有已知未完成的代码任务。后续改动先问清楚用户需求，再按上述界面偏好和测试/发版流程推进；让新上下文里的 AI 不要重复已被否掉的右侧栏布局或旧工作区框样式。
