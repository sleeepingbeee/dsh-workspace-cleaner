/**
 * @module dsh-workspace-cleaner
 *
 * Host half: inventories workspaces/conversations and performs deletions.
 *
 * Deletion happens in this order, which is what makes "delete the workspace"
 * mean "delete its conversations" instead of "retain them":
 *   1. stop/archive any live conversation,
 *   2. remove the conversation artifacts from disk (session log dir + caches),
 *   3. detach the conversation ids from the workspace registry,
 *   4. remove the workspace registration itself (or let step 3 do it for sessions).
 *
 * HTTP surface (loopback + same-origin only, see `trusted`):
 *   GET  /api/workspace-cleaner/health
 *   GET  /api/workspace-cleaner/inventory
 *   POST /api/workspace-cleaner/delete-sessions   { sessionIds: string[], force?: boolean }
 *   POST /api/workspace-cleaner/delete-workspaces { workspaceIds: string[], force?: boolean }
 */
import { statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import * as store from './store.js'

/** Loader entry id used by cordis.patch.yml. */
export const name = 'workspace-cleaner'
/** The only Host service this plugin needs eagerly. */
export const inject = ['webServer']

const ROUTE_PREFIX = '/api/workspace-cleaner'
const require = createRequire(import.meta.url)
const VERSION = require('../package.json').version
const BUILD = (() => {
  try {
    return statSync(fileURLToPath(import.meta.url)).mtime.toISOString()
  } catch {
    return 'unknown'
  }
})()
const MAX_BODY_BYTES = 1024 * 1024
const MAX_IDS = 5000

/**
 * Register the HTTP routes.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {{dshHome?: string}} [config] - optional Config.
 */
export function apply(ctx, config = {}) {
  const options = { dshHome: typeof config.dshHome === 'string' ? config.dshHome : undefined }
  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'prefix',
        path: ROUTE_PREFIX,
        handler: (req, res) =>
          route(ctx, options, req, res).catch((error) => {
            try {
              sendJson(res, Number.isInteger(error?.status) ? error.status : 500, { ok: false, error: messageOf(error) })
            } catch {
              /* response already gone */
            }
          }),
      }),
    'workspace-cleaner: /api/workspace-cleaner',
  )
}

export default { name, inject, apply }

/**
 * Dispatch one request.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {{dshHome?: string}} options - normalized Config.
 * @param {import('node:http').IncomingMessage} req - request.
 * @param {import('node:http').ServerResponse} res - response.
 */
async function route(ctx, options, req, res) {
  if (!trusted(req)) {
    sendJson(res, 403, { ok: false, error: '仅允许本机同源界面调用该接口' })
    return
  }
  let pathname
  try {
    pathname = new URL(req.url ?? '/', 'http://127.0.0.1').pathname
  } catch {
    sendJson(res, 400, { ok: false, error: '无法解析请求地址' })
    return
  }
  const suffix = pathname.slice(ROUTE_PREFIX.length).replace(/\/+$/u, '') || '/'
  const method = (req.method ?? 'GET').toUpperCase()

  if (suffix === '/health' && method === 'GET') {
    sendJson(res, 200, { ok: true, plugin: name, version: VERSION, build: BUILD, home: store.resolveDshHome(options.dshHome) })
    return
  }

  if (suffix === '/inventory' && method === 'GET') {
    const payload = await buildInventory(ctx, options)
    sendJson(res, 200, { ok: true, ...payload })
    return
  }

  if (suffix === '/delete-sessions' && method === 'POST') {
    const body = await readJsonBody(req)
    const ids = requireIds(body, 'sessionIds')
    const payload = await deleteSessions(ctx, options, ids, body.force === true)
    sendJson(res, 200, { ok: payload.failures.length === 0, ...payload })
    return
  }

  if (suffix === '/delete-workspaces' && method === 'POST') {
    const body = await readJsonBody(req)
    const ids = requireIds(body, 'workspaceIds')
    const payload = await deleteWorkspaces(ctx, options, ids, body.force === true)
    sendJson(res, 200, { ok: payload.failures.length === 0, ...payload })
    return
  }

  if (suffix === '/delete' && method === 'POST') {
    const body = await readJsonBody(req)
    const workspaceIds = optionalIds(body, 'workspaceIds')
    const sessionIds = optionalIds(body, 'sessionIds')
    if (workspaceIds.length === 0 && sessionIds.length === 0) {
      sendJson(res, 400, { ok: false, error: '请至少勾选一个工作区或一个对话' })
      return
    }
    const payload = await deleteSelection(ctx, options, workspaceIds, sessionIds, body.force === true)
    sendJson(res, 200, { ok: payload.failures.length === 0, ...payload })
    return
  }

  sendJson(res, 404, { ok: false, error: `未知接口：${method} ${suffix}` })
}

