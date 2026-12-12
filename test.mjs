/**
 * 自检：建一个临时 DSH_HOME（假 profile），把三个路由当真的 HTTP handler 跑一遍。
 * 只验行为，不碰真 profile。`node test.mjs`
 */
import { strict as assert } from 'node:assert'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const home = mkdtempSync(join(tmpdir(), 'cxp-test-'))
process.env.DSH_HOME = home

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
    mkdirSync(join(dir, 'node_modules', ...pkg.split('/')), { recursive: true })
  }
  return dir
}

// alpha: dsh-ops 装着且挂载；beta: dsh-ops 装着没挂；gamma: 没装
const alpha = makeProfile('alpha', ['@deepseek-ai/dsh-base', 'dsh-ops'], { 'dsh-ops': '^0.5.7' }, ['dsh-ops'])
const beta = makeProfile('beta', ['@deepseek-ai/dsh-base'], { 'dsh-ops': '^0.5.7' }, ['dsh-ops'])
makeProfile('gamma', ['@deepseek-ai/dsh-base'], {}, [])

const mod = await import('./index.js')
const routes = new Map()
mod.apply({
  inject: (_deps, cb) => cb({
    effect: (fn) => { fn() },
    webServer: { register: (r) => { routes.set(r.path.split('/').pop(), r); return () => {} } },
  }),
})
assert.equal(routes.size, 8, 'eight routes registered')
console.log('✓ 路由注册:', [...routes.keys()].join(', '))

