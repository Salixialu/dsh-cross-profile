/**
 * @local/dsh-cross-profile — 跨 profile 插件矩阵（宿主半体）。
 *
 * 只做两件事：
 *   1. 读 `$DSH_HOME/profiles/<name>/package.json`，得到每个 profile 装了哪些包、
 *      挂载了哪些（`dsh.profile.bundles`）；
 *   2. 改同一个文件的 bundles 数组 —— 挂载 / 卸载。纯 JSON 读写，不起 pnpm、不走网络。
 *
 * 「补齐」是唯一的外呼：`dsh plugin --profile <n> add <pkg>@<ver>`，把某个包装进
 * 缺它的 profile。CLI 不在 PATH 时如实报错，不假装成功。
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'

export const name = 'cross-profile'
export const inject = []

const ROUTE_PREFIX = '/api/dsh-cross-profile/'
const PROFILE_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
const PKG_RE = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/
const VERSION_RE = /^[A-Za-z0-9.^~<>=*+-]+$/
/** 卸掉这几行 profile 就起不来了，拒绝卸载。 */
const PROTECTED = new Set([
  '@deepseek-ai/dsh-base',
  '@deepseek-ai/dsh-web-app',
  '@deepseek-ai/dsh-headless',
])
const PROFILE_SKIP = new Set(['node_modules'])
const MAX_BODY = 256 * 1024
/** 官方 bundle 随 DSH 发行，住在 npm 全局安装目录而不是 profile node_modules。 */
const OFFICIAL_NODE_MODULES = join(
  process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'),
  'npm', 'node_modules', '@deepseek-ai', 'dsh', 'node_modules', '@deepseek-ai',
)

/* ------------------------------ 路径 ------------------------------ */

const dshHome = () => process.env.DSH_HOME || join(homedir(), '.dsh')
const profilesRoot = () => join(dshHome(), 'profiles')
const profileDir = (n) => join(profilesRoot(), n)
const manifestPath = (n) => join(profileDir(n), 'package.json')
/** 用户备注存 $DSH_HOME 顶层，与 profiles 平级，不碰任何 profile 的托管块。 */
const notesPath = () => join(dshHome(), 'cross-profile-notes.json')

/* ------------------------------ 读 ------------------------------ */

function readManifest(n) {
  try {
    return JSON.parse(readFileSync(manifestPath(n), 'utf8'))
  } catch {
    return null
  }
}

function bundlesOf(m) {
  const list = m?.dsh?.profile?.bundles
  return Array.isArray(list) ? list.filter((x) => typeof x === 'string') : []
}

function depsOf(m) {
  const deps = m?.dependencies
  if (deps === undefined || deps === null || typeof deps !== 'object') return {}
  return Object.fromEntries(Object.entries(deps).map(([k, v]) => [k, String(v)]))
}

/* ------------------------------ 元数据 ------------------------------ */

const require = createRequire(import.meta.url)

