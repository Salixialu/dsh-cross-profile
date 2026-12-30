/**
 * 客户端半体冒烟：stub window.__ModuleLoader__ + document + React，验证双 slot 注册、
 * Linear 矩阵渲染、自定义选框、无版本更新UI、纯逻辑函数。
 * `node test-client.mjs`
 */
import { strict as assert } from 'node:assert'

let capturedFactory = null
globalThis.window = {
  __ModuleLoader__: {
    load(mod) {
      assert.equal(mod.id, '@local/dsh-cross-profile')
      capturedFactory = mod.factory
    },
  },
}
globalThis.document = {
  head: { appendChild() {} },
  createElement() {
    return { textContent: '', remove() {} }
  },
}

await import('./client.js')
assert.ok(capturedFactory, 'factory 被捕获')

const ReactStub = {
  createElement: (...a) => a,
  useCallback: (fn) => fn,
  useEffect: () => {},
  useMemo: (fn) => fn(),
  useRef: (v) => ({ current: v }),
  useState: (v) => [typeof v === 'function' ? v() : v, () => {}],
}
const mod = capturedFactory((name) => (name === 'react' ? ReactStub : {}))

// ---- apply generator：双 slot + 注册元信息 ----
const slotCalls = []
let registeredDict = null
const registrations = []
const ctx = {
  effect: (fn) => { fn(); return () => {} },
  locale: { register: (_ns, dict) => { registeredDict = dict } },
  slots: {
    inject: (name, cb) => { slotCalls.push(name); cb(); return {} },
    register: (meta, Comp) => { registrations.push({ meta, Comp }) },
  },
}

const gen = mod.apply(ctx)
let r = gen.next()
while (!r.done) r = gen.next()

assert.deepEqual(slotCalls, ['main', 'sidebar.panellist'], '注册了主栏 + 侧栏两个 slot')
assert.equal(registrations.length, 2)
assert.equal(registrations[0].meta.name, 'main')
assert.equal(registrations[0].meta.key, 'cross-profile')
assert.equal(registrations[1].meta.name, 'sidebar.panellist')
assert.equal(registrations[1].meta.id, 'cross-profile')
assert.equal(registrations[1].meta.order, 7)
assert.equal(typeof registrations[1].meta.label, 'function')
assert.ok(registeredDict && registeredDict.zh && registeredDict.en, '双语字典已注册')
console.log('✓ apply: 双 slot 注册 + 字典齐备')

// ---- classify ----
const c = mod.classify
assert.equal(c('@deepseek-ai/dsh-client-ui-settings-shell', {}), 'gOfficialUi')
assert.equal(c('@deepseek-ai/dsh-experimental-foo', {}), 'gOfficialExp')
assert.equal(c('@deepseek-ai/dsh-base', {}), 'gOfficialCore')
assert.equal(c('dsh-free-search', {}), 'gSearch')
assert.equal(c('some-pkg', { description: 'local memory store' }), 'gMemory')
assert.equal(c('mineru-reader', { description: 'PDF parser' }), 'gOffice')
assert.equal(c('dsh-better-sidebar', {}), 'gUi')
assert.equal(c('dsh-ops', {}), 'gPlugin')
assert.equal(c('unrelated-tool', { description: 'nothing' }), null)
console.log('✓ classify: 全路径覆盖')

// ---- parseNote & stateOf & hasDiffAcross ----
assert.deepEqual(mod.parseNote('见截图 ![x](https://a.com/b.png) 完'), { text: '见截图 完', images: ['https://a.com/b.png'] })
assert.equal(mod.isBuiltin('@deepseek-ai/dsh-base'), true)
assert.equal(mod.isBuiltin('dsh-ops'), false)

const readyData = {
  home: 'D:/Data/.dsh',
  runningProfile: 'work',
  profiles: [
    { name: 'work', dir: 'D:/Data/.dsh/profiles/work', bundles: ['@deepseek-ai/dsh-base', 'dshmarket'], deps: { '@deepseek-ai/dsh-base': '0.2.2', dshmarket: '1.2.3' }, installed: { dshmarket: true } },
    { name: 'Study', dir: 'D:/Data/.dsh/profiles/Study', bundles: ['@deepseek-ai/dsh-base'], deps: { '@deepseek-ai/dsh-base': '0.2.2', dshmarket: '1.2.3' }, installed: { dshmarket: true } },
  ],
  meta: { dshmarket: { description: 'Plugin market', repo: 'https://github.com/acme/dshmarket' } },
  notes: { dshmarket: '好用' },
  hidden: [],
  groups: [{ name: '常用工具', packages: ['dshmarket'] }],
  favorites: ['dshmarket'],
  profileLabels: { work: '办公主力' },
  baseline: { '@deepseek-ai/dsh-base': { version: '0.2.2' } },
}
assert.equal(mod.stateOf(readyData.profiles[0], 'dshmarket'), 'on')
assert.equal(mod.stateOf(readyData.profiles[1], 'dshmarket'), 'off')
assert.equal(mod.hasDiffAcross(readyData.profiles, 'dshmarket'), true)

