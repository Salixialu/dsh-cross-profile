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
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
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
/** 用户配置（备注 / 屏蔽 / 分组）存 $DSH_HOME 顶层，与 profiles 平级，不碰任何 profile 的托管块。 */
const configPath = () => join(dshHome(), 'cross-profile.json')
/** 旧版只有备注的扁平文件，读到即迁移。 */
const legacyNotesPath = () => join(dshHome(), 'cross-profile-notes.json')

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
  const cfg = readConfig()
  return { profiles, home: profilesRoot(), meta, notes: cfg.notes, hidden: cfg.hidden, groups: cfg.groups }
}

/* ------------------------------ 备注 ------------------------------ */

function defaultConfig() {
  return { notes: {}, hidden: [], groups: [] }
}

/** 只保留合法字段；损坏/缺失一律回默认值。 */
function sanitizeConfig(raw) {
  const cfg = defaultConfig()
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return cfg
  if (raw.notes && typeof raw.notes === 'object' && !Array.isArray(raw.notes)) {
    for (const [k, v] of Object.entries(raw.notes)) {
      if (typeof v === 'string' && v !== '') cfg.notes[k] = v
    }
  }
  if (Array.isArray(raw.hidden)) {
    cfg.hidden = raw.hidden.filter((p) => typeof p === 'string' && p !== '')
  }
  if (Array.isArray(raw.groups)) {
    cfg.groups = raw.groups
      .filter((g) => g && typeof g === 'object' && !Array.isArray(g))
      .map((g) => ({
        name: typeof g.name === 'string' ? g.name.trim() : '',
        packages: Array.isArray(g.packages) ? g.packages.filter((p) => typeof p === 'string') : [],
      }))
      .filter((g) => g.name !== '')
  }
  return cfg
}

function readConfig() {
  const path = configPath()
  if (existsSync(path)) {
    try {
      return sanitizeConfig(JSON.parse(readFileSync(path, 'utf8')))
    } catch {
      return defaultConfig()
    }
  }
  // 迁移旧扁平备注文件。
  const legacy = legacyNotesPath()
  if (existsSync(legacy)) {
    try {
      const raw = JSON.parse(readFileSync(legacy, 'utf8'))
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        const notes = {}
        for (const [k, v] of Object.entries(raw)) {
          if (typeof v === 'string' && v !== '') notes[k] = v
        }
        const cfg = { notes, hidden: [], groups: [] }
        writeFileSync(path, JSON.stringify(cfg, null, 2) + '\n')
        return cfg
      }
    } catch {
      /* 旧文件坏就忽略 */
    }
  }
  return defaultConfig()
}

function backupConfigOnce() {
  const src = configPath()
  const bak = src + '.bak'
  if (existsSync(src) && !existsSync(bak)) writeFileSync(bak, readFileSync(src))
}

function writeConfig(cfg) {
  backupConfigOnce()
  writeFileSync(configPath(), JSON.stringify(cfg, null, 2) + '\n')
  // ponytail: 单文件写、最后写赢；两个会话并发改会互相覆盖，量大了再上 per-pkg 锁。
}

function readNotes() {
  return readConfig().notes
}

/** text 去首尾空白后为空 → 删 key；否则写 key。写盘按最后写赢。 */
function setNote(pkg, text) {
  const cfg = readConfig()
  const clean = typeof text === 'string' ? text.trim() : ''
  if (clean === '') delete cfg.notes[pkg]
  else cfg.notes[pkg] = clean
  writeConfig(cfg)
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

/* ------------------------------ 版本对比（market） ------------------------------ */

const DEFAULT_REGISTRY = 'https://registry.npmjs.org'

/** 要问哪个 registry：env 优先，其次 ~/.npmrc 的 registry=，最后 npmjs.org。 */
function registryUrl() {
  const env = process.env.npm_config_registry || process.env.NPM_CONFIG_REGISTRY
  if (typeof env === 'string' && env.trim() !== '') return env.trim().replace(/\/+$/, '')
  try {
    const npmrc = readFileSync(join(homedir(), '.npmrc'), 'utf8')
    for (const line of npmrc.split(/\r?\n/)) {
      const m = /^\s*registry\s*=\s*(\S+)/.exec(line)
      if (m) return m[1].replace(/\/+$/, '')
    }
  } catch {
    /* 没有 .npmrc */
  }
  return DEFAULT_REGISTRY
}

/** 拉一个包在 registry 上的 latest 版本号；离线/私有/404 一律 null，不打断整批。 */
async function fetchLatest(reg, pkg) {
  try {
    const res = await fetch(`${reg}/${encodeURIComponent(pkg)}/latest`, {
      signal: AbortSignal.timeout(10000),
      headers: { accept: 'application/json', 'user-agent': 'dsh-cross-profile' },
    })
    if (!res.ok) return null
    const j = await res.json()
    return typeof j?.version === 'string' ? j.version : null
  } catch {
    return null
  }
}

/** 只比 x.y.z 三段；非 semver 或读不到返回 null（当作不可比）。 */
function parseSemver(v) {
  if (typeof v !== 'string') return null
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(v.trim())
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
}

function cmpSemver(a, b) {
  const pa = parseSemver(a)
  const pb = parseSemver(b)
  if (!pa || !pb) return null
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1
  }
  return 0
}