/* ------------------------------------------------------------------ inventory */

/**
 * Collect the inventory the settings page renders.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {{dshHome?: string}} options - normalized Config.
 * @returns {Promise<object>} inventory payload.
 */
async function buildInventory(ctx, options) {
  const home = store.resolveDshHome(options.dshHome)
  const warnings = []
  const state = await store.readWorkspaceState(home)
  if (state.error !== undefined) warnings.push(state.error)
  if (!state.exists) warnings.push(`未找到工作区登记文件：${store.workspaceStatePath(home)}`)

  let workspaces = state.workspaces
  const snapshotById = new Map(state.workspaces.map((workspace) => [workspace.id, workspace]))
  const registry = service(ctx, 'workspaceRegistry')
  if (registry !== null && typeof registry.list === 'function') {
    try {
      const list = await registry.list()
      const environments = registry.environments
      workspaces = list.map((workspace) => {
        const id = String(workspace.id)
        const paths = []
        if (environments !== undefined && environments !== null && typeof environments.get === 'function' && typeof workspace.defaultEnvironmentId === 'string') {
          try {
            const environment = environments.get(workspace.defaultEnvironmentId)
            if (environment !== undefined && environment !== null && Array.isArray(environment.resources)) {
              for (const resource of environment.resources) {
                if (resource?.kind !== 'dir' || typeof resource.path !== 'string' || resource.path === '') continue
                if (!paths.includes(resource.path)) paths.push(resource.path)
              }
            }
          } catch {
            /* fall back to the legacy path or the disk snapshot below */
          }
        }
        if (paths.length === 0 && typeof workspace.path === 'string' && workspace.path !== '') paths.push(workspace.path)
        if (paths.length === 0) {
          const snapshot = snapshotById.get(id)
          if (snapshot !== undefined && Array.isArray(snapshot.paths)) paths.push(...snapshot.paths)
        }
        return {
          id,
          title: typeof workspace.title === 'string' && workspace.title.trim() !== '' ? workspace.title.trim() : (paths[0] ?? ''),
          path: paths[0] ?? '',
          paths,
          isDefault: id === state.defaultWorkspaceId,
          sessionIds: [...workspace.sessionIds].map(String),
        }
      })
    } catch (error) {
      warnings.push(`工作区登记服务读取失败，已回退到磁盘快照：${messageOf(error)}`)
    }
  }

  const dirs = await store.scanSessionDirs(home)
  const projections = await store.scanProjectionFiles(home)
  const ids = new Set([...dirs.keys(), ...projections.keys()])
  for (const workspace of workspaces) for (const id of workspace.sessionIds) ids.add(id)
  const { titles, metas, emptyIds, promptIds } = await readSessionMeta(ctx, [...ids])
  const liveIds = liveSessionIds(ctx)

  const inventory = await store.buildInventory({
    home,
    workspaces,
    defaultWorkspaceId: state.defaultWorkspaceId,
    titles,
    metas,
    emptyIds,
    promptIds,
    liveIds,
    archivedIds: new Set(state.archivedSessionIds),
    pinnedIds: new Set(state.pinnedSessionIds),
    dirs,
    projections,
  })

  for (const workspace of inventory.workspaces) {
    const paths = Array.isArray(workspace.paths) ? workspace.paths : workspace.path ? [workspace.path] : []
    const folders = []
    for (const folderPath of paths) {
      let exists = false
      try {
        const info = await stat(folderPath)
        exists = info.isDirectory()
      } catch {
        exists = false
      }
      folders.push({ path: folderPath, exists })
    }
    workspace.folders = folders
    workspace.missingPaths = folders.filter((folder) => !folder.exists).map((folder) => folder.path)
    workspace.missing = folders.length === 0 || folders.every((folder) => !folder.exists)
  }
  return { ...inventory, warnings: [...warnings, ...inventory.warnings] }
}

/**
 * Resolve conversation titles and lineage metadata from the session corpus.
 * Failure is non-fatal: the UI falls back to a placeholder title and treats
 * the conversation as a root.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {string[]} ids - conversation ids.
 * @returns {Promise<{titles: Map<string, string>, metas: Map<string, {parentSessionId?: string, origin?: string, delegationDepth?: number, agentPreset?: string}>, emptyIds: Set<string>, promptIds: Set<string>}>} folded metadata.
 */