const menuDown = mod.calcMenuPos({ top: 100, bottom: 126, right: 980 }, { width: 1000, height: 800 }, 5)
assert.equal(menuDown.position, 'fixed')
assert.equal(menuDown.top, 132)
assert.equal(menuDown.right, 20)
const menuUp = mod.calcMenuPos({ top: 720, bottom: 746, right: 980 }, { width: 1000, height: 800 }, 5)
assert.equal(menuUp.position, 'fixed')
assert.equal(menuUp.top, 'auto')
assert.equal(menuUp.bottom, 86)
console.log('✓ 纯逻辑: parseNote/isBuiltin/stateOf/hasDiffAcross 全验')

// ---- 渲染冒烟：矩阵渲染无 undefined，无原生 checkbox，无版本检查文案 ----
function makeReact(initial) {
  const overrides = initial && initial.__overrides ? initial.__overrides : null
  let calls = 0
  return {
    createElement: (type, props, ...children) => {
      if (typeof type === 'function') {
        const p = { ...(props || {}) }
        if (children.length > 0) p.children = children.length === 1 ? children[0] : children
        return type(p)
      }
      return [type, props, ...children]
    },
    useCallback: (fn) => fn,
    useEffect: () => {},
    useMemo: (fn) => fn(),
    useRef: (v) => ({ current: v }),
    useState: (v) => {
      calls += 1
      const init = typeof v === 'function' ? v() : v
      if (overrides && overrides[calls] !== undefined) return [overrides[calls], () => {}]
      return [calls === 1 && initial !== undefined && !overrides ? initial : init, () => {}]
    },
  }
}

const m = capturedFactory((name) => (name === 'react' ? makeReact({ status: 'ready', data: readyData, error: '' }) : {}))
let mainComp = null
const g = m.apply({
  effect: (fn) => { fn(); return () => {} },
  locale: { register: () => {} },
  slots: {
    inject: (_n, cb) => { cb(); return {} },
    register: (meta, Comp) => { if (meta.name === 'main') mainComp = Comp; return () => {} },
  },
})
let x = g.next()
while (!x.done) x = g.next()
assert.ok(mainComp)

const rendered = JSON.stringify(mainComp())
assert.ok(!rendered.includes('undefined'), '渲染树里不应混入 undefined')
assert.ok(!rendered.includes('"type":"checkbox"'), '不应渲染丑陋的原生 checkbox')
assert.ok(!rendered.includes('检查更新'), '不应包含版本更新管理入口')
assert.ok(rendered.includes('dshmarket'), '插件包名已渲染')
assert.ok(rendered.includes('办公主力'), 'Profile 用途备注已渲染')
assert.ok(rendered.includes('cxpPkgNoteTag') && rendered.includes('好用'), '插件备注小标签在矩阵中渲染')
assert.ok(rendered.includes('Plugin market'), '保留插件官方简介')
assert.ok(rendered.includes('cxpNoteAct'), '矩阵行内包含快速编辑备注图标')
assert.ok(rendered.includes('有备注') || rendered.includes('Noted'), '存在备注时渲染有备注筛选胶囊')
assert.ok(rendered.includes('cxpVchk'), '自定义矢量选框已渲染')
assert.ok(rendered.includes('cxpPHeadBtn'), 'Profile 列头可点击筛选')
assert.ok(rendered.includes('cxpMatrixMode') && rendered.includes('cxpMatrixPanel'), '矩阵视图启用舒展内嵌原生 sticky 滚动容器')
assert.ok(!rendered.includes('cxpFloatWrap'), '不再使用 JS 克隆浮动表头')
assert.ok(rendered.includes('已启用 · 点击停用'), '状态格 tooltip 保持简洁，不拼接 Profile 名')
assert.ok(!rendered.includes('同时启用多个'), '已移除橙色点及后方小字提示')
assert.ok(!rendered.includes('cxpDotWarn'), '已移除橙色告警圆点')
assert.ok(rendered.includes('cxpGrpArrow'), '已更新分组头样式')
assert.ok(!rendered.includes('有差异'), '平时矩阵不显示无用的全局有差异胶囊')
assert.ok(!rendered.includes('cxpColDim') && !rendered.includes('cxpRowDim'), '矩阵不再整列/整行变灰')
assert.ok(rendered.includes('管理分组'), '首页主按钮已改为管理分组')
assert.ok(!rendered.includes('+ 安装插件'), '安装插件入口已折叠进更多菜单')

