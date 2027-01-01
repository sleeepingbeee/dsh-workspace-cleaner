# dsh-workspace-cleaner

DSH 自带的「移除工作区」只删登记，不删文件。会话目录还躺在 `~/.dsh` 里，界面上则多出一堆「未分组」。想自己手动清理，又得同时对付日志目录和投影缓存，漏一处就等于没删。

这个插件在设置里加一页「工作区清理」，把每个工作区、每条对话、各自占了多少磁盘都摊开，勾选后一次删干净。删掉的东西包括会话日志、投影缓存和工作区登记，删完列表立刻消失。

[![npm](https://img.shields.io/npm/v/dsh-workspace-cleaner)](https://www.npmjs.com/package/dsh-workspace-cleaner)
[![CI](https://github.com/sleeepingbeee/dsh-workspace-cleaner/actions/workflows/ci.yml/badge.svg)](https://github.com/sleeepingbeee/dsh-workspace-cleaner/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/github/license/sleeepingbeee/dsh-workspace-cleaner)](LICENSE)

第三方插件，和 DeepSeek 官方无关。

## 页面

```text
┌─ 工作区清理 ────────────────────────────────────────────────┐
│ 7 个工作区 · 21 个对话 · 19.1 MB · ~/.dsh          [刷新]  │
│ 已选 2 个工作区、3 个对话                          [删除所选] │  ← 固定在顶部
│ [搜索工作区、对话标题或 id ] (空对话)(子代理)(已归档) 工作区排序▾ 对话排序▾│
├─────────────────────────────────────────────────────────────┤
│ › ☑ 示例工作区 (默认)                    20 个对话  18.2 MB │
│   ☑ 示例对话标题          [全选子代理（2）] 运行中  1.2 MB  │
│     ☑ 子 agent 对话                     [子 agent]  0.4 MB   │
│   ☐ 另一条对话                             0.8 MB           │
│ ☑ 第二个工作区                               0 个对话  0 B    │
└─────────────────────────────────────────────────────────────┘
```

顶部的统计和操作栏不跟着列表滚：插件自己撑满设置面板，只有下面的工作区列表在滚动。滚到再深，也能看到已选数量和删除按钮。对话标题最多占 320px，太长时会被省略；鼠标悬浮在标题上会横向滚动显示完整名称。

## 安装

要求 Node.js 22 以上，以及带 Web UI 的 DSH（桌面版或 `dsh web`）。插件没有第三方依赖，也没有构建步骤，仓库根目录就是包。0.4.1 通过 `engines.dsh` 声明只兼容 `0.4.1-alpha.1` 之前的 DSH；从 DSH `0.4.1-alpha.1` 起请使用后续适配版本。

```bash
# 从 npm
plugin_manager install_bundle dsh-workspace-cleaner

# 或直接从 GitHub
plugin_manager install_bundle github:sleeepingbeee/dsh-workspace-cleaner
```

首次安装后重启一次 DSH，让 Host 半进入模块图。之后改 `lib/client.js` 只要刷新页面；改 `lib/index.js` 或 `lib/store.js` 需要重启，或者在插件管理器里「禁用 → 启用」重新挂载。

也支持本地目录：

```bash
plugin_manager install_bundle D:/path/to/dsh-workspace-cleaner
```

Windows 上本地目录会建成 junction。以后改成从 npm 或 GitHub 装时，pnpm 没法 rename 覆盖链接，会报 `[ERR_PNPM_EPERM]`。先删掉旧链接（只删链接，不动源码）再装：

```powershell
cmd /c rmdir "$env:USERPROFILE\.dsh\profiles\<profile>\node_modules\dsh-workspace-cleaner"
```

## 用法

打开 **设置 → 工作区清理**。

勾工作区就是把整块删掉，连同下面所有对话。勾对话只删那一条，但会带上它的子 agent 对话——子 agent 本身没有独立的工作区登记，它们靠会话头里的 `parentSession` 挂在发起它的对话下面。两种可以混选，确认一次，执行一次。

只有一个对话的工作区，勾选那条对话不会顺带勾上工作区（带子 agent 时也一样）：勾对话只删对话、留下空白工作区，想删工作区本身得直接勾工作区那一行。

如果只想清掉某条对话下面的子 agent，点那一行行尾的「全选子代理（N）」。这个按钮只勾子 agent，主对话不选，再点一次取消。要是整块工作区之前已经被勾上，插件会先取消工作区的勾选，让子 agent 单独生效。如果这条对话本身已经勾选，子 agent 会随它一起删除，按钮会锁定，不能取消全选。

其他几个顺手的地方：

- 在左侧栏的对话目录里右键任一对话，菜单最下面有「删除对话」，用危险色显示，和上面的「归档会话」之间有一条分隔线。点了之后同样先弹确认框：列出对话标题、会删掉的对话条数和占用空间，下面还有子 agent 一并删除、对话正在运行的提示。确认后走的是和页面同一个接口，删完左侧那一行会马上消失。
- 搜索框匹配工作区标题、路径、对话标题和 id。下面四个 chip（空对话 / 子代理 / 已归档 / 运行中）可以叠加，命中数实时显示，点「清空筛选」回到全量。
- 带子对话的行默认收起，行首的 `›` 点开才显示。工作区标题前是文件夹图标加箭头，点一下收起整个工作区的对话，默认展开；文件夹图标随展开状态切换成打开或闭合，用的是 DSH 左侧栏同一套图标。搜索时会自动展开，命中不会被折叠挡住。
- 「工作区排序」和「对话排序」是两个独立下拉，各自可选默认顺序、最近活跃、占用大小、名称，互不影响。
- fork 出来的对话作为独立的一行显示，不再缩进，但仍带「分叉」标注。它不代表从属关系，删原对话不会动 fork。
- 没有消息的对话显示成「空对话」，不再是「未命名对话」；只有首条提问、没有标题事件的，用提问内容当名字，标「首条提问」。

确认框会列出工作区数、对话数、总字节数，遇到「运行中」或「默认工作区」还会再问一次。删除失败时，结果面板逐条给出原因。

## 删了什么

对选中的每条对话，按这个顺序来：

```text
1. 运行中的对话：取消当前回合、清空排队输入，等待 agent 空闲（最多 5 秒；停不下来就不删任何文件）
2. 刷新并释放宿主内存里的会话条目（先 flush 日志，再 detach；宿主会触发 session/disposed → api-session/removed，并让持久化和投影缓存收尾）
3. 删除磁盘上的东西
   ~/.dsh/sessions/<projectKey>/<会话目录>/session.v4.jsonl.zstd
   ~/.dsh/storages/session_projcache/sessions/<sessionId>.json（连同 .bak.*）
4. 从工作区登记里摘掉这个 session id（detach，同时清理归档与置顶）
5. 不在宿主内存里的冷会话，由插件补发 api-session/removed
```

第 2 步必须在删文件之前做：只要会话还挂在宿主的实时会话表里，`session.list` 就会继续返回它；刷新页面后侧栏会把它重新拉回来并归到「未分组」。释放之后宿主才知道它已经消失，正在运行的对话也不会再往已删日志里写入。

选中工作区时，上面 1~4 对它的每条对话各做一遍（包括子 agent；先全部停止并释放，再删文件）。只要其中任一条没能停止或释放，整个工作区就保持原样并报告失败，不会删掉一部分再留下一条「未分组」的对话；全部释放成功后才会继续：

```text
5. 删掉 storages/workspace.json 里该工作区那一行，以及 global.workspaceIds 里的 id
6. 如果它是默认工作区，把 defaultWorkspaceId 也清掉
7. 删掉只被它使用的 tables.environments 记录（DSH 0.2 起目录保存在环境里，一个工作区可以有多个文件夹）
```

单独删除对话时，即使删到最后一个对话，也不会移除 `sessions/<projectKey>/` 目录：工作区登记和空目录都会保留，工作区会留作空白工作区。只有显式勾选并删除整个工作区时，才会在删完对话后顺手清理删空的 `sessions/<projectKey>/` 目录并移除工作区登记。

| 勾选对象 | 磁盘与状态变化 |
| --- | --- |
| 一条对话 | 停止并释放宿主里的实时会话条目（flush → detach，由宿主广播 `api-session/removed`）；该会话在所有项目目录下的 `session.v4.jsonl.zstd` 日志目录；`storages/session_projcache/sessions/<id>.json`（含 `.bak.*`）；工作区登记里的 session id；归档与置顶列表里的 id；冷会话补发 `api-session/removed`。空的 `sessions/<projectKey>/` 目录和工作区登记保留，工作区成为空白工作区 |
| 一个工作区 | 以上操作作用于它的每条对话（含子 agent）；删除 `storages/workspace.json` 中的工作区行与 `global.workspaceIds` 里的 id；默认工作区还要清 `defaultWorkspaceId`；删掉只属于它的环境记录（`tables.environments`）；清理删空的 `sessions/<projectKey>/` 目录 |

## 没删什么

- 其他工作区和对话。
- 单独删除对话后留下的空白工作区：工作区登记和空的 `sessions/<projectKey>/` 目录会保留，除非显式勾选并删除该工作区。
- `~/.dsh` 下的其他文件：凭据、配置、profile、市场缓存，一概不碰。
- 按内容哈希共享的附件（`attachments/v1`、`cache/attachments`）。同一个对象可能被多个对话引用，按会话删会误伤，所以留着。想彻底清空得自己确认没引用后手动删。
- 插件本身和 DSH 本体。不升级，不改配置。

## 安全设定

HTTP 接口只挂在 `/api/workspace-cleaner` 下，调用方必须是回环地址，`Host` 与 `Origin` 要同源，带 `Sec-Fetch-Site: cross-site` 的直接拒掉。所有文件操作都被 `assertInside` 圈在当前 DSH home 里，id 必须匹配 `[\\w.-]{1,200}` 且不能是 `.`、`..`。

插件不联网，不上传任何东西。读取清单只用于渲染页面：会话头里的时间、父会话、有没有标题，目录大小，项目缓存文件。消息正文不解析。

删除只能由人在设置页面或左侧栏右键菜单里触发。agent 侧没有暴露删除工具。

## 已知限制

- 删除不可撤销，没有回收站。要紧的数据先备份 `~/.dsh/sessions` 和 `~/.dsh/storages`。
- 删除运行中的对话会先取消并等待 agent 空闲，再刷新并释放宿主里的会话条目，最后才删文件；如果 5 秒内停不下来，插件会拒绝删除并保留全部文件。最稳的做法仍是先结束对话再删。
- 删除工作区时如果其中一条会话无法从宿主释放，插件会保留整个工作区、它的登记和全部文件，只报告失败。
- 默认工作区可以删，DSH 之后可能重新初始化一个。插件同样要求二次确认。
- 只在 Windows 11 + DSH 桌面版上验证过。代码只用 `node:fs` 和 `node:path`，路径编码做了跨平台处理，macOS / Linux 理论上能用，但没实测。

## 常见问题

**删错了能恢复吗？** 不能。日志、投影缓存和登记是一起删的。确认框里会先给出数量和字节数。

**删工作区会把对话挪进默认工作区吗？** 不会。那是 DSH 自带「移除工作区」的行为。这里先把每条对话删掉，再移除工作区登记。

**为什么删完附件目录没变小？** 附件按内容哈希共享，一张图可能被多个对话引用，没法按会话安全回收。

**装完为什么要重启？** Host 半（路由和删除流程）得进模块图。之后只改页面不用重启。

**能用命令行删吗？** 插件故意不给 agent 暴露删除工具，删除只能由页面上的人操作。真要自动化，可以自己调 `POST /api/workspace-cleaner/delete`，同样受回环和同源限制。

**会读我的对话内容吗？** 不会。只读会话头和文件大小，不解析消息正文，不联网。

**支持多 profile 吗？** 默认处理当前 DSH home。多 profile 可以用配置 `dshHome` 指到别处。

## 配置

没有必填项。可选的 `Config.dshHome` 用来把插件指向另一个 DSH home（默认先看 `DSH_HOME` 环境变量，再退回 `~/.dsh`），一般用于沙箱验证：

```yaml
- insert:
    - id: workspace-cleaner
      name: 'dsh-workspace-cleaner'
      config:
        dshHome: D:/tmp/dsh-sandbox
```

## HTTP 接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/workspace-cleaner/health` | 插件名、版本、构建时间、当前 home |
| GET | `/api/workspace-cleaner/inventory` | 工作区树、未归属对话、字节数、告警 |
| POST | `/api/workspace-cleaner/delete` | `{ workspaceIds?, sessionIds?, force? }`，两个列表都可省略或为空 |
| POST | `/api/workspace-cleaner/delete-sessions` | `{ sessionIds, force? }`（严格版） |
| POST | `/api/workspace-cleaner/delete-workspaces` | `{ workspaceIds, force? }`（严格版） |

`delete` 会先把「勾选的工作区已经覆盖到的对话」从 `sessionIds` 里剔除，避免同一份记录删两次。

## 开发

```bash
npm run check   # node --check 三个文件
npm test        # package / store / http / client-smoke / client-behavior
```

测试全部跑在 `mkdtemp()` 出来的假 home 上，不碰真实数据。为什么不用 `node --test test/`、UTF-8 BOM 怎么处理，都写在 [CONTRIBUTING.md](CONTRIBUTING.md) 里。

```text
lib/index.js     Host 半：路由、删除流水线、广播会话移除事件
lib/store.js     纯函数：路径编码、清单组装、归属解析、删除计划（不依赖 Cordis）
lib/client.js    Client 半：用 window.__ModuleLoader__ 注册 settings.section 页面
test/            package / store / http / client-smoke / client-behavior
```

## 卸载

```bash
plugin_manager remove_bundle dsh-workspace-cleaner
```

卸载只移除插件代码，不恢复已删的对话，也不动 `~/.dsh` 里的数据。

## 更新记录

见 [CHANGELOG.md](CHANGELOG.md)。

## English

`dsh-workspace-cleaner` adds a **Settings → Workspace Cleaner** page to the DSH Web UI. It lists every workspace with its conversations, the size each one takes on disk, and the conversations that belong to no workspace. Check a workspace to delete it along with all its conversations, or check single conversations — one button, one confirmation. Deletion is permanent.

A few things that are easy to get wrong:

- Deleting a workspace deletes its conversations; it never moves them into the default workspace.
- Deleting every conversation in a workspace leaves it as an empty workspace: the workspace registration and empty `sessions/<projectKey>/` directory stay. Explicitly deleting the workspace removes both.
- Selecting the only conversation in a single-conversation workspace (with or without sub-agents) does not check the workspace checkbox; only clicking the workspace checkbox selects the workspace itself.
- Sub-agent conversations sit under the conversation that spawned them and go away with it. Forks are listed as their own top-level rows and stay independent: they carry a fork badge and survive their source.
- The delete removes the session log directory, the projection cache entry and the workspace registration. Content-addressed attachments shared with other conversations are kept on purpose.
- A live conversation is cancelled, awaited until idle, then flushed and detached from the Host SessionStore before its files are deleted, so the Host list stops returning it and the sidebar does not keep it under "ungrouped" or bring it back on refresh. Cold conversations get an explicit `api-session/removed`. If a running agent does not stop within five seconds, nothing is deleted and the failure is reported.
- Deleting a workspace is all-or-nothing when a conversation cannot be released from the Host SessionStore: the workspace registration and all of its files stay and the failure is reported.
- Right-clicking a conversation in the sidebar shows a danger-styled **Delete conversation** item at the bottom, separated from Archive. It opens the same confirmation with title, conversation count, size, sub-agent and running-conversation notes, then reuses the same host route.
- Empty workspaces can be selected and deleted; conversations without messages are labelled *empty* instead of *untitled*.

```bash
plugin_manager install_bundle dsh-workspace-cleaner
plugin_manager install_bundle github:sleeepingbeee/dsh-workspace-cleaner
```

Restart DSH once after the first install. Node.js 22+, no runtime dependencies. Version 0.4.1 declares DSH compatibility `<0.4.1-alpha.1` in `engines.dsh`; on DSH 0.4.1-alpha.1 or newer install the following compatibility release instead. MIT. Third-party plugin, not affiliated with DeepSeek.

## License

[MIT](LICENSE)