async function readSessionMeta(ctx, ids) {
  const titles = new Map()
  const metas = new Map()
  const emptyIds = new Set()
  const promptIds = new Set()
  if (ids.length === 0) return { titles, metas, emptyIds, promptIds }
  const query = service(ctx, 'sessionQuery')
  if (query !== null && typeof query.readTitleSnapshots === 'function') {
    try {
      const results = await query.readTitleSnapshots(ids)
      for (const item of results ?? []) {
        // SessionTitleObservationResult: {sessionId, status, value: {session: SessionHeader, title?: SessionTitleSnapshot}}.
        // The id lives on the result itself; `value.session` is the whole header object, not an id.
        if (item?.status !== 'fulfilled') continue
        const value = item.value ?? {}
        const header = value.session !== null && typeof value.session === 'object' ? value.session : {}
        const id =
          typeof item.sessionId === 'string'
            ? item.sessionId
            : typeof header.id === 'string'
              ? header.id
              : typeof value.id === 'string'
                ? value.id
                : undefined
        if (id === undefined) continue
        const snapshot = value.title
        const title = typeof snapshot === 'string' ? snapshot : typeof snapshot?.title === 'string' ? snapshot.title : ''
        const clean = title.trim()
        if (clean !== '') titles.set(id, clean)
        const meta = headerMeta(header)
        if (meta !== undefined) metas.set(id, meta)
      }
    } catch {
      /* titles and lineage are cosmetic/best-effort */
    }
  }
  // `listSessions` also reports a header for conversations whose log cannot be folded.
  if (typeof query?.listSessions === 'function') {
    try {
      const records = await query.listSessions()
      for (const record of records ?? []) {
        const id = typeof record?.header?.id === 'string' ? record.header.id : undefined
        if (id === undefined || metas.has(id)) continue
        const meta = headerMeta(record.header)
        if (meta !== undefined) metas.set(id, meta)
      }
    } catch {
      /* lineage is best-effort */
    }
  }
  await fillUntitledConversations(query, ids, titles, emptyIds, promptIds)
  return { titles, metas, emptyIds, promptIds }
}

/**
 * Name conversations that never got a `session/title` event.
 *
 * Titles normally come from the folded title projection (the same name the DSH
 * sidebar shows). A conversation that was opened but never auto-summarised has
 * no title event; instead of showing a "未命名对话" placeholder, derive a name
 * from its first prompt. A conversation that never received any message at all
 * is reported through `emptyIds`, so the UI can call it an empty conversation
 * rather than an unnamed one.
 * @param {any} query - `sessionQuery` service, possibly undefined.
 * @param {string[]} ids - every conversation id in the inventory.
 * @param {Map<string, string>} titles - accumulator, filled in place.
 * @param {Set<string>} emptyIds - accumulator of conversations without any message.
 * @param {Set<string>} promptIds - accumulator of conversations named after their first prompt.
 * @returns {Promise<void>} resolves once every untitled conversation was tried.
 */
async function fillUntitledConversations(query, ids, titles, emptyIds, promptIds) {
  const pending = ids.filter((id) => !titles.has(id))
  if (pending.length === 0 || typeof query?.filterEvents !== 'function') return
  for (const id of pending) {
    try {
      const documents = await query.filterEvents(id, [{ kind: 'type', values: ['user/message'] }])
      const first = Array.isArray(documents) ? documents.find((document) => typeof document?.text === 'string' && document.text.trim() !== '') : undefined
      const derived = first === undefined ? '' : store.promptTitle(first.text)
      if (derived !== '') {
        titles.set(id, derived)
        promptIds.add(id)
      } else {
        emptyIds.add(id)
      }
    } catch {
      /* an unreadable log keeps the placeholder; nothing else to salvage */
    }
  }
}

/**
 * Extract lineage fields from one session header.
 * @param {any} header - `SessionHeader` (or anything shaped like it).
 * @returns {{parentSessionId?: string, origin?: string, delegationDepth?: number, agentPreset?: string, createdAt?: number} | undefined} lineage metadata.
 */
function headerMeta(header) {
  if (header === null || typeof header !== 'object') return undefined
  const parentSessionId = typeof header.parentSession === 'string' && header.parentSession !== '' ? header.parentSession : undefined
  const origin = header.origin === 'subagent' ? 'subagent' : undefined
  const delegationDepth = Number.isInteger(header.delegationDepth) ? header.delegationDepth : undefined
  const agentPreset = typeof header.agentPreset === 'string' && header.agentPreset !== '' ? header.agentPreset : undefined
  const createdAt = typeof header.createdAt === 'number' && Number.isFinite(header.createdAt) ? header.createdAt : undefined
  if (parentSessionId === undefined && origin === undefined && delegationDepth === undefined && agentPreset === undefined && createdAt === undefined) {
    return undefined
  }
  return { parentSessionId, origin, delegationDepth, agentPreset, createdAt }
}

/**
 * Ids of conversations that currently have a live host session.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @returns {Set<string>} live conversation ids.
 */
