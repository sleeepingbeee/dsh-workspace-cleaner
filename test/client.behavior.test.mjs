/**
 * Sandbox behavior tests for the settings page.
 *
 * A minimal hooks runtime drives the page component against a fake inventory, so
 * batch sub-agent selection and the pinned header are asserted without a browser
 * and without touching the real DSH home.
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'

const SOURCE = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8')

const INVENTORY = {
  ok: true,
  home: 'C:\\sandbox\\.dsh',
  totals: { workspaces: 2, sessions: 4, bytes: 4096, subagents: 2 },
  warnings: [],
  orphans: [],
  workspaces: [
    {
      id: 'ws-a',
      title: '工作区 A',
      path: 'C:\\sandbox\\A',
      bytes: 2048,
      updatedAt: 5000,
      sessions: [
        {
          id: 'main-1',
          title: '主对话一',
          updatedAt: 1000,
          subagent: false,
          fork: false,
          bytes: 800,
          children: [
            { id: 'sub-1', title: '子代理一', updatedAt: 1000, subagent: true, fork: false, bytes: 100, children: [] },
            { id: 'sub-2', title: '子代理二', updatedAt: 3000, subagent: true, fork: false, bytes: 100, children: [] },
          ],
        },
      ],
    },
    {
      id: 'ws-b',
      title: '工作区 B',
      path: 'C:\\sandbox\\B',
      bytes: 4096,
      updatedAt: 2000,
      sessions: [{ id: 'main-2', title: '主对话二', subagent: false, fork: false, bytes: 200, children: [] }],
    },
  ],
}

function sameDeps(previous, next) {
  if (previous === undefined || next === undefined) return false
  return previous.length === next.length && previous.every((value, index) => Object.is(value, next[index]))
}

/** Minimal React hooks runtime: persistent slots, one cursor per render pass. */
function createRuntime() {
  const slots = []
  let cursor = 0
  let dirty = false
  let pendingEffects = []

  const api = {
    createElement(type, props, ...children) {
      return { type, props: props ?? {}, children: children.flat(Infinity) }
    },
    Fragment: 'fragment',
    useState(initial) {
      const index = cursor++
      if (!(index in slots)) {
        slots[index] = { kind: 'state', value: typeof initial === 'function' ? initial() : initial }
      }
      const slot = slots[index]
      const set = (next) => {
        const value = typeof next === 'function' ? next(slot.value) : next
        if (Object.is(value, slot.value)) return
        slot.value = value
        dirty = true
      }
      return [slot.value, set]
    },
    useEffect(effect, deps) {
      const index = cursor++
      const previous = slots[index]
      const changed = previous === undefined || previous.kind !== 'effect' || !sameDeps(previous.deps, deps)
      slots[index] = { kind: 'effect', deps }
      if (changed) pendingEffects.push(effect)
    },
    useMemo(factory, deps) {
      const index = cursor++
      const previous = slots[index]
      if (previous === undefined || previous.kind !== 'memo' || !sameDeps(previous.deps, deps)) {
        slots[index] = { kind: 'memo', deps, value: factory() }
      }
      return slots[index].value
    },
    useCallback(fn, deps) {
      return api.useMemo(() => fn, deps)
    },
    useRef(value) {
      const index = cursor++
      if (!(index in slots)) slots[index] = { kind: 'ref', current: value }
      return slots[index]
    },
  }

  return {
    api,
    begin() {
      cursor = 0
      pendingEffects = []
      dirty = false
    },
    end() {
      return pendingEffects
    },
    isDirty: () => dirty,
  }
}

function textOf(node) {
  if (node === null || node === undefined || node === false || node === true) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join(' ')
  if (typeof node === 'object' && Array.isArray(node.children)) return textOf(node.children)
  return ''
}

function collect(node, out = []) {
  if (node === null || node === undefined || typeof node !== 'object') return out
  if (Array.isArray(node)) {
    for (const child of node) collect(child, out)
    return out
  }
  out.push(node)
  collect(node.children, out)
  return out
}

function withFakeDom(run) {
  const fakeDocument = {
    head: { append() {}, appendChild() {} },
    querySelector() {
      return null
    },
    createElement() {
      const attributes = new Map()
      return {
        textContent: '',
        setAttribute: (name, value) => attributes.set(name, value),
        getAttribute: (name) => attributes.get(name),
      }
    },
  }
  const fakeWindow = {
    __ModuleLoader__: { load() {} },
    document: fakeDocument,
    navigator: { language: 'zh-CN' },
    addEventListener() {},
    setTimeout,
  }
  const previousWindow = globalThis.window
  const previousDocument = globalThis.document
  globalThis.window = fakeWindow
  globalThis.document = fakeDocument
  try {
    return run(fakeWindow, fakeDocument)
  } finally {
    globalThis.window = previousWindow
    globalThis.document = previousDocument
  }
}

