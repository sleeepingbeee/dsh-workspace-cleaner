# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and this project adheres to [Semantic Versioning](https://semver.org/).

## [0.4.2] - 2027-01-01

### Removed

- The sidebar context-menu `删除对话` / `Delete conversation` entry and its
  confirmation overlay are removed. DSH 0.4.1-alpha.1 and newer provide their
  own session deletion action; the plugin now contributes only the
  `settings.section` page.

### Changed

- Session deletion now delegates to the Host `workspaceRegistry.deleteSession`
  API. The Host releases live agents and sessions, deletes the JSONL session
  logs, detaches workspace/archive/pin state, and broadcasts
  `api-session/removed` itself under the DSH 0.4.1-alpha.2 event contract. The
  plugin's old manual stop/release/detach/notify pipeline is gone; after a
  successful official deletion the plugin only removes the remaining
  projection cache files.
- Sub-agent conversations can only be deleted together with the conversation
  that created them. Selecting only sub-agents is rejected by the Host and
  reported as a failure without deleting the parent, the children or any files.
- Deleting a workspace calls the official API for each top-level conversation
  (including forks; sub-agents are cascaded). If any conversation fails to
  delete, conversations that already succeeded stay deleted, the workspace
  registration and remaining files are kept, and the result reports the
  partial deletion. It is no longer an all-or-nothing operation across roots.
- DSH compatibility is declared in `engines.dsh` as `^0.4.1-alpha.2`; DSH
  0.4.1-alpha.2 and later 0.4.x releases are supported, while earlier releases
  and 0.5+ are refused.

### Fixed

- Projection cache files for a deleted conversation and all of its cascaded
  sub-agents are cleaned up through the official deletion result, and the
  plugin no longer emits duplicate `api-session/removed` events or touches
  private Host session-store internals.

## [0.4.1] - 2027-01-01

### Changed

- Declare DSH compatibility in `package.json` via `engines.dsh`
  (`<0.4.1-alpha.1`). DSH 0.4.1-alpha.1 and newer now refuse this release
  because its session deletion and event contract changed there; upgrade to
  the following compatibility release for DSH 0.4.1-alpha.2 and newer.

## [0.4.0] - 2026-12-31

### Changed

- The `取消全选子代理（N）` / `Clear all sub-agents (N)` row button is now
  disabled while the conversation itself is checked: its sub-agents are
  deleted together with it, so they cannot be cleared behind a still-checked
  conversation.
- Forked conversations are listed as their own top-level rows in the workspace
  instead of being nested and indented under their source conversation. They
  keep the fork badge and remain independent from the source on deletion.
- Checking the only conversation of a single-conversation workspace no longer
  checks the workspace checkbox along with it (the same applies when that
  conversation has sub-agents). Deleting the conversation keeps the empty
  workspace; selecting the workspace itself still requires its own checkbox.

### Fixed

- Deleting a live conversation (or a workspace containing one) now stops its
  agent, waits for it to become idle, flushes and releases the Host's
  SessionStore entry before removing the log. The Host list no longer returns
  the deleted conversation, so the sidebar no longer keeps it under 「未分组」 or
  brings it back after a page refresh. A live conversation that does not stop
  within five seconds is left untouched and reported as a failure.
- Deleting every conversation of a workspace no longer removes the workspace
  along with its now-empty `sessions/<projectKey>/` directory. The workspace
  registration and empty directory stay, so the workspace remains available as
  an empty workspace; explicitly deleting the workspace still removes both.
- Deleting a workspace is all-or-nothing when a live conversation cannot be
  released from the Host SessionStore: the workspace registration, every
  conversation log and every file are left untouched and the failure is
  reported, instead of deleting only part of the workspace and leaving the
  remaining conversation under 「未分组」.

## [0.3.1] - 2026-12-29

### Changed

- Conversation rows now stay on one horizontal line: the title and Session ID
  are on the left, and the `全选子代理（N）` button, status badges and size sit
  together on the right. Long titles are capped at 320px instead of pushing
  the controls onto another line.