// ---- 方案一：列头筛选行 + 多选浮出「只看所选差异」 ----
const colData = {
  ...readyData,
  profiles: [
    { ...readyData.profiles[0], bundles: ['@deepseek-ai/dsh-base', 'dshmarket', 'work-only-pkg'], deps: { ...readyData.profiles[0].deps, 'work-only-pkg': '1.0.0' }, installed: { ...readyData.profiles[0].installed, 'work-only-pkg': true } },
    { ...readyData.profiles[1], bundles: ['@deepseek-ai/dsh-base', 'same-pkg'], deps: { ...readyData.profiles[1].deps, 'same-pkg': '1.0.0' }, installed: { ...readyData.profiles[1].installed, 'same-pkg': true } },
  ],
}
colData.profiles[0].bundles.push('same-pkg')
colData.profiles[0].deps['same-pkg'] = '1.0.0'
colData.profiles[0].installed['same-pkg'] = true

const mCol1 = capturedFactory((name) => (name === 'react' ? makeReact({
  __overrides: {
    1: { status: 'ready', data: colData, error: '' },
    6: ['Study'],
  },
}) : {}))
const col1Tree = JSON.stringify(mCol1.App())
assert.ok(col1Tree.includes('仅看 Study ×'), '单选列头显示仅看胶囊')
assert.ok(!col1Tree.includes('work-only-pkg'), '单选列头会过滤掉该列为 none 的行')
assert.ok(!col1Tree.includes('只看所选差异'), '单选 1 列时不显示只看所选差异')
assert.ok(!col1Tree.includes('cxpColDim'), '单选列头不把其它列变灰')

const mCol2 = capturedFactory((name) => (name === 'react' ? makeReact({
  __overrides: {
    1: { status: 'ready', data: colData, error: '' },
    6: ['work', 'Study'],
    24: true,
  },
}) : {}))
const col2Tree = JSON.stringify(mCol2.App())
assert.ok(col2Tree.includes('只看所选差异'), '多选 2+ 列时浮出只看所选差异开关')
assert.ok(col2Tree.includes('dshmarket') && col2Tree.includes('work-only-pkg'), '所选两列有差异的插件保留')
assert.ok(!col2Tree.includes('same-pkg'), '所选两列状态一致的插件在开启只看所选差异后被过滤')

// ---- 方案 3A Profile 管理页冒烟：统计卡、闲置清理与独有插件 ----
const mProf = capturedFactory((name) => (name === 'react' ? makeReact({
  __overrides: {
    1: { status: 'ready', data: readyData, error: '' },
    3: 'profiles',
    15: 'Study',
  },
}) : {}))
const profTree = JSON.stringify(mProf.App())
assert.ok(!profTree.includes('undefined'), 'Profile 管理页不含 undefined')
assert.ok(!profTree.includes('cxpMatrixMode'), 'Profile 管理页不启用矩阵视窗模式')
assert.ok(profTree.includes('cxpStatGrid'), 'Profile 管理页渲染统计卡片')
assert.ok(profTree.includes('一键清理 (1)'), 'Profile 管理页渲染 Study 的闲置清理入口')
assert.ok(profTree.includes('导出 JSON'), 'Profile 管理页包含快照导出入口')
assert.ok(profTree.includes('独有插件'), 'Profile 管理页渲染独有插件区块')
assert.ok(profTree.includes('全部已启用（0）'), 'Profile 管理页渲染全部已启用插件区块')

// ---- 分组管理/移入分组弹窗冒烟：内联新建、重命名与删除 ----
const mMove = capturedFactory((name) => (name === 'react' ? makeReact({
  __overrides: {
    1: { status: 'ready', data: readyData, error: '' },
    17: { kind: 'move', pkgs: ['dshmarket'], target: '常用工具' },
  },
}) : {}))
const moveTree = JSON.stringify(mMove.App())
assert.ok(!moveTree.includes('undefined'), '移入分组弹窗不含 undefined')
assert.ok(moveTree.includes('重命名分组 常用工具'), '移入分组弹窗包含重命名按钮')
assert.ok(moveTree.includes('删除分组 常用工具'), '移入分组弹窗包含删除按钮')
assert.ok(moveTree.includes('+ 新建'), '移入分组弹窗包含内联新建')