/** Mount the page against an inventory (defaults to INVENTORY) and return inspection helpers. */
async function mountPage(inventory = INVENTORY) {
  const runtime = createRuntime()
  let loaded = null
  withFakeDom((fakeWindow, fakeDocument) => {
    fakeWindow.__ModuleLoader__.load = (definition) => {
      loaded = definition
    }
    new Function('window', 'document', 'navigator', SOURCE)(fakeWindow, fakeDocument, fakeWindow.navigator)
  })
  assert.ok(loaded, 'client.js must register with the module loader')

  const module = loaded.factory(() => runtime.api)
  let page = null
  module.apply({
    slots: {
      inject: (key, callback) => callback(),
      register: (entry, component) => {
        if (entry.name === 'settings.section') page = component
        return () => {}
      },
    },
  })
  assert.equal(typeof page, 'function')

  const previousFetch = globalThis.fetch
  globalThis.fetch = async (input) => {
    assert.match(String(input), /\/inventory$/)
    return { ok: true, status: 200, json: async () => inventory }
  }

  let tree
  const render = () => {
    runtime.begin()
    tree = page({})
    for (const effect of runtime.end()) effect()
  }
  render()

  const view = {
    get tree() {
      return tree
    },
    text() {
      return textOf(tree)
    },
    nodes() {
      return collect(tree)
    },
    async settle() {
      for (let round = 0; round < 3; round += 1) {
        await new Promise((resolve) => setTimeout(resolve, 0))
        for (let pass = 0; pass < 20 && runtime.isDirty(); pass += 1) render()
      }
    },
    flush() {
      for (let pass = 0; pass < 20 && runtime.isDirty(); pass += 1) render()
    },
    button(label) {
      // Icon buttons carry no text: the visible affordance is the chevron, so
      // fall back to the aria-label that names the action.
      const node = view.nodes().find(
        (candidate) =>
          candidate.type === 'button' &&
          (textOf(candidate).includes(label) || String(candidate.props['aria-label'] ?? '').includes(label)),
      )
      assert.ok(node, `button not found: ${label}\nrendered: ${view.text()}`)
      return node
    },
    checkbox(label) {
      const node = view.nodes().find(
        (candidate) => candidate.props && candidate.props.label === label && 'checked' in candidate.props,
      )
      assert.ok(node, `checkbox not found: ${label}`)
      return node
    },
    /** Open every folded conversation so hidden sub-agent rows become visible. */
    expandAll() {
      for (const node of view.nodes()) {
        if (node.type === 'button' && /^展开 \d+ 个子对话$/.test(String(node.props['aria-label'] ?? '').trim())) {
          node.props.onClick()
          view.flush()
          return view.expandAll()
        }
      }
    },
    search() {
      const node = view.nodes().find((candidate) => candidate.props && candidate.props.className === 'wscl-search')
      assert.ok(node, 'search input not found')
      return node
    },
    sortSelect(label) {
      const node = view
        .nodes()
        .find((candidate) => candidate.props && candidate.props.className === 'wscl-sort' && textOf(candidate).includes(label))
      assert.ok(node, `sort select not found: ${label}`)
      return node.children.find((child) => child && child.type === 'select')
    },
    chip(label) {
      const node = view.nodes().find(
        (candidate) => candidate.type === 'button' && candidate.props.className === 'wscl-chip' && textOf(candidate).trim() === label,
      )
      assert.ok(node, `chip not found: ${label}`)
      return node
    },
    restore() {
      globalThis.fetch = previousFetch
    },
  }

  await view.settle()
  return view
}

test('the header block stays outside the scrolling list', async () => {
  assert.match(SOURCE, /\.wscl-root \{[^}]*height: 100%/)
  assert.match(SOURCE, /\.wscl-scroll \{[^}]*overflow-y: auto/)
  // Double insurance: if the panel column ever reports an auto height, the
  // sticky rule still pins the block against the panel's own scroll area.
  assert.match(SOURCE, /\.wscl-sticky \{[^}]*position: sticky/)
  const view = await mountPage()
  try {
    const root = view.tree
    assert.equal(root.props.className, 'wscl-root')
    const head = root.children[0]
    assert.equal(head.props.className, 'wscl-sticky')
    const headText = textOf(head)
    assert.match(headText, /工作区与对话清理/)
    assert.match(headText, /已选 0 个工作区、0 个对话/)
    assert.match(headText, /删除所选/)
    // The scrolling viewport owns the list; the pinned block never scrolls.
    const scroll = root.children[1]
    assert.equal(scroll.props.className, 'wscl-scroll')
    assert.match(textOf(scroll), /工作区 A/)
    assert.doesNotMatch(textOf(scroll), /删除所选/)
  } finally {
    view.restore()
  }
})