- Hovering a truncated conversation title scrolls it to show the full name
  (only when the text actually overflows), and the marquee speed is now a
  little faster.

## [0.3.0] - 2026-12-25

### Added

- Sidebar context menu: right-clicking a conversation now shows a danger-styled
  `删除对话` / `Delete conversation` entry at the bottom, separated from
  `归档会话`. It opens the same confirmation dialog (title, conversation
  count, size, sub-agent and running-conversation notes) and reuses the host
  `/delete-sessions` route, so deleted rows disappear through
  `api-session/removed` without a reload. Only humans can trigger it; no
  deletion tool is exposed to agents.

## [0.2.1] - 2026-12-24

### Fixed

- Workspaces were all reported as `目录缺失` on DSH 0.2.x, which no longer
  stores a `path` on a workspace and keeps its directories in
  `tables.environments[defaultEnvironmentId].resources` instead. The inventory
  now reads those environment records through the registry (with the legacy
  `path` field and the on-disk snapshot as fallbacks).
- A workspace can own several folders: every folder is listed, only the ones
  that are actually missing are marked, and a workspace counts as missing only
  when all of its folders are gone (`部分目录缺失` covers the partial case).
  Search matches any folder of a workspace, and deleting a workspace also
  removes the environment record no other workspace references.

## [0.2.0] - 2026-11-25

### Added

- Per-conversation sub-agent selection: every conversation that spawned
  sub-agents carries a `全选子代理（N）` / `Select all sub-agents (N)` button on its row. It
  checks only that conversation's sub-agents (and unchecks them on the second
  click). The conversation itself is never checked — it would delete its
  sub-agents anyway — and a workspace checked as a whole is unchecked so the
  sub-agents stand on their own.
- The page header (title, totals, DSH home) and the action bar (selection
  summary, refresh, delete) are pinned to the top of the settings panel: the
  page fills the panel's content column and scrolls its own `.wscl-scroll`
  viewport, so only the workspace list moves. A sticky rule on the header stays
  as a fallback for a panel column that reports an auto height.
- Search and filter bar: a text box matches workspace titles, paths, conversation
  titles and ids; `空对话 / 子代理 / 已归档 / 运行中` chips stack, the match count
  updates live and `清空筛选` restores the full list. Ancestors of a hit stay
  visible so indentation survives.
- Collapsible conversations at two levels: child conversations fold by default
  and their `›` toggle now sits in the leading indent slot. Every workspace card
  shows a folder glyph next to a rotating `›` chevron: the folder opens and the
  chevron turns down when the workspace is expanded, the folder closes and the
  chevron points right when it is folded (unfolded by default). The folder
  glyphs are the exact `folder-open` / `folder-close` assets the DSH sidebar
  ships, inlined as 16px SVG so no extra dependency is pulled in. The leading
  icons keep a wider gap from the checkbox so they never crowd it. Searching
  ignores folding.
- Two independent sort selects: `工作区排序` orders the workspaces and
  `对话排序` orders the conversations, each offering
  `默认顺序 / 最近活跃 / 占用大小 / 名称`; the inventory carries `updatedAt`
  stamps for it. Card borders use a deeper separator for easier scanning.

### Documentation

- README: documented the per-conversation sub-agent button, the pinned header,
  the search/filter bar, folding and two-level sorting; refreshed the page
  sketch and the usage steps.
- Added `test/client.behavior.test.mjs`, a sandbox hooks-runtime test for the
  per-row sub-agent selection, the pinned/scrolling split, search, filters,
  folding and sorting; `npm test` now runs it.
- Rewrote `README.md` in plain, first-person Chinese, dropped the AI-ish
  phrasing, and cut the install/usage sections down to what a new user needs.
- Added `.github/workflows/ci.yml` so `npm run check` and `npm test` run on every
  push and pull request (Node 22).

- Rewrote `README.md`: npm-first install paths with version pins, quick start,
  page layout sketch, deletion pipeline and a "what is NOT deleted" section,
  security boundaries, known limitations, FAQ and an uninstall section; added
  npm/Node badges.

## [0.1.7] - 2026-10-25

### Changed