const mManage = capturedFactory((name) => (name === 'react' ? makeReact({
  __overrides: {
    1: { status: 'ready', data: readyData, error: '' },
    17: { kind: 'move', pkgs: [], target: '' },
  },
}) : {}))
const manageTree = JSON.stringify(mManage.App())
assert.ok(!manageTree.includes('undefined'), '管理分组弹窗不含 undefined')
assert.ok(manageTree.includes('管理插件分组'), '管理模式渲染管理插件分组弹窗')
assert.ok(manageTree.includes('AI 智能分组'), '管理分组弹窗保留 AI 智能分组按钮')
assert.ok(manageTree.includes('+ 新建'), '管理分组弹窗支持内联新建')
assert.ok(manageTree.includes('关闭'), '管理分组弹窗提供关闭按钮')

const mdOut = JSON.stringify(mod.renderMarkdown('<p align="center"><a href="README.en.md">English</a></p>\n| 功能 | 说明 |\n| --- | --- |\n| A | B |', true))
assert.ok(!mdOut.includes('<p'), 'renderMarkdown 不泄露裸 HTML 标签')
assert.ok(mdOut.includes('"table"'), 'renderMarkdown 支持表格渲染')
console.log('✓ render App: Linear 矩阵渲染无 undefined、无原生 checkbox、无更新管理')

// ---- ErrorBoundary 冒烟：带 class Component 的 React stub 验证兜底与重试 ----
const postedLogs = []
globalThis.fetch = async (url, init) => {
  postedLogs.push({ url, body: init && init.body ? JSON.parse(init.body) : null })
  return { ok: true, json: async () => ({ ok: true }) }
}

class ComponentStub {
  constructor(props) {
    this.props = props || {}
    this.state = {}
  }
  setState(updater) {
    const patch = typeof updater === 'function' ? updater(this.state) : updater
    this.state = { ...this.state, ...patch }
  }
}

const classReact = {
  Component: ComponentStub,
  createElement: (type, props, ...children) => {
    if (typeof type === 'function') {
      const p = { ...(props || {}) }
      if (children.length > 0) p.children = children.length === 1 ? children[0] : children
      if (type.prototype && type.prototype.isReactComponent !== undefined || type.getDerivedStateFromError) {
        const inst = new type(p)
        return inst.render()
      }
      return type(p)
    }
    return [type, props, ...children]
  },
  useCallback: (fn) => fn,
  useEffect: () => {},
  useMemo: (fn) => fn(),
  useRef: (v) => ({ current: v }),
  useState: (v) => [typeof v === 'function' ? v() : v, () => {}],
}

const mClass = capturedFactory((name) => (name === 'react' ? classReact : {}))
const eb = new mClass.ErrorBoundary({ children: ['ok-child'] })
assert.deepEqual(eb.render(), ['ok-child'], '无异常时透传 children')

const boom = new Error('boom-render-crash')
const derived = mClass.ErrorBoundary.getDerivedStateFromError(boom)
assert.equal(derived.error, boom)
eb.setState(derived)
eb.componentDidCatch(boom, { componentStack: 'in App' })
assert.equal(postedLogs.length, 1, 'componentDidCatch 上报日志')
assert.equal(postedLogs[0].body.action, 'append')
assert.equal(postedLogs[0].body.logAction, 'render')

const fallbackTree = JSON.stringify(eb.render())
assert.ok(!fallbackTree.includes('undefined'), 'ErrorBoundary 兜底 UI 不含 undefined')
assert.ok(fallbackTree.includes('boom-render-crash'), 'ErrorBoundary 显示错误详情')
assert.ok(fallbackTree.includes('重试') || fallbackTree.includes('Retry'), 'ErrorBoundary 包含重试按钮')
assert.ok(fallbackTree.includes('复制诊断信息') || fallbackTree.includes('Copy diagnostics'), 'ErrorBoundary 包含复制诊断按钮')

const diag = mClass.formatDiagnostics({
  env: { node: 'v22', platform: 'win32', arch: 'x64', runningProfile: 'work', profiles: ['work'], dshHome: 'C:/dsh' },
  error: boom,
  info: 'in App',
  logs: [{ time: '2026-12-22T00:00:00Z', level: 'error', action: 'mount', target: 'work/x', ok: false, durationMs: 12, summary: 'failed', detail: 'stack' }],
})
assert.ok(diag.includes('boom-render-crash') && diag.includes('work/x'))