test('the row button selects and clears only that conversation sub-agents', async () => {
  const view = await mountPage()
  view.expandAll()
  try {
    assert.match(view.text(), /(?<!取消)全选子代理（2）/)
    assert.equal(view.checkbox('子代理一').props.checked, false)

    view.button('全选子代理（2）').props.onClick()
    view.flush()
    assert.match(view.text(), /已选 0 个工作区、2 个对话/)
    assert.equal(view.checkbox('子代理一').props.checked, true)
    assert.equal(view.checkbox('子代理二').props.checked, true)
    assert.equal(view.checkbox('主对话一').props.checked, false)
    assert.match(view.text(), /取消全选子代理（2）/)

    view.button('取消全选子代理（2）').props.onClick()
    view.flush()
    assert.match(view.text(), /已选 0 个工作区、0 个对话/)
    assert.equal(view.checkbox('子代理一').props.checked, false)
    assert.match(view.text(), /(?<!取消)全选子代理（2）/)
  } finally {
    view.restore()
  }
})

test('session rows keep the sub-agent button and metadata inline to the right of the title', async () => {
  const view = await mountPage()
  try {
    const row = view.nodes().find((node) => node.props && node.props.className === 'wscl-session')
    assert.ok(row, 'session row missing')
    const main = row.children.find((child) => child && child.props && child.props.className === 'wscl-session-main')
    assert.ok(main, 'session title block missing')
    const button = row.children.find((child) => child && child.props && child.props.className === 'wscl-mini')
    assert.ok(button, 'sub-agent button should sit beside the title')
    assert.equal(textOf(button), '全选子代理（2）')
    const meta = row.children.find((child) => child && child.props && child.props.className === 'wscl-session-meta')
    assert.ok(meta, 'badges and size should share one metadata row')
    assert.ok(meta.children.some((child) => child && child.props && child.props.className === 'wscl-session-size'))
    assert.ok(row.children.indexOf(main) < row.children.indexOf(button), 'title should come before the button')
    assert.ok(row.children.indexOf(button) < row.children.indexOf(meta), 'metadata should come after the button')
    // The row stays horizontal; only the title is capped and truncated.
    assert.match(SOURCE, /\.wscl-session \{[^}]*flex-wrap: nowrap/)
    assert.match(SOURCE, /\.wscl-session-main \{[^}]*flex: 1 1 0/)
    assert.match(SOURCE, /\.wscl-session-title \{[^}]*max-width: min\(320px, 100%\)/)
  } finally {
    view.restore()
  }
})

test('long conversation titles scroll only when their text overflows on hover', async () => {
  const view = await mountPage()
  try {
    const title = view.nodes().find((node) => node.props && String(node.props.className).includes('wscl-session-title'))
    assert.ok(title, 'session title missing')
    assert.equal(typeof title.props.onMouseEnter, 'function')
    assert.equal(typeof title.props.onMouseLeave, 'function')
    const text = title.children.find((child) => child && child.props && child.props.className === 'wscl-marquee-text')
    assert.ok(text, 'title should wrap its text for the marquee animation')

    const style = {}
    const classes = new Set(String(title.props.className).split(' '))
    const host = {
      clientWidth: 180,
      querySelector: (selector) => (selector === '.wscl-marquee-text' ? { scrollWidth: 480 } : null),
      style: {
        setProperty: (name, value) => {
          style[name] = value
        },
        removeProperty: (name) => {
          delete style[name]
        },
      },
      classList: {
        add: (name) => classes.add(name),
        remove: (name) => classes.delete(name),
      },
    }
    title.props.onMouseEnter({ currentTarget: host })
    assert.equal(style['--wscl-marquee-distance'], '300px')
    assert.equal(style['--wscl-marquee-duration'], '6.50s')
    assert.ok(classes.has('wscl-marquee-active'))

    title.props.onMouseLeave({ currentTarget: host })
    assert.equal(classes.has('wscl-marquee-active'), false)
    assert.equal(style['--wscl-marquee-distance'], undefined)
    assert.equal(style['--wscl-marquee-duration'], undefined)

    host.querySelector = () => ({ scrollWidth: 170 })
    title.props.onMouseEnter({ currentTarget: host })
    assert.equal(classes.has('wscl-marquee-active'), false, 'short titles should not animate')

    assert.match(SOURCE, /@keyframes wscl-marquee-scroll/)
    assert.match(SOURCE, /\.wscl-marquee-active \.wscl-marquee-text \{[^}]*animation: wscl-marquee-scroll/)
  } finally {
    view.restore()
  }
})

