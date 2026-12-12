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
const ctx = {
  effect: (fn) => { fn(); return () => {} },
  locale: { register: (ns, dict) => { registeredDict = dict } },
  inject: (deps, cb) => { injectCalls.push([deps, cb]) },
  slots: {
    inject: (name, cb) => { slotCalls.push(name); cb(); return {} },
    register: () => () => {},
  },
}

const gen = mod.apply(ctx)
let r = gen.next()
while (!r.done) r = gen.next()

const navCall = injectCalls.find(([deps]) => deps[0] === 'pluginNavigation')
assert.ok(navCall, '订阅了 pluginNavigation')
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

const navCb = navCall[1]
navCb(undefined)                                   // plugin-manager 未挂载
navCb({})                                          // 空 scoped
navCb({ pluginNavigation: null })                  // 显式 null
navCb({ pluginNavigation: { openBundle: (n) => n } }) // 正常挂载
console.log('✓ client: pluginNavigation 订阅 + 双 slot 注册 + 注入回调健壮（含降级）')

// 新 UI 交互的字典键齐备（zh/en 双份，函数值可调用）
const zh = registeredDict.zh
const en = registeredDict.en
for (const k of ['confirmInstall', 'confirmUpgrade', 'installing', 'toastOk', 'shownCount', 'close', 'noIntro', 'capabilities', 'installCmd', 'holders', 'openInMarket', 'openRepo', 'openPage']) {
  assert.ok(k in zh && k in en, `DICT 键 ${k} 双语齐备`)
}
assert.equal(zh.confirmUpgrade(3), '确认升级 3 个 profile?')
assert.equal(en.confirmUpgrade(3), 'Upgrade 3 profiles?')
assert.equal(zh.shownCount(5, 12), '显示 5 / 12')
console.log('✓ client: 新增 DICT 键齐备 + 函数值可调用（confirmUpgrade/shownCount）')

// detailModel 纯函数：三种输入形态（市场命中 / 仅本机 meta / 全空），
// 弹窗一旦抛错整块面板白屏，所以这部分必须能被单测覆盖。
const dm = mod.detailModel
const profs = [
  { name: 'work', bundles: ['pkgA'], installed: {}, deps: {} },
  { name: 'Study', bundles: [], installed: { pkgA: true }, deps: {} },
  { name: 'Tavern', bundles: [], installed: {}, deps: { other: '1.0.0' } },
]
const navOk = { openBundle() {} }

const hit = dm(
  'pkgA',
  { description: 'local desc', repo: 'https://github.com/x/pkgA', homepage: 'https://x.dev', version: '0.1.0' },
  {
    name: 'pkgA', owner: 'x', url: 'https://github.com/x/pkgA', page: 'https://market/pkgA',
    version: '1.2.3', stars: 9, downloads: 10, added: '2026-01-01', icon: 'i.png',
    category: ['ui'], capabilities: ['cap'], screenshots: ['s.png'], install: 'dsh plugin add pkgA',
    description: { zh: '中文简介', en: 'en desc' },
  },
  profs, 'work', navOk,
)
assert.equal(hit.description, '中文简介', '市场中文简介优先于本机 description')
assert.equal(hit.repoHref, 'https://github.com/x/pkgA')
assert.equal(hit.homeHref, 'https://market/pkgA', '市场 page 优先于本机 homepage')
assert.equal(hit.version, '1.2.3', '市场版本优先')
assert.deepEqual(hit.holders, ['work', 'Study'], 'holders 覆盖 mounted 与 installed')
assert.equal(hit.canOpenMarket, true, '当前 profile 已装 → 给市场按钮')
assert.equal(dm('pkgA', {}, null, profs, 'Tavern', navOk).canOpenMarket, false, '当前 profile 没装 → 不给市场按钮')
assert.equal(dm('pkgA', {}, null, profs, 'work', null).canOpenMarket, false, 'nav 缺失 → 不给市场按钮')

const metaOnly = dm('pkgA', { description: 'local desc', repo: 'https://github.com/x/pkgA', homepage: 'https://x.dev', version: '0.1.0' }, null, profs, 'work', navOk)
assert.equal(metaOnly.description, 'local desc', '无市场记录时回退本机 description')
assert.equal(metaOnly.repoHref, 'https://github.com/x/pkgA')
assert.equal(metaOnly.homeHref, 'https://x.dev')
assert.equal(metaOnly.version, '0.1.0')
assert.equal(metaOnly.icon, null)
assert.deepEqual(metaOnly.category, [])

const empty = dm('ghost', {}, null, profs, 'work', navOk)
assert.equal(empty.description, null, '全空 → description 为 null（渲染成 noIntro）')
assert.equal(empty.repoHref, null)
assert.equal(empty.homeHref, null)
assert.deepEqual(empty.holders, [], '未持有 → 空数组')
assert.equal(empty.canOpenMarket, false)
for (const k of ['description', 'repoHref', 'homeHref', 'icon', 'owner', 'version', 'stars', 'downloads', 'added', 'install']) {
  assert.ok(k in empty, `detailModel 始终返回 ${k} 键，弹窗渲染不靠 undefined 判空`)
}
console.log('✓ client: detailModel 三形态（市场命中 / 仅 meta / 全空）不抛错且取值优先级正确')