function liveSessionIds(ctx) {
  const live = new Set()
  const sessions = service(ctx, 'sessions')
  if (sessions === null || typeof sessions.list !== 'function') return live
  try {
    for (const entry of sessions.list() ?? []) live.add(String(entry?.id ?? entry))
  } catch {
    /* liveness badges are best-effort */
  }
  return live
}

/**
 * Index every inventory reference by id, nested sub-agent conversations included.
 * @param {object} inventory - payload from {@link buildInventory}.
 * @returns {Map<string, any>} id → reference.
 */
function collectSessionRefs(inventory) {
  const refs = new Map()
  const all = []
  for (const workspace of inventory.workspaces ?? []) all.push(...store.flattenSessionRefs(workspace.sessions ?? []))
  all.push(...store.flattenSessionRefs(inventory.orphans ?? []))
  for (const ref of all) if (!refs.has(ref.id)) refs.set(ref.id, ref)
  return refs
}

/* ------------------------------------------------------------------- deletion */

/**
 * Delete conversations (artifacts + registry detach).
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {{dshHome?: string}} options - normalized Config.
 * @param {string[]} sessionIds - conversations to delete.
 * @param {boolean} force - also delete conversations that are currently live.
 * @returns {Promise<{deleted: Array<object>, failures: Array<object>, warnings: string[], totals: {sessions: number, bytes: number}}>}
 */
async function deleteSessions(ctx, options, sessionIds, force) {
  const home = store.resolveDshHome(options.dshHome)
  const inventory = await buildInventory(ctx, options)
  const refs = collectSessionRefs(inventory)

  const deleted = []
  const failures = []
  const warnings = []
  const targets = []
  const seen = new Set()
  for (const id of sessionIds) {
    const ref = refs.get(id)
    if (ref === undefined) {
      failures.push({ id, error: '会话不在当前清单中（可能已被删除）' })
      continue
    }
    const nodes = store.flattenSubagentRefs([ref])
    for (const node of nodes) {
      if (seen.has(node.id)) continue
      seen.add(node.id)
      targets.push({ ref: node, viaSelection: node.id === id })
    }
    if (nodes.length > 1) {
      warnings.push(`「${ref.title || id}」下还有 ${nodes.length - 1} 个已归属的子 agent 对话，将一并删除。`)
    }
  }

  const manualNotify = []
  for (const { ref, viaSelection } of targets) {
    if (ref.live === true && !force) {
      failures.push({ id: ref.id, title: ref.title, error: '该会话正在运行，需要先确认强制删除', needsForce: true })
      continue
    }
    if (ref.live === true) {
      const stopped = await stopLiveSession(ctx, ref.id)
      if (!stopped.ok) {
        failures.push({ id: ref.id, title: ref.title, error: stopped.error })
        continue
      }
    }
    // Release the live SessionStore entry first: its final flush/close runs
    // while the session directory still exists, and the Store's own disposed
    // event broadcasts api-session/removed. Only then is it safe to delete.
    const release = await releaseLiveSession(ctx, ref.id)
    if (release.error !== undefined) {
      failures.push({ id: ref.id, title: ref.title, error: release.error })
      continue
    }
    const outcome = await store.deleteSessionArtifacts(home, {
      sessionId: ref.id,
      entries: ref.artifacts,
      bytes: ref.bytes,
      projectDirs: ref.projectDirs,
    })
    const detach = await detachSessions(ctx, home, [ref.id])
    if (outcome.errors.length === 0 && !release.released) manualNotify.push(ref.id)
    const ok = outcome.errors.length === 0 && detach.ok
    const entry = {
      id: ref.id,
      title: ref.title,
      subagent: ref.subagent === true,
      fork: ref.fork === true,
      viaSelection,
      ok,
      bytes: outcome.bytes,
      removed: outcome.removed.map((item) => ({ path: item.path, kind: item.kind })),
      errors: [
        ...outcome.errors.map((item) => `${item.path}: ${item.error}`),
        ...detach.errors,
      ],
    }
    if (ok) deleted.push(entry)
    else failures.push(entry)
  }
  notifySessionsRemoved(ctx, manualNotify)
  return {
    deleted,
    failures,
    warnings,
    totals: { sessions: deleted.length, bytes: deleted.reduce((total, item) => total + item.bytes, 0) },
  }
}

/**
 * Delete workspaces together with every conversation they own.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {{dshHome?: string}} options - normalized Config.
 * @param {string[]} workspaceIds - workspace registrations to delete.
 * @param {boolean} force - also delete live conversations / the default workspace.
 * @returns {Promise<{deleted: Array<object>, failures: Array<object>, warnings: string[], totals: {workspaces: number, sessions: number, bytes: number}}>}
 */
