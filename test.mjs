/**
 * 自检：建临时 DSH_HOME，把全部路由当真的 HTTP handler 跑一遍。
 * 只验行为，不碰真 profile。`node test.mjs`
 */
import { strict as assert } from 'node:assert'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const home = mkdtempSync(join(tmpdir(), 'cxp-test-'))
process.env.DSH_HOME = home
process.env.DSH_PROFILE = 'alpha'

function makeProfile(name, bundles, deps, installed) {
  const dir = join(home, 'profiles', name)
  mkdirSync(join(dir, 'node_modules'), { recursive: true })
  writeFileSync(join(dir, 'package.json'), JSON.stringify({
    name: 'dsh-profile-' + name,
    private: true,
    dependencies: deps,
    dsh: { profile: { bundles } },
  }, null, 2))
  for (const pkg of installed) {
    const pdir = join(dir, 'node_modules', ...pkg.split('/'))
    mkdirSync(pdir, { recursive: true })
    writeFileSync(join(pdir, 'package.json'), JSON.stringify({
      name: pkg,
      version: '1.0.0',
      description: pkg + ' desc',
      dsh: { capabilities: ['fs:read'] },
    }))
    mkdirSync(join(pdir, 'assets'), { recursive: true })
    writeFileSync(join(pdir, 'assets', 'shot.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]))
    writeFileSync(join(pdir, 'README.md'), `<p align="right"><strong>简体中文</strong></p>\n<img src="https://img.shields.io/badge/test-blue.svg">\n<p align="center"><img src="assets/shot.png" alt="预览"></p>\n# ${pkg}\n\nLocal README for ${pkg}.`)
  }
  return dir
}

const alpha = makeProfile('alpha', ['@deepseek-ai/dsh-base', 'dsh-ops'], { 'dsh-ops': '^0.5.7' }, ['dsh-ops'])
const beta = makeProfile('beta', ['@deepseek-ai/dsh-base'], { 'dsh-ops': '^0.5.7' }, ['dsh-ops'])
makeProfile('gamma', ['@deepseek-ai/dsh-base'], {}, [])

const official = join(home, 'official-node_modules')
mkdirSync(join(official, 'dsh-base'), { recursive: true })
writeFileSync(join(official, 'dsh-base', 'package.json'), JSON.stringify({ name: '@deepseek-ai/dsh-base', version: '0.2.2-rc.5', dsh: { bundle: true } }))
mkdirSync(join(official, 'dsh-no-bundle'), { recursive: true })
writeFileSync(join(official, 'dsh-no-bundle', 'package.json'), JSON.stringify({ name: '@deepseek-ai/dsh-no-bundle', version: '1.0.0' }))
writeFileSync(join(official, 'stray-file.txt'), 'not a package')
process.env.DSH_OFFICIAL_NODE_MODULES = official

let mockLlmMode = 'off' // 'off' | 'ok' | 'aiGroup'
let mockAiGroupText = ''
let mockIgnoredBuilds = false
const ranLines = []
async function mockRun(line, cwd) {
  ranLines.push({ line, cwd })
  const pkgPath = join(cwd, 'package.json')
  const m = JSON.parse(readFileSync(pkgPath, 'utf8'))
  m.dependencies ||= {}
  if (line.startsWith('pnpm remove ')) {
    const pkg = line.slice('pnpm remove '.length).trim()
    delete m.dependencies[pkg]
    writeFileSync(pkgPath, JSON.stringify(m, null, 2))
    return { ok: true, message: 'removed ' + pkg, detail: 'removed ' + pkg }
  }
  if (line.startsWith('pnpm add ')) {
    const rawSpec = line.slice('pnpm add '.length).trim().replace(/^"|"$/g, '')
    const pkg = rawSpec.replace(/@([^/]+)$/, '')
    m.dependencies[pkg] = '1.0.0'
    writeFileSync(pkgPath, JSON.stringify(m, null, 2))
    const nm = join(cwd, 'node_modules', ...pkg.split('/'))
    mkdirSync(nm, { recursive: true })
    writeFileSync(join(nm, 'package.json'), JSON.stringify({ name: pkg, version: '1.0.0', dsh: { bundle: true } }))
    if (mockIgnoredBuilds) return { ok: false, message: '装入失败: 3', detail: 'Progress: added 150\n[ERR_PNPM_IGNORED_BUILDS] Ignored build scripts: @google/genai@1.0.0' }
    return { ok: true, message: 'added ' + pkg, detail: 'added ' + pkg }
  }
  if (/^pnpm install$/.test(line)) {
    return { ok: true, message: 'installed', detail: 'installed' }
  }
  return { ok: false, message: 'unexpected cmd: ' + line, detail: line }
}
const mod = await import('./index.js')
const routes = new Map()
mod.apply({
  get(key) {
    if (mockLlmMode === 'off') return undefined
    if (key === 'agentDefaultModel') return { currentSelection: () => ({ provider: 'deepseek', model: 'deepseek-chat' }) }
    if (key === 'llm') {
      return {
        async prepareCall(cfg) {
          return {
            config: cfg,
            async *stream() {
              const reply = mockLlmMode === 'aiGroup' ? mockAiGroupText : '建议在 alpha 保留 dsh-ops。'
              yield { type: 'text-delta', index: 0, text: reply }
              yield { type: 'finish', reason: { kind: 'stop' } }
            },
          }
        },
      }
    }
    return undefined
  },
  inject: (_deps, cb) => cb({
    effect: (fn) => { fn() },
    webServer: { register: (r) => { routes.set(r.path.split('/').pop(), r); return () => {} } },
  }),
}, { run: mockRun })

assert.equal(routes.size, 14, 'fourteen routes registered')
for (const [name, route] of routes) {
  assert.equal(route.auth, 'required', name + ' route must require DSH admission')
}
console.log('✓ 路由注册:', [...routes.keys()].join(', '))
console.log('✓ 路由准入: 14 条路由均声明 auth=required')

function call(name, { method = 'GET', url = '', body, headers = {}, remote = '127.0.0.1', raw = false } = {}) {
  const req = {
    method,
    url: url || '/api/dsh-cross-profile/' + name,
    headers: { host: '127.0.0.1:54949', ...headers },
    socket: { remoteAddress: remote },
    on: null,
  }
  let res
  const done = new Promise((resolve) => {
    res = {
      writeHead(status, hd) { this.status = status; this.headers = hd },
      end(text) { this.body = raw ? text : (text === undefined ? '' : JSON.parse(text)); resolve() },
    }
  })
  if (body === undefined) {
    req.on = () => {}
  } else {
    const listeners = {}
    req.on = (ev, fn) => { (listeners[ev] ||= []).push(fn) }
    setTimeout(() => {
      for (const fn of listeners.data || []) fn(Buffer.from(JSON.stringify(body)))
      for (const fn of listeners.end || []) fn()
    }, 0)
  }
  return routes.get(name).handler(req, res).then(() => done).then(() => res)
}

// ---- state ----
const st = await call('state')
assert.equal(st.status, 200)
assert.equal(st.body.profiles.length, 3)
assert.equal(st.body.runningProfile, 'alpha')
const byName = Object.fromEntries(st.body.profiles.map((p) => [p.name, p]))
assert.equal(byName.alpha.bundles.includes('dsh-ops'), true)
assert.equal(byName.beta.installed['@deepseek-ai/dsh-base'], true)
assert.deepEqual(st.body.favorites, [])
assert.deepEqual(st.body.profileLabels, {})
assert.deepEqual(st.body.baseline, { '@deepseek-ai/dsh-base': { version: '0.2.2-rc.5' } })
// 验证 runningProfileName 优先采用宿主 profileContext（避免 DSH NEXT 未设 DSH_PROFILE 时误判成 desktop）
assert.equal(mod.runningProfileName({ get: (k) => (k === 'profileContext' ? { name: 'beta', dir: join(home, 'profiles', 'beta') } : undefined) }), 'beta')
assert.equal(mod.runningProfileName({ get: (k) => (k === 'profileContext' ? { name: '', dir: join(home, 'profiles', 'gamma') } : undefined) }), 'gamma')
const prevEnvProfile = process.env.DSH_PROFILE
const prevEnvDir = process.env.DSH_PROFILE_DIR
delete process.env.DSH_PROFILE
process.env.DSH_PROFILE_DIR = join(home, 'profiles', 'beta')
assert.equal(mod.runningProfileName(null), 'beta')
if (prevEnvDir === undefined) delete process.env.DSH_PROFILE_DIR
else process.env.DSH_PROFILE_DIR = prevEnvDir
process.env.DSH_PROFILE = prevEnvProfile
console.log('✓ state: runningProfile（含 profileContext 优先）/favorites/profileLabels/baseline 齐备')

// ---- mount off / on ----
const off = await call('mount', { method: 'POST', body: { profile: 'alpha', pkg: 'dsh-ops', mounted: false } })
assert.equal(off.status, 200)
assert.deepEqual(JSON.parse(readFileSync(join(alpha, 'package.json'), 'utf8')).dsh.profile.bundles, ['@deepseek-ai/dsh-base'])
assert.ok(existsSync(join(alpha, 'node_modules', 'dsh-ops')))
assert.ok(existsSync(join(alpha, 'package.json.bak')))

const on = await call('mount', { method: 'POST', body: { profile: 'beta', pkg: 'dsh-ops', mounted: true } })
assert.equal(on.status, 200)
assert.ok(JSON.parse(readFileSync(join(beta, 'package.json'), 'utf8')).dsh.profile.bundles.includes('dsh-ops'))

// 原子写入验证：二次修改 alpha 后 .bak 应更新为上一次状态，且不留 .tmp
const beforeRemount = readFileSync(join(alpha, 'package.json'), 'utf8')
const reOn = await call('mount', { method: 'POST', body: { profile: 'alpha', pkg: 'dsh-ops', mounted: true } })
assert.equal(reOn.status, 200)
assert.equal(readFileSync(join(alpha, 'package.json.bak'), 'utf8'), beforeRemount)
assert.equal(existsSync(join(alpha, 'package.json.tmp')), false)
console.log('✓ mount: 挂载/卸载 + 备份 + 幂等')

// ---- 护栏 ----
assert.equal((await call('mount', { method: 'POST', body: { profile: 'gamma', pkg: '@deepseek-ai/dsh-base', mounted: false } })).status, 400)
assert.equal((await call('mount', { method: 'POST', body: { profile: '../alpha', pkg: 'dsh-ops', mounted: true } })).status, 400)
assert.equal((await call('state', { remote: '10.0.0.5' })).status, 403)
assert.equal((await call('state', { headers: { origin: 'https://evil.example' } })).status, 403)
assert.equal((await call('logs', { remote: '10.0.0.5' })).status, 403)
assert.equal((await call('logs', { method: 'POST', headers: { origin: 'https://evil.example' }, body: { action: 'clear' } })).status, 403)
console.log('✓ 护栏: 保护包/路径穿越/非本机/跨站 全拒')

// ---- fill & uninstall 护栏 ----
const fill = await call('fill', { method: 'POST', body: { pkg: 'dsh-ops', profiles: ['nope'] } })
assert.equal(fill.status, 200)
assert.equal(fill.body.ok, false)

const uninstProtected = await call('uninstall', { method: 'POST', body: { pkg: '@deepseek-ai/dsh-base', profiles: ['gamma'] } })
assert.equal(uninstProtected.status, 400)
const uninstMiss = await call('uninstall', { method: 'POST', body: { pkg: 'dsh-ops', profiles: ['nope'] } })
assert.equal(uninstMiss.status, 200)
assert.equal(uninstMiss.body.ok, false)

// 仅挂载在 bundles + node_modules 但不在 dependencies 的插件应能彻底卸载且无残留（含空 @scope 目录与 cross-profile.json 清理）
await call('mount', { method: 'POST', body: { profile: 'gamma', pkg: '@acme/bundle-only', mounted: true } })
const scopedDir = join(home, 'profiles', 'gamma', 'node_modules', '@acme', 'bundle-only')
mkdirSync(scopedDir, { recursive: true })
writeFileSync(join(scopedDir, 'package.json'), JSON.stringify({ name: '@acme/bundle-only', version: '0.1.0' }))
await call('favorite', { method: 'POST', body: { pkg: '@acme/bundle-only', favorite: true } })
await call('hide', { method: 'POST', body: { pkg: '@acme/bundle-only', hidden: true } })
await call('groups', { method: 'POST', body: { groups: [{ name: '测试组', packages: ['@acme/bundle-only'] }] } })
const uninstBundleOnly = await call('uninstall', { method: 'POST', body: { pkg: '@acme/bundle-only', profiles: ['gamma'] } })
assert.equal(uninstBundleOnly.status, 200)
assert.equal(uninstBundleOnly.body.ok, true)
assert.equal(existsSync(scopedDir), false, 'bundle-only 目录已删除')
assert.equal(existsSync(join(home, 'profiles', 'gamma', 'node_modules', '@acme')), false, '空 @scope 目录已清理')
assert.equal(uninstBundleOnly.body.state.profiles.find((p) => p.name === 'gamma').bundles.includes('@acme/bundle-only'), false)
assert.equal(uninstBundleOnly.body.state.favorites.includes('@acme/bundle-only'), false, 'cross-profile.json 收藏残留已清理')
assert.equal(uninstBundleOnly.body.state.hidden.includes('@acme/bundle-only'), false, 'cross-profile.json 隐藏残留已清理')
assert.deepEqual(uninstBundleOnly.body.state.groups[0].packages, [], 'cross-profile.json 分组残留已清理')

// desktop profile 绕过 dsh CLI 独占限制，直调 pnpm add / remove 并清理目录与同步 bundles
const desktopDir = makeProfile('desktop', ['@deepseek-ai/dsh-base'], { 'dsh-free-search': '0.9.95' }, ['dsh-free-search'])
ranLines.length = 0
const deskUninst = await call('uninstall', { method: 'POST', body: { pkg: 'dsh-free-search', profiles: ['desktop'] } })
assert.equal(deskUninst.status, 200)
assert.equal(deskUninst.body.ok, true, 'desktop 卸载不应被 Electron 独占限制拦住')
assert.equal(ranLines[0].line, 'pnpm remove dsh-free-search')
assert.equal(existsSync(join(desktopDir, 'node_modules', 'dsh-free-search')), false)
assert.equal(existsSync(join(desktopDir, 'package.json.bak')), true)
assert.equal(JSON.parse(readFileSync(join(desktopDir, 'package.json'), 'utf8')).dependencies['dsh-free-search'], undefined)

const deskFill = await call('fill', { method: 'POST', body: { pkg: 'dsh-free-search', profiles: ['desktop'] } })
assert.equal(deskFill.status, 200)
assert.equal(deskFill.body.ok, true, 'desktop 装入应通过 pnpm add 成功')
assert.equal(ranLines[1].line, 'pnpm add "dsh-free-search"')
assert.ok(JSON.parse(readFileSync(join(desktopDir, 'package.json'), 'utf8')).dsh.profile.bundles.includes('dsh-free-search'))

// pnpm 因未授权构建脚本返回 ERR_PNPM_IGNORED_BUILDS，但依赖与目录已写入：应判成功并同步 bundles
mockIgnoredBuilds = true
const ignoredFill = await call('fill', { method: 'POST', body: { pkg: 'dsh-ignored-build', profiles: ['gamma'] } })
mockIgnoredBuilds = false
assert.equal(ignoredFill.status, 200)
assert.equal(ignoredFill.body.ok, true, 'ERR_PNPM_IGNORED_BUILDS 但已装入时不应报失败')
assert.equal(ignoredFill.body.results[0].warning, 'ERR_PNPM_IGNORED_BUILDS')
assert.ok(JSON.parse(readFileSync(join(home, 'profiles', 'gamma', 'package.json'), 'utf8')).dsh.profile.bundles.includes('dsh-ignored-build'), 'CLI 中途失败时仍应同步 bundles')
console.log('✓ fill & uninstall: 保护基础包与不存在 profile 处理')

// ---- detail 本地直读 ----
const det = await call('detail', { method: 'POST', body: { pkg: 'dsh-ops' } })
assert.equal(det.status, 200)
assert.equal(det.body.found, true)
assert.match(det.body.readme, /Local README for dsh-ops/)
assert.ok(!det.body.readme.includes('shields.io'), '已过滤 shields 徽章')
assert.ok(!det.body.readme.includes('简体中文'), '已过滤顶部语言切换栏')
assert.equal(det.body.images.length, 1, '已提取本地预览图')
assert.deepEqual(det.body.capabilities, ['fs:read'])

const assetOk = await call('asset', { url: det.body.images[0].url, raw: true })
assert.equal(assetOk.status, 200)
assert.equal(assetOk.headers['content-type'], 'image/png')
const assetEvil = await call('asset', { url: '/api/dsh-cross-profile/asset?pkg=dsh-ops&file=../../package.json' })
assert.equal(assetEvil.status, 400)
console.log('✓ detail & asset: 清洗 HTML/徽章、提取本地图片与路径防穿越')

// ---- favorite 收藏 ----
const favOn = await call('favorite', { method: 'POST', body: { pkg: 'dsh-ops', favorite: true } })
assert.deepEqual(favOn.body.favorites, ['dsh-ops'])
const favOff = await call('favorite', { method: 'POST', body: { pkg: 'dsh-ops', favorite: false } })
assert.deepEqual(favOff.body.favorites, [])
console.log('✓ favorite: 标记与取消好用')

// ---- note / hide / groups ----
assert.deepEqual((await call('note', { method: 'POST', body: { pkg: 'dsh-ops', text: '  我的备注  ' } })).body.notes, { 'dsh-ops': '我的备注' })
assert.deepEqual((await call('hide', { method: 'POST', body: { pkg: 'dsh-ops', hidden: true } })).body.hidden, ['dsh-ops'])
const grpRes = await call('groups', { method: 'POST', body: { groups: [{ name: ' 常用 ', packages: ['dsh-ops'] }] } })
assert.equal(grpRes.body.groups[0].name, '常用')

// 原子写入验证：cross-profile.json 更新后 .bak 同步更新，且不留 .tmp
const cfgBefore = readFileSync(join(home, 'cross-profile.json'), 'utf8')
await call('favorite', { method: 'POST', body: { pkg: 'dsh-ops', favorite: true } })
assert.equal(readFileSync(join(home, 'cross-profile.json.bak'), 'utf8'), cfgBefore)
assert.equal(existsSync(join(home, 'cross-profile.json.tmp')), false)
await call('favorite', { method: 'POST', body: { pkg: 'dsh-ops', favorite: false } })
console.log('✓ note/hide/groups: 读写正常')

// ---- profile CRUD ----
const prCreate = await call('profile', { method: 'POST', body: { action: 'create', name: 'temp-prof', label: '临时场景', base: '__template' } })
assert.equal(prCreate.status, 200)
assert.equal(prCreate.body.ok, true)
assert.ok(existsSync(join(home, 'profiles', 'temp-prof', 'package.json')))
assert.equal(prCreate.body.state.profileLabels['temp-prof'], '临时场景')
const tempWs = readFileSync(join(home, 'profiles', 'temp-prof', 'pnpm-workspace.yaml'), 'utf8')
assert.match(tempWs, /autoInstallPeers: false/, '新建 Profile 应写入标准 workspace 配置（禁用 autoInstallPeers）')
assert.match(tempWs, /nodeLinker: hoisted/)

const prRename = await call('profile', { method: 'POST', body: { action: 'rename', name: 'temp-prof', label: '改名后' } })
assert.equal(prRename.body.state.profileLabels['temp-prof'], '改名后')

// 禁删正在运行的 alpha
const prDelRunning = await call('profile', { method: 'POST', body: { action: 'delete', name: 'alpha' } })
assert.equal(prDelRunning.status, 400)
assert.match(prDelRunning.body.error, /运行/)

// 删非运行 temp-prof 成功
const prDelOk = await call('profile', { method: 'POST', body: { action: 'delete', name: 'temp-prof' } })
assert.equal(prDelOk.status, 200)
assert.equal(existsSync(join(home, 'profiles', 'temp-prof')), false)
assert.equal(prDelOk.body.state.profileLabels['temp-prof'], undefined)

// 导入快照创建 Profile + 非法快照拦截
const prBadImport = await call('profile', { method: 'POST', body: { action: 'create', name: 'imp-bad', base: '__import', snapshot: 'nope' } })
assert.equal(prBadImport.status, 400)
const prImport = await call('profile', {
  method: 'POST',
  body: {
    action: 'create',
    name: 'imp-prof',
    label: '导入环境',
    base: '__import',
    snapshot: { bundles: ['dsh-ops'], dependencies: { 'dsh-ops': '^0.5.7' } },
  },
})
assert.equal(prImport.status, 200)
assert.equal(prImport.body.ok, true)
const impPkg = JSON.parse(readFileSync(join(home, 'profiles', 'imp-prof', 'package.json'), 'utf8'))
assert.equal(impPkg.dependencies['dsh-ops'], '^0.5.7')
assert.ok(impPkg.dsh.profile.bundles.includes('dsh-ops'))
assert.ok(impPkg.dsh.profile.bundles.includes('@deepseek-ai/dsh-base'))
await call('profile', { method: 'POST', body: { action: 'delete', name: 'imp-prof' } })
console.log('✓ profile CRUD: 新建/备注/禁删运行中/安全删除 全验')

// ---- ai-compare ----
const aiOff = await call('ai-compare', { method: 'POST', body: { pkgs: ['dsh-ops'], focus: 'balance' } })
assert.equal(aiOff.status, 200)
assert.equal(aiOff.body.ok, false)
assert.equal(aiOff.body.unavailable, true)

mockLlmMode = 'ok'
const aiOk = await call('ai-compare', { method: 'POST', body: { pkgs: ['dsh-ops'], focus: 'code' } })
assert.equal(aiOk.status, 200)
assert.equal(aiOk.body.ok, true)
assert.match(aiOk.body.analysis, /dsh-ops/)
console.log('✓ ai-compare: 模型不可用降级与流式输出全验')

// ---- ai-group ----
mockLlmMode = 'off'
const aigOff = await call('ai-group', { method: 'POST', body: { mode: 'all', pkgs: ['dsh-ops'] } })
assert.equal(aigOff.status, 200)
assert.equal(aigOff.body.ok, false)
assert.equal(aigOff.body.unavailable, true)

// 纯函数清洗校验：去代码块、过滤幻觉包名、跨组去重、遗漏包兜底
const parsedAig = mod.parseAiGroups(
  '```json\n{"groups":[{"name":"运维工具","packages":["dsh-ops","fake-pkg"]},{"name":"重复组","packages":["dsh-ops"]}]}\n```',
  ['dsh-ops', 'missed-pkg'],
)
assert.deepEqual(parsedAig, [
  { name: '运维工具', packages: ['dsh-ops'] },
  { name: '其他插件', packages: ['missed-pkg'] },
])

// ungrouped 模式：已有分组内全部占满时直接提示而不调用 LLM；存在未分组时合并新分组且保留已有组
await call('groups', { method: 'POST', body: { groups: [{ name: '常用', packages: ['dsh-ops'] }] } })
mockLlmMode = 'aiGroup'
const aigEmpty = await call('ai-group', { method: 'POST', body: { mode: 'ungrouped', pkgs: ['dsh-ops'] } })
assert.equal(aigEmpty.status, 200)
assert.equal(aigEmpty.body.ok, false)
assert.equal(aigEmpty.body.empty, true)

mockAiGroupText = '```json\n{"groups":[{"name":"常用","packages":["dsh-free-search"]},{"name":"文档解析","packages":["dsh-mineru","ghost-pkg"]}]}\n```'
const aigMerge = await call('ai-group', {
  method: 'POST',
  body: { mode: 'ungrouped', pkgs: ['dsh-ops', 'dsh-free-search', 'dsh-mineru'] },
})
assert.equal(aigMerge.status, 200)
assert.equal(aigMerge.body.ok, true)
assert.equal(aigMerge.body.analyzedCount, 2)
assert.deepEqual(aigMerge.body.aiGroups, [
  { name: '常用', packages: ['dsh-free-search'] },
  { name: '文档解析', packages: ['dsh-mineru'] },
])
assert.deepEqual(aigMerge.body.groups, [
  { name: '常用', packages: ['dsh-ops', 'dsh-free-search'] },
  { name: '文档解析', packages: ['dsh-mineru'] },
])

// all 模式：彻底替换现有全部自定义分组，不留旧分组残留
await call('groups', { method: 'POST', body: { groups: [{ name: '秘密分组', packages: ['hidden-pkg'] }, { name: '常用', packages: ['dsh-ops'] }] } })
mockAiGroupText = '{"groups":[{"name":"核心效率","packages":["dsh-ops"]}]}'
const aigAll = await call('ai-group', { method: 'POST', body: { mode: 'all', pkgs: ['dsh-ops'] } })
assert.equal(aigAll.status, 200)
assert.equal(aigAll.body.ok, true)
assert.deepEqual(aigAll.body.groups, [
  { name: '核心效率', packages: ['dsh-ops'] },
])
console.log('✓ ai-group: 不可用降级、防幻觉/去重/兜底与增量保留/全量替换全验')

// ---- logs 路由、滚动上限、配置异常记录 ----
const logsAll = await call('logs')
assert.equal(logsAll.status, 200)
assert.equal(logsAll.body.ok, true)
assert.ok(logsAll.body.env && logsAll.body.env.runningProfile === 'alpha')
const actions = new Set(logsAll.body.logs.map((l) => l.action))
for (const expected of ['mount', 'fill', 'uninstall', 'profile', 'ai-compare']) {
  assert.ok(actions.has(expected), '日志应记录 ' + expected)
}
for (const item of logsAll.body.logs) {
  assert.ok(typeof item.time === 'string' && item.time.length > 0)
  assert.ok(['info', 'warn', 'error'].includes(item.level))
  assert.equal(typeof item.ok, 'boolean')
  assert.equal(typeof item.durationMs, 'number')
  assert.equal(typeof item.summary, 'string')
  assert.equal(typeof item.detail, 'string')
}

const logsErrOnly = await call('logs', { url: '/api/dsh-cross-profile/logs?errorsOnly=1' })
assert.equal(logsErrOnly.status, 200)
assert.ok(logsErrOnly.body.logs.length > 0)
assert.ok(logsErrOnly.body.logs.every((l) => !l.ok || l.level === 'error'))

const appendOk = await call('logs', {
  method: 'POST',
  body: { action: 'append', level: 'error', logAction: 'client', target: 'App', ok: false, summary: '前端渲染异常', detail: 'TypeError: boom' },
})
assert.equal(appendOk.status, 200)
assert.equal(appendOk.body.entry.action, 'client')

// 配置损坏读取异常记录
const savedCfg = readFileSync(join(home, 'cross-profile.json'), 'utf8')
writeFileSync(join(home, 'cross-profile.json'), '{broken-json', 'utf8')
await call('state')
writeFileSync(join(home, 'cross-profile.json'), savedCfg, 'utf8')
const afterCfgErr = await call('logs', { url: '/api/dsh-cross-profile/logs?errorsOnly=1' })
assert.ok(afterCfgErr.body.logs.some((l) => l.action === 'config' && l.ok === false), '配置读异常应入日志')

// 滚动上限 200 条
const seedLines = Array.from({ length: 205 }, (_, i) => JSON.stringify({
  time: new Date(1700000000000 + i * 1000).toISOString(),
  level: 'info',
  action: 'mount',
  target: 'alpha/pkg-' + i,
  ok: true,
  durationMs: 1,
  summary: 'entry-' + i,
  detail: '',
})).join('\n') + '\n'
writeFileSync(join(home, 'cross-profile.log.jsonl'), seedLines, 'utf8')
await call('logs', { method: 'POST', body: { action: 'append', level: 'error', target: 'tail', ok: false, summary: 'entry-latest', detail: 'x' } })
const capped = await call('logs')
assert.equal(capped.body.total, 200, '滚动日志上限 200 条')
assert.equal(capped.body.logs[0].summary, 'entry-latest', '最新日志在最前')
assert.equal(capped.body.logs[199].summary, 'entry-6', '最旧超出条目已被裁掉')

const cleared = await call('logs', { method: 'POST', body: { action: 'clear' } })
assert.equal(cleared.status, 200)
assert.equal(cleared.body.total, 0)
assert.equal(existsSync(join(home, 'cross-profile.log.jsonl')), false)
console.log('✓ logs: GET/POST、errorsOnly、滚动200上限、配置异常与清空全验')

// ---- 迁移旧 notes 文件 ----
const legacyHome = mkdtempSync(join(tmpdir(), 'cxp-migrate-'))
process.env.DSH_HOME = legacyHome
mkdirSync(join(legacyHome, 'profiles'), { recursive: true })
writeFileSync(join(legacyHome, 'cross-profile-notes.json'), JSON.stringify({ 'dsh-ops': '旧备注' }))
const migrateMod = await import('./index.js?migrate=' + Date.now())
const migrateRoutes = new Map()
migrateMod.apply({
  inject: (_deps, cb) => cb({
    effect: (fn) => { fn() },
    webServer: { register: (r) => { migrateRoutes.set(r.path.split('/').pop(), r); return () => {} } },
  }),
})
const migrateState = await (() => {
  const req = { method: 'GET', headers: { host: '127.0.0.1:54949' }, socket: { remoteAddress: '127.0.0.1' }, on: null }
  let res
  const done = new Promise((resolve) => {
    res = { writeHead(s) { this.status = s }, end(text) { this.body = JSON.parse(text); resolve() } }
  })
  req.on = () => {}
  return migrateRoutes.get('state').handler(req, res).then(() => done).then(() => res)
})()
assert.deepEqual(migrateState.body.notes, { 'dsh-ops': '旧备注' })
rmSync(legacyHome, { recursive: true, force: true })
console.log('✓ 迁移: 旧 cross-profile-notes.json → cross-profile.json')

rmSync(home, { recursive: true, force: true })
console.log('\n全部通过')