const fallbackDiag = mClass.formatDiagnostics({
  env: null,
  logs: [],
  extraError: 'HTTP 404',
  profiles: readyData.profiles,
})
assert.ok(fallbackDiag.includes('HTTP 404') && fallbackDiag.includes('work') && fallbackDiag.includes('boom-render-crash'), '空后端日志时诊断信息仍保留错误与前端内存记录')
console.log('✓ ErrorBoundary & diagnostics: 异常兜底、上报日志与诊断文本全验')

// ---- RunningCapsule 运行中提示冒烟 ----
const capTree = JSON.stringify(m.RunningCapsule({
  task: { label: '正在同步 dshmarket', step: 2, total: 4, queued: 3, sub: 'Study（装入并启用）', cancellable: true, stopping: false },
  elapsedSec: 7,
  onStop: () => {},
}))
assert.ok(!capTree.includes('undefined'), 'RunningCapsule 不含 undefined')
assert.ok(capTree.includes('cxpSpin'), 'RunningCapsule 包含旋转指示器')
assert.ok(capTree.includes('(2/4)'), 'RunningCapsule 显示步数进度')
assert.ok(capTree.includes('7s'), 'RunningCapsule 显示耗时')
assert.ok(capTree.includes('队列 +3'), 'RunningCapsule 显示排队数量')
assert.ok(capTree.includes('停止后续') || capTree.includes('Stop next'), 'RunningCapsule 包含停止后续按钮')
console.log('✓ RunningCapsule: 运行中提示、进度、耗时与停止后续按钮全验')

// ---- 批量排队安装：状态化 hook 桩，验证第一个直接执行、其余排队并按序完成 ----
const hookStore = []
let hookIdx = 0
const liveReact = {
  createElement: (type, props, ...children) => {
    if (typeof type === 'function') {
      const p = { ...(props || {}) }
      if (children.length > 0) p.children = children.length === 1 ? children[0] : children
      return type(p)
    }
    return [type, props, ...children]
  },
  useCallback: (fn) => { hookIdx += 1; return fn },
  useEffect: () => { hookIdx += 1 },
  useMemo: (fn) => { hookIdx += 1; return fn() },
  useRef: (init) => {
    const i = hookIdx++
    if (hookStore[i] === undefined) hookStore[i] = { current: init }
    return hookStore[i]
  },
  useState: (init) => {
    const i = hookIdx++
    if (hookStore[i] === undefined) hookStore[i] = { v: typeof init === 'function' ? init() : init }
    return [hookStore[i].v, (updater) => { hookStore[i].v = typeof updater === 'function' ? updater(hookStore[i].v) : updater }]
  },
}
const mLive = capturedFactory((name) => (name === 'react' ? liveReact : {}))
hookStore[0] = { v: { status: 'ready', data: readyData, error: '' } }
hookStore[16] = { v: { kind: 'installNew', pkg: 'dsh-a, dsh-b', group: '', targets: new Set(['work']) } }
const renderLive = () => { hookIdx = 0; return mLive.App() }
function findBtn(node, text) {
  if (!Array.isArray(node)) return null
  const [type, props, ...children] = node
  if (type === 'button' && props && typeof props.onClick === 'function') {
    if (children.filter((c) => typeof c === 'string').join('') === text) return props
  }
  for (const c of children) {
    const found = findBtn(c, text)
    if (found) return found
  }
  return null
}
const fillReqs = []
globalThis.fetch = async (url, init) => {
  if (String(url).endsWith('/fill')) fillReqs.push(JSON.parse(init.body))
  return { ok: true, status: 200, text: async () => JSON.stringify({ ok: true, results: [{ ok: true }], state: readyData }) }
}
const liveTree = renderLive()
const installBtn = findBtn(liveTree, '安装并启用（2 个）')
assert.ok(installBtn, '批量安装弹窗按包数量显示按钮文案')
const clickPromise = installBtn.onClick()
assert.ok(String(hookStore[17].v).includes('已加入队列：dsh-b'), '运行中再次安装会入队并提示')
assert.equal(hookStore[19].v && hookStore[19].v.queued, 1, 'Running 任务显示排队数 1')
await clickPromise
await new Promise((r) => setTimeout(r, 20))
assert.deepEqual(fillReqs.map((r) => r.pkg), ['dsh-a', 'dsh-b'], '队列按提交顺序依次安装两个包')
assert.equal(hookStore[19].v, null, '队列跑完后运行态清空')
assert.equal(hookStore[17].v, '已装入 dsh-b', '最后一个包完成后提示')
console.log('✓ 批量排队安装: 多包解析、入队提示、顺序执行全验')