/** 并发上限 = limit 的 map；每个 fn 的错误吞成 undefined，不拖垮整批。 */
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length)
  let i = 0
  const worker = async () => {
    while (i < items.length) {
      const idx = i++
      try {
        out[idx] = await fn(items[idx])
      } catch {
        out[idx] = undefined
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()))
  return out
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

/* ------------------------------ 插件市场索引 ------------------------------ */

/**
 * dsh-market 把整份 registry（约 20MB / 15k 条）缓存成 json 落在自己的目录里。
 * 直接读这份文件比走 HTTP 省一步端口发现，也避开 20MB 的 JSON 传输。
 *
 * 只解析一次：按 mtime+size 判失效，命中就直接返回同一份 Map。
 * 没装 dsh-market 时返回 null，调用方回退 GitHub。
 */
const MARKET_CACHE = { stamp: '', index: null }

function marketCatalogFile() {
  const dir = join(dshHome(), 'dsh-market', 'catalog-served', 'v1')
  try {
    const files = readdirSync(dir).filter((f) => f.endsWith('.json'))
    if (files.length === 0) return null
    // 多份就取最新的那份。
    let best = null
    for (const f of files) {
      const p = join(dir, f)
      const st = statSync(p)
      if (best === null || st.mtimeMs > best.mtimeMs) best = { path: p, mtimeMs: st.mtimeMs, size: st.size }
    }
    return best
  } catch {
    return null
  }
}

function slimMarket(entry) {
  const desc = entry.description && typeof entry.description === 'object' ? entry.description : {}
  const category = Array.isArray(entry.category) ? entry.category.filter((c) => typeof c === 'string') : []
  return {
    name: typeof entry.name === 'string' ? entry.name : '',
    owner: typeof entry.owner === 'string' ? entry.owner : '',
    url: typeof entry.url === 'string' ? entry.url : '',
    page: typeof entry.page === 'string' ? entry.page : '',
    version: typeof entry.version === 'string' ? entry.version : '',
    stars: typeof entry.stars === 'number' ? entry.stars : null,
    downloads: typeof entry.downloads === 'number' ? entry.downloads : null,
    category,
    description: {
      zh: typeof desc.zh === 'string' ? desc.zh : '',
      en: typeof desc.en === 'string' ? desc.en : '',
    },
    capabilities: Array.isArray(entry.capabilities) ? entry.capabilities : [],
    redLines: Array.isArray(entry.capabilityRedLines) ? entry.capabilityRedLines : [],
    install: typeof entry.install === 'string' ? entry.install : '',
    added: typeof entry.added === 'string' ? entry.added : '',
    icon: typeof entry.icon === 'string' ? entry.icon : '',
    screenshots: Array.isArray(entry.screenshots) ? entry.screenshots.filter((s) => typeof s === 'string') : [],
  }
}

/** 市场索引：npm 字段与显示名双向索引，指向同一份 slim 记录。 */
function marketIndex() {
  const file = marketCatalogFile()
  if (file === null) return null
  const stamp = file.mtimeMs + ':' + file.size
  if (MARKET_CACHE.stamp === stamp && MARKET_CACHE.index !== null) return MARKET_CACHE.index
  let arr
  try {
    const raw = JSON.parse(readFileSync(file.path, 'utf8'))
    arr = raw && raw.data && Array.isArray(raw.data.plugins) ? raw.data.plugins : []
  } catch {
    return null
  }
  const byNpm = new Map()
  const byName = new Map()
  for (const entry of arr) {
    if (entry === null || typeof entry !== 'object') continue
    const slim = slimMarket(entry)
    if (typeof entry.npm === 'string' && entry.npm !== '') byNpm.set(entry.npm, slim)
    if (slim.name !== '') byName.set(slim.name, slim)
  }
  MARKET_CACHE.stamp = stamp
  MARKET_CACHE.index = { byNpm, byName }
  return MARKET_CACHE.index
}

/** 包名 → 市场记录；npm 字段优先（社区包的 npm 名可能不等于目录名）。 */
function marketEntry(pkg) {
  const index = marketIndex()
  if (index === null) return null
  return index.byNpm.get(pkg) || index.byName.get(pkg) || null
}

/* ------------------------------ 路由 ------------------------------ */

function makeRoutes() {
  return [
    {
      kind: 'exact',
      path: ROUTE_PREFIX + 'versions',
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
        const pkgs = Array.isArray(body.pkgs) ? body.pkgs : []
        if (pkgs.length === 0) {
          writeJson(res, 400, { error: 'pkgs 不能为空' })
          return
        }
        if (pkgs.length > 200) {
          writeJson(res, 400, { error: 'pkgs 最多 200 个' })
          return
        }
        for (const p of pkgs) {
          const bad = badName(p, PKG_RE, '包名')
          if (bad !== undefined) {
            writeJson(res, 400, { error: bad })
            return
          }
        }
        const reg = registryUrl()
        const latest = await mapLimit(pkgs, 6, (pkg) => fetchLatest(reg, pkg))
        const data = listProfiles()
        const meta = data.meta || {}
        const rows = {}
        for (let i = 0; i < pkgs.length; i++) {
          const pkg = pkgs[i]
          const cur = (meta[pkg] && meta[pkg].real) || null
          rows[pkg] = {
            current: cur,
            latest: latest[i] ?? null,
            state: latest[i] && cur ? (cmpSemver(latest[i], cur) === 1 ? 'outdated' : 'current') : 'unknown',
          }
        }
        writeJson(res, 200, { registry: reg, rows })
      },
    },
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
      path: ROUTE_PREFIX + 'market',
      handler: async (req, res) => {
        if (!isLoopback(req)) {
          writeJson(res, 403, { error: '仅允许本机访问' })
          return
        }
        if (req.method !== 'GET') {
          writeJson(res, 405, { error: '只支持 GET' })
          return
        }
        const url = new URL(req.url || '/', 'http://127.0.0.1')
        const badges = (url.searchParams.get('pkgs') || '').split(',').filter((s) => s !== '')
        if (badges.length > 300) {
          writeJson(res, 400, { error: 'pkgs 最多 300 个' })
          return
        }
        const index = marketIndex()
        if (index === null) {
          // 没装 dsh-market（或它还没缓存过目录）：如实说没有，客户端回退 GitHub。
          writeJson(res, 200, { available: false, current: process.env.DSH_PROFILE || null, rows: {} })
          return
        }
        const rows = {}
        for (const pkg of badges) {
          const entry = index.byNpm.get(pkg) || index.byName.get(pkg) || null
          if (entry !== null) rows[pkg] = entry
        }
        writeJson(res, 200, { available: true, current: process.env.DSH_PROFILE || null, rows })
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
    {
      kind: 'exact',
      path: ROUTE_PREFIX + 'hide',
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
        if (typeof body.hidden !== 'boolean') {
          writeJson(res, 400, { error: 'hidden 必须是布尔值' })
          return
        }
        try {
          const cfg = readConfig()
          const pkg = body.pkg.trim()
          const set = new Set(cfg.hidden)
          if (body.hidden) set.add(pkg)
          else set.delete(pkg)
          cfg.hidden = [...set]
          writeConfig(cfg)
          writeJson(res, 200, { ok: true, hidden: cfg.hidden })
        } catch (error) {
          writeJson(res, 400, { error: String(error && error.message ? error.message : error) })
        }
      },
    },
    {
      kind: 'exact',
      path: ROUTE_PREFIX + 'groups',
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
        if (!Array.isArray(body.groups)) {
          writeJson(res, 400, { error: 'groups 必须是数组' })
          return
        }
        const groups = []
        const seen = new Set()
        for (const g of body.groups) {
          if (g === null || typeof g !== 'object' || Array.isArray(g)) {
            writeJson(res, 400, { error: '分组必须是对象' })
            return
          }
          const name = typeof g.name === 'string' ? g.name.trim() : ''
          if (name === '' || name.length > 40) {
            writeJson(res, 400, { error: '分组名须为 1-40 字' })
            return
          }
          if (seen.has(name)) {
            writeJson(res, 400, { error: '分组名重复: ' + name })
            return
          }
          seen.add(name)
          if (!Array.isArray(g.packages)) {
            writeJson(res, 400, { error: '分组 packages 必须是数组' })
            return
          }
          const packages = []
          for (const p of g.packages) {
            const bad = badName(p, PKG_RE, '包名')
            if (bad !== undefined) {
              writeJson(res, 400, { error: bad })
              return
            }
            packages.push(String(p).trim())
          }
          groups.push({ name, packages })
        }
        try {
          const cfg = readConfig()
          cfg.groups = groups
          writeConfig(cfg)
          writeJson(res, 200, { ok: true, groups: cfg.groups })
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