test('the row button cannot clear sub-agents while the conversation is checked', async () => {
  const view = await mountPage()
  view.expandAll()
  try {
    view.checkbox('主对话一').props.onChange(true)
    view.flush()
    assert.equal(view.checkbox('主对话一').props.checked, true)
    assert.equal(view.checkbox('子代理一').props.checked, true)
    assert.match(view.text(), /已选 0 个工作区、3 个对话/)

    const locked = view.button('取消全选子代理（2）')
    assert.equal(locked.props.disabled, true)
    assert.match(locked.props.title, /不能取消全选/)
    locked.props.onClick()
    view.flush()
    // Even a synthetic click leaves the whole conversation checked.
    assert.match(view.text(), /已选 0 个工作区、3 个对话/)
    assert.equal(view.checkbox('主对话一').props.checked, true)
    assert.equal(view.checkbox('子代理一').props.checked, true)
    assert.equal(view.checkbox('子代理二').props.checked, true)

    // Unchecking the conversation releases the lock, so the row button works
    // on its own again.
    view.checkbox('主对话一').props.onChange(false)
    view.flush()
    assert.match(view.text(), /已选 0 个工作区、0 个对话/)
    const free = view.button('全选子代理（2）')
    assert.equal(free.props.disabled, false)
    free.props.onClick()
    view.flush()
    assert.match(view.text(), /已选 0 个工作区、2 个对话/)
    const clear = view.button('取消全选子代理（2）')
    assert.equal(clear.props.disabled, false)
    clear.props.onClick()
    view.flush()
    assert.match(view.text(), /已选 0 个工作区、0 个对话/)
  } finally {
    view.restore()
  }
})

test('a fork is listed as a top-level row without indentation', async () => {
  const inventory = {
    ok: true,
    home: 'C:\\sandbox\\.dsh',
    totals: { workspaces: 1, sessions: 4, bytes: 1000, subagents: 2, forks: 1 },
    warnings: [],
    orphans: [],
    workspaces: [
      {
        id: 'ws-fork',
        title: '工作区 Fork',
        path: 'C:\\sandbox\\F',
        bytes: 1000,
        updatedAt: 1000,
        sessions: [
          {
            id: 'main-f',
            title: '原对话',
            subagent: false,
            fork: false,
            bytes: 300,
            children: [{ id: 'sub-f', title: '原对话的子代理', subagent: true, fork: false, bytes: 100, children: [] }],
          },
          {
            id: 'fork-f',
            title: '分叉对话',
            subagent: false,
            fork: true,
            bytes: 500,
            children: [{ id: 'fork-sub', title: '分叉的子代理', subagent: true, fork: false, bytes: 100, children: [] }],
          },
        ],
      },
    ],
  }
  const view = await mountPage(inventory)
  try {
    // The fork row is visible without expanding the source conversation.
    assert.match(view.text(), /原对话/)
    assert.match(view.text(), /分叉对话/)
    assert.match(view.text(), /分叉/)
    assert.doesNotMatch(view.text(), /原对话的子代理/)

    view.expandAll()
    const rowOf = (label) => {
      const row = view
        .nodes()
        .find((node) => node.props && node.props.className === 'wscl-session' && textOf(node).includes(label))
      assert.ok(row, `session row not found: ${label}`)
      return row
    }
    const leadWidth = (label) => {
      const row = rowOf(label)
      const lead = row.children.find((child) => child && child.props && child.props.className === 'wscl-session-lead')
      assert.ok(lead, `session lead missing: ${label}`)
      return lead.props.style.width
    }
    assert.equal(leadWidth('原对话'), '22px')
    assert.equal(leadWidth('分叉对话'), '22px', 'a fork row starts at the same indent as a root row')
    assert.equal(leadWidth('原对话的子代理'), '40px')
    assert.equal(leadWidth('分叉的子代理'), '40px')
  } finally {
    view.restore()
  }
})

test('a single-conversation workspace is not checked when its only conversation is checked', async () => {
  const view = await mountPage()
  view.expandAll()
  try {
    // Workspace B has exactly one conversation.
    view.checkbox('主对话二').props.onChange(true)
    view.flush()
    assert.match(view.text(), /已选 0 个工作区、1 个对话/)
    assert.equal(view.checkbox('主对话二').props.checked, true)
    assert.equal(view.checkbox('工作区 B').props.checked, false)
    assert.equal(Boolean(view.checkbox('工作区 B').props.indeterminate), false)

    view.checkbox('主对话二').props.onChange(false)
    view.flush()
    // The workspace checkbox itself still selects and clears the workspace.
    view.checkbox('工作区 B').props.onChange(true)
    view.flush()
    assert.match(view.text(), /已选 1 个工作区、0 个对话/)
    assert.equal(view.checkbox('工作区 B').props.checked, true)
    assert.equal(view.checkbox('主对话二').props.disabled, true)
    view.checkbox('工作区 B').props.onChange(false)
    view.flush()
    assert.match(view.text(), /已选 0 个工作区、0 个对话/)
    assert.equal(view.checkbox('工作区 B').props.checked, false)
    assert.equal(view.checkbox('主对话二').props.disabled, false)

    // Workspace A has one top-level conversation that owns sub-agents: checking
    // that conversation checks its whole subtree but still not the workspace.
    view.checkbox('主对话一').props.onChange(true)
    view.flush()
    assert.match(view.text(), /已选 0 个工作区、3 个对话/)
    assert.equal(view.checkbox('主对话一').props.checked, true)
    assert.equal(view.checkbox('子代理一').props.checked, true)
    assert.equal(view.checkbox('子代理二').props.checked, true)
    assert.equal(view.checkbox('工作区 A').props.checked, false)
    assert.equal(Boolean(view.checkbox('工作区 A').props.indeterminate), false)
  } finally {
    view.restore()
  }
})