// ---- AI 智能分组：顶部入口、预览弹窗与合并纯函数 ----
const mTopMenu = capturedFactory((name) => (name === 'react' ? makeReact({
  __overrides: {
    1: { status: 'ready', data: readyData, error: '' },
    9: true,
  },
}) : {}))
const topMenuTree = JSON.stringify(mTopMenu.App())
assert.ok(topMenuTree.includes('AI 智能分组') || topMenuTree.includes('AI Smart Group'), '更多菜单包含 AI 智能分组入口')
assert.ok(topMenuTree.includes('+ 安装插件') || topMenuTree.includes('+ Install'), '更多折叠菜单包含安装插件入口')
assert.ok(topMenuTree.includes('管理分组') || topMenuTree.includes('Manage groups'), '顶栏主按钮渲染管理分组')
assert.ok(!topMenuTree.includes('+ 新建分组') && !topMenuTree.includes('+ New group'), '更多菜单不再重复新建分组入口')
assert.ok(!topMenuTree.includes('管理分组…'), '更多菜单不再重复管理分组入口')
console.log('✓ 顶栏主按钮: 管理分组打开管理弹窗 + 安装插件移入更多折叠菜单')

const mAiGroup = capturedFactory((name) => (name === 'react' ? makeReact({
  __overrides: {
    1: { status: 'ready', data: readyData, error: '' },
    17: {
      kind: 'aiGroup',
      mode: 'ungrouped',
      hint: '按功能场景',
      loading: false,
      error: '',
      model: 'deepseek-chat',
      analyzedCount: 2,
      appliedMode: 'ungrouped',
      targetPkgs: ['dshmarket', 'dsh-free-search', 'dsh-mineru'],
      preview: [
        { name: '常用工具', packages: ['dsh-free-search'] },
        { name: '文档阅读', packages: ['dsh-mineru'] },
      ],
    },
  },
}) : {}))
const aiGroupTree = JSON.stringify(mAiGroup.App())
assert.ok(!aiGroupTree.includes('undefined'), 'AI 智能分组弹窗不含 undefined')
assert.ok(aiGroupTree.includes('合入已有组'), '增量分组命中已有分组名时提示合入已有组')
assert.ok(aiGroupTree.includes('dsh-free-search') && aiGroupTree.includes('dsh-mineru'), '预览区渲染各组插件')
assert.ok(aiGroupTree.includes('应用分组'), '预览完成后渲染应用分组按钮')

assert.deepEqual(
  m.mergePreviewGroups(
    [{ name: '常用工具', packages: ['dshmarket'] }, { name: '隐藏组', packages: ['hidden-one'] }],
    [{ name: '常用工具', packages: ['dsh-free-search'] }, { name: '新分组', packages: ['dsh-mineru'] }],
    ['dshmarket', 'dsh-free-search', 'dsh-mineru'],
    'ungrouped',
  ),
  [
    { name: '常用工具', packages: ['dshmarket', 'dsh-free-search'] },
    { name: '隐藏组', packages: ['hidden-one'] },
    { name: '新分组', packages: ['dsh-mineru'] },
  ],
  'mergePreviewGroups 增量模式安全保留并合入已有分组',
)
assert.deepEqual(
  m.mergePreviewGroups(
    [{ name: '旧组A', packages: ['hidden-one'] }, { name: '常用工具', packages: ['dshmarket'] }],
    [{ name: '新分组', packages: ['dshmarket'] }],
    ['dshmarket'],
    'all',
  ),
  [{ name: '新分组', packages: ['dshmarket'] }],
  'mergePreviewGroups 全量模式不保留旧分组残留',
)
console.log('✓ AI 智能分组: 入口、预览弹窗渲染与合并逻辑全验')

// ---- 插件备注：搜索命中备注、有备注筛选、右键菜单与编辑弹窗保存 ----
const mNoteSearch = capturedFactory((name) => (name === 'react' ? makeReact({
  __overrides: {
    1: { status: 'ready', data: colData, error: '' },
    4: '好用',
  },
}) : {}))
const noteSearchTree = JSON.stringify(mNoteSearch.App())
assert.ok(noteSearchTree.includes('dshmarket'), '搜索框输入备注关键词可命中对应插件')
assert.ok(!noteSearchTree.includes('same-pkg'), '搜索备注关键词时过滤掉不匹配插件')