/** 把 handler 当 HTTP 跑一遍，返回 { status, body }。 */
function call(name, { method = 'GET', body, headers = {}, remote = '127.0.0.1', params = '' } = {}) {
  const req = {
    method,
    url: '/api/dsh-cross-profile/' + name + (params === '' ? '' : '?' + params),
    headers: { host: '127.0.0.1:54949', ...headers },
    socket: { remoteAddress: remote },
    on: null,
  }
  let res
  const done = new Promise((resolve) => {
    res = {
      writeHead(status, hd) { this.status = status; this.headers = hd },
      end(text) { this.body = text === undefined ? '' : JSON.parse(text); resolve() },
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
const byName = Object.fromEntries(st.body.profiles.map((p) => [p.name, p]))
assert.equal(byName.alpha.bundles.includes('dsh-ops'), true)
assert.equal(byName.gamma.deps['dsh-ops'], undefined)
assert.equal(byName.beta.installed['@deepseek-ai/dsh-base'], true, '官方包判为可用，不因不在 node_modules 就报缺失')
assert.deepEqual(st.body.notes, {}, '初始无备注')
assert.deepEqual(st.body.hidden, [], '初始无屏蔽')
assert.deepEqual(st.body.groups, [], '初始无分组')
// ---- market（无 catalog 时如实说没有，客户端据此回退 GitHub）----
const noMarket = await call('market', { params: 'pkgs=dsh-ops' })
assert.equal(noMarket.status, 200)
assert.equal(noMarket.body.available, false, '没装 dsh-market 时 available=false')
assert.deepEqual(noMarket.body.rows, {})

// 写一份假的 catalog-served 缓存，验证 npm 名与目录名两条索引都命中
const catalogDir = join(home, 'dsh-market', 'catalog-served', 'v1')
mkdirSync(catalogDir, { recursive: true })
writeFileSync(join(catalogDir, 'abc.json'), JSON.stringify({
  schema: 'dsh-market/catalog-served/v1',
  data: {
    plugins: [
      {
        name: 'dsh-ops',
        npm: 'dsh-ops',
        owner: 'someone',
        url: 'https://github.com/someone/dsh-ops',
        page: 'https://awesome-dsh-plugin.com/p/someone/dsh-ops/',
        version: '0.5.7',
        stars: 12,
        downloads: 340,
        category: ['devtools'],
        description: { zh: '运维工具', en: 'Ops tools' },
        capabilities: ['shell', 'fs-read'],
        capabilityRedLines: [],
        install: 'dsh plugin --profile alpha add dsh-ops',
        added: '2026-11-01',
        icon: 'https://example.test/i.png',
        screenshots: ['https://example.test/s.png'],
      },
      { name: 'renamed-alias', npm: null, url: 'https://github.com/x/y' },
    ],
  },
}))
const withMarket = await call('market', { params: 'pkgs=dsh-ops,not-in-market' })
assert.equal(withMarket.body.available, true)
assert.equal(withMarket.body.rows['dsh-ops'].owner, 'someone')
assert.equal(withMarket.body.rows['dsh-ops'].description.zh, '运维工具')
assert.equal(withMarket.body.rows['dsh-ops'].screenshots.length, 1)
assert.equal(withMarket.body.rows['not-in-market'], undefined, '市场没收录的包不编造记录')
// 目录名兜底：没有 npm 字段的条目也能按名字命中
const byNameHit = await call('market', { params: 'pkgs=renamed-alias' })
assert.equal(byNameHit.body.rows['renamed-alias'].url, 'https://github.com/x/y')
console.log('✓ market: 无目录时 available=false；有目录时按 npm/名字命中，未收录不编造')

console.log('✓ state: 3 个 profile，官方包不误报缺失，notes/hidden/groups 初始为空')

// ---- mount off（alpha 卸载 dsh-ops，不删包）----
const off = await call('mount', { method: 'POST', body: { profile: 'alpha', pkg: 'dsh-ops', mounted: false } })
assert.equal(off.status, 200, JSON.stringify(off.body))
const alphaManifest = JSON.parse(readFileSync(join(alpha, 'package.json'), 'utf8'))
assert.deepEqual(alphaManifest.dsh.profile.bundles, ['@deepseek-ai/dsh-base'], 'bundles 里摘掉了')
assert.ok(existsSync(join(alpha, 'node_modules', 'dsh-ops')), '包目录没删')
assert.ok(existsSync(join(alpha, 'package.json.bak')), '留了一份备份')
console.log('✓ mount off: 只改 bundles，保留 node_modules，留备份')

// ---- mount on（beta 挂载）----
const on = await call('mount', { method: 'POST', body: { profile: 'beta', pkg: 'dsh-ops', mounted: true } })
assert.equal(on.status, 200)
const betaManifest = JSON.parse(readFileSync(join(beta, 'package.json'), 'utf8'))
assert.ok(betaManifest.dsh.profile.bundles.includes('dsh-ops'))
// 幂等：再挂一次不应重复追加
await call('mount', { method: 'POST', body: { profile: 'beta', pkg: 'dsh-ops', mounted: true } })
const again = JSON.parse(readFileSync(join(beta, 'package.json'), 'utf8'))
assert.equal(again.dsh.profile.bundles.filter((x) => x === 'dsh-ops').length, 1, '重复挂载不产生重复项')
console.log('✓ mount on: 追加且幂等')

// ---- 护栏 ----
const protectedOff = await call('mount', { method: 'POST', body: { profile: 'gamma', pkg: '@deepseek-ai/dsh-base', mounted: false } })
assert.equal(protectedOff.status, 400)
assert.match(protectedOff.body.error, /不允许卸载/)
const traversal = await call('mount', { method: 'POST', body: { profile: '../alpha', pkg: 'dsh-ops', mounted: true } })
assert.equal(traversal.status, 400, '路径穿越被拒')
const badPkg = await call('mount', { method: 'POST', body: { profile: 'alpha', pkg: 'a/../../evil', mounted: true } })
assert.equal(badPkg.status, 400)
const remotely = await call('state', { remote: '10.0.0.5' })
assert.equal(remotely.status, 403, '非回环来源被拒')
const crossSite = await call('state', { headers: { origin: 'https://evil.example' } })
assert.equal(crossSite.status, 403, '跨站 Origin 被拒')
const wrongMethod = await call('state', { method: 'POST', body: {} })
assert.equal(wrongMethod.status, 405)
console.log('✓ 护栏: 保护包/路径穿越/非本机/跨站/方法 全拒')

// ---- fill 目标 profile 不存在时如实报错，不假装装上 ----
const fill = await call('fill', { method: 'POST', body: { pkg: 'dsh-ops', profiles: ['nope'] } })
assert.equal(fill.status, 200)
assert.equal(fill.body.ok, false)
assert.match(fill.body.results[0].message, /不存在/)
console.log('✓ fill: 目标不存在时 ok=false 并说明原因')

// ---- note 备注 ----
const setNote = await call('note', { method: 'POST', body: { pkg: 'dsh-ops', text: '  我的备注  ' } })
assert.equal(setNote.status, 200)
assert.equal(setNote.body.notes['dsh-ops'], '我的备注', '去首尾空白')
const clearNote = await call('note', { method: 'POST', body: { pkg: 'dsh-ops', text: '   ' } })
assert.equal(clearNote.status, 200)
assert.equal(clearNote.body.notes['dsh-ops'], undefined, '空白即清除')
console.log('✓ note: 写入去空白、空白清除')

// ---- note 护栏 ----
const noteBadPkg = await call('note', { method: 'POST', body: { pkg: 'a/../../evil', text: 'x' } })
assert.equal(noteBadPkg.status, 400)
const noteBadText = await call('note', { method: 'POST', body: { pkg: 'dsh-ops', text: 42 } })
assert.equal(noteBadText.status, 400, 'text 非字符串被拒')
const noteTooLong = await call('note', { method: 'POST', body: { pkg: 'dsh-ops', text: 'x'.repeat(301) } })
assert.equal(noteTooLong.status, 400, '超 300 字被拒')
const noteRemote = await call('note', { remote: '10.0.0.5', method: 'POST', body: { pkg: 'dsh-ops', text: 'x' } })
assert.equal(noteRemote.status, 403, '非回环来源被拒')
const noteWrongMethod = await call('note', { method: 'GET' })
assert.equal(noteWrongMethod.status, 405)
console.log('✓ note 护栏: 非法包名/非字符串/超长/非本机/方法 全拒')

// ---- hide 屏蔽 ----
const hideOn = await call('hide', { method: 'POST', body: { pkg: 'dsh-ops', hidden: true } })
assert.equal(hideOn.status, 200)
assert.deepEqual(hideOn.body.hidden, ['dsh-ops'], '屏蔽后 hidden 含该包')
const hideAgain = await call('hide', { method: 'POST', body: { pkg: 'dsh-ops', hidden: true } })
assert.deepEqual(hideAgain.body.hidden, ['dsh-ops'], '重复屏蔽不重复')
const hideOff = await call('hide', { method: 'POST', body: { pkg: 'dsh-ops', hidden: false } })
assert.deepEqual(hideOff.body.hidden, [], '取消屏蔽后清空')
const hideBadPkg = await call('hide', { method: 'POST', body: { pkg: 'a/../../evil', hidden: true } })
assert.equal(hideBadPkg.status, 400)
const hideBadFlag = await call('hide', { method: 'POST', body: { pkg: 'dsh-ops', hidden: 'yes' } })
assert.equal(hideBadFlag.status, 400, 'hidden 非布尔被拒')
const hideRemote = await call('hide', { remote: '10.0.0.5', method: 'POST', body: { pkg: 'dsh-ops', hidden: true } })
assert.equal(hideRemote.status, 403, '非回环来源被拒')
const hideWrongMethod = await call('hide', { method: 'GET' })
assert.equal(hideWrongMethod.status, 405)
console.log('✓ hide 护栏: 增删/幂等/非法包名/非布尔/非本机/方法 全验')

// ---- groups 分组 ----
const groupsOk = await call('groups', { method: 'POST', body: { groups: [{ name: ' 常用 ', packages: ['dsh-ops', '@deepseek-ai/dsh-base'] }, { name: '实验', packages: [] }] } })
assert.equal(groupsOk.status, 200, JSON.stringify(groupsOk.body))
assert.equal(groupsOk.body.groups.length, 2)
assert.equal(groupsOk.body.groups[0].name, '常用', '组名去首尾空白')
const groupsEmptyName = await call('groups', { method: 'POST', body: { groups: [{ name: '  ', packages: [] }] } })
assert.equal(groupsEmptyName.status, 400, '空组名被拒')
const groupsLongName = await call('groups', { method: 'POST', body: { groups: [{ name: 'x'.repeat(41), packages: [] }] } })
assert.equal(groupsLongName.status, 400, '超 40 字组名被拒')
const groupsDup = await call('groups', { method: 'POST', body: { groups: [{ name: 'a', packages: [] }, { name: 'a', packages: [] }] } })
assert.equal(groupsDup.status, 400, '重名被拒')
const groupsBadPkg = await call('groups', { method: 'POST', body: { groups: [{ name: 'a', packages: ['a/../../evil'] }] } })
assert.equal(groupsBadPkg.status, 400, '组内含非法包名被拒')
const groupsNotArray = await call('groups', { method: 'POST', body: { groups: 'nope' } })
assert.equal(groupsNotArray.status, 400, 'groups 非数组被拒')
const groupsRemote = await call('groups', { remote: '10.0.0.5', method: 'POST', body: { groups: [] } })
assert.equal(groupsRemote.status, 403, '非回环来源被拒')
const groupsWrongMethod = await call('groups', { method: 'GET' })
assert.equal(groupsWrongMethod.status, 405)
console.log('✓ groups 护栏: 合法写/空名/超长/重名/非法包名/非数组/非本机/方法 全验')

// ---- versions 版本对比 ----
{
  const fake = async (url) => {
    const m = /\/dsh-ops\/latest$/.exec(url)
    const m2 = /\/dsh-free-search\/latest$/.exec(url)
    if (m) return { ok: true, json: async () => ({ version: '0.6.0' }) }
    if (m2) return { ok: true, json: async () => ({ version: '9.9.9' }) }
    return { ok: false, json: async () => ({}) }
  }
  globalThis.fetch = fake
  const v = await call('versions', { method: 'POST', body: { pkgs: ['dsh-ops', 'dsh-free-search'] } })
  assert.equal(v.status, 200)
  // dsh-ops 当前依赖 ^0.5.7，但 meta.real 来自 node_modules 的 package.json，测试没写它 → current null → unknown
  assert.equal(v.body.rows['dsh-ops'].latest, '0.6.0')
  assert.equal(v.body.rows['dsh-free-search'].latest, '9.9.9')
  const vEmpty = await call('versions', { method: 'POST', body: { pkgs: [] } })
  assert.equal(vEmpty.status, 400)
  const vBad = await call('versions', { method: 'POST', body: { pkgs: ['a/../../evil'] } })
  assert.equal(vBad.status, 400)
  const vRemote = await call('versions', { remote: '10.0.0.5', method: 'POST', body: { pkgs: ['x'] } })
  assert.equal(vRemote.status, 403)
  const vMethod = await call('versions', { method: 'GET' })
  assert.equal(vMethod.status, 405)
  console.log('✓ versions: 拉 latest + 空/非法包名/非本机/方法 护栏')
}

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
    res = {
      writeHead(s) { this.status = s },
      end(text) { this.body = JSON.parse(text); resolve() },
    }
  })
  req.on = () => {}
  return migrateRoutes.get('state').handler(req, res).then(() => done).then(() => res)
})()
assert.deepEqual(migrateState.body.notes, { 'dsh-ops': '旧备注' }, '旧 notes 迁移到新 config')
assert.ok(existsSync(join(legacyHome, 'cross-profile.json')), '迁移后新 config 文件生成')
rmSync(legacyHome, { recursive: true, force: true })
console.log('✓ 迁移: 旧 cross-profile-notes.json → cross-profile.json')

rmSync(home, { recursive: true, force: true })
console.log('\n全部通过')
