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
console.log('✓ 纯逻辑: parseNote/isBuiltin/stateOf/hasDiffAcross 全验')

// ---- 渲染冒烟：矩阵渲染无 undefined，无原生 checkbox，无版本检查文案 ----
function makeReact(initial) {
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
      return [calls === 1 && initial !== undefined ? initial : init, () => {}]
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
assert.ok(rendered.includes('cxpVchk'), '自定义矢量选框已渲染')
assert.ok(rendered.includes('cxpPHeadBtn'), 'Profile 列头可点击筛选')

const mdOut = JSON.stringify(mod.renderMarkdown('<p align="center"><a href="README.en.md">English</a></p>\n| 功能 | 说明 |\n| --- | --- |\n| A | B |', true))
assert.ok(!mdOut.includes('<p'), 'renderMarkdown 不泄露裸 HTML 标签')
assert.ok(mdOut.includes('"table"'), 'renderMarkdown 支持表格渲染')
console.log('✓ render App: Linear 矩阵渲染无 undefined、无原生 checkbox、无更新管理')