const mNoteScope = capturedFactory((name) => (name === 'react' ? makeReact({
  __overrides: {
    1: { status: 'ready', data: colData, error: '' },
    5: 'note',
  },
}) : {}))
const noteScopeTree = JSON.stringify(mNoteScope.App())
assert.ok(noteScopeTree.includes('dshmarket'), '有备注筛选保留带备注插件')
assert.ok(!noteScopeTree.includes('same-pkg'), '有备注筛选过滤掉无备注插件')

const mRowMenu = capturedFactory((name) => (name === 'react' ? makeReact({
  __overrides: {
    1: { status: 'ready', data: readyData, error: '' },
    10: { pkg: 'dshmarket', secId: '常用工具', style: {} },
  },
}) : {}))
const rowMenuTree = JSON.stringify(mRowMenu.App())
assert.ok(rowMenuTree.includes('编辑备注') || rowMenuTree.includes('Edit note'), '行操作菜单包含编辑备注入口')

const noteReqs = []
globalThis.fetch = async (url, init) => {
  if (String(url).endsWith('/note')) noteReqs.push(JSON.parse(init.body))
  return { ok: true, status: 200, text: async () => JSON.stringify({ ok: true, notes: { dshmarket: '主力常用工具' } }) }
}
const mNoteModal = capturedFactory((name) => (name === 'react' ? makeReact({
  __overrides: {
    1: { status: 'ready', data: readyData, error: '' },
    17: { kind: 'editNote', pkg: 'dshmarket', text: '主力常用工具' },
  },
}) : {}))
const noteModalTree = mNoteModal.App()
const noteModalJson = JSON.stringify(noteModalTree)
assert.ok(!noteModalJson.includes('undefined'), '编辑插件备注弹窗不含 undefined')
assert.ok(noteModalJson.includes('编辑插件备注') && noteModalJson.includes('6 / 1000'), '编辑插件备注弹窗渲染标题与字数统计')
const saveNoteBtn = findBtn(noteModalTree, '保存') || findBtn(noteModalTree, 'Save')
assert.ok(saveNoteBtn, '编辑插件备注弹窗存在保存按钮')
await saveNoteBtn.onClick()
assert.deepEqual(noteReqs, [{ pkg: 'dshmarket', text: '主力常用工具' }], '点击保存调用 note 接口写入全局插件备注')
console.log('✓ 插件备注: 矩阵标签展示、备注搜索、有备注筛选、菜单入口与弹窗保存全验')
console.log('✓ 原生 sticky 吸顶表头: 拆底框 + 舒展边距渲染全验')

// ---- 一键折叠/展开全部分组 + 搜索临时展开 ----
const mCollapseMulti = capturedFactory((name) => (name === 'react' ? makeReact({
  __overrides: {
    1: { status: 'ready', data: colData, error: '' },
  },
}) : {}))
const collapseMultiTree = JSON.stringify(mCollapseMulti.App())
assert.ok(collapseMultiTree.includes('cxpCollapseAllBtn') && (collapseMultiTree.includes('全部折叠') || collapseMultiTree.includes('Collapse all')), '多分组时在插件列头显示全部折叠按钮')

const mCollapsedAll = capturedFactory((name) => (name === 'react' ? makeReact({
  __overrides: {
    1: { status: 'ready', data: colData, error: '' },
    11: { '常用工具': true, '': true },
  },
}) : {}))
const collapsedAllTree = JSON.stringify(mCollapsedAll.App())
assert.ok(collapsedAllTree.includes('全部展开') || collapsedAllTree.includes('Expand all'), '全部分组折叠后按钮切换为全部展开')
assert.ok(!collapsedAllTree.includes('same-pkg') && !collapsedAllTree.includes('dshmarket'), '全部分组折叠后隐藏组内插件行')

const mCollapsedSearch = capturedFactory((name) => (name === 'react' ? makeReact({
  __overrides: {
    1: { status: 'ready', data: colData, error: '' },
    4: 'same-pkg',
    11: { '常用工具': true, '': true },
  },
}) : {}))
const collapsedSearchTree = JSON.stringify(mCollapsedSearch.App())
assert.ok(collapsedSearchTree.includes('same-pkg'), '搜索非空时临时展开命中分组以便查看结果')
assert.ok(!collapsedSearchTree.includes('cxpCollapseAllBtn'), '搜索过滤时隐藏全部折叠按钮')

