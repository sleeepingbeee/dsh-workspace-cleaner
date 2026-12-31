/**
 * @module dsh-workspace-cleaner/client
 *
 * Client half: a settings page that lists every workspace and conversation
 * with checkboxes and deletes the checked items through the Host route
 * `/api/workspace-cleaner/*`.
 */
window.__ModuleLoader__.load({
  id: 'dsh-workspace-cleaner',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const mod = { exports: {} }
    const PLUGIN_ID = 'workspace-cleaner'
    const API = '/api/workspace-cleaner'
    const NS = 'workspace-cleaner'

    const STRINGS = {
      zh: {
        nav: '工作区清理',
        title: '工作区与对话清理',
        subtitle: '勾选要删除的工作区或对话，删除后记录、日志与缓存一并清除，无法恢复。',
        refresh: '刷新',
        reloading: '正在读取…',
        totalWorkspaces: '个工作区',
        totalSessions: '个对话',
        totalSize: '占用',
        orphans: '未归属工作区的对话',
        noOrphans: '没有未归属的对话',
        empty: '还没有任何工作区。',
        defaultBadge: '默认',
        missingBadge: '目录缺失',
        missingFolders: '部分目录缺失',
        missingFolderNote: '（目录缺失）',
        liveBadge: '运行中',
        archivedBadge: '已归档',
        pinnedBadge: '已置顶',
        noFileBadge: '无本地文件',
        untitled: '未命名对话',
        emptySession: '空对话（没有任何消息）',
        emptySessionBadge: '空对话',
        promptTitleBadge: '首条提问',
        sessionCount: (n) => `${n} 个对话`,
        sessionCountWithSubagents: (n, subagents) => `${n} 个对话（含 ${subagents} 个子 agent）`,
        subagentBadge: '子 agent',
        subagentNote: '子 agent 对话归属于它上面的主对话，删除主对话时会一并删除。',
        forkBadge: '分叉',
        forkCount: (n) => `${n} 个分叉`,
        forkNote: '分叉对话是从原对话复制出来的独立对话，作为独立的一行显示；删除原对话不会删除它。',
        selectAll: '全选',
        clearSelection: '清空选择',
        selectedSummary: (workspaces, sessions) => `已选 ${workspaces} 个工作区、${sessions} 个对话`,
        selectRowSubagents: (n) => `全选子代理（${n}）`,
        unselectRowSubagents: (n) => `取消全选子代理（${n}）`,
        rowSubagentsHint: '只勾选这条对话下面的子 agent，不影响主对话。',
        rowSubagentsLockedHint: '已勾选这条对话，子 agent 会随它一起删除，不能取消全选。',
        deleteSelected: '删除所选',
        deleteHint: '勾选工作区会连同其下全部对话一起删除（不会转到默认工作区）；只勾选对话则只删除该对话。',
        coveredByWorkspace: '已随上面的工作区一起删除',
        emptyWorkspaceHint: '空工作区也可以勾选并删除。',
        nothingSelected: '请先勾选要删除的条目',
        confirmTitle: '确认删除',
        confirmBody: '以下内容将从磁盘永久删除，且不会进入回收站：',
        confirmSessions: (n) => `${n} 个对话（会话记录、日志、投影缓存）`,
        confirmWorkspaces: (n) => `${n} 个工作区（含其下全部对话）`,
        confirmBytes: (size) => `预计释放 ${size}`,
        confirmLive: '其中包含正在运行的对话：删除前会尝试停止它。',
        confirmDefault: '其中包含默认工作区：删除后，若你再次打开同一目录，DSH 可能会重新登记该目录（旧对话不会恢复）。',
        cancel: '取消',
        confirm: '确认删除',
        deleting: '正在删除…',
        forceTitle: '有正在运行或受保护的条目',
        forceBody: '这些条目需要额外确认：',
        force: '强制删除',
        resultTitle: '删除结果',
        resultOk: (sessions, workspaces, size) => `已删除 ${workspaces} 个工作区、${sessions} 个对话，释放 ${size}`,
        resultFailures: '以下条目未删除：',
        close: '关闭',
        loadFailed: '读取清单失败',
        retry: '重试',
        sharedAttachmentsNote: '共享附件（内容寻址存储）不会被删除，因为其他对话仍可能引用它们。',
        workspacePath: '目录',
        home: 'DSH 数据目录',
        searchPlaceholder: '搜索工作区、对话标题或 id',
        filterEmpty: '空对话',
        filterSubagent: '子代理',
        filterArchived: '已归档',
        filterLive: '运行中',
        clearFilters: '清空筛选',
        filterSummary: (n) => `匹配 ${n} 个对话`,
        noMatches: '没有匹配的对话，换个关键词或清空筛选试试。',
        sortWorkspacesLabel: '工作区排序',
        sortSessionsLabel: '对话排序',
        collapseWorkspace: '折叠这个工作区的全部对话',
        expandWorkspace: '展开这个工作区的全部对话',
        collapsedWorkspace: (n) => `已折叠 ${n} 个对话`,
        sortDefault: '默认顺序',
        sortRecent: '最近活跃',
        sortSize: '占用大小',
        sortName: '名称',
        expandChildren: (n) => `展开 ${n} 个子对话`,
        collapseChildren: (n) => `收起 ${n} 个子对话`,
        childrenHint: '展开或收起这条对话下面的子对话。',
        menuDeleteSession: '删除对话',
        confirmSubagentsNote: (n) => `其中还有 ${n} 个子 agent 对话，会随它一并删除。`,
        deleteFailedTitle: '删除失败',
        deleteLookupFailed: '读不到当前对话清单，可能已被删除或 DSH 正在重启，请稍后再试。',
      },
      en: {
        nav: 'Workspace Cleanup',
        title: 'Workspaces and conversations',
        subtitle: 'Check workspaces or conversations to delete. Records, logs and caches are removed permanently.',
        refresh: 'Refresh',
        reloading: 'Loading…',
        totalWorkspaces: ' workspaces',
        totalSessions: ' conversations',
        totalSize: 'on disk',
        orphans: 'Conversations outside any workspace',
        noOrphans: 'No unassigned conversations',
        empty: 'No workspaces yet.',
        defaultBadge: 'default',
        missingBadge: 'missing dir',
        missingFolders: 'some folders missing',
        missingFolderNote: ' (missing)',
        liveBadge: 'running',
        archivedBadge: 'archived',
        pinnedBadge: 'pinned',
        noFileBadge: 'no files',
        untitled: 'Untitled conversation',
        emptySession: 'Empty conversation (no messages)',
        emptySessionBadge: 'empty',
        promptTitleBadge: 'first prompt',
        sessionCount: (n) => `${n} conversations`,
        sessionCountWithSubagents: (n, subagents) => `${n} conversations (${subagents} sub-agent)`,
        subagentBadge: 'sub-agent',
        subagentNote: 'Sub-agent conversations belong to the main conversation above; deleting the main one deletes them too.',
        forkBadge: 'fork',
        forkCount: (n) => `${n} fork(s)`,
        forkNote: 'A fork is an independent conversation copied from another conversation; it is listed as its own row, and deleting the source conversation never deletes it.',
        selectAll: 'Select all',
        clearSelection: 'Clear',
        selectedSummary: (workspaces, sessions) => `${workspaces} workspace(s), ${sessions} conversation(s) selected`,
        selectRowSubagents: (n) => `Select all sub-agents (${n})`,
        unselectRowSubagents: (n) => `Clear all sub-agents (${n})`,
        rowSubagentsHint: 'Checks only the sub-agents below this conversation, never the conversation itself.',
        rowSubagentsLockedHint: 'This conversation is checked, so its sub-agents are deleted with it and cannot be cleared.',
        deleteSelected: 'Delete selected',
        deleteHint: 'A checked workspace is deleted with every conversation inside it (nothing is moved to the default workspace); a checked conversation is deleted on its own.',
        coveredByWorkspace: 'Deleted together with the workspace above',
        emptyWorkspaceHint: 'Empty workspaces can be checked and deleted too.',
        nothingSelected: 'Select something first',
        confirmTitle: 'Confirm deletion',
        confirmBody: 'The following is deleted from disk permanently:',
        confirmSessions: (n) => `${n} conversation(s) (records, logs, projection cache)`,
        confirmWorkspaces: (n) => `${n} workspace(s) with all their conversations`,
        confirmBytes: (size) => `About ${size} freed`,
        confirmLive: 'Running conversations are stopped before deletion.',
        confirmDefault: 'The default workspace is included: opening the same directory again may re-register it (old conversations stay gone).',
        cancel: 'Cancel',
        confirm: 'Delete',
        deleting: 'Deleting…',
        forceTitle: 'Some items are running or protected',
        forceBody: 'These items need extra confirmation:',
        force: 'Delete anyway',
        resultTitle: 'Result',
        resultOk: (sessions, workspaces, size) => `Deleted ${workspaces} workspace(s) and ${sessions} conversation(s), freed ${size}`,
        resultFailures: 'Not deleted:',
        close: 'Close',
        loadFailed: 'Failed to load inventory',
        retry: 'Retry',
        sharedAttachmentsNote: 'Shared attachments are kept because other conversations may still reference them.',
        workspacePath: 'Path',
        home: 'DSH data directory',
        searchPlaceholder: 'Search workspaces, conversation titles or ids',
        filterEmpty: 'Empty',
        filterSubagent: 'Sub-agents',
        filterArchived: 'Archived',
        filterLive: 'Running',
        clearFilters: 'Clear filters',
        filterSummary: (n) => `${n} conversation(s) match`,
        noMatches: 'Nothing matches. Try another keyword or clear the filters.',
        sortWorkspacesLabel: 'Workspace order',
        sortSessionsLabel: 'Conversation order',
        collapseWorkspace: 'Fold every conversation in this workspace',
        expandWorkspace: 'Unfold every conversation in this workspace',
        collapsedWorkspace: (n) => `${n} conversation(s) folded`,
        sortDefault: 'Default order',
        sortRecent: 'Recently active',
        sortSize: 'Size',
        sortName: 'Name',
        expandChildren: (n) => `Show ${n} child conversation(s)`,
        collapseChildren: (n) => `Hide ${n} child conversation(s)`,
        childrenHint: 'Show or hide the child conversations below this one.',
        menuDeleteSession: 'Delete conversation',
        confirmSubagentsNote: (n) => `${n} sub-agent conversation(s) below it will be deleted together.`,
        deleteFailedTitle: 'Deletion failed',
        deleteLookupFailed: 'The conversation list could not be read; the conversation may be gone or DSH may still be starting.',
      },
    }

    const locale = typeof navigator !== 'undefined' && /^zh\b/u.test(navigator.language ?? '') ? 'zh' : 'en'
    const dict = STRINGS[locale]
    const t = (key, ...args) => {
      const value = dict[key] ?? key
      return typeof value === 'function' ? value(...args) : value
    }

    const CSS = `
.wscl-root { display: flex; flex-direction: column; height: 100%; min-height: 0; padding: 0 2px; color: var(--dsw-alias-label-primary); }
.wscl-sticky { position: sticky; top: 0; z-index: 6; flex: none; display: flex; flex-direction: column; gap: 12px; padding: 8px 0 12px; background: var(--dsw-alias-bg-layer-2); box-shadow: 0 1px 0 var(--dsw-alias-border-l1); }
.wscl-scroll { display: flex; flex-direction: column; gap: 16px; flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 16px 2px 32px; }
.wscl-head { display: flex; flex-direction: column; gap: 6px; }
.wscl-title { font-size: 18px; font-weight: 600; margin: 0; }
.wscl-subtitle { font-size: 13px; color: var(--dsw-alias-label-secondary); margin: 0; line-height: 1.6; }
.wscl-meta { display: flex; flex-wrap: wrap; gap: 8px 16px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.wscl-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 10px 12px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-layer-2); }
.wscl-toolbar-spacer { flex: 1 1 auto; }
.wscl-filters { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.wscl-sort { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.wscl-sort-label { white-space: nowrap; }
.wscl-icon-button { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; padding: 0; border: 1px solid transparent; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; }
.wscl-icon-button:hover { background: var(--dsw-alias-bg-layer-1); border-color: var(--dsw-alias-border-l2); color: var(--dsw-alias-label-primary); }
.wscl-icon-button:disabled { opacity: .45; cursor: default; }
.wscl-project-toggle { flex: none; margin-right: 2px; display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 24px; padding: 0 4px; border: 1px solid transparent; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-tertiary); cursor: pointer; }
.wscl-project-toggle:hover { background: var(--dsw-alias-bg-layer-1); border-color: var(--dsw-alias-border-l2); color: var(--dsw-alias-label-primary); }
.wscl-project-toggle .wscl-chevron { display: inline-block; color: var(--dsw-alias-label-caption); }
.wscl-folder { display: inline-flex; align-items: center; line-height: 0; color: var(--dsw-alias-label-tertiary); }
.wscl-folder svg { width: 16px; height: 16px; display: block; }
.wscl-folder-open { color: var(--dsw-alias-label-secondary); }
.wscl-chevron { display: inline-block; font-size: 15px; line-height: 1; transform: rotate(0deg); transition: transform 150ms var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1)); }
.wscl-chevron-open { transform: rotate(90deg); }
.wscl-search { flex: 1 1 240px; min-width: 160px; font: inherit; font-size: 13px; padding: 6px 10px; border-radius: 8px; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); }
.wscl-search:focus { outline: none; border-color: var(--dsw-alias-brand-primary); }
.wscl-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.wscl-chip { font: inherit; font-size: 12px; line-height: 1.2; padding: 4px 10px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l2); background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; }
.wscl-chip[aria-pressed="true"] { border-color: var(--dsw-alias-brand-primary); color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-bg-layer-1); }
.wscl-chip:disabled { opacity: 0.45; cursor: default; }
.wscl-select { font: inherit; font-size: 12px; padding: 5px 8px; border-radius: 8px; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); cursor: pointer; }
.wscl-filter-summary { font-size: 12px; color: var(--dsw-alias-label-secondary); margin-left: auto; }
.wscl-selected { font-size: 12px; color: var(--dsw-alias-label-secondary); }
.wscl-button { font: inherit; font-size: 13px; line-height: 1.2; padding: 6px 12px; border-radius: 8px; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); cursor: pointer; }
.wscl-button:hover:not(:disabled) { border-color: var(--dsw-alias-brand-primary); }
.wscl-button:disabled { opacity: 0.45; cursor: default; }
.wscl-button-primary { background: var(--dsw-alias-brand-primary); border-color: var(--dsw-alias-brand-primary); color: var(--dsw-alias-bg-base); }
.wscl-button-danger { border-color: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-state-error-primary); }
.wscl-button-danger:hover:not(:disabled) { background: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-bg-base); border-color: var(--dsw-alias-state-error-primary); }
.wscl-button-danger-solid { background: var(--dsw-alias-state-error-primary); border-color: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-bg-base); }
.wscl-hint { font-size: 12px; color: var(--dsw-alias-label-secondary); margin: 0; }
.wscl-group { display: flex; flex-direction: column; gap: 8px; }
.wscl-card { border: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary) 26%, transparent); border-radius: 10px; background: var(--dsw-alias-bg-layer-1); overflow: hidden; }
.wscl-card-head { display: flex; align-items: flex-start; gap: 14px; padding: 10px 12px; background: var(--dsw-alias-bg-layer-2); border-bottom: 1px solid var(--dsw-alias-border-l1); }
.wscl-card-main { display: flex; flex-direction: column; gap: 3px; min-width: 0; flex: 1 1 auto; }
.wscl-card-title { font-size: 14px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wscl-card-paths { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.wscl-card-path { font-size: 12px; color: var(--dsw-alias-label-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wscl-path-missing { color: var(--dsw-alias-state-error-primary); }
.wscl-badges { display: flex; flex-wrap: wrap; gap: 4px; }
.wscl-badge { font-size: 11px; line-height: 1.4; padding: 1px 6px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l2); color: var(--dsw-alias-label-secondary); white-space: nowrap; }
.wscl-badge-live { border-color: var(--dsw-alias-state-warn-primary); color: var(--dsw-alias-state-warn-primary); }
.wscl-badge-default { border-color: var(--dsw-alias-brand-primary); color: var(--dsw-alias-brand-primary); }
.wscl-badge-missing { border-color: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-state-error-primary); }
.wscl-session { display: flex; flex-wrap: nowrap; align-items: center; gap: 10px; min-width: 0; padding: 8px 12px 8px 10px; border-top: 1px solid var(--dsw-alias-border-l1); }
.wscl-session > .wscl-check { margin-top: 0; }
.wscl-session-lead { flex: none; margin-right: 2px; display: inline-flex; align-items: center; justify-content: flex-end; }
.wscl-session:first-child { border-top: none; }
.wscl-session-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1 1 0; }
.wscl-session-title { font-size: 13px; line-height: 1.4; min-width: 0; max-width: min(320px, 100%); overflow: hidden; white-space: nowrap; }
.wscl-session-title.wscl-marquee { position: relative; -webkit-mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 16px), transparent 100%); mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 16px), transparent 100%); }
.wscl-session-title.wscl-marquee-active { -webkit-mask-image: none; mask-image: none; }
.wscl-marquee-text { display: inline-block; max-width: none; white-space: nowrap; }
.wscl-marquee-active .wscl-marquee-text { animation: wscl-marquee-scroll var(--wscl-marquee-duration, 4s) linear infinite; will-change: transform; }
@keyframes wscl-marquee-scroll { 0%, 8% { transform: translateX(0); } 92%, 100% { transform: translateX(calc(0px - var(--wscl-marquee-distance, 0px))); } }
@media (prefers-reduced-motion: reduce) { .wscl-marquee-active .wscl-marquee-text { animation: none; } }
.wscl-session-sub { font-size: 11px; line-height: 1.4; color: var(--dsw-alias-label-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wscl-session-meta { flex: none; display: flex; align-items: center; gap: 4px 8px; min-width: 0; white-space: nowrap; }
.wscl-session-meta .wscl-badges { flex-wrap: nowrap; justify-content: flex-end; }
.wscl-session-size { font-size: 11px; line-height: 1.4; color: var(--dsw-alias-label-secondary); white-space: nowrap; }
.wscl-mini { flex: none; font: inherit; font-size: 12px; line-height: 1.2; padding: 4px 10px; border-radius: 8px; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); cursor: pointer; white-space: nowrap; }
.wscl-mini:hover:not(:disabled) { border-color: var(--dsw-alias-brand-primary); }
.wscl-mini:disabled { opacity: 0.45; cursor: default; }
.wscl-sessions-empty { padding: 10px 12px 10px 30px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.wscl-check { margin-top: 3px; accent-color: var(--dsw-alias-brand-primary); width: 15px; height: 15px; flex: none; cursor: pointer; }
.wscl-notice { font-size: 12px; line-height: 1.6; padding: 8px 12px; border-radius: 8px; border: 1px solid var(--dsw-alias-state-warn-primary); color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-2); }
.wscl-error { font-size: 12px; padding: 8px 12px; border-radius: 8px; border: 1px solid var(--dsw-alias-state-error-primary); color: var(--dsw-alias-state-error-primary); }
.wscl-overlay { position: fixed; inset: 0; z-index: 60; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,0.45); padding: 24px; }
.wscl-dialog { width: min(560px, 100%); max-height: 80vh; overflow: auto; display: flex; flex-direction: column; gap: 12px; padding: 18px; border-radius: 12px; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-overlay); color: var(--dsw-alias-label-primary); box-shadow: 0 18px 48px rgba(0,0,0,0.35); }
.wscl-dialog-title { font-size: 15px; font-weight: 600; margin: 0; }
.wscl-dialog-body { font-size: 13px; line-height: 1.7; margin: 0; white-space: pre-wrap; }
.wscl-dialog-list { margin: 0; padding-left: 18px; font-size: 12px; line-height: 1.7; max-height: 180px; overflow: auto; color: var(--dsw-alias-label-secondary); }
.wscl-dialog-actions { display: flex; justify-content: flex-end; gap: 8px; }
.wscl-result { display: flex; flex-direction: column; gap: 8px; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--dsw-alias-state-success-primary); background: var(--dsw-alias-bg-layer-2); font-size: 12px; }
.wscl-result-fail { border-color: var(--dsw-alias-state-error-primary); }
`

    /** Inject the page CSS exactly once per document. */
    function ensureCss() {
      if (typeof document === 'undefined') return
      if (document.querySelector(`style[data-plugin-css="${PLUGIN_ID}"]`) !== null) return
      const style = document.createElement('style')
      style.setAttribute('data-plugin-css', PLUGIN_ID)
      style.textContent = CSS
      document.head.append(style)
    }

    /** Human-readable byte size. */
    function formatBytes(bytes) {
      if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
      const units = ['B', 'KB', 'MB', 'GB', 'TB']
      let value = bytes
      let index = 0
      while (value >= 1024 && index < units.length - 1) {
        value /= 1024
        index += 1
      }
      return `${value >= 10 || index === 0 ? Math.round(value) : value.toFixed(1)} ${units[index]}`
    }

    /**
     * Flatten nested conversation references (a sub-agent sits under its parent).
     * @param {readonly any[]} nodes - top-level conversations.
     * @returns {Array<{session: any, depth: number}>} pre-order rows with their indent depth.
     */
    function flattenSessions(nodes) {
      const rows = []
      const visit = (session, depth) => {
        rows.push({ session, depth })
        for (const child of session.children ?? []) visit(child, depth + 1)
      }
      for (const node of nodes ?? []) visit(node, 0)
      return rows
    }

    /* ---------------------------------------------------------------------
     * Sidebar right-click deletion.
     *
     * The context menu lives outside the settings page, so its confirmation
     * dialog is owned by the frame-wide `shell.overlay` slot and reads a
     * module-level dialog store. `promptSessionDelete` loads a fresh inventory
     * before asking, then `runSessionDelete` posts to the same host route the
     * settings page uses and relies on the host's `api-session/removed` event
     * to make the sidebar row disappear.
     * ------------------------------------------------------------------- */
    let sessionDeleteDialog = null
    const sessionDeleteListeners = new Set()

    function setSessionDeleteDialog(next) {
      sessionDeleteDialog = next
      for (const listener of [...sessionDeleteListeners]) listener()
    }

    /** Confirmations are never open without a target, so a new prompt replaces the old one. */
    function closeSessionDeleteDialog() {
      if (sessionDeleteDialog?.busy === true) return
      setSessionDeleteDialog(null)
    }

    /** Conversations deleted together with one conversation: itself plus every sub-agent below it (forks stay). */
    function sessionLineageTargets(session) {
      const targets = [session]
      const visit = (node) => {
        for (const child of node.children ?? []) {
          if (child.subagent !== true) continue
          targets.push(child)
          visit(child)
        }
      }
      visit(session)
      return targets
    }

    /** Display name matching the settings page: title, empty marker, or untitled. */
    function sessionTitleOf(session) {
      if (typeof session.title === 'string' && session.title !== '') return session.title
      if (session.empty === true) return t('emptySession')
      return t('untitled')
    }

    /** Right-click `Delete conversation` entry: read fresh inventory, then show the confirmation overlay. */
    async function promptSessionDelete(target) {
      try {
        const inventory = await request('/inventory', { method: 'GET' })
        const sessions = []
        for (const workspace of inventory.workspaces ?? []) {
          for (const row of flattenSessions(workspace.sessions ?? [])) sessions.push(row.session)
        }
        for (const row of flattenSessions(inventory.orphans ?? [])) sessions.push(row.session)
        const session = sessions.find((item) => item.id === target.sessionId)
        if (session === undefined) {
          setSessionDeleteDialog({ stage: 'error', busy: false, error: t('deleteLookupFailed') })
          return
        }
        const targets = sessionLineageTargets(session)
        setSessionDeleteDialog({
          stage: 'confirm',
          sessionId: session.id,
          title: sessionTitleOf(session),
          sessionIds: [session.id],
          bytes: targets.reduce((sum, item) => sum + (item.bytes ?? 0), 0),
          count: targets.length,
          subagents: targets.length - 1,
          live: targets.some((item) => item.live === true),
          busy: false,
          result: null,
          error: null,
        })
      } catch (failure) {
        setSessionDeleteDialog({
          stage: 'error',
          busy: false,
          error: failure instanceof Error ? failure.message : String(failure),
        })
      }
    }

    /** Run the shared delete route; live targets follow the same force rules as the settings page. */
    async function runSessionDelete(dialog, force) {
      setSessionDeleteDialog({ ...dialog, busy: true, error: null })
      try {
        const response = await request('/delete-sessions', {
          method: 'POST',
          body: JSON.stringify({ sessionIds: dialog.sessionIds, force: force === true || dialog.live === true }),
        })
        const needsForce = response.failures?.some((failure) => failure.needsForce === true) === true
        setSessionDeleteDialog({ ...dialog, busy: false, stage: needsForce ? 'force' : 'done', result: response })
      } catch (failure) {
        setSessionDeleteDialog({
          ...dialog,
          busy: false,
          stage: 'error',
          error: failure instanceof Error ? failure.message : String(failure),
        })
      }
    }

    /** Frame-wide confirmation dialog for the right-click delete action. */
    function SessionDeleteOverlay() {
      const [, setVersion] = React.useState(0)
      React.useEffect(() => {
        const listener = () => setVersion((value) => value + 1)
        sessionDeleteListeners.add(listener)
        return () => {
          sessionDeleteListeners.delete(listener)
        }
      }, [])

      const dialog = sessionDeleteDialog
      if (dialog === null) return null
      const failureList = (dialog.result?.failures ?? []).filter((failure) => failure.needsForce === true)

      let content
      if (dialog.stage === 'confirm') {
        const lines = [
          dialog.title,
          t('confirmSessions', dialog.count),
          t('confirmBytes', formatBytes(dialog.bytes)),
        ]
        content = h(
          'div',
          { className: 'wscl-dialog', role: 'dialog', 'aria-modal': 'true' },
          h('h3', { className: 'wscl-dialog-title' }, t('confirmTitle')),
          h('p', { className: 'wscl-dialog-body' }, t('confirmBody')),
          h('ul', { className: 'wscl-dialog-list' }, ...lines.map((line, index) => h('li', { key: index }, line))),
          dialog.subagents > 0 ? h('p', { className: 'wscl-notice' }, t('confirmSubagentsNote', dialog.subagents)) : null,
          dialog.live ? h('p', { className: 'wscl-notice' }, t('confirmLive')) : null,
          h('p', { className: 'wscl-hint' }, t('sharedAttachmentsNote')),
          h(
            'div',
            { className: 'wscl-dialog-actions' },
            h('button', { type: 'button', className: 'wscl-button', disabled: dialog.busy, onClick: closeSessionDeleteDialog }, t('cancel')),
            h(
              'button',
              {
                type: 'button',
                className: 'wscl-button wscl-button-danger-solid',
                disabled: dialog.busy,
                onClick: () => void runSessionDelete(dialog, false),
              },
              dialog.busy ? t('deleting') : t('confirm'),
            ),
          ),
        )
      } else if (dialog.stage === 'force') {
        content = h(
          'div',
          { className: 'wscl-dialog', role: 'dialog', 'aria-modal': 'true' },
          h('h3', { className: 'wscl-dialog-title' }, t('forceTitle')),
          h('p', { className: 'wscl-dialog-body' }, t('forceBody')),
          h(
            'ul',
            { className: 'wscl-dialog-list' },
            ...failureList.map((failure, index) => h('li', { key: index }, `${failure.title ?? failure.id}：${failure.error}`)),
          ),
          h(
            'div',
            { className: 'wscl-dialog-actions' },
            h('button', { type: 'button', className: 'wscl-button', disabled: dialog.busy, onClick: closeSessionDeleteDialog }, t('cancel')),
            h(
              'button',
              {
                type: 'button',
                className: 'wscl-button wscl-button-danger-solid',
                disabled: dialog.busy,
                onClick: () => void runSessionDelete(dialog, true),
              },
              dialog.busy ? t('deleting') : t('force'),
            ),
          ),
        )
      } else if (dialog.stage === 'done') {
        const result = dialog.result ?? {}
        content = h(
          'div',
          { className: 'wscl-dialog', role: 'dialog', 'aria-modal': 'true' },
          h('h3', { className: 'wscl-dialog-title' }, t('resultTitle')),
          h(
            'p',
            { className: 'wscl-dialog-body' },
            t('resultOk', result.totals?.sessions ?? 0, 0, formatBytes(result.totals?.bytes ?? 0)),
          ),
          (result.failures ?? []).length > 0
            ? h(
                'div',
                null,
                h('p', { className: 'wscl-hint' }, t('resultFailures')),
                h(
                  'ul',
                  { className: 'wscl-dialog-list' },
                  ...(result.failures ?? []).map((failure, index) =>
                    h('li', { key: index }, `${failure.title ?? failure.id}：${failure.error ?? (failure.errors ?? []).join('; ')}`),
                  ),
                ),
              )
            : null,
          h(
            'div',
            { className: 'wscl-dialog-actions' },
            h('button', { type: 'button', className: 'wscl-button', onClick: closeSessionDeleteDialog }, t('close')),
          ),
        )
      } else {
        content = h(
          'div',
          { className: 'wscl-dialog', role: 'dialog', 'aria-modal': 'true' },
          h('h3', { className: 'wscl-dialog-title' }, t('deleteFailedTitle')),
          h('p', { className: 'wscl-dialog-body' }, dialog.error ?? ''),
          h(
            'div',
            { className: 'wscl-dialog-actions' },
            h('button', { type: 'button', className: 'wscl-button', onClick: closeSessionDeleteDialog }, t('close')),
          ),
        )
      }
      return h('div', { className: 'wscl-overlay' }, content)
    }

    /** Fetch one API endpoint, surfacing Host errors as thrown values. */
    async function request(pathname, init) {
      const response = await fetch(`${API}${pathname}`, {
        credentials: 'same-origin',
        headers: init?.body === undefined ? undefined : { 'content-type': 'application/json' },
        ...init,
      })
      let payload = null
      try {
        payload = await response.json()
      } catch {
        payload = null
      }
      if (!response.ok || payload === null || payload.ok !== true) {
        if (payload !== null && (payload.deleted !== undefined || payload.failures !== undefined)) return payload
        throw new Error(payload?.error ?? `HTTP ${response.status}`)
      }
      return payload
    }

    /** Checkbox with an indeterminate state. */
    function Checkbox({ checked, indeterminate, disabled, onChange, label, title }) {
      return h('input', {
        type: 'checkbox',
        className: 'wscl-check',
        checked,
        disabled,
        title,
        'aria-label': label,
        ref: (node) => {
          if (node !== null) node.indeterminate = indeterminate === true && checked !== true
        },
        onChange: (event) => onChange(event.target.checked),
      })
    }

    /** Badge row. */
    function Badges({ items }) {
      if (items.length === 0) return null
      return h(
        'div',
        { className: 'wscl-badges' },
        ...items.map((item, index) => h('span', { key: `${item.text}-${index}`, className: `wscl-badge ${item.className ?? ''}` }, item.text)),
      )
    }

    /**
     * Start scrolling a conversation title only when it really overflows.
     * The distance is measured from the rendered DOM so the animation stops
     * at the end of the text instead of using a guessed percentage.
     */
    function startTitleMarquee(event) {
      const host = event.currentTarget
      const inner = host.querySelector('.wscl-marquee-text')
      if (inner === null || host.clientWidth === undefined) return
      const distance = Math.max(0, Number(inner.scrollWidth) - Number(host.clientWidth))
      if (!(distance > 1)) return
      host.style.setProperty('--wscl-marquee-distance', `${distance}px`)
      host.style.setProperty('--wscl-marquee-duration', `${Math.max(1.8, Math.min(6.5, 1.2 + distance / 48)).toFixed(2)}s`)
      host.classList.add('wscl-marquee-active')
    }

    function stopTitleMarquee(event) {
      const host = event.currentTarget
      host.classList.remove('wscl-marquee-active')
      host.style.removeProperty('--wscl-marquee-distance')
      host.style.removeProperty('--wscl-marquee-duration')
    }

    /** The settings page. */
    function WorkspaceCleanerPage() {
      const [inventory, setInventory] = React.useState(null)
      const [loading, setLoading] = React.useState(true)
      const [error, setError] = React.useState(null)
      const [selectedSessions, setSelectedSessions] = React.useState(() => new Set())
      const [selectedWorkspaces, setSelectedWorkspaces] = React.useState(() => new Set())
      const [dialog, setDialog] = React.useState(null)
      const [busy, setBusy] = React.useState(false)
      const [result, setResult] = React.useState(null)
      const [forcePending, setForcePending] = React.useState(null)
      const [query, setQuery] = React.useState('')
      const [filters, setFilters] = React.useState(() => new Set())
      /** Workspaces order independently from their conversations. */
      const [workspaceSortKey, setWorkspaceSortKey] = React.useState('default')
      const [sessionSortKey, setSessionSortKey] = React.useState('default')
      /** Conversations whose children are expanded; empty means every tree is folded. */
      const [expanded, setExpanded] = React.useState(() => new Set())
      /** Workspaces whose conversation list is folded away; empty means all are open. */
      const [collapsedWorkspaces, setCollapsedWorkspaces] = React.useState(() => new Set())

      const load = React.useCallback(async () => {
        setLoading(true)
        setError(null)
        try {
          const payload = await request('/inventory', { method: 'GET' })
          setInventory(payload)
          setSelectedSessions(new Set())
          setSelectedWorkspaces(new Set())
        } catch (failure) {
          setError(failure instanceof Error ? failure.message : String(failure))
        } finally {
          setLoading(false)
        }
      }, [])

      React.useEffect(() => {
        void load()
      }, [load])

      const workspaces = inventory?.workspaces ?? []
      const orphans = inventory?.orphans ?? []

      const sessionIndex = React.useMemo(() => {
        const index = new Map()
        const add = (nodes) => {
          for (const row of flattenSessions(nodes ?? [])) index.set(row.session.id, row.session)
        }
        for (const workspace of workspaces) add(workspace.sessions ?? [])
        add(orphans)
        return index
      }, [workspaces, orphans])

      /** conversation id → id of the workspace registration that owns it. */
      const sessionWorkspace = React.useMemo(() => {
        const index = new Map()
        for (const workspace of workspaces) {
          for (const row of flattenSessions(workspace.sessions ?? [])) index.set(row.session.id, workspace.id)
        }
        return index
      }, [workspaces])

      /** conversation id → id of the conversation that spawned it. */
      const sessionParent = React.useMemo(() => {
        const index = new Map()
        const add = (nodes) => {
          for (const node of nodes ?? []) {
            for (const child of node.children ?? []) index.set(child.id, node.id)
            add(node.children ?? [])
          }
        }
        for (const workspace of workspaces) add(workspace.sessions ?? [])
        add(orphans)
        return index
      }, [workspaces, orphans])

      /**
       * The conversations deleted together with one conversation: itself plus
       * every sub-agent it spawned. A fork is never included — it is an
       * independent conversation that merely nests under its source here.
       */
      const sessionSubtree = (session) => {
        const rows = [session]
        const visit = (node) => {
          for (const child of node.children ?? []) {
            if (child.subagent !== true) continue
            rows.push(child)
            visit(child)
          }
        }
        visit(session)
        return rows
      }

      /**
       * Display name of one conversation: the folded auto-summary title, the
       * first-prompt fallback the Host derived, or an explicit empty marker.
       */
      const sessionLabel = (session) => {
        if (typeof session.title === 'string' && session.title !== '') return session.title
        if (session.empty === true) return t('emptySession')
        return t('untitled')
      }

      const FILTERS = [
        { key: 'empty', labelKey: 'filterEmpty' },
        { key: 'subagent', labelKey: 'filterSubagent' },
        { key: 'archived', labelKey: 'filterArchived' },
        { key: 'live', labelKey: 'filterLive' },
      ]
      const normalizedQuery = query.trim().toLowerCase()
      const activeFilters = normalizedQuery !== '' || filters.size > 0
      const matchesText = (value) => normalizedQuery === '' || String(value ?? '').toLowerCase().includes(normalizedQuery)
      const sessionMatches = (session) => {
        if (!matchesText(sessionLabel(session)) && !matchesText(session.id)) return false
        if (filters.size === 0) return true
        if (filters.has('empty') && session.empty !== true) return false
        if (filters.has('subagent') && session.subagent !== true) return false
        if (filters.has('archived') && session.archived !== true) return false
        if (filters.has('live') && session.live !== true) return false
        return true
      }
      /**
       * A workspace title hit reveals every conversation inside it, but only for
       * text queries: filter chips narrow conversations, they never reveal a
       * whole workspace just because its name exists.
       */
      const workspacePaths = (workspace) =>
        Array.isArray(workspace.paths) && workspace.paths.length > 0 ? workspace.paths : workspace.path ? [workspace.path] : []
      const workspaceMatches = (workspace) =>
        normalizedQuery !== '' &&
        (matchesText(workspace.title) || workspacePaths(workspace).some((path) => matchesText(path)) || matchesText(workspace.id))

      /**
       * Ids kept visible by the search bar and the filter chips. Ancestors of a
       * hit stay visible so a matching sub-agent still keeps its indent, which
       * is why the set is larger than the match count.
       */
      const visibleSessions = React.useMemo(() => {
        if (!activeFilters) return null
        const visible = new Set()
        const visit = (node) => {
          let keep = sessionMatches(node)
          for (const child of node.children ?? []) if (visit(child)) keep = true
          if (keep) visible.add(node.id)
          return keep
        }
        for (const workspace of workspaces) {
          if (workspaceMatches(workspace)) {
            for (const row of flattenSessions(workspace.sessions ?? [])) visible.add(row.session.id)
            continue
          }
          for (const node of workspace.sessions ?? []) visit(node)
        }
        for (const node of orphans) visit(node)
        return visible
      }, [activeFilters, query, filters, workspaces, orphans])

      /** Conversations that match on their own (ancestors excluded). */
      const matchedCount = React.useMemo(() => {
        if (!activeFilters) return null
        let count = 0
        const visit = (nodes) => {
          for (const node of nodes ?? []) {
            if (sessionMatches(node)) count += 1
            visit(node.children ?? [])
          }
        }
        for (const workspace of workspaces) {
          if (workspaceMatches(workspace)) {
            count += flattenSessions(workspace.sessions ?? []).length
            continue
          }
          visit(workspace.sessions ?? [])
        }
        visit(orphans)
        return count
      }, [activeFilters, query, filters, workspaces, orphans])

      const timeOf = (node) =>
        typeof node.updatedAt === 'number' ? node.updatedAt : typeof node.createdAt === 'number' ? node.createdAt : 0
      /**
       * Two independent levels: `workspaceSortKey` orders the workspaces,
       * `sessionSortKey` orders the conversations (and their children) inside
       * every workspace. Both default to the Host order.
       */
      const compareSessions = (left, right) => {
        if (sessionSortKey === 'size') return (right.bytes ?? 0) - (left.bytes ?? 0)
        if (sessionSortKey === 'name') return sessionLabel(left).localeCompare(sessionLabel(right), 'zh-Hans-CN')
        if (sessionSortKey === 'recent') return timeOf(right) - timeOf(left)
        return 0
      }
      const sortSessions = (nodes) => {
        if (sessionSortKey === 'default') return nodes ?? []
        return [...(nodes ?? [])]
          .sort(compareSessions)
          .map((node) => ({ ...node, children: sortSessions(node.children ?? []) }))
      }
      const compareWorkspaces = (left, right) => {
        if (workspaceSortKey === 'size') return (right.bytes ?? 0) - (left.bytes ?? 0)
        if (workspaceSortKey === 'name')
          return String(left.title ?? left.path ?? left.id).localeCompare(String(right.title ?? right.path ?? right.id), 'zh-Hans-CN')
        if (workspaceSortKey === 'recent') return (right.updatedAt ?? 0) - (left.updatedAt ?? 0)
        return 0
      }
      const sortWorkspaces = (list) => (workspaceSortKey === 'default' ? list : [...list].sort(compareWorkspaces))
      const orderedWorkspaces = sortWorkspaces(workspaces)
      const filterTree = (nodes) => {
        if (visibleSessions === null) return nodes
        const out = []
        for (const node of nodes ?? []) {
          if (!visibleSessions.has(node.id)) continue
          out.push({ ...node, children: filterTree(node.children ?? []) })
        }
        return out
      }

      const toggleFilter = (key) => {
        setFilters((previous) => {
          const next = new Set(previous)
          if (next.has(key)) next.delete(key)
          else next.add(key)
          return next
        })
      }
      const toggleExpanded = (id) => {
        setExpanded((previous) => {
          const next = new Set(previous)
          if (next.has(id)) next.delete(id)
          else next.add(id)
          return next
        })
      }
      /** Fold or unfold every conversation row of one workspace. */
      const toggleWorkspaceCollapsed = (id) => {
        setCollapsedWorkspaces((previous) => {
          const next = new Set(previous)
          if (next.has(id)) next.delete(id)
          else next.add(id)
          return next
        })
      }
      const isCollapsed = (session) => (session.children ?? []).length > 0 && !expanded.has(session.id)
      /** A row is hidden when any ancestor is folded; searching ignores folding. */
      const hiddenByCollapse = (session) => {
        if (activeFilters) return false
        let parent = sessionParent.get(session.id)
        while (parent !== undefined) {
          if (!expanded.has(parent)) return true
          parent = sessionParent.get(parent)
        }
        return false
      }

      const sessionsOfWorkspace = (workspace) => flattenSessions(workspace.sessions ?? []).map((row) => row.session)
      /** Ids deleted together with one conversation: itself and its sub-agents only. */
      const idsOfSession = (session) => sessionSubtree(session).map((node) => node.id)

      /** Check or uncheck one conversation together with every sub-agent under it. */
      const toggleSession = (session, checked) => {
        const ids = idsOfSession(session)
        setSelectedSessions((previous) => {
          const next = new Set(previous)
          for (const id of ids) {
            if (checked) next.add(id)
            else next.delete(id)
          }
          return next
        })
        // Checking a single conversation means "this conversation only", so the
        // workspace that owns it must stop being checked as a whole.
        if (checked) {
          setSelectedWorkspaces((previous) => {
            const next = new Set(previous)
            for (const id of ids) {
              const workspaceId = sessionWorkspace.get(id)
              if (workspaceId !== undefined) next.delete(workspaceId)
            }
            return next
          })
        }
      }

      /** A checked workspace is deleted as a whole, so its conversations are covered. */
      const toggleWorkspace = (workspace, checked) => {
        const ids = sessionsOfWorkspace(workspace).map((session) => session.id)
        setSelectedSessions((previous) => {
          const next = new Set(previous)
          for (const id of ids) next.delete(id)
          return next
        })
        setSelectedWorkspaces((previous) => {
          const next = new Set(previous)
          if (checked) next.add(workspace.id)
          else next.delete(workspace.id)
          return next
        })
      }

      const toggleAllOrphans = (checked) => {
        const ids = flattenSessions(orphans).map((row) => row.session.id)
        setSelectedSessions((previous) => {
          const next = new Set(previous)
          for (const id of ids) {
            if (checked) next.add(id)
            else next.delete(id)
          }
          return next
        })
      }

      /** The sub-agents of one conversation, in display order (never itself). */
      const rowSubagents = (session) => sessionSubtree(session).filter((node) => node !== session)

      /**
       * Batch-check the sub-agents of one conversation. The conversation itself
       * is unchecked: deleting it would delete its sub-agents anyway, and
       * submitting both would delete the same conversation twice. A workspace
       * checked as a whole is unchecked too, since its checkbox would otherwise
       * cover these sub-agents. While the conversation itself is checked, its
       * sub-agents cannot be cleared: they would still be deleted with it.
       */
      const toggleRowSubagents = (session) => {
        const targets = rowSubagents(session)
        if (targets.length === 0) return
        const allChecked = targets.every((node) => selectedSessions.has(node.id))
        if (allChecked && selectedSessions.has(session.id)) return
        const checked = !allChecked
        setSelectedSessions((previous) => {
          const next = new Set(previous)
          for (const node of targets) {
            if (checked) next.add(node.id)
            else next.delete(node.id)
          }
          if (checked) {
            next.delete(session.id)
            let parent = sessionParent.get(session.id)
            while (parent !== undefined) {
              next.delete(parent)
              parent = sessionParent.get(parent)
            }
          }
          return next
        })
        if (checked) {
          setSelectedWorkspaces((previous) => {
            const next = new Set(previous)
            for (const node of [session, ...targets]) {
              const workspaceId = sessionWorkspace.get(node.id)
              if (workspaceId !== undefined) next.delete(workspaceId)
            }
            return next
          })
        }
      }

      const selectedWorkspaceList = React.useMemo(
        () => workspaces.filter((workspace) => selectedWorkspaces.has(workspace.id)),
        [workspaces, selectedWorkspaces],
      )
      /** Conversations checked on their own: a checked workspace already covers its own. */
      const selectedSessionList = React.useMemo(
        () => [...selectedSessions].filter((id) => !selectedWorkspaces.has(sessionWorkspace.get(id) ?? '')),
        [selectedSessions, selectedWorkspaces, sessionWorkspace],
      )
      const selectedBytes = React.useMemo(() => {
        let bytes = 0
        for (const workspace of selectedWorkspaceList) bytes += workspace.bytes ?? 0
        for (const id of selectedSessionList) bytes += sessionIndex.get(id)?.bytes ?? 0
        return bytes
      }, [selectedWorkspaceList, selectedSessionList, sessionIndex])

      const liveSelected = React.useMemo(
        () =>
          selectedSessionList.some((id) => sessionIndex.get(id)?.live === true) ||
          selectedWorkspaceList.some((workspace) => flattenSessions(workspace.sessions ?? []).some((row) => row.session.live === true)),
        [selectedSessionList, selectedWorkspaceList, sessionIndex],
      )
      const defaultSelected = React.useMemo(
        () => selectedWorkspaceList.some((workspace) => workspace.isDefault === true),
        [selectedWorkspaceList],
      )
      const selectionCount = selectedWorkspaceList.length + selectedSessionList.length

      const runDelete = async (payload, force) => {
        setBusy(true)
        setError(null)
        try {
          const response = await request('/delete', {
            method: 'POST',
            body: JSON.stringify({ workspaceIds: payload.workspaceIds, sessionIds: payload.sessionIds, force }),
          })
          setResult(response)
          setForcePending(response.failures?.some((failure) => failure.needsForce === true) ? { payload } : null)
          await load()
        } catch (failure) {
          setError(failure instanceof Error ? failure.message : String(failure))
        } finally {
          setBusy(false)
          setDialog(null)
        }
      }

      const requestDelete = () => {
        if (selectionCount === 0) {
          setError(t('nothingSelected'))
          return
        }
        setForcePending(null)
        setResult(null)
        setDialog({
          workspaceIds: selectedWorkspaceList.map((workspace) => workspace.id),
          sessionIds: [...selectedSessionList],
          workspaceCount: selectedWorkspaceList.length,
          sessionCount: selectedSessionList.length,
          bytes: selectedBytes,
          live: liveSelected,
          isDefault: defaultSelected,
        })
      }

      const header = h(
        'div',
        { className: 'wscl-head' },
        h('h2', { className: 'wscl-title' }, t('title')),
        h('p', { className: 'wscl-subtitle' }, t('subtitle')),
        h(
          'div',
          { className: 'wscl-meta' },
          h('span', null, `${inventory?.totals?.workspaces ?? 0} ${t('totalWorkspaces')}`),
          h('span', null, `${inventory?.totals?.sessions ?? 0} ${t('totalSessions')}`),
          h('span', null, `${t('totalSize')} ${formatBytes(inventory?.totals?.bytes ?? 0)}`),
          inventory?.home !== undefined ? h('span', null, `${t('home')}: ${inventory.home}`) : null,
        ),
      )

      const toolbar = h(
        'div',
        { className: 'wscl-toolbar' },
        h('span', { className: 'wscl-selected' }, t('selectedSummary', selectedWorkspaceList.length, selectedSessionList.length)),
        h('span', { className: 'wscl-toolbar-spacer' }),
        h('button', { type: 'button', className: 'wscl-button', disabled: loading || busy, onClick: () => void load() }, t('refresh')),
        h(
          'button',
          {
            type: 'button',
            className: 'wscl-button wscl-button-danger-solid',
            disabled: loading || busy || selectionCount === 0,
            onClick: () => requestDelete(),
          },
          t('deleteSelected'),
        ),
      )

      const sortOptions = [
        h('option', { value: 'default', key: 'default' }, t('sortDefault')),
        h('option', { value: 'recent', key: 'recent' }, t('sortRecent')),
        h('option', { value: 'size', key: 'size' }, t('sortSize')),
        h('option', { value: 'name', key: 'name' }, t('sortName')),
      ]

      const filtersBar = h(
        'div',
        { className: 'wscl-filters' },
        h('input', {
          className: 'wscl-search',
          type: 'search',
          value: query,
          placeholder: t('searchPlaceholder'),
          'aria-label': t('searchPlaceholder'),
          onChange: (event) => setQuery(event.target.value),
        }),
        h(
          'div',
          { className: 'wscl-chips' },
          ...FILTERS.map((filter) =>
            h(
              'button',
              {
                type: 'button',
                key: filter.key,
                className: 'wscl-chip',
                'aria-pressed': filters.has(filter.key),
                onClick: () => toggleFilter(filter.key),
              },
              t(filter.labelKey),
            ),
          ),
        ),
        h(
          'label',
          { className: 'wscl-sort' },
          h('span', { className: 'wscl-sort-label' }, t('sortWorkspacesLabel')),
          h(
            'select',
            {
              className: 'wscl-select',
              value: workspaceSortKey,
              onChange: (event) => setWorkspaceSortKey(event.target.value),
            },
            ...sortOptions,
          ),
        ),
        h(
          'label',
          { className: 'wscl-sort' },
          h('span', { className: 'wscl-sort-label' }, t('sortSessionsLabel')),
          h(
            'select',
            {
              className: 'wscl-select',
              value: sessionSortKey,
              onChange: (event) => setSessionSortKey(event.target.value),
            },
            ...sortOptions,
          ),
        ),
        activeFilters ? h('span', { className: 'wscl-filter-summary' }, t('filterSummary', matchedCount ?? 0)) : null,
        activeFilters
          ? h(
              'button',
              {
                type: 'button',
                className: 'wscl-mini',
                onClick: () => {
                  setQuery('')
                  setFilters(new Set())
                },
              },
              t('clearFilters'),
            )
          : null,
      )

      const subtreeChecked = (session) => {
        const nodes = sessionSubtree(session)
        return nodes.length > 0 && nodes.every((node) => selectedSessions.has(node.id))
      }
      const subtreePartial = (session) => {
        const nodes = sessionSubtree(session)
        const count = nodes.filter((node) => selectedSessions.has(node.id)).length
        return count > 0 && count < nodes.length
      }

      // The exact folder glyphs the DSH sidebar uses (folder-open / folder-close).
      const DSH_FOLDER_OPEN = '<svg viewBox="0 0 16 16" fill="none" stroke-width="1.2"><path d="M2.55912 7.93683C2.67584 7.49906 3.0723 7.19446 3.52536 7.19446H13.6491C14.3061 7.19446 14.7846 7.81725 14.6153 8.45209L13.4411 12.856C13.3244 13.2938 12.9279 13.5984 12.4748 13.5984H2.35113C1.69411 13.5984 1.21562 12.9756 1.38489 12.3407L2.55912 7.93683Z" fill="currentColor" opacity="0.16"></path><path d="M13.6491 6.69446C14.6346 6.69453 15.3522 7.62895 15.0983 8.58118L13.9245 12.9845C13.7494 13.6412 13.1539 14.0988 12.4743 14.0988H2.35126C1.36574 14.0988 0.648153 13.1643 0.902044 12.212L2.07587 7.80774C2.25102 7.15128 2.84567 6.69455 3.52509 6.69446H13.6491ZM3.52509 7.69446C3.29865 7.69455 3.10004 7.84674 3.04169 8.06555L1.86786 12.4698C1.78345 12.7872 2.02285 13.0988 2.35126 13.0988H12.4743C12.7007 13.0988 12.8992 12.9463 12.9577 12.7277L14.1325 8.32336C14.2171 8.00598 13.9776 7.69453 13.6491 7.69446H3.52509Z" fill="currentColor"></path><path d="M4.7666 1.90137C5.13227 1.90144 5.48571 2.03525 5.75977 2.27734L7.27246 3.61328C7.36379 3.69382 7.48174 3.73828 7.60352 3.73828H12.3994C13.2276 3.73841 13.8993 4.41005 13.8994 5.23828V6.7168C13.8183 6.70327 13.735 6.69436 13.6494 6.69434H12.8994V5.23828C12.8993 4.96233 12.6754 4.73841 12.3994 4.73828H7.60352C7.23781 4.73828 6.88446 4.60438 6.61035 4.3623L5.09766 3.02637C5.00636 2.94576 4.88838 2.90144 4.7666 2.90137H2.0498C1.77366 2.90137 1.5498 3.12523 1.5498 3.40137V9.78223L0.902344 12.2119C0.648452 13.1642 1.36604 14.0986 2.35156 14.0986H2.0498C1.2214 14.0986 0.549838 13.427 0.549805 12.5986V3.40137C0.549805 2.57294 1.22138 1.90137 2.0498 1.90137H4.7666Z" fill="currentColor"></path></svg>'
      const DSH_FOLDER_CLOSE = '<svg viewBox="0 0 16 16" fill="none" stroke-width="1.2"><path d="M1.50439 3.11059C1.50439 2.55831 1.95211 2.1106 2.50439 2.1106H5.43389C5.67773 2.1106 5.91318 2.19969 6.09593 2.36113L7.71649 3.79265C7.89924 3.95409 8.1347 4.04319 8.3785 4.04319H13.4958C14.0481 4.04319 14.4958 4.4909 14.4958 5.04319V12.8894C14.4958 13.4417 14.0481 13.8894 13.4958 13.8894H2.50439C1.95211 13.8894 1.50439 13.4417 1.50439 12.8894V4.04319V3.11059Z" stroke="currentColor"></path><path d="M3.63501 7.66614H12.3647" stroke="currentColor"></path></svg>'
      const folderIcon = (open) => h('span', {
        className: open ? 'wscl-folder wscl-folder-open' : 'wscl-folder',
        'aria-hidden': 'true',
        dangerouslySetInnerHTML: { __html: open ? DSH_FOLDER_OPEN : DSH_FOLDER_CLOSE },
      })

      const renderSessionRow = (session, depth, key) => {
        const covered = selectedWorkspaces.has(sessionWorkspace.get(session.id) ?? '')
        const subagents = rowSubagents(session)
        const subagentsChecked = subagents.length > 0 && subagents.every((node) => selectedSessions.has(node.id))
        const subagentsLocked = subagentsChecked && selectedSessions.has(session.id)
        const childCount = (session.children ?? []).length
        const toggleLabel = isCollapsed(session) ? t('expandChildren', childCount) : t('collapseChildren', childCount)
        return h(
          'div',
          { className: 'wscl-session', key, style: { paddingLeft: '10px' } },
          h(
            'span',
            { className: 'wscl-session-lead', style: { width: `${22 + depth * 18}px` } },
            childCount > 0
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'wscl-icon-button',
                    title: toggleLabel,
                    'aria-label': toggleLabel,
                    'aria-expanded': isCollapsed(session) ? 'false' : 'true',
                    onClick: () => toggleExpanded(session.id),
                  },
                  h('span', { className: isCollapsed(session) ? 'wscl-chevron' : 'wscl-chevron wscl-chevron-open' }, '›'),
                )
              : null,
          ),
          h(Checkbox, {
            checked: covered || subtreeChecked(session),
            indeterminate: !covered && subtreePartial(session),
            disabled: covered,
            title: covered ? t('coveredByWorkspace') : undefined,
            label: sessionLabel(session),
            onChange: (checked) => toggleSession(session, checked),
          }),
          h(
            'div',
            { className: 'wscl-session-main' },
            h(
              'div',
              { className: 'wscl-session-title wscl-marquee', onMouseEnter: startTitleMarquee, onMouseLeave: stopTitleMarquee },
              h('span', { className: 'wscl-marquee-text' }, sessionLabel(session)),
            ),
            h('div', { className: 'wscl-session-sub', title: session.id }, session.id),
          ),
          subagents.length > 0
            ? h(
                'button',
                {
                  type: 'button',
                  className: 'wscl-mini',
                  title: subagentsLocked ? t('rowSubagentsLockedHint') : t('rowSubagentsHint'),
                  'aria-pressed': subagentsChecked,
                  disabled: loading || busy || subagentsLocked,
                  onClick: () => toggleRowSubagents(session),
                },
                subagentsChecked
                  ? t('unselectRowSubagents', subagents.length)
                  : t('selectRowSubagents', subagents.length),
              )
            : null,
          h(
            'div',
            { className: 'wscl-session-meta' },
            h(Badges, {
              items: [
                ...(session.subagent === true ? [{ text: t('subagentBadge') }] : []),
                ...(session.fork === true ? [{ text: t('forkBadge') }] : []),
                ...(session.titleFromPrompt === true ? [{ text: t('promptTitleBadge') }] : []),
                ...(session.empty === true ? [{ text: t('emptySessionBadge') }] : []),
                ...(session.live === true ? [{ text: t('liveBadge'), className: 'wscl-badge-live' }] : []),
                ...(session.archived === true ? [{ text: t('archivedBadge') }] : []),
                ...(session.pinned === true ? [{ text: t('pinnedBadge') }] : []),
                ...(session.exists === false ? [{ text: t('noFileBadge'), className: 'wscl-badge-missing' }] : []),
              ],
            }),
            h('span', { className: 'wscl-session-size' }, formatBytes(session.bytes ?? 0)),
          ),
        )
      }

      const workspaceCards = orderedWorkspaces.map((workspace) => {
        const allRows = flattenSessions(workspace.sessions ?? [])
        // Search always reveals folded rows, otherwise a hit would stay hidden.
        const folded = !activeFilters && collapsedWorkspaces.has(workspace.id)
        const rows = flattenSessions(filterTree(sortSessions(workspace.sessions ?? []))).filter((row) => !hiddenByCollapse(row.session))
        if (activeFilters && !workspaceMatches(workspace) && rows.length === 0) return null
        const selectedInWorkspace = allRows.filter((row) => selectedSessions.has(row.session.id))
        const workspaceSelected = selectedWorkspaces.has(workspace.id)
        // A workspace with one top-level conversation is not checked by selecting
        // that conversation: deleting the conversation leaves the workspace as an
        // empty workspace, so only the workspace checkbox itself can select it.
        // This also covers a single conversation with sub-agents, where checking
        // the root checks every row of its subtree.
        const singleConversation = (workspace.sessions ?? []).length === 1
        const allSelected = !singleConversation && allRows.length > 0 && selectedInWorkspace.length === allRows.length
        const checkboxChecked = workspaceSelected || allSelected
        const partiallySelected = !checkboxChecked && !singleConversation && selectedInWorkspace.length > 0
        const subagentCount = allRows.filter((row) => row.session.subagent === true).length
        const forkCount = allRows.filter((row) => row.session.fork === true).length
        const missingPaths = new Set(Array.isArray(workspace.missingPaths) ? workspace.missingPaths : [])
        const folders =
          Array.isArray(workspace.folders) && workspace.folders.length > 0
            ? workspace.folders.map((folder) => ({ path: String(folder?.path ?? ''), exists: folder?.exists !== false }))
            : workspacePaths(workspace).map((path) => ({ path, exists: !missingPaths.has(path) }))
        const badges = []
        if (workspace.isDefault === true) badges.push({ text: t('defaultBadge'), className: 'wscl-badge-default' })
        if (workspace.missing === true) badges.push({ text: t('missingBadge'), className: 'wscl-badge-missing' })
        else if (missingPaths.size > 0) badges.push({ text: t('missingFolders'), className: 'wscl-badge-missing' })
        if (allRows.some((row) => row.session.live === true)) badges.push({ text: t('liveBadge'), className: 'wscl-badge-live' })
        badges.push({
          text: subagentCount > 0 ? t('sessionCountWithSubagents', allRows.length, subagentCount) : t('sessionCount', allRows.length),
        })
        if (forkCount > 0) badges.push({ text: t('forkCount', forkCount) })
        badges.push({ text: formatBytes(workspace.bytes ?? 0) })

        return h(
          'div',
          { className: 'wscl-card', key: workspace.id },
          h(
            'div',
            { className: 'wscl-card-head' },
            h(
              'button',
              {
                type: 'button',
                className: 'wscl-project-toggle',
                title: folded ? t('expandWorkspace') : t('collapseWorkspace'),
                'aria-label': folded ? t('expandWorkspace') : t('collapseWorkspace'),
                'aria-expanded': folded ? 'false' : 'true',
                onClick: () => toggleWorkspaceCollapsed(workspace.id),
              },
              folderIcon(!folded),
              h('span', { className: folded ? 'wscl-chevron' : 'wscl-chevron wscl-chevron-open' }, '›'),
            ),
            h(Checkbox, {
              checked: checkboxChecked,
              indeterminate: partiallySelected,
              label: workspace.title,
              onChange: (checked) => toggleWorkspace(workspace, checked),
            }),
            h(
              'div',
              { className: 'wscl-card-main' },
              h('div', { className: 'wscl-card-title' }, workspace.title || workspace.path || workspace.id),
              folders.length === 0
                ? h('div', { className: 'wscl-card-path' }, '')
                : h(
                    'div',
                    { className: 'wscl-card-paths' },
                    folders.map((folder) =>
                      h(
                        'div',
                        {
                          key: folder.path,
                          className: folder.exists ? 'wscl-card-path' : 'wscl-card-path wscl-path-missing',
                          title: folder.path,
                        },
                        `${folder.path}${folder.exists ? '' : t('missingFolderNote')}`,
                      ),
                    ),
                  ),
              h(Badges, { items: badges }),
            ),
          ),
          folded
            ? h('div', { className: 'wscl-sessions-empty' }, t('collapsedWorkspace', allRows.length))
            : rows.length === 0
              ? h('div', { className: 'wscl-sessions-empty' }, t('emptyWorkspaceHint'))
              : rows.map((row) => renderSessionRow(row.session, row.depth, `${workspace.id}:${row.session.id}`)),
        )
      })

      const allOrphanRows = flattenSessions(orphans)
      const orphanRows = flattenSessions(filterTree(sortSessions(orphans))).filter((row) => !hiddenByCollapse(row.session))
      const orphanCard =
        orphanRows.length === 0
          ? null
          : h(
              'div',
              { className: 'wscl-group' },
              h('h3', { className: 'wscl-title' }, t('orphans')),
              h(
                'div',
                { className: 'wscl-card' },
                h(
                  'div',
                  { className: 'wscl-card-head' },
                  h(Checkbox, {
                    checked: allOrphanRows.length > 0 && allOrphanRows.every((row) => selectedSessions.has(row.session.id)),
                    indeterminate: allOrphanRows.some((row) => selectedSessions.has(row.session.id)) && !allOrphanRows.every((row) => selectedSessions.has(row.session.id)),
                    label: t('orphans'),
                    onChange: (checked) => toggleAllOrphans(checked),
                  }),
                  h('div', { className: 'wscl-card-main' }, h('div', { className: 'wscl-card-title' }, t('orphans'))),
                ),
                orphanRows.map((row) => renderSessionRow(row.session, row.depth, `orphan:${row.session.id}`)),
              ),
            )

      const dialogs = []
      if (dialog !== null) {
        const lines = []
        if (dialog.workspaceCount > 0) lines.push(t('confirmWorkspaces', dialog.workspaceCount))
        if (dialog.sessionCount > 0) lines.push(t('confirmSessions', dialog.sessionCount))
        lines.push(t('confirmBytes', formatBytes(dialog.bytes)))
        dialogs.push(
          h(
            'div',
            { className: 'wscl-overlay', key: 'confirm' },
            h(
              'div',
              { className: 'wscl-dialog' },
              h('h3', { className: 'wscl-dialog-title' }, t('confirmTitle')),
              h('p', { className: 'wscl-dialog-body' }, t('confirmBody')),
              h('ul', { className: 'wscl-dialog-list' }, ...lines.map((line, index) => h('li', { key: index }, line))),
              dialog.live ? h('p', { className: 'wscl-notice' }, t('confirmLive')) : null,
              dialog.isDefault ? h('p', { className: 'wscl-notice' }, t('confirmDefault')) : null,
              h('p', { className: 'wscl-hint' }, t('sharedAttachmentsNote')),
              h(
                'div',
                { className: 'wscl-dialog-actions' },
                h('button', { type: 'button', className: 'wscl-button', disabled: busy, onClick: () => setDialog(null) }, t('cancel')),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'wscl-button wscl-button-danger-solid',
                    disabled: busy,
                    onClick: () => void runDelete(dialog, dialog.live || dialog.isDefault),
                  },
                  busy ? t('deleting') : t('confirm'),
                ),
              ),
            ),
          ),
        )
      }
      if (forcePending !== null) {
        dialogs.push(
          h(
            'div',
            { className: 'wscl-overlay', key: 'force' },
            h(
              'div',
              { className: 'wscl-dialog' },
              h('h3', { className: 'wscl-dialog-title' }, t('forceTitle')),
              h('p', { className: 'wscl-dialog-body' }, t('forceBody')),
              h(
                'ul',
                { className: 'wscl-dialog-list' },
                ...(result?.failures ?? []).filter((failure) => failure.needsForce === true).map((failure, index) => h('li', { key: index }, `${failure.title ?? failure.id}：${failure.error}`)),
              ),
              h(
                'div',
                { className: 'wscl-dialog-actions' },
                h('button', { type: 'button', className: 'wscl-button', disabled: busy, onClick: () => setForcePending(null) }, t('cancel')),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'wscl-button wscl-button-danger-solid',
                    disabled: busy,
                    onClick: () => void runDelete(forcePending.payload, true),
                  },
                  busy ? t('deleting') : t('force'),
                ),
              ),
            ),
          ),
        )
      }

      const resultBox =
        result === null
          ? null
          : h(
              'div',
              { className: `wscl-result ${result.failures?.length > 0 ? 'wscl-result-fail' : ''}` },
              h(
                'div',
                null,
                t('resultOk', result.totals?.sessions ?? 0, result.totals?.workspaces ?? 0, formatBytes(result.totals?.bytes ?? 0)),
              ),
              result.failures?.length > 0
                ? h(
                    'div',
                    null,
                    h('div', null, t('resultFailures')),
                    h(
                      'ul',
                      { className: 'wscl-dialog-list' },
                      ...result.failures.map((failure, index) =>
                        h('li', { key: index }, `${failure.title ?? failure.id}：${failure.error ?? (failure.errors ?? []).join('; ')}`),
                      ),
                    ),
                  )
                : null,
              h('button', { type: 'button', className: 'wscl-button', onClick: () => setResult(null) }, t('close')),
            )

      const hasVisibleRows = workspaceCards.some(Boolean) || orphanRows.length > 0
      const body = loading
        ? h('p', { className: 'wscl-hint' }, t('reloading'))
        : h(
            'div',
            { className: 'wscl-group' },
            activeFilters && !hasVisibleRows ? h('p', { className: 'wscl-hint' }, t('noMatches')) : null,
            ...workspaceCards,
            orphanCard,
            h('p', { className: 'wscl-hint' }, t('deleteHint')),
            h('p', { className: 'wscl-hint' }, t('subagentNote')),
            h('p', { className: 'wscl-hint' }, t('forkNote')),
          )

      // The header and the action bar stay pinned while the workspace list
      // scrolls underneath. `settings.section` is mounted inside the panel's
      // `.options` column; the root fills that column's height and owns a
      // dedicated `.wscl-scroll` viewport, so only the list scrolls — the
      // pinning does not depend on the parent's sticky/overflow behaviour.
      const head = h(
        'div',
        { className: 'wscl-sticky' },
        header,
        error !== null ? h('div', { className: 'wscl-error' }, error) : null,
        toolbar,
        filtersBar,
      )

      return h(
        'div',
        { className: 'wscl-root' },
        head,
        h('div', { className: 'wscl-scroll' }, resultBox, body),
        ...dialogs,
      )
    }

    /** Client plugin entry point. */
    function apply(ctx) {
      ensureCss()
      ctx.slots.inject('settings.section', () =>
        ctx.slots.register(
          {
            name: 'settings.section',
            id: PLUGIN_ID,
            order: 45,
            label: () => t('nav'),
          },
          WorkspaceCleanerPage,
        ),
      )
      ctx.slots.inject('shell.overlay', () =>
        ctx.slots.register({ name: 'shell.overlay', id: `${PLUGIN_ID}.session-delete` }, SessionDeleteOverlay),
      )
      /**
       * The right-click entry is optional on hosts without the contextMenus
       * service, so wait for it through `ctx.inject` instead of adding it to
       * the hard `inject` list. It is only reachable by a human pointer or
       * keyboard gesture; no tool exposes it to an agent.
       */
      const registerSessionMenu = (scope) => {
        const menus = scope.contextMenus
        if (menus === undefined || typeof menus.register !== 'function') return
        const contribution = {
          id: 'workspace-cleaner.delete-session',
          target: 'session',
          order: 900,
          observe: () => [],
          resolve: (target) => [
            {
              id: 'workspace-cleaner.delete-session',
              label: t('menuDeleteSession'),
              danger: true,
              separatorBefore: true,
              afterContent: true,
              run: () => promptSessionDelete(target),
            },
          ],
        }
        if (typeof scope.effect === 'function') {
          scope.effect(() => menus.register(contribution), 'workspace-cleaner: session delete menu')
        } else {
          menus.register(contribution)
        }
      }
      if (typeof ctx.inject === 'function') {
        ctx.inject(['contextMenus'], registerSessionMenu)
      } else if (ctx.contextMenus !== undefined) {
        registerSessionMenu(ctx)
      }
    }

    mod.exports.name = PLUGIN_ID
    mod.exports.inject = ['slots']
    mod.exports.apply = apply
    return mod.exports
  },
})