async function deleteWorkspaces(ctx, options, workspaceIds, force) {
  const home = store.resolveDshHome(options.dshHome)
  const inventory = await buildInventory(ctx, options)
  const byId = new Map(inventory.workspaces.map((workspace) => [workspace.id, workspace]))
  const deleted = []
  const failures = []
  const warnings = []

  for (const id of workspaceIds) {
    const workspace = byId.get(id)
    if (workspace === undefined) {
      failures.push({ id, error: '工作区不在当前清单中（可能已被删除）' })
      continue
    }
    if (workspace.isDefault === true && !force) {
      failures.push({ id, title: workspace.title, error: '这是默认工作区，需要额外确认才能删除', needsForce: true })
      continue
    }
    const allSessions = store.flattenSessionRefs(workspace.sessions)
    const liveSessions = allSessions.filter((session) => session.live === true)
    if (liveSessions.length > 0 && !force) {
      failures.push({
        id,
        title: workspace.title,
        error: `该工作区有 ${liveSessions.length} 个会话正在运行，需要先确认强制删除`,
        needsForce: true,
      })
      continue
    }

    let stopError
    for (const ref of liveSessions) {
      const stopped = await stopLiveSession(ctx, ref.id)
      if (!stopped.ok) {
        stopError = `${ref.title || ref.id}：${stopped.error}`
        break
      }
    }
    if (stopError !== undefined) {
      failures.push({ id, title: workspace.title, ok: false, error: stopError })
      continue
    }

    const released = new Set()
    const blocked = new Map()
    for (const ref of allSessions) {
      const release = await releaseLiveSession(ctx, ref.id)
      if (release.error !== undefined) blocked.set(ref.id, release.error)
      else if (release.released) released.add(ref.id)
    }
    // Keep the workspace registration and every remaining file when any
    // conversation could not be released: a partial deletion would leave that
    // live conversation without its workspace, i.e. under 「未分组」.
    if (blocked.size > 0) {
      failures.push({
        id,
        title: workspace.title,
        ok: false,
        bytes: 0,
        sessions: allSessions
          .filter((ref) => blocked.has(ref.id))
          .map((ref) => ({ id: ref.id, title: ref.title, subagent: ref.subagent === true, fork: ref.fork === true, removed: 0, bytes: 0 })),
        errors: [...blocked.entries()].map(([sessionId, error]) => `${sessionId}: ${error}`),
      })
      continue
    }

    const sessionEntries = []
    const sessionErrors = []
    const manualNotify = []
    let bytes = 0
    for (const ref of allSessions) {
      const outcome = await store.deleteSessionArtifacts(home, {
        sessionId: ref.id,
        entries: ref.artifacts,
        bytes: ref.bytes,
        projectDirs: ref.projectDirs,
      })
      bytes += outcome.bytes
      if (outcome.errors.length === 0 && !released.has(ref.id)) manualNotify.push(ref.id)
      sessionEntries.push({ id: ref.id, title: ref.title, subagent: ref.subagent === true, fork: ref.fork === true, removed: outcome.removed.length, bytes: outcome.bytes })
      for (const item of outcome.errors) sessionErrors.push(`${ref.id}: ${item.path}: ${item.error}`)
    }
    // 只有显式删除工作区才清理空的会话项目目录；单独删对话要留下空白工作区。
    await store.pruneEmptyProjectDirs(home, allSessions.flatMap((session) => session.projectDirs ?? []))
    const detach = await detachSessions(ctx, home, allSessions.map((session) => session.id))
    const removal = await removeWorkspaceRegistration(ctx, home, id)
    notifySessionsRemoved(ctx, manualNotify)
    const ok = sessionErrors.length === 0 && detach.ok && removal.ok
    const entry = {
      id,
      title: workspace.title,
      ok,
      bytes,
      sessions: sessionEntries,
      errors: [...sessionErrors, ...detach.errors, ...(removal.ok ? [] : [removal.error])],
    }
    if (ok) deleted.push(entry)
    else failures.push(entry)
  }

  return {
    deleted,
    failures,
    warnings,
    totals: {
      workspaces: deleted.length,
      sessions: deleted.reduce((total, item) => total + item.sessions.length, 0),
      bytes: deleted.reduce((total, item) => total + item.bytes, 0),
    },
  }
}

/**
 * Delete whatever the caller checked, in one action: checked workspaces go away
 * with all their conversations, checked conversations go away on their own.
 * Conversations inside a checked workspace are not deleted twice.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {{dshHome?: string}} options - normalized Config.
 * @param {string[]} workspaceIds - checked workspaces.
 * @param {string[]} sessionIds - checked conversations.
 * @param {boolean} force - also delete live conversations / the default workspace.
 * @returns {Promise<{deleted: {workspaces: Array<object>, sessions: Array<object>}, failures: Array<object>, warnings: string[], totals: {workspaces: number, sessions: number, bytes: number}}>} outcome.
 */