test('the row button unchecks a workspace that covered the sub-agents', async () => {
  const view = await mountPage()
  view.expandAll()
  try {
    view.checkbox('工作区 A').props.onChange(true)
    view.flush()
    assert.equal(view.checkbox('工作区 A').props.checked, true)
    assert.equal(view.checkbox('子代理一').props.disabled, true)

    view.button('全选子代理（2）').props.onClick()
    view.flush()
    assert.equal(view.checkbox('工作区 A').props.checked, false)
    assert.equal(view.checkbox('子代理一').props.disabled, false)
    assert.equal(view.checkbox('子代理一').props.checked, true)
    assert.equal(view.checkbox('子代理二').props.checked, true)
    assert.match(view.text(), /已选 0 个工作区、2 个对话/)
  } finally {
    view.restore()
  }
})

test('the selection dialog counts the row-selected sub-agents', async () => {
  const view = await mountPage()
  view.expandAll()
  try {
    view.button('全选子代理（2）').props.onClick()
    view.flush()
    view.button('删除所选').props.onClick()
    view.flush()
    assert.match(view.text(), /2 个对话（会话记录、日志、投影缓存）/)
    assert.match(view.text(), /确认删除/)
  } finally {
    view.restore()
  }
})

test('sub-agent rows are folded by default and expand on demand', async () => {
  const view = await mountPage()
  try {
    assert.doesNotMatch(view.text(), /子代理一/)
    view.button('展开 2 个子对话').props.onClick()
    view.flush()
    assert.match(view.text(), /子代理一/)
    view.button('收起 2 个子对话').props.onClick()
    view.flush()
    assert.doesNotMatch(view.text(), /子代理一/)
  } finally {
    view.restore()
  }
})

test('search keeps matching rows and their ancestors only', async () => {
  const view = await mountPage()
  try {
    view.search().props.onChange({ target: { value: '子代理二' } })
    view.flush()
    assert.match(view.text(), /子代理二/)
    // The ancestor stays visible so the indent of the hit survives.
    assert.match(view.text(), /主对话一/)
    assert.doesNotMatch(view.text(), /主对话二/)
    assert.match(view.text(), /匹配 1 个对话/)
  } finally {
    view.restore()
  }
})

test('the sub-agent chip lists every sub-agent row', async () => {
  const view = await mountPage()
  try {
    view.chip('子代理').props.onClick()
    view.flush()
    assert.equal(view.chip('子代理').props['aria-pressed'], true)
    assert.match(view.text(), /子代理一/)
    assert.match(view.text(), /子代理二/)
    assert.doesNotMatch(view.text(), /主对话二/)
    assert.match(view.text(), /匹配 2 个对话/)
  } finally {
    view.restore()
  }
})

test('clearing the filters restores the full list', async () => {
  const view = await mountPage()
  try {
    view.chip('子代理').props.onClick()
    view.flush()
    assert.doesNotMatch(view.text(), /工作区 B/)
    view.button('清空筛选').props.onClick()
    view.flush()
    assert.match(view.text(), /工作区 B/)
    assert.doesNotMatch(view.text(), /匹配 \d+ 个对话/)
  } finally {
    view.restore()
  }
})

test('a workspace folds all its conversations, unfolded by default', async () => {
  const view = await mountPage()
  try {
    assert.match(view.text(), /主对话一/)
    view.button('折叠这个工作区的全部对话').props.onClick()
    view.flush()
    assert.doesNotMatch(view.text(), /主对话一/)
    assert.match(view.text(), /已折叠 3 个对话/)
    view.button('展开这个工作区的全部对话').props.onClick()
    view.flush()
    assert.match(view.text(), /主对话一/)
  } finally {
    view.restore()
  }
})