/** `git+https://…git` / `git://…` / `git@…:x/y.git` → `https://github.com/x/y`，其余原样。 */
function normalizeRepo(value) {
  if (typeof value === 'object' && value !== null) value = value.url
  if (typeof value !== 'string') return undefined
  let s = value.trim()
  if (s === '') return undefined
  // scp 式 git@host:owner/repo.git
  s = s.replace(/^git@([^:]+):/, 'https://$1/')
  s = s.replace(/^git\+/, '')
  s = s.replace(/^git:\/\//, 'https://')
  s = s.replace(/\.git$/, '')
  try {
    const u = new URL(s)
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href.replace(/#.*$/, '')
  } catch {
    /* 不是 URL，不当作 repo */
  }
  return undefined
}

/** 版本规范化：非 semver 前缀 → 可读标签；semver range 原样。 */
function normalizeVersion(v) {
  if (typeof v !== 'string' || v === '') return { version: v || '', versionKind: 'semver' }
  if (v.startsWith('link:')) return { version: v, versionKind: 'link' }
  if (v.startsWith('github:')) return { version: v, versionKind: 'git' }
  if (v.startsWith('file:')) return { version: v, versionKind: 'file' }
  if (v.startsWith('workspace:')) return { version: v, versionKind: 'workspace' }
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(v)) return { version: v, versionKind: 'remote' }
  return { version: v, versionKind: 'semver' }
}

/**
 * 用 require.resolve + 显式 paths 覆盖三类包：官方 bundle（安装目录）、第三方包
 * （profile node_modules 及 hoist 到 profiles/node_modules 的位置）、
 * link:/github:/file: 引用（符号链接解析到真实目录）。只读。
 */
function readMeta(pkg, paths, spec) {
  try {
    const file = require.resolve(pkg + '/package.json', { paths })
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    // link:/file: 引用的包可能用 exports 遮住 package.json，直接读本地目录。
    if (typeof spec === 'string' && (spec.startsWith('link:') || spec.startsWith('file:'))) {
      const target = spec.slice(spec.startsWith('file:') ? 5 : 5)
      try {
        return JSON.parse(readFileSync(join(target, 'package.json'), 'utf8'))
      } catch {
        return null
      }
    }
    return null
  }
}

function metaOf(pkg, spec, paths) {
  const pj = readMeta(pkg, paths, spec)
  const author = typeof pj?.author === 'string'
    ? pj.author
    : typeof pj?.author === 'object' && pj.author !== null && typeof pj.author.name === 'string'
      ? pj.author.name
      : null
  const repo = normalizeRepo(pj?.repository) ?? normalizeRepo(pj?.homepage)
  const nv = normalizeVersion(spec) // dep 规范串决定 link/github/file/workspace 标签
  const real = typeof pj?.version === 'string' ? pj.version : ''
  const version = nv.versionKind === 'semver' ? (real || spec) : spec
  return {
    description: typeof pj?.description === 'string' ? pj.description : null,
    author,
    homepage: typeof pj?.homepage === 'string' ? pj.homepage : null,
    repo: repo ?? null,
    version,
    versionKind: nv.versionKind,
    real,
  }
}

/**
 * 这个包在这个 profile 里能不能被加载。
 *
 * `@deepseek-ai/*` 是随 DSH 本体发行的官方 bundle，住在安装目录而不是 profile 的
 * node_modules，用文件存在性判断会把 dsh-base 误报成「未安装」并让人点一次假的
 * CLI 安装。官方包一律视为可用，第三方包查 profile 自己的 node_modules。
 */
function present(n, pkg) {
  if (pkg.startsWith('@deepseek-ai/')) return true
  try {
    return existsSync(join(profileDir(n), 'node_modules', ...pkg.split('/')))
  } catch {
    return false
  }
}

function snapshot(n) {
  const m = readManifest(n)
  if (m === null) return null
  const deps = depsOf(m)
  const bundles = bundlesOf(m)
  const names = new Set([...Object.keys(deps), ...bundles])
  return {
    name: n,
    dir: profileDir(n),
    deps,
    bundles,
    installed: Object.fromEntries([...names].map((pkg) => [pkg, present(n, pkg)])),
  }
}

function listProfiles() {
  const root = profilesRoot()
  if (!existsSync(root)) return { profiles: [], error: '没有 profiles 目录: ' + root }
  let dirs
  try {
    dirs = readdirSync(root, { withFileTypes: true })
  } catch (error) {
    return { profiles: [], error: '列目录失败: ' + String(error) }
  }
  const names = dirs
    .filter((e) => e.isDirectory() && !PROFILE_SKIP.has(e.name) && PROFILE_RE.test(e.name))
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b))
  const profiles = names.map(snapshot).filter((p) => p !== null)
  // 跨 profile 去重后每个包只查一次 meta（同名包描述/作者基本一致）。
  const pkgSpecs = new Map()
  for (const p of profiles) {
    for (const [pkg, spec] of Object.entries(p.deps)) {
      if (!pkgSpecs.has(pkg)) pkgSpecs.set(pkg, spec)
    }
    for (const pkg of p.bundles) {
      if (!pkgSpecs.has(pkg)) pkgSpecs.set(pkg, p.deps[pkg] ?? '')
    }
  }
  // 解析根：所有 profile 的 node_modules + hoist 顶层 + 官方安装目录。
  const roots = [
    profilesRoot() + '/node_modules',
    OFFICIAL_NODE_MODULES,
    ...names.map((n) => profileDir(n) + '/node_modules'),
  ]
  const meta = {}
  for (const [pkg, spec] of pkgSpecs) meta[pkg] = metaOf(pkg, spec, roots)
  return { profiles, home: profilesRoot(), meta, notes: readNotes() }
}

/* ------------------------------ 备注 ------------------------------ */

function readNotes() {
  try {
    const raw = JSON.parse(readFileSync(notesPath(), 'utf8'))
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return {}
    const out = {}
    for (const [k, v] of Object.entries(raw)) {
      if (typeof v === 'string' && v !== '') out[k] = v
    }
    return out
  } catch {
    return {}
  }
}

function backupNotesOnce() {
  const src = notesPath()
  const bak = src + '.bak'
  if (existsSync(src) && !existsSync(bak)) writeFileSync(bak, readFileSync(src))
}

