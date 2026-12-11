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
assert.equal(routes.size, 4, 'four routes registered')
console.log('✓ 路由注册:', [...routes.keys()].join(', '))

/** 把 handler 当 HTTP 跑一遍，返回 { status, body }。 */
function call(name, { method = 'GET', body, headers = {}, remote = '127.0.0.1' } = {}) {
  const req = {
    method,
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
console.log('✓ state: 3 个 profile，官方包不误报缺失，notes 初始为空')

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

rmSync(home, { recursive: true, force: true })
console.log('\n全部通过')