test('the workspace row shows a folder glyph and the fold toggle sits on the left', async () => {
  const view = await mountPage()
  try {
    const folderToggle = () =>
      view.nodes().find((node) => node.type === 'button' && node.props.className === 'wscl-project-toggle')
    const folderOf = (toggle) => toggle.children.find((child) => child && child.props && String(child.props.className).includes('wscl-folder'))

    const toggle = folderToggle()
    assert.ok(toggle, 'workspace toggle missing')
    // The folder glyph and the chevron are visible side by side, not swapped.
    const htmlOf = (node) => node.props.dangerouslySetInnerHTML.__html
    const openHtml = htmlOf(folderOf(toggle))
    // The DSH sidebar glyphs are 16px and the open variant carries a soft fill.
    assert.match(openHtml, /viewBox="0 0 16 16"/)
    assert.match(openHtml, /opacity="0\.16"/)
    assert.ok(
      toggle.children.some((child) => child && child.props && String(child.props.className).includes('wscl-chevron')),
      'chevron should sit next to the folder glyph',
    )

    view.button('折叠这个工作区的全部对话').props.onClick()
    view.flush()
    const closedHtml = htmlOf(folderOf(folderToggle()))
    assert.notEqual(closedHtml, openHtml)
    assert.match(closedHtml, /viewBox="0 0 16 16"/)
    assert.doesNotMatch(closedHtml, /opacity="0\.16"/)

    view.button('展开这个工作区的全部对话').props.onClick()
    view.flush()
    view.expandAll()
    const leads = view.nodes().filter((node) => node.props && node.props.className === 'wscl-session-lead')
    assert.ok(leads.length > 0, 'session lead slot missing')
    const rowToggle = leads
      .flatMap((lead) => lead.children)
      .find((child) => child && child.props && child.props['aria-label'] === '收起 2 个子对话')
    assert.ok(rowToggle, 'sub-agent fold toggle is not in the left lead slot')
    assert.equal(rowToggle.props.className, 'wscl-icon-button')
  } finally {
    view.restore()
  }
})

test('sorting by size reorders the workspaces', async () => {
  const view = await mountPage()
  try {
    assert.ok(view.text().indexOf('工作区 A') < view.text().indexOf('工作区 B'))
    view.sortSelect('工作区排序').props.onChange({ target: { value: 'size' } })
    view.flush()
    assert.ok(view.text().indexOf('工作区 B') < view.text().indexOf('工作区 A'))
  } finally {
    view.restore()
  }
})

test('an empty result set explains how to recover', async () => {
  const view = await mountPage()
  try {
    view.search().props.onChange({ target: { value: '没有这样的对话' } })
    view.flush()
    assert.match(view.text(), /没有匹配的对话/)
  } finally {
    view.restore()
  }
})

test('the sort key orders workspaces first and conversations second', async () => {
  const view = await mountPage()
  try {
    view.expandAll()
    const at = (label) => view.text().indexOf(label)
    // Default order: workspace A, then workspace B; sub-agent one before two.
    assert.ok(at('工作区 A') < at('工作区 B'))
    assert.ok(at('子代理一') < at('子代理二'))

    // Both levels are independent selects, each with its own key.
    view.sortSelect('对话排序').props.onChange({ target: { value: 'recent' } })
    view.flush()
    assert.ok(at('子代理二') < at('子代理一'))
    assert.ok(at('工作区 A') < at('工作区 B'))

    view.sortSelect('工作区排序').props.onChange({ target: { value: 'size' } })
    view.flush()
    assert.ok(at('工作区 B') < at('工作区 A'))
    assert.ok(at('子代理二') < at('子代理一'))
  } finally {
    view.restore()
  }
})

test('a workspace shows every folder and marks only the missing ones', async () => {
  const inventory = {
    ok: true,
    home: 'C:\\sandbox\\.dsh',
    totals: { workspaces: 1, sessions: 0, bytes: 0 },
    warnings: [],
    orphans: [],
    workspaces: [
      {
        id: 'ws-multi',
        title: '多目录工作区',
        path: 'C:\\sandbox\\A',
        paths: ['C:\\sandbox\\A', 'C:\\sandbox\\gone'],
        folders: [
          { path: 'C:\\sandbox\\A', exists: true },
          { path: 'C:\\sandbox\\gone', exists: false },
        ],
        missing: false,
        missingPaths: ['C:\\sandbox\\gone'],
        bytes: 0,
        updatedAt: 1000,
        sessions: [],
      },
    ],
  }
  const view = await mountPage(inventory)
  try {
    const present = view.nodes().find((node) => node.props?.title === 'C:\\sandbox\\A')
    assert.ok(present, 'the existing folder is rendered')
    assert.equal(present.props.className, 'wscl-card-path')
    const gone = view.nodes().find((node) => node.props?.title === 'C:\\sandbox\\gone')
    assert.ok(gone, 'the missing folder is rendered')
    assert.equal(gone.props.className, 'wscl-card-path wscl-path-missing')
    assert.match(textOf(gone), /C:\\sandbox\\gone（目录缺失）/)
    // Badges is a function component, so read its props rather than rendered spans.
    const badgeTexts = view
      .nodes()
      .filter((node) => node.type?.name === 'Badges')
      .flatMap((node) => node.props.items.map((item) => item.text))
    assert.ok(badgeTexts.includes('部分目录缺失'), 'a partial miss gets its own badge')
    assert.ok(!badgeTexts.includes('目录缺失'), 'the workspace is not reported wholly missing')
  } finally {
    view.restore()
  }
})