/** text 去首尾空白后为空 → 删 key；否则写 key。写盘按最后写赢。 */
function setNote(pkg, text) {
  const notes = readNotes()
  const clean = typeof text === 'string' ? text.trim() : ''
  if (clean === '') delete notes[pkg]
  else notes[pkg] = clean
  backupNotesOnce()
  writeFileSync(notesPath(), JSON.stringify(notes, null, 2) + '\n')
  // ponytail: 单文件写、最后写赢；两个会话并发改 notes 会互相覆盖，量大了再上 per-pkg 锁。
}

/* ------------------------------ 写 ------------------------------ */

/** 一次性备份：已存在就不动，永远只有一份 .bak，不按时间戳堆积。 */
function backupOnce(n) {
  const src = manifestPath(n)
  const bak = src + '.bak'
  if (!existsSync(bak)) writeFileSync(bak, readFileSync(src))
}

function setMounted(n, pkg, mounted) {
  const m = readManifest(n)
  if (m === null) throw new Error('读不到 profile: ' + n)
  const profile = m.dsh?.profile
  if (profile === undefined || !Array.isArray(profile.bundles)) {
    throw new Error('该 profile 的 package.json 没有 dsh.profile.bundles')
  }
  const list = bundlesOf(m)
  const has = list.includes(pkg)
  if (has === mounted) return
  if (!mounted && PROTECTED.has(pkg)) throw new Error('dsh 自带的基础包不允许卸载: ' + pkg)
  profile.bundles = mounted ? [...list, pkg] : list.filter((x) => x !== pkg)
  backupOnce(n)
  writeFileSync(manifestPath(n), JSON.stringify(m, null, 2) + '\n')
}

/** 跑一条命令，收回输出。超时 / 找不到命令都当失败返回，不抛。 */
function runLine(line, cwd, timeoutMs) {
  return new Promise((resolve) => {
    let out = ''
    let settled = false
    const finish = (ok, message) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve({ ok, message })
    }
    let child
    try {
      child = spawn(line, { cwd, shell: true, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    } catch (error) {
      resolve({ ok: false, message: String(error && error.message ? error.message : error) })
      return
    }
    const timer = setTimeout(() => {
      try {
        child.kill()
      } catch {
        /* 已退出 */
      }
      finish(false, '超时 ' + Math.round(timeoutMs / 1000) + 's，已中止')
    }, timeoutMs)
    child.stdout.on('data', (d) => {
      out += String(d)
    })
    child.stderr.on('data', (d) => {
      out += String(d)
    })
    child.on('error', (error) => finish(false, String(error.message || error)))
    child.on('close', (code) => {
      finish(code === 0, out.trim().slice(-600) || 'exit ' + code)
    })
  })
}

/* ------------------------------ HTTP 样板 ------------------------------ */

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

/** 本机回环围栏：来源是回环 + Host 指向本机 + 非跨站 + Origin（若有）与 Host 同源。 */
function isLoopback(req) {
  const addr = req.socket && req.socket.remoteAddress
  if (typeof addr !== 'string' || !LOOPBACK.has(addr)) return false
  const host = req.headers.host
  if (typeof host !== 'string') return false
  let url
  try {
    url = new URL('http://' + host)
  } catch {
    return false
  }
  if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost' && url.hostname !== '[::1]') return false
  if (req.headers['sec-fetch-site'] === 'cross-site') return false
  const origin = req.headers.origin
  if (origin === undefined) return true
  try {
    return new URL(origin).host === url.host
  } catch {
    return false
  }
}

function writeJson(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
  })
  res.end(JSON.stringify(body))
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let size = 0
    let text = ''
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY) {
        resolve(undefined)
        req.destroy()
        return
      }
      text += chunk
    })
    req.on('end', () => {
      try {
        const value = JSON.parse(text)
        resolve(value !== null && typeof value === 'object' && !Array.isArray(value) ? value : undefined)
      } catch {
        resolve(undefined)
      }
    })
    req.on('error', () => resolve(undefined))
  })
}

/** 校验一个名字，失败返回原因字符串。 */
function badName(value, re, label) {
  if (typeof value !== 'string' || !re.test(value.trim())) return '非法' + label + ': ' + JSON.stringify(value)
  return undefined
}

/* ------------------------------ 路由 ------------------------------ */