async function deleteSelection(ctx, options, workspaceIds, sessionIds, force) {
  const inventory = await buildInventory(ctx, options)
  const byId = new Map(inventory.workspaces.map((workspace) => [workspace.id, workspace]))
  const covered = new Set()
  for (const id of workspaceIds) {
    const workspace = byId.get(id)
    if (workspace === undefined) continue
    for (const ref of store.flattenSessionRefs(workspace.sessions ?? [])) covered.add(ref.id)
  }
  const remaining = sessionIds.filter((id) => !covered.has(id))

  const workspaceResult =
    workspaceIds.length === 0
      ? { deleted: [], failures: [], warnings: [], totals: { workspaces: 0, sessions: 0, bytes: 0 } }
      : await deleteWorkspaces(ctx, options, workspaceIds, force)
  const sessionResult =
    remaining.length === 0
      ? { deleted: [], failures: [], warnings: [], totals: { sessions: 0, bytes: 0 } }
      : await deleteSessions(ctx, options, remaining, force)

  return {
    deleted: { workspaces: workspaceResult.deleted, sessions: sessionResult.deleted },
    failures: [...workspaceResult.failures, ...sessionResult.failures],
    warnings: [...new Set([...workspaceResult.warnings, ...sessionResult.warnings])],
    totals: {
      workspaces: workspaceResult.totals.workspaces,
      sessions: workspaceResult.totals.sessions + sessionResult.totals.sessions,
      bytes: workspaceResult.totals.bytes + sessionResult.totals.bytes,
    },
  }
}

const LIVE_STOP_TIMEOUT_MS = 5000
const LIVE_RELEASE_POLL_MS = 20
const LIVE_RELEASE_ATTEMPTS = 25
const LIVE_RELEASE_GRACE_MS = 80

/** Wait a small amount of time while the SessionStore finishes a deferred detach. */
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Stop a live conversation's agent and wait until it is idle before its files
 * are touched. Cancelling clears queued input and aborts an active turn; if the
 * agent refuses to settle in time the caller must leave the files alone.
 * Hosts without an AgentRegistry (older builds, tests) fall back to the public
 * archive-and-cancel path.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {string} sessionId - conversation id.
 * @returns {Promise<{ok: boolean, error?: string}>} outcome.
 */
async function stopLiveSession(ctx, sessionId) {
  const agents = service(ctx, 'agents')
  let agent = null
  if (agents !== null && typeof agents.get === 'function') {
    try {
      agent = agents.get(sessionId) ?? null
    } catch (error) {
      return { ok: false, error: `读取运行中的会话失败：${messageOf(error)}` }
    }
  }
  if (agent !== null) {
    if (typeof agent.cancel === 'function') {
      try {
        agent.cancel({ kind: 'user' })
      } catch (error) {
        return { ok: false, error: `停止会话失败：${messageOf(error)}` }
      }
    }
    if (typeof agent.whenIdle === 'function') {
      let timer
      const idle = Promise.resolve()
        .then(() => agent.whenIdle())
        .then(
          () => ({ ok: true }),
          (error) => ({ ok: false, error: `等待会话停止失败：${messageOf(error)}` }),
        )
      const timeout = new Promise((resolve) => {
        timer = setTimeout(
          () => resolve({ ok: false, error: `会话在 ${LIVE_STOP_TIMEOUT_MS / 1000} 秒内没有停止，未删除任何文件` }),
          LIVE_STOP_TIMEOUT_MS,
        )
      })
      const settled = await Promise.race([idle, timeout])
      if (timer !== undefined) clearTimeout(timer)
      if (!settled.ok) return settled
    }
    return { ok: true }
  }
  const registry = service(ctx, 'workspaceRegistry')
  if (registry !== null && typeof registry.archiveSession === 'function') {
    try {
      await registry.archiveSession(sessionId, { stopActivity: true })
    } catch {
      /* fall through */
    }
  }
  const controller = service(ctx, 'sessionController')
  for (const call of [() => controller?.cancel?.({ sessionId }), () => controller?.cancel?.(sessionId)]) {
    try {
      await call()
      break
    } catch {
      /* try the next shape, then give up */
    }
  }
  return { ok: true }
}

/**
 * Release the SessionStore entry of a deleted live conversation.
 *
 * The Host list is persistence.list() merged with ctx.sessions.list(); an
 * attached Session stays visible there even after its log is gone, so a page
 * refresh brings the row back under 「未分组」. Flush the writer first, then use
 * the entry's own detach capability (which emits session/disposed so persistence
 * drains and closes, the projection cache writes its final checkpoint, and the
 * SessionController broadcasts api-session/removed). A short grace period lets
 * those asynchronous finalizers settle before the caller removes their files.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {string} sessionId - conversation id.
 * @returns {Promise<{released: boolean, error?: string}>} outcome.
 */