test('search matches any folder of a workspace', async () => {
  const inventory = {
    ok: true,
    home: 'C:\\sandbox\\.dsh',
    totals: { workspaces: 1, sessions: 1, bytes: 0 },
    warnings: [],
    orphans: [],
    workspaces: [
      {
        id: 'ws-multi',
        title: '多目录工作区',
        path: 'C:\\sandbox\\A',
        paths: ['C:\\sandbox\\A', 'C:\\second'],
        bytes: 0,
        updatedAt: 1000,
        sessions: [{ id: 'main-3', title: '第三条对话', subagent: false, fork: false, bytes: 0, children: [] }],
      },
    ],
  }
  const view = await mountPage(inventory)
  try {
    view.search().props.onChange({ target: { value: 'second' } })
    view.flush()
    assert.match(view.text(), /第三条对话/)
  } finally {
    view.restore()
  }
})

/**
 * Load the client module against a fake ctx that exposes the contextMenus
 * service and the shell.overlay slot, then return handles to drive the
 * right-click delete flow.
 */
async function mountSessionDeleteMenu(inventory, deleteResponder) {
  const runtime = createRuntime()
  let loaded = null
  withFakeDom((fakeWindow, fakeDocument) => {
    fakeWindow.__ModuleLoader__.load = (definition) => {
      loaded = definition
    }
    new Function('window', 'document', 'navigator', SOURCE)(fakeWindow, fakeDocument, fakeWindow.navigator)
  })
  assert.ok(loaded, 'client.js must register with the module loader')

  const module = loaded.factory(() => runtime.api)
  let overlay = null
  let contribution = null
  const injectedSlots = []
  const requests = []
  module.apply({
    slots: {
      inject: (key, callback) => {
        injectedSlots.push(key)
        return callback()
      },
      register: (entry, component) => {
        if (entry.name === 'shell.overlay') overlay = component
        return () => {}
      },
    },
    inject: (deps, callback) => {
      assert.deepEqual(deps, ['contextMenus'])
      callback({
        contextMenus: {
          register: (entry) => {
            contribution = entry
            return () => {}
          },
        },
        effect: (fn) => fn(),
      })
    },
  })
  assert.ok(injectedSlots.includes('shell.overlay'), 'shell.overlay must be injected')
  assert.ok(overlay !== null, 'shell.overlay must get a component')
  assert.ok(contribution !== null, 'the session context menu must be registered')

  const previousFetch = globalThis.fetch
  globalThis.fetch = async (input, init) => {
    const url = String(input)
    const method = init?.method ?? 'GET'
    const body = init?.body === undefined ? null : JSON.parse(init.body)
    requests.push({ url, method, body })
    if (url.endsWith('/inventory')) {
      return { ok: true, status: 200, json: async () => inventory }
    }
    if (url.endsWith('/delete-sessions')) {
      const payload = await deleteResponder(body, requests.length)
      return { ok: payload.ok !== false, status: 200, json: async () => payload }
    }
    throw new Error(`unexpected request: ${url}`)
  }

  let tree = null
  const render = () => {
    runtime.begin()
    tree = overlay({})
    for (const effect of runtime.end()) effect()
  }
  render()

  const view = {
    requests,
    contribution,
    text() {
      return textOf(tree)
    },
    nodes() {
      return collect(tree)
    },
    async settle() {
      for (let round = 0; round < 4; round += 1) {
        await new Promise((resolve) => setTimeout(resolve, 0))
        for (let pass = 0; pass < 20 && runtime.isDirty(); pass += 1) render()
      }
    },
    button(label) {
      const node = view
        .nodes()
        .find((candidate) => candidate.type === 'button' && textOf(candidate).includes(label))
      assert.ok(node, `button not found: ${label}\nrendered: ${view.text()}`)
      return node
    },
    restore() {
      globalThis.fetch = previousFetch
    },
  }
  return view
}

function sessionDeleteInventory(session) {
  return {
    ok: true,
    home: 'C:\\sandbox\\.dsh',
    totals: { workspaces: 1, sessions: 2, bytes: 4096, subagents: 1 },
    warnings: [],
    orphans: [],
    workspaces: [
      {
        id: 'ws-menu',
        title: 'Menu workspace',
        path: 'C:\\sandbox\\A',
        bytes: 4096,
        updatedAt: 1000,
        sessions: [session],
      },
    ],
  }
}

test('the sidebar context menu offers a separated danger delete entry', async () => {
  const session = { id: 'main-x', title: 'Parent talk', subagent: false, fork: false, bytes: 1000, children: [] }
  const view = await mountSessionDeleteMenu(sessionDeleteInventory(session), async () => ({ ok: true }))
  try {
    assert.equal(view.contribution.target, 'session')
    assert.equal(view.contribution.id, 'workspace-cleaner.delete-session')
    // After the built-in archive action (order 600) and separated from it.
    assert.ok(view.contribution.order > 600)
    const actions = await view.contribution.resolve(
      { sessionId: 'main-x', displayTitle: 'Parent talk' },
      new AbortController().signal,
    )
    assert.equal(actions.length, 1)
    const action = actions[0]
    assert.equal(action.label, '删除对话')
    assert.equal(action.danger, true)
    assert.equal(action.separatorBefore, true)
    assert.equal(action.afterContent, true)
    assert.equal(typeof action.run, 'function')
  } finally {
    view.restore()
  }
})