function makeRoutes() {
  return [
    {
      kind: 'exact',
      path: ROUTE_PREFIX + 'state',
      handler: async (req, res) => {
        if (!isLoopback(req)) {
          writeJson(res, 403, { error: '仅允许本机访问' })
          return
        }
        if (req.method !== 'GET') {
          writeJson(res, 405, { error: '只支持 GET' })
          return
        }
        try {
          writeJson(res, 200, listProfiles())
        } catch (error) {
          writeJson(res, 500, { error: String(error && error.message ? error.message : error) })
        }
      },
    },
    {
      kind: 'exact',
      path: ROUTE_PREFIX + 'mount',
      handler: async (req, res) => {
        if (!isLoopback(req)) {
          writeJson(res, 403, { error: '仅允许本机访问' })
          return
        }
        if (req.method !== 'POST') {
          writeJson(res, 405, { error: '只支持 POST' })
          return
        }
        const body = await readJsonBody(req)
        if (body === undefined) {
          writeJson(res, 400, { error: '请求体不是合法 JSON 对象' })
          return
        }
        const bad =
          badName(body.profile, PROFILE_RE, ' profile 名') || badName(body.pkg, PKG_RE, '包名')
        if (bad !== undefined) {
          writeJson(res, 400, { error: bad })
          return
        }
        if (typeof body.mounted !== 'boolean') {
          writeJson(res, 400, { error: 'mounted 必须是布尔值' })
          return
        }
        try {
          setMounted(body.profile.trim(), body.pkg.trim(), body.mounted)
          writeJson(res, 200, { ok: true, profile: snapshot(body.profile.trim()) })
        } catch (error) {
          writeJson(res, 400, { error: String(error && error.message ? error.message : error) })
        }
      },
    },
    {
      kind: 'exact',
      path: ROUTE_PREFIX + 'fill',
      handler: async (req, res) => {
        if (!isLoopback(req)) {
          writeJson(res, 403, { error: '仅允许本机访问' })
          return
        }
        if (req.method !== 'POST') {
          writeJson(res, 405, { error: '只支持 POST' })
          return
        }
        const body = await readJsonBody(req)
        if (body === undefined) {
          writeJson(res, 400, { error: '请求体不是合法 JSON 对象' })
          return
        }
        const bad =
          badName(body.pkg, PKG_RE, '包名') ||
          (body.version === undefined ? undefined : badName(body.version, VERSION_RE, '版本号'))
        if (bad !== undefined) {
          writeJson(res, 400, { error: bad })
          return
        }
        const targets = Array.isArray(body.profiles) ? body.profiles : []
        if (targets.length === 0) {
          writeJson(res, 400, { error: 'profiles 不能为空' })
          return
        }
        for (const t of targets) {
          const nameBad = badName(t, PROFILE_RE, ' profile 名')
          if (nameBad !== undefined) {
            writeJson(res, 400, { error: nameBad })
            return
          }
        }
        const pkg = body.pkg.trim()
        const spec = body.version === undefined ? pkg : pkg + '@' + body.version
        const results = []
        for (const profile of targets) {
          if (!existsSync(manifestPath(profile))) {
            results.push({ profile, ok: false, message: 'profile 不存在' })
            continue
          }
          const outcome = await runLine(
            'dsh plugin --profile ' + profile + ' add ' + spec,
            profileDir(profile),
            180000,
          )
          results.push({ profile, ...outcome })
        }
        writeJson(res, 200, { ok: results.every((r) => r.ok), results, state: listProfiles() })
      },
    },
    {
      kind: 'exact',
      path: ROUTE_PREFIX + 'note',
      handler: async (req, res) => {
        if (!isLoopback(req)) {
          writeJson(res, 403, { error: '仅允许本机访问' })
          return
        }
        if (req.method !== 'POST') {
          writeJson(res, 405, { error: '只支持 POST' })
          return
        }
        const body = await readJsonBody(req)
        if (body === undefined) {
          writeJson(res, 400, { error: '请求体不是合法 JSON 对象' })
          return
        }
        const bad = badName(body.pkg, PKG_RE, '包名')
        if (bad !== undefined) {
          writeJson(res, 400, { error: bad })
          return
        }
        if (body.text !== undefined && typeof body.text !== 'string') {
          writeJson(res, 400, { error: 'text 必须是字符串' })
          return
        }
        const text = body.text === undefined ? '' : body.text
        if (text.length > 300) {
          writeJson(res, 400, { error: '备注最多 300 字' })
          return
        }
        try {
          setNote(body.pkg.trim(), text)
          writeJson(res, 200, { ok: true, notes: readNotes() })
        } catch (error) {
          writeJson(res, 400, { error: String(error && error.message ? error.message : error) })
        }
      },
    },
  ]
}

/* ------------------------------ 生命周期 ------------------------------ */

export function apply(ctx) {
  const routes = makeRoutes()
  ctx.inject(['webServer'], (webCtx) => {
    webCtx.effect(() => {
      const server = webCtx.webServer
      const disposers = routes.map((route) => server.register(route))
      return () => {
        for (const dispose of disposers) {
          try {
            dispose()
          } catch {
            /* 释放失败不阻塞 */
          }
        }
      }
    }, 'dsh-cross-profile: routes')
  })
}
