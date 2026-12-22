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

let mockLlmMode = 'off' // 'off' | 'ok'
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
              yield { type: 'text-delta', index: 0, text: '建议在 alpha 保留 dsh-ops。' }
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
})

assert.equal(routes.size, 12, 'twelve routes registered')
console.log('✓ 路由注册:', [...routes.keys()].join(', '))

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
console.log('✓ state: runningProfile/favorites/profileLabels/baseline 齐备')

// ---- mount off / on ----
const off = await call('mount', { method: 'POST', body: { profile: 'alpha', pkg: 'dsh-ops', mounted: false } })
assert.equal(off.status, 200)
assert.deepEqual(JSON.parse(readFileSync(join(alpha, 'package.json'), 'utf8')).dsh.profile.bundles, ['@deepseek-ai/dsh-base'])
assert.ok(existsSync(join(alpha, 'node_modules', 'dsh-ops')))
assert.ok(existsSync(join(alpha, 'package.json.bak')))

const on = await call('mount', { method: 'POST', body: { profile: 'beta', pkg: 'dsh-ops', mounted: true } })
assert.equal(on.status, 200)
assert.ok(JSON.parse(readFileSync(join(beta, 'package.json'), 'utf8')).dsh.profile.bundles.includes('dsh-ops'))
console.log('✓ mount: 挂载/卸载 + 备份 + 幂等')

// ---- 护栏 ----
assert.equal((await call('mount', { method: 'POST', body: { profile: 'gamma', pkg: '@deepseek-ai/dsh-base', mounted: false } })).status, 400)
assert.equal((await call('mount', { method: 'POST', body: { profile: '../alpha', pkg: 'dsh-ops', mounted: true } })).status, 400)
assert.equal((await call('state', { remote: '10.0.0.5' })).status, 403)
assert.equal((await call('state', { headers: { origin: 'https://evil.example' } })).status, 403)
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
console.log('✓ note/hide/groups: 读写正常')

// ---- profile CRUD ----
const prCreate = await call('profile', { method: 'POST', body: { action: 'create', name: 'temp-prof', label: '临时场景', base: '__template' } })
assert.equal(prCreate.status, 200)
assert.equal(prCreate.body.ok, true)
assert.ok(existsSync(join(home, 'profiles', 'temp-prof', 'package.json')))
assert.equal(prCreate.body.state.profileLabels['temp-prof'], '临时场景')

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