test('right-click delete confirms with size, folded sub-agents, and reuses the host route', async () => {
  const session = {
    id: 'main-x',
    title: 'Parent talk',
    subagent: false,
    fork: false,
    bytes: 1000,
    children: [
      { id: 'sub-a', title: 'Child A', subagent: true, fork: false, bytes: 500, children: [] },
      { id: 'fork-a', title: 'Fork B', subagent: false, fork: true, bytes: 300, children: [] },
    ],
  }
  const view = await mountSessionDeleteMenu(sessionDeleteInventory(session), async () => ({
    ok: true,
    deleted: [{ id: 'main-x' }, { id: 'sub-a' }],
    failures: [],
    warnings: [],
    totals: { sessions: 2, bytes: 1500 },
  }))
  try {
    const action = (
      await view.contribution.resolve(
        { sessionId: 'main-x', displayTitle: 'Parent talk' },
        new AbortController().signal,
      )
    )[0]
    await action.run()
    await view.settle()
    assert.deepEqual(view.requests.map((request) => `${request.method} ${request.url.replace(/^.*\/workspace-cleaner/u, '')}`), [
      'GET /inventory',
    ])
    assert.match(view.text(), /确认删除/)
    assert.match(view.text(), /Parent talk/)
    assert.match(view.text(), /2 个对话/)
    assert.match(view.text(), /预计释放 1\.5 KB/)
    assert.match(view.text(), /1 个子 agent 对话/)
    assert.doesNotMatch(view.text(), /正在运行的对话/)

    view.button('确认删除').props.onClick()
    await view.settle()
    const deleteRequest = view.requests[1]
    assert.equal(deleteRequest.method, 'POST')
    assert.match(deleteRequest.url, /\/api\/workspace-cleaner\/delete-sessions$/)
    assert.deepEqual(deleteRequest.body, { sessionIds: ['main-x'], force: false })
    assert.match(view.text(), /删除结果/)
    assert.match(view.text(), /已删除 0 个工作区、2 个对话，释放 1\.5 KB/)

    view.button('关闭').props.onClick()
    await view.settle()
    assert.equal(view.text(), '')
  } finally {
    view.restore()
  }
})

test('right-click delete notes a running conversation and sends force', async () => {
  const session = { id: 'live-a', title: 'Live talk', subagent: false, fork: false, bytes: 2048, live: true, children: [] }
  const view = await mountSessionDeleteMenu(sessionDeleteInventory(session), async () => ({
    ok: true,
    deleted: [{ id: 'live-a' }],
    failures: [],
    totals: { sessions: 1, bytes: 2048 },
  }))
  try {
    const action = (
      await view.contribution.resolve(
        { sessionId: 'live-a', displayTitle: 'Live talk' },
        new AbortController().signal,
      )
    )[0]
    await action.run()
    await view.settle()
    assert.match(view.text(), /其中包含正在运行的对话：删除前会尝试停止它。/)
    view.button('确认删除').props.onClick()
    await view.settle()
    assert.deepEqual(view.requests[1].body, { sessionIds: ['live-a'], force: true })
    assert.match(view.text(), /已删除 0 个工作区、1 个对话，释放 2\.0 KB/)
  } finally {
    view.restore()
  }
})

test('right-click delete asks for force again when the host reports a protected conversation', async () => {
  const session = { id: 'race-a', title: 'Race talk', subagent: false, fork: false, bytes: 512, children: [] }
  const responses = [
    {
      ok: false,
      deleted: [],
      failures: [{ id: 'race-a', title: 'Race talk', error: '该会话正在运行，需要先确认强制删除', needsForce: true }],
      totals: { sessions: 0, bytes: 0 },
    },
    {
      ok: true,
      deleted: [{ id: 'race-a' }],
      failures: [],
      totals: { sessions: 1, bytes: 512 },
    },
  ]
  const view = await mountSessionDeleteMenu(sessionDeleteInventory(session), async () => responses.shift())
  try {
    const action = (
      await view.contribution.resolve(
        { sessionId: 'race-a', displayTitle: 'Race talk' },
        new AbortController().signal,
      )
    )[0]
    await action.run()
    await view.settle()
    view.button('确认删除').props.onClick()
    await view.settle()
    assert.match(view.text(), /有正在运行或受保护的条目/)
    assert.match(view.text(), /该会话正在运行，需要先确认强制删除/)
    view.button('强制删除').props.onClick()
    await view.settle()
    assert.equal(view.requests[2].body.force, true)
    assert.match(view.text(), /已删除 0 个工作区、1 个对话，释放 512 B/)
  } finally {
    view.restore()
  }
})