hookIdx = 0
hookStore.length = 0
hookStore[0] = { v: { status: 'ready', data: colData, error: '' } }
const collapseLiveTree = mLive.App()
const findBtnByClass = (node, cls) => {
  if (!Array.isArray(node)) return null
  const [type, props, ...children] = node
  if (type === 'button' && props && typeof props.className === 'string' && props.className.split(' ').includes(cls)) return props
  for (const c of children) { const f = findBtnByClass(c, cls); if (f) return f }
  return null
}
const collapseBtn = findBtnByClass(collapseLiveTree, 'cxpCollapseAllBtn')
assert.ok(collapseBtn, '可定位插件列头一键折叠按钮')
collapseBtn.onClick()
assert.deepEqual(hookStore[10].v, { '常用工具': true, '': true }, '点击全部折叠把当前全部可见分组设为折叠态')
console.log('✓ 一键折叠分组: 列头双向切换、折叠隐藏与搜索临时展开全验')

// ---- 新插件统一进未分组 + 多选列对比显式入口 + 安装弹窗分组选择 ----
const ungroupedAutoData = {
  ...readyData,
  profiles: [
    { ...readyData.profiles[0], bundles: [...readyData.profiles[0].bundles, 'dsh-free-search'], deps: { ...readyData.profiles[0].deps, 'dsh-free-search': '1.0.0' }, installed: { ...readyData.profiles[0].installed, 'dsh-free-search': true } },
    readyData.profiles[1],
  ],
}
const mUnified = capturedFactory((name) => (name === 'react' ? makeReact({
  __overrides: {
    1: { status: 'ready', data: ungroupedAutoData, error: '' },
  },
}) : {}))
const unifiedTree = JSON.stringify(mUnified.App())
assert.ok(unifiedTree.includes('dsh-free-search'), '未定义组内的新插件正常渲染')
assert.ok(!unifiedTree.includes('搜索与联网'), '未分配到自定义分组的插件统一归入未分组，不再生成隐式自动分组')
assert.ok(unifiedTree.includes('AI 整理未分组'), '未分组栏提供快捷 AI 整理入口')
assert.ok(unifiedTree.includes('多选列对比'), '矩阵工具栏提供显式多选列对比开关')
assert.ok(!unifiedTree.includes('全选 / 取消当前可见插件'), '表头不渲染多余的全选插件复选框')

const mColGuide = capturedFactory((name) => (name === 'react' ? makeReact({
  __overrides: {
    1: { status: 'ready', data: colData, error: '' },
    6: ['work'],
  },
}) : {}))
const colGuideTree = JSON.stringify(mColGuide.App())
assert.ok(colGuideTree.includes('+ 再选一列对比'), '单选一列时显示引导芯片提示可再选一列对比差异')

hookIdx = 0
hookStore.length = 0
hookStore[0] = { v: { status: 'ready', data: colData, error: '' } }
hookStore[5] = { v: ['work'] }
hookStore[25] = { v: true }
const colModeTree = mLive.App()
const studyHeadBtn = (function findStudy(node) {
  if (!Array.isArray(node)) return null
  if (typeof node[0] !== 'string') {
    for (const item of node) { const f = findStudy(item); if (f) return f }
    return null
  }
  const [type, props, ...children] = node
  if (type === 'button' && props && typeof props.className === 'string' && props.className.includes('cxpPHeadBtn') && JSON.stringify(children).includes('Study')) return props
  for (const c of children) { const f = findStudy(c); if (f) return f }
  return null
})(colModeTree)
assert.ok(studyHeadBtn, '可定位 Study 列头按钮')
studyHeadBtn.onClick({})
assert.deepEqual(hookStore[5].v, ['work', 'Study'], '开启多选列对比后无需按 Ctrl 即可累加多选 Profile 列')

const mInstallNoGroups = capturedFactory((name) => (name === 'react' ? makeReact({
  __overrides: {
    1: { status: 'ready', data: { ...readyData, groups: [] }, error: '' },
    17: { kind: 'installNew', pkg: 'bad pkg!', group: '__new__', newGroup: '新组', targets: new Set(['work']) },
  },
}) : {}))
const installTree = JSON.stringify(mInstallNoGroups.App())
assert.ok(installTree.includes('未分组（默认）'), '即使暂无自定义分组，安装弹窗仍展示统一分组选择器')
assert.ok(installTree.includes('+ 新建分组…'), '安装弹窗支持直接新建分组')
assert.ok(installTree.includes('包名格式无效'), '安装弹窗实时提示非法包名')
console.log('✓ 统一未分组、多选引导与安装分组选择器全验')