- Renamed the package from `@local/workspace-cleaner` to `dsh-workspace-cleaner` so
  the repository can be published and installed from GitHub or npm without a
  private scope.
- Repository layout is now a standalone, publishable package: `LICENSE`,
  `CHANGELOG.md`, `CONTRIBUTING.md`, `.gitignore`, `.gitattributes`,
  `.editorconfig` and GitHub Actions workflows added; no build step needed.
- `package.json` gained `license`, `publishConfig`, `keywords`, `icon` and a
  broader `exports` map (`./cordis.patch.yml` included).

## [0.1.6] - 2026-10-25

### Fixed

- Forks were labelled as sub-agent conversations and shown beside their source
  conversation. A fork now nests under the conversation it was forked from and
  carries a separate 分叉 / fork badge; only real sub-agent conversations
  (`origin: "subagent"`) get the 子 agent badge.

### Changed

- Deleting a source conversation no longer deletes its forks; deleting a fork
  still deletes that fork's own sub-agent conversations.

## [0.1.5] - 2026-10-25

### Fixed

- Deleting a conversation without deleting its workspace left the row in the
  Web UI under 未分组 / ungrouped until DSH restarted. The Host now broadcasts
  `api-session/removed` for every conversation it actually deleted, so the
  Client drops the row immediately.

## [0.1.4] - 2026-10-25

### Fixed

- Deleting a workspace that contains no conversations failed with
  `字段 sessionIds 必须是非空数组`; both id lists in `POST /delete` are now
  optional and an empty workspace can be deleted on its own.
- Conversations that were opened but never prompted showed up as 未命名对话.
  They are now named after their first user prompt when one exists, and are
  labelled 空对话 / empty when the log genuinely contains no message.

## [0.1.3] - 2026-10-25

### Added

- Empty workspaces can be selected and deleted.
- Conversations (and sub-agent conversations) are sorted newest first by
  creation time, in every workspace and in the unassigned group.

### Changed

- One delete button instead of two: checked workspaces are deleted as
  workspaces, checked conversations are deleted as conversations, and both can
  be combined in one confirmed action.

## [0.1.2] - 2026-10-25

### Added

- Sub-agent conversations are attributed to the conversation that spawned them
  and nested under it with a 子 agent badge instead of being listed as
  unassigned. Deleting a parent conversation deletes its sub-agent
  conversations too.

## [0.1.1] - 2026-10-25

### Added

- `/health` reports the build timestamp so a stale Host half is visible without
  guessing.

## [0.1.0] - 2026-10-25

### Added

- Initial release: a 设置 → 工作区清理 page that lists workspaces and their
  conversations, shows the on-disk footprint, and deletes the checked ones
  together with their session logs, projection caches and workspace
  registrations. Deleting a workspace deletes its conversations instead of
  moving them to the default workspace.

[0.4.0]: https://github.com/sleeepingbeee/dsh-workspace-cleaner/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/sleeepingbeee/dsh-workspace-cleaner/releases/tag/v0.3.1
[0.3.0]: https://github.com/sleeepingbeee/dsh-workspace-cleaner/releases/tag/v0.3.0
[0.1.7]: https://github.com/sleeepingbeee/dsh-workspace-cleaner/releases/tag/v0.1.7
[0.1.6]: https://github.com/sleeepingbeee/dsh-workspace-cleaner/releases/tag/v0.1.6
[0.1.5]: https://github.com/sleeepingbeee/dsh-workspace-cleaner/releases/tag/v0.1.5
[0.1.4]: https://github.com/sleeepingbeee/dsh-workspace-cleaner/releases/tag/v0.1.4
[0.1.3]: https://github.com/sleeepingbeee/dsh-workspace-cleaner/releases/tag/v0.1.3
[0.1.2]: https://github.com/sleeepingbeee/dsh-workspace-cleaner/releases/tag/v0.1.2
[0.1.1]: https://github.com/sleeepingbeee/dsh-workspace-cleaner/releases/tag/v0.1.1
[0.1.0]: https://github.com/sleeepingbeee/dsh-workspace-cleaner/releases/tag/v0.1.0