async function releaseLiveSession(ctx, sessionId) {
  const sessions = service(ctx, 'sessions')
  if (sessions === null) return { released: false }
  let map
  try {
    map = sessions.store
  } catch (error) {
    return { released: false, error: `读取运行中的会话失败：${messageOf(error)}` }
  }
  if (map === undefined || map === null || typeof map.get !== 'function') return { released: false }
  let entry
  try {
    entry = map.get(sessionId)
  } catch (error) {
    return { released: false, error: `读取运行中的会话失败：${messageOf(error)}` }
  }
  if (entry === undefined || entry === null) return { released: false }
  const session = typeof sessions.get === 'function' ? sessions.get(sessionId) : undefined
  if (session !== undefined && session !== null && typeof sessions.flush === 'function') {
    try {
      await sessions.flush(session)
    } catch (error) {
      return { released: false, error: `刷新会话日志失败：${messageOf(error)}` }
    }
  }
  try {
    if (typeof entry.detach === 'function') entry.detach()
    else if (typeof sessions.detachEntered === 'function') sessions.detachEntered(entry)
    else return { released: false, error: '当前宿主版本无法释放运行中的会话，请重启 DSH 后再删除' }
  } catch (error) {
    return { released: false, error: `释放运行中的会话失败：${messageOf(error)}` }
  }
  for (let attempt = 0; attempt < LIVE_RELEASE_ATTEMPTS; attempt++) {
    try {
      if (map.get(sessionId) !== entry) {
        await delay(LIVE_RELEASE_GRACE_MS)
        return { released: true }
      }
    } catch {
      await delay(LIVE_RELEASE_GRACE_MS)
      return { released: true }
    }
    await delay(LIVE_RELEASE_POLL_MS)
  }
  return { released: false, error: '会话仍被宿主占用，未能从会话目录中释放' }
}

/**
 * Detach conversation ids from every workspace registration.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {string} home - DSH home directory.
 * @param {string[]} sessionIds - conversations to detach.
 * @returns {Promise<{ok: boolean, errors: string[]}>} outcome.
 */
async function detachSessions(ctx, home, sessionIds) {
  if (sessionIds.length === 0) return { ok: true, errors: [] }
  const errors = []
  const registry = service(ctx, 'workspaceRegistry')
  if (registry !== null && typeof registry.list === 'function') {
    try {
      const list = await registry.list()
      for (const workspace of list) {
        const owned = new Set([...workspace.sessionIds].map(String))
        for (const id of sessionIds) {
          if (!owned.has(id) || typeof workspace.detachSession !== 'function') continue
          try {
            await workspace.detachSession(id)
          } catch (error) {
            errors.push(`分离会话 ${id} 失败：${messageOf(error)}`)
          }
        }
      }
    } catch (error) {
      errors.push(`读取工作区登记失败：${messageOf(error)}`)
    }
    for (const id of sessionIds) {
      for (const method of ['unarchiveSession', 'unpinSession']) {
        if (typeof registry[method] !== 'function') continue
        try {
          await registry[method](id)
        } catch {
          /* id was probably not archived/pinned */
        }
      }
    }
    return { ok: errors.length === 0, errors }
  }
  const state = await store.readWorkspaceState(home)
  if (state.raw === undefined) return { ok: false, errors: ['无法读取工作区登记文件，会话已从磁盘删除但登记未更新'] }
  try {
    await store.writeWorkspaceState(home, store.removeSessionsFromState(state.raw, sessionIds))
    return { ok: true, errors }
  } catch (error) {
    return { ok: false, errors: [...errors, `写回工作区登记失败：${messageOf(error)}`] }
  }
}

/**
 * Tell the running Client that these conversations left the Host catalog.
 *
 * Cold conversations have no SessionStore entry to dispose, so nothing emits
 * `api-session/removed` for them. Replay the shipped forwarded event for those
 * ids explicitly; live ids are announced by the Host SessionController when
 * their Store entry is released. Best effort by design — a missing emitter must
 * never turn a completed deletion into a failure.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {string[]} sessionIds - conversations that no longer exist on disk.
 */
function notifySessionsRemoved(ctx, sessionIds) {
  for (const sessionId of sessionIds) {
    try {
      ctx.emit('api-session/removed', sessionId)
    } catch {
      /* the log is already gone; a stale Client row is not worth failing the request */
    }
  }
}

/**
 * Remove one workspace registration (its conversations are already gone).
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {string} home - DSH home directory.
 * @param {string} workspaceId - workspace id.
 * @returns {Promise<{ok: boolean, error?: string}>} outcome.
 */
