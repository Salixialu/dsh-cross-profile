/**
 * 客户端半体冒烟：stub window.__ModuleLoader__ + document + React，只驱动 apply
 * generator，验证 pluginNavigation 订阅签名、双 slot 注册、注入回调健壮。
 * 不渲染 MatrixPage（渲染发生在 host 调用 slot 组件时，属端到端手工验收）。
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
  useState: (v) => [v, () => {}],
}
const mod = capturedFactory((name) => (name === 'react' ? ReactStub : {}))

const injectCalls = []
const slotCalls = []
let registeredDict = null
let registeredMain = null
const ctx = {
  effect: (fn) => { fn(); return () => {} },
  locale: { register: (ns, dict) => { registeredDict = dict } },
  inject: (deps, cb) => { injectCalls.push([deps, cb]) },
  slots: {
    inject: (name, cb) => { slotCalls.push(name); cb(); return {} },
    register: (meta, Comp) => { if (meta.name === 'main') registeredMain = Comp; return () => {} },
  },
}

const gen = mod.apply(ctx)
let r = gen.next()
while (!r.done) r = gen.next()

assert.deepEqual(slotCalls, ['main', 'sidebar.panellist'], '注册了主栏 + 侧栏两个 slot')

// classify 纯函数（返回 DICT key，不依赖 t/navigator）
const c = mod.classify
assert.equal(c('@deepseek-ai/dsh-client-ui-settings-shell', {}), 'gOfficialUi')
assert.equal(c('@deepseek-ai/dsh-experimental-foo', {}), 'gOfficialExp')
assert.equal(c('@deepseek-ai/dsh-base', {}), 'gOfficialCore')
assert.equal(c('dsh-free-search', {}), 'gSearch', '包名命中 search')
assert.equal(c('some-pkg', { description: 'local memory store' }), 'gMemory')
assert.equal(c('some-pkg', { description: 'Office documents helper' }), 'gOffice')
assert.equal(c('dsh-better-sidebar', {}), 'gUi', '包名命中 sidebar')
assert.equal(c('dsh-ops', {}), 'gPlugin', 'dsh- 前缀兜底')
assert.equal(c('unrelated-tool', { description: 'nothing' }), null, '未命中返回 null')
console.log('✓ classify: 前缀/关键词/兜底/未命中 全验')

// 新 UI 交互的字典键齐备（zh/en 双份，函数值可调用）
const zh = registeredDict.zh
const en = registeredDict.en
for (const k of ['confirmInstall', 'confirmUpgrade', 'installing', 'toastOk', 'shownCount']) {
  assert.ok(k in zh && k in en, `DICT 键 ${k} 双语齐备`)
}
assert.equal(zh.confirmUpgrade(3), '确认升级 3 个 profile?')
assert.equal(en.confirmUpgrade(3), 'Upgrade 3 profiles?')
assert.equal(zh.shownCount(5, 12), '显示 5 / 12')
console.log('✓ client: 新增 DICT 键齐备 + 函数值可调用（confirmUpgrade/shownCount）')

// parseNote：markdown 图片、裸图片链接、纯文本、空值
const pn = mod.parseNote
assert.deepEqual(pn('见截图 ![x](https://a.com/b.png) 完'), { text: '见截图 完', images: ['https://a.com/b.png'] })
assert.deepEqual(pn('https://cdn.x.io/y.JPEG?w=1'), { text: '', images: ['https://cdn.x.io/y.JPEG?w=1'] })
assert.deepEqual(pn('就一行字'), { text: '就一行字', images: [] })
assert.deepEqual(pn(''), { text: '', images: [] })
assert.deepEqual(pn(undefined), { text: '', images: [] })
assert.deepEqual(pn('a.png 不是链接'), { text: 'a.png 不是链接', images: [] }, '无协议不误判')
console.log('✓ parseNote: 图片/裸链/纯文本/空/误判 全验')

// 渲染冒烟：把 MatrixPage 按 ready 态跑一遍，抓「文字里混进 undefined」这类
// 纯函数测不出来、但一上界面就露馅的错（例如 t() 少转发参数导致「显示 1 / undefined」）。
const readyData = {
  home: 'D:/Data/.dsh',
  profiles: [
    { name: 'work', root: 'p1', bundles: ['dshmarket'], deps: { dshmarket: 'link:x' }, installed: { dshmarket: true } },
    { name: 'Study', root: 'p2', bundles: [], deps: {}, installed: {} },
  ],
  meta: { dshmarket: { repo: 'https://github.com/acme/dshmarket', homepage: '', version: '1.2.3', versionKind: 'link' } },
  notes: { dshmarket: '看这个 ![图](https://e.com/a.png)' },
  hidden: ['gone-pkg'],
  groups: [{ name: '组A', packages: [] }],
}

function renderWithReady() {
  let calls = 0
  const ReactStub2 = {
    createElement: (...a) => a,
    useCallback: (fn) => fn,
    useEffect: () => {},
    useMemo: (fn) => fn(),
    useRef: (v) => ({ current: v }),
    useState: (v) => {
      calls += 1
      return [calls === 1 ? { status: 'ready', data: readyData, error: '' } : v, () => {}]
    },
  }
  const m = capturedFactory((name) => (name === 'react' ? ReactStub2 : {}))
  const c2 = {
    effect: (fn) => { fn(); return () => {} },
    locale: { register: () => {} },
    slots: { inject: (name, cb) => { cb(); return {} }, register: (meta, Comp) => { if (meta.name === 'main') registeredMain = Comp; return () => {} } },
  }
  const g = m.apply(c2)
  let x = g.next()
  while (!x.done) x = g.next()
  assert.ok(registeredMain, 'main 组件已登记')
  return JSON.stringify(registeredMain())
}

const html = renderWithReady()
assert.ok(!html.includes('undefined'), '渲染结果不含 undefined（t() 多参转发回归）')
assert.ok(html.includes('显示 1 / 1'), '底栏显示 1 / 1，不是 undefined')
assert.ok(html.includes('https://github.com/acme/dshmarket'), '包名链接指向 GitHub')
assert.ok(html.includes('cxpNoteShots') && html.includes('https://e.com/a.png'), '备注图片渲染成缩略图')
console.log('✓ render: ready 态渲染无 undefined，链接/备注图/计数都在')