async function removeWorkspaceRegistration(ctx, home, workspaceId) {
  const registry = service(ctx, 'workspaceRegistry')
  if (registry !== null && typeof registry.delete === 'function') {
    try {
      const removed = await registry.delete(workspaceId)
      if (removed === false) return { ok: false, error: '工作区登记不存在' }
      return { ok: true }
    } catch (error) {
      return { ok: false, error: `删除工作区登记失败：${messageOf(error)}` }
    }
  }
  const state = await store.readWorkspaceState(home)
  if (state.raw === undefined) return { ok: false, error: '无法读取工作区登记文件' }
  try {
    await store.writeWorkspaceState(home, store.removeWorkspacesFromState(state.raw, [workspaceId]))
    return { ok: true }
  } catch (error) {
    return { ok: false, error: `写回工作区登记失败：${messageOf(error)}` }
  }
}

/* ---------------------------------------------------------------- http plumbing */

/**
 * Resolve an optional Host service without throwing.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {string} key - service key.
 * @returns {any} the service, or null when unavailable.
 */
function service(ctx, key) {
  try {
    return ctx.get(key) ?? null
  } catch {
    return null
  }
}

/**
 * Accept only loopback, same-origin callers. Deleting conversations is
 * irreversible, so a page on the public internet must never reach this route.
 * The desktop renderer origin is `dsh-app://127.0.0.1:<port>`, so protocol
 * equality is deliberately not required.
 * @param {import('node:http').IncomingMessage} req - request.
 * @returns {boolean} whether the caller is trusted.
 */
function trusted(req) {
  const address = req.socket?.remoteAddress ?? ''
  const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
  if (!loopback.has(address)) return false
  const rawHost = typeof req.headers.host === 'string' ? req.headers.host : ''
  let hostUrl
  try {
    hostUrl = new URL(`http://${rawHost}`)
  } catch {
    return false
  }
  const hostNames = new Set(['127.0.0.1', '::1', 'localhost', '[::1]'])
  if (!hostNames.has(hostUrl.hostname)) return false
  if (String(req.headers['sec-fetch-site'] ?? '').toLowerCase() === 'cross-site') return false
  const origin = req.headers.origin
  if (typeof origin !== 'string' || origin === '') return true
  try {
    return new URL(origin).host === hostUrl.host
  } catch {
    return false
  }
}

/** Write a JSON response with no caching. */
function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(body)
}

/**
 * Read and parse a small JSON request body.
 * @param {import('node:http').IncomingMessage} req - request.
 * @returns {Promise<any>} parsed body (an empty body parses as `{}`).
 */
async function readJsonBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) unprocessable('请求体过大', 413)
    chunks.push(chunk)
  }
  if (size === 0) return {}
  let parsed
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    unprocessable('请求体不是合法 JSON', 400)
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) unprocessable('请求体必须是 JSON 对象', 400)
  return parsed
}

/**
 * Validate an id list from a request body.
 * @param {any} body - parsed request body.
 * @param {string} field - field name.
 * @returns {string[]} deduplicated safe ids.
 */
function requireIds(body, field) {
  const value = body?.[field]
  if (!Array.isArray(value) || value.length === 0) unprocessable(`字段 ${field} 必须是非空数组`, 400)
  return normalizeIds(value, field)
}

/**
 * Validate an id list that may legitimately be absent or empty (pure).
 *
 * `/delete` carries two independent lists and either may be empty — deleting an
 * empty workspace sends `sessionIds: []`, which must not be rejected as an
 * invalid empty array. Presence of at least one id across both lists is checked
 * by the caller.
 * @param {any} body - parsed request body.
 * @param {string} field - field name.
 * @returns {string[]} deduplicated safe ids, empty when absent.
 */
function optionalIds(body, field) {
  const value = body?.[field]
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) unprocessable(`字段 ${field} 必须是数组`, 400)
  if (value.length === 0) return []
  return normalizeIds(value, field)
}

/**
 * Validate and deduplicate one non-empty id array.
 * @param {any[]} value - array from the request body.
 * @param {string} field - field name, used in the error message.
 * @returns {string[]} deduplicated safe ids.
 */
function normalizeIds(value, field) {
  if (value.length > MAX_IDS) unprocessable(`一次最多清理 ${MAX_IDS} 项`, 400)
  const ids = []
  for (const item of value) {
    if (typeof item !== 'string' || !store.isSafeId(item)) unprocessable(`字段 ${field} 含有非法 id`, 400)
    ids.push(item)
  }
  return [...new Set(ids)]
}

/** Throw an HTTP-shaped error. */
function unprocessable(message, status) {
  const error = new Error(message)
  error.status = status
  throw error
}

/** Error message helper. */
function messageOf(error) {
  return error instanceof Error ? error.message : String(error)
}
