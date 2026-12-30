/**
 * @local/dsh-cross-profile — 跨 profile 插件搭配管理（宿主半体）。
 *
 * 只管「存在与搭配」，不管版本更新：
 *   - state:      读取所有 profile 的 package.json（deps / bundles / installed）、运行中 profile 与用户配置
 *   - mount:      修改目标 profile 的 dsh.profile.bundles（纯 JSON 读写 + .bak）
 *   - fill:       调用 `dsh plugin --profile <n> add <spec>` 装入并启用
 *   - uninstall:  调用 `dsh plugin --profile <n> remove <pkg>` 彻底卸载（保护基础包）
 *   - detail:     本地直读插件 package.json / locale / README / DETAIL.md
 *   - favorite:   收藏「好用」插件
 *   - groups:     分组配置（支持拖拽与批量调整）
 *   - note/hide:  保留备注与屏蔽兼容
 *   - profile:    新建 / 克隆 / 用途备注 / 安全删除（禁删当前运行 profile）
 *   - ai-compare: 多选插件后调用宿主 ctx.llm 生成对比选型建议
 *   - ai-group:   调用宿主 ctx.llm 为插件生成语义智能分组方案
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { spawn } from 'node:child_process'

export const name = 'cross-profile'
export const inject = []

const ROUTE_PREFIX = '/api/dsh-cross-profile/'
const PROFILE_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
const PKG_RE = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/
const VERSION_RE = /^[A-Za-z0-9.^~<>=*+:/_-]+$/
/** 卸掉或删除这几行 profile 就起不来了，拒绝卸载。 */
const PROTECTED = new Set([
  '@deepseek-ai/dsh-base',
  '@deepseek-ai/dsh-web-app',
  '@deepseek-ai/dsh-headless',
])
const PROFILE_SKIP = new Set(['node_modules'])
const MAX_BODY = 256 * 1024
const NOTE_MAX = 1000
const LABEL_MAX = 60
const MAX_LOGS = 200
const LOG_DETAIL_MAX = 8000
const ASSET_TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
}
const MAX_ASSET_BYTES = 5 * 1024 * 1024
const OFFICIAL_NODE_MODULES = process.env.DSH_OFFICIAL_NODE_MODULES || join(
  process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'),
  'npm', 'node_modules', '@deepseek-ai', 'dsh', 'node_modules', '@deepseek-ai',
)

/* ------------------------------ 路径 ------------------------------ */

const dshHome = () => process.env.DSH_HOME || join(homedir(), '.dsh')
const profilesRoot = () => join(dshHome(), 'profiles')
const profileDir = (n) => join(profilesRoot(), n)
const manifestPath = (n) => join(profileDir(n), 'package.json')
const configPath = () => join(dshHome(), 'cross-profile.json')
const legacyNotesPath = () => join(dshHome(), 'cross-profile-notes.json')
const logPath = () => join(dshHome(), 'cross-profile.log.jsonl')
let activeCtx = null
function profileNameFromDir(dir) {
  if (typeof dir !== 'string' || !dir.trim()) return ''
  const root = resolve(profilesRoot())
  const abs = resolve(dir.trim())
  const rel = relative(root, abs)
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) return ''
  const first = rel.split(/[\\/]/)[0]
  return PROFILE_RE.test(first) ? first : ''
}
export const runningProfileName = (ctx = activeCtx) => {
  // DSH NEXT 等宿主只在终端子进程注入 DSH_PROFILE，插件宿主进程自身通过 profileContext / argv 传递实际 profile
  const pCtx = ctx && typeof ctx.get === 'function' ? ctx.get('profileContext') : null
  const fromCtx = pCtx && typeof pCtx.name === 'string' ? pCtx.name.trim() : ''
  if (fromCtx && PROFILE_RE.test(fromCtx)) return fromCtx
  const fromCtxDir = pCtx ? profileNameFromDir(pCtx.dir) : ''
  if (fromCtxDir) return fromCtxDir
  const env = (process.env.DSH_PROFILE || '').trim()
  if (env) return env
  const fromEnvDir = profileNameFromDir(process.env.DSH_PROFILE_DIR)
  if (fromEnvDir) return fromEnvDir
  for (const arg of process.argv.slice(1)) {
    const fromArg = profileNameFromDir(arg)
    if (fromArg) return fromArg
  }
  if (process.versions && process.versions.electron && existsSync(manifestPath('desktop'))) return 'desktop'
  return ''
}

/* ------------------------------ 读 ------------------------------ */

function readJsonSafe(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function readTextSafe(file, maxLen = 6000) {
  try {
    const text = readFileSync(file, 'utf8').trim()
    return text.length > maxLen ? text.slice(0, maxLen) + '\n…' : text
  } catch {
    return ''
  }
}

function readManifest(n) {
  const file = manifestPath(n)
  if (!existsSync(file)) return null
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    appendLog({
      level: 'error',
      action: 'config',
      target: file,
      ok: false,
      summary: '读取 profile package.json 失败: ' + n,
      detail: String(error && error.message ? error.message : error),
    })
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

/* ------------------------------ 元数据 & 详情 ------------------------------ */

const metaCache = new Map()
let baselineCache = null

function normalizeRepo(value) {
  if (typeof value === 'object' && value !== null) value = value.url
  if (typeof value !== 'string') return undefined
  let s = value.trim()
  if (s === '') return undefined
  s = s.replace(/^git@([^:]+):/, 'https://$1/')
  s = s.replace(/^git\+/, '')
  s = s.replace(/^git:\/\//, 'https://')
  s = s.replace(/\.git$/, '')
  try {
    const u = new URL(s)
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href.replace(/#.*$/, '')
  } catch {
    /* 非法 URL */
  }
  return undefined
}

function normalizeVersion(v) {
  if (typeof v !== 'string' || v === '') return { version: v || '', versionKind: 'semver' }
  if (v.startsWith('link:')) return { version: v, versionKind: 'link' }
  if (v.startsWith('github:')) return { version: v, versionKind: 'git' }
  if (v.startsWith('file:')) return { version: v, versionKind: 'file' }
  if (v.startsWith('workspace:')) return { version: v, versionKind: 'workspace' }
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(v)) return { version: v, versionKind: 'remote' }
  return { version: v, versionKind: 'semver' }
}

function resolvePackageDir(pkg, paths, spec) {
  if (typeof spec === 'string' && (spec.startsWith('link:') || spec.startsWith('file:'))) {
    const target = spec.slice(5)
    if (existsSync(join(target, 'package.json'))) return target
  }
  if (pkg.startsWith('@deepseek-ai/')) {
    const offRoot = process.env.DSH_OFFICIAL_NODE_MODULES || OFFICIAL_NODE_MODULES
    const offDir = join(offRoot, pkg.slice('@deepseek-ai/'.length))
    if (existsSync(join(offDir, 'package.json'))) return offDir
  }
  for (const root of paths) {
    const candidate = join(root, ...pkg.split('/'))
    if (existsSync(join(candidate, 'package.json'))) return candidate
  }
  return null
}

function readMeta(pkg, paths, spec) {
  const dir = resolvePackageDir(pkg, paths, spec)
  return dir ? readJsonSafe(join(dir, 'package.json')) : null
}

function metaOf(pkg, spec, paths) {
  const ck = `${dshHome()}|${pkg}|${spec || ''}`
  if (metaCache.has(ck)) return metaCache.get(ck)
  const dir = resolvePackageDir(pkg, paths, spec)
  const pj = dir ? readJsonSafe(join(dir, 'package.json')) : null
  const zh = dir ? readJsonSafe(join(dir, 'locale', 'zh.json')) : null
  const needEn = dir && !(zh?.meta?.description && zh?.meta?.title)
  const en = needEn ? readJsonSafe(join(dir, 'locale', 'en.json')) : null
  const author = typeof pj?.author === 'string'
    ? pj.author
    : typeof pj?.author === 'object' && pj.author !== null && typeof pj.author.name === 'string'
      ? pj.author.name
      : null
  const repo = normalizeRepo(pj?.repository) ?? normalizeRepo(pj?.homepage)
  const nv = normalizeVersion(spec)
  const description = (typeof zh?.meta?.description === 'string' && zh.meta.description)
    || (typeof en?.meta?.description === 'string' && en.meta.description)
    || (typeof pj?.description === 'string' ? pj.description : null)
  const title = (typeof zh?.meta?.title === 'string' && zh.meta.title)
    || (typeof en?.meta?.title === 'string' && en.meta.title)
    || null
  const result = {
    title,
    description,
    author,
    homepage: typeof pj?.homepage === 'string' ? pj.homepage : null,
    repo: repo ?? null,
    versionKind: nv.versionKind,
  }
  metaCache.set(ck, result)
  return result
}

function packageRootsAndSpec(pkg) {
  const data = listProfiles()
  const names = (data.profiles || []).map((p) => p.name)
  let spec = ''
  for (const p of data.profiles || []) {
    if (p.deps && typeof p.deps[pkg] === 'string') { spec = p.deps[pkg]; break }
  }
  const roots = [
    profilesRoot() + '/node_modules',
    OFFICIAL_NODE_MODULES,
    ...names.map((n) => profileDir(n) + '/node_modules'),
  ]
  return { roots, spec }
}

function assetUrl(pkg, relPath) {
  return ROUTE_PREFIX + 'asset?pkg=' + encodeURIComponent(pkg) + '&file=' + encodeURIComponent(relPath.replace(/\\/g, '/'))
}

function resolveLocalImage(pkgDir, mdRelPath, rawSrc) {
  if (typeof rawSrc !== 'string') return null
  const clean = rawSrc.trim().replace(/^<|>$/g, '').split(/[?#]/)[0]
  if (!clean || /^(?:https?:|data:|mailto:|javascript:)/i.test(clean)) return null
  const ext = extname(clean).toLowerCase()
  if (!ASSET_TYPES[ext]) return null
  const baseDir = mdRelPath ? dirname(join(pkgDir, mdRelPath)) : pkgDir
  const abs = resolve(baseDir, clean)
  const pkgRoot = resolve(pkgDir)
  if (!abs.startsWith(pkgRoot + sep) || !existsSync(abs)) return null
  return relative(pkgRoot, abs).replace(/\\/g, '/')
}

function cleanReadmeContent(raw, pkg, pkgDir, mdRelPath, imageSet) {
  let s = String(raw || '').replace(/\r\n/g, '\n')
  // 移除 HTML 注释、徽章图片与导航栏
  s = s.replace(/<!--[\s\S]*?-->/g, '')
  s = s.replace(/<p\s+align=["'](?:right|center)["'][^>]*>([\s\S]*?)<\/p>/gi, (full, inner) => {
    // 保留含本地预览图的段落用于提取图片，其余纯导航/徽章段落直接清理
    if (/<img\b/i.test(inner) && !/(?:shields\.io|star-history|\/badge\b|\/api\/badge)/i.test(inner)) return inner
    if ((inner.match(/<a\b/gi) || []).length >= 2 && inner.includes('·') && !/[。！？]/.test(inner)) return ''
    const plain = inner.replace(/<[^>]+>/g, '').replace(/[·|\s]+/g, ' ').trim()
    if (!plain || /^(?:(?:English|简体中文|中文|文档索引|更新日志|问题反馈|安装|工作原理|Changelog|Issues|Docs)\s*)+$/i.test(plain)) return ''
    return inner
  })
  s = s.replace(/<a[^>]*>\s*<img[^>]*(?:shields\.io|star-history|\/badge\b|\/api\/badge)[^>]*>\s*<\/a>/gi, '')
  s = s.replace(/<img[^>]*(?:shields\.io|star-history|\/badge\b|\/api\/badge)[^>]*>/gi, '')
  s = s.replace(/\[!\[[^\]]*\]\([^)]*(?:shields\.io|star-history|\/badge\b|\/api\/badge)[^)]*\)\]\([^)]*\)/gi, '')
  s = s.replace(/!\[[^\]]*\]\([^)]*(?:shields\.io|star-history|\/badge\b|\/api\/badge)[^)]*\)/gi, '')
  // 收集并转换 <img src="...">
  s = s.replace(/<img\s+[^>]*src=["']([^"']+)["'][^>]*>/gi, (full, src) => {
    const altM = /alt=["']([^"']*)["']/i.exec(full)
    const alt = altM ? altM[1] : ''
    const rel = resolveLocalImage(pkgDir, mdRelPath, src)
    if (rel) {
      if (!imageSet.has(rel)) imageSet.set(rel, alt)
      return `\n![${alt}](${assetUrl(pkg, rel)})\n`
    }
    return ''
  })
  // 转换 Markdown 本地图片语法为安全本地资产链接
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (full, alt, src) => {
    const rel = resolveLocalImage(pkgDir, mdRelPath, src)
    if (rel) {
      if (!imageSet.has(rel)) imageSet.set(rel, alt)
      return `![${alt}](${assetUrl(pkg, rel)})`
    }
    return /^https?:\/\//i.test(src) ? '' : full
  })
  // 常见 HTML 标签转干净 Markdown
  s = s.replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '')
  s = s.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n## $1\n')
  s = s.replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '\n### $1\n')
  s = s.replace(/<h4[^>]*>([\s\S]*?)<\/h4>/gi, '\n### $1\n')
  s = s.replace(/<(?:strong|b)[^>]*>([\s\S]*?)<\/(?:strong|b)>/gi, '**$1**')
  s = s.replace(/<(?:em|i)[^>]*>([\s\S]*?)<\/(?:em|i)>/gi, '$1')
  s = s.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`')
  s = s.replace(/<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href, label) => {
    const txt = label.replace(/<[^>]+>/g, '').trim()
    if (!txt || /^https?:/i.test(href) === false) return txt
    return `[${txt}](${href})`
  })
  s = s.replace(/<br\s*\/?>/gi, '\n')
  // 剥离剩余任意 HTML 标签，绝不向前端泄露裸标签
  s = s.replace(/<\/?(?:p|div|center|span|picture|source|details|summary|table|thead|tbody|tr|th|td|ul|ol|li|blockquote|hr)[^>]*>/gi, '\n')
  s = s.replace(/<[^>]+>/g, '')
  // 移除残留纯语言切换行（如 [English](README.en.md) ·）
  s = s.replace(/^[·\s]*(?:\[?(?:English|简体中文|中文)\]?(?:\([^)]+\))?[·\s]*)+$/gm, '')
  s = s.replace(/\n{3,}/g, '\n\n').trim()
  return s
}

function detailOf(pkg) {
  const { roots, spec } = packageRootsAndSpec(pkg)
  const dir = resolvePackageDir(pkg, roots, spec)
  const pj = dir ? readJsonSafe(join(dir, 'package.json')) : null
  const zh = dir ? readJsonSafe(join(dir, 'locale', 'zh.json')) : null
  const en = dir ? readJsonSafe(join(dir, 'locale', 'en.json')) : null
  const meta = metaOf(pkg, spec, roots)
  const capabilities = Array.isArray(pj?.dsh?.capabilities) ? pj.dsh.capabilities.filter((x) => typeof x === 'string') : []
  const imageSet = new Map()
  let icon = ''
  let readme = ''

  if (dir) {
    for (const ic of [pj?.dsh?.icon, 'icon.svg', 'icon.png']) {
      if (typeof ic === 'string' && ic && existsSync(join(dir, ic))) {
        const ext = extname(ic).toLowerCase()
        if (ASSET_TYPES[ext]) { icon = assetUrl(pkg, ic); break }
      }
    }
    // 先扫 detail 文档的预览图（docs/DETAIL.zh.md / docs/DETAIL.md）
    for (const rel of [zh?.meta?.detail, en?.meta?.detail, 'docs/DETAIL.zh.md', 'docs/DETAIL.md']) {
      if (typeof rel !== 'string' || !rel) continue
      const raw = readTextSafe(join(dir, rel), 4000)
      if (raw) cleanReadmeContent(raw, pkg, dir, rel, imageSet)
    }
    const candidates = [
      'README.zh.md',
      'README.md',
      'readme.md',
    ].filter((x) => typeof x === 'string' && x !== '')
    for (const rel of candidates) {
      const content = readTextSafe(join(dir, rel), 10000)
      if (content) {
        readme = cleanReadmeContent(content, pkg, dir, rel, imageSet)
        break
      }
    }
  }
  return {
    pkg,
    title: meta.title || pkg,
    description: meta.description || '',
    author: meta.author || '',
    icon,
    images: [...imageSet.entries()].map(([rel, alt]) => ({ url: assetUrl(pkg, rel), alt })),
    repo: meta.repo || '',
    homepage: meta.homepage || '',
    capabilities,
    readme,
    found: Boolean(dir),
  }
}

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
  const pkgSpecs = new Map()
  for (const p of profiles) {
    for (const [pkg, spec] of Object.entries(p.deps)) {
      if (!pkgSpecs.has(pkg)) pkgSpecs.set(pkg, spec)
    }
    for (const pkg of p.bundles) {
      if (!pkgSpecs.has(pkg)) pkgSpecs.set(pkg, p.deps[pkg] ?? '')
    }
  }
  const roots = [
    profilesRoot() + '/node_modules',
    OFFICIAL_NODE_MODULES,
    ...names.map((n) => profileDir(n) + '/node_modules'),
  ]
  const meta = {}
  for (const [pkg, spec] of pkgSpecs) meta[pkg] = metaOf(pkg, spec, roots)
  const cfg = readConfig()
  return {
    profiles,
    home: profilesRoot(),
    runningProfile: runningProfileName(),
    meta,
    notes: cfg.notes,
    hidden: cfg.hidden,
    groups: cfg.groups,
    favorites: cfg.favorites,
    profileLabels: cfg.profileLabels,
  }
}

function officialBundles() {
  const officialRoot = process.env.DSH_OFFICIAL_NODE_MODULES || OFFICIAL_NODE_MODULES
  if (baselineCache && baselineCache.root === officialRoot) return baselineCache.out
  const out = {}
  let entries
  try {
    entries = readdirSync(officialRoot, { withFileTypes: true })
  } catch {
    return out
  }
  for (const entry of entries) {
    if ((!entry.isDirectory() && !entry.isSymbolicLink()) || entry.name.startsWith('.')) continue
    const pkgName = '@deepseek-ai/' + entry.name
    if (!PKG_RE.test(pkgName)) continue
    try {
      const pj = JSON.parse(readFileSync(join(officialRoot, entry.name, 'package.json'), 'utf8'))
      if (!pj || !pj.dsh || !pj.dsh.bundle) continue
      out[pkgName] = { version: typeof pj.version === 'string' ? pj.version : '' }
    } catch {
      /* 跳过损坏项 */
    }
  }
  baselineCache = { root: officialRoot, out }
  return out
}

function stateWithBaseline() {
  return { ...listProfiles(), baseline: officialBundles() }
}

/* ------------------------------ 用户配置 ------------------------------ */

function defaultConfig() {
  return { notes: {}, hidden: [], groups: [], favorites: [], profileLabels: {} }
}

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
  if (Array.isArray(raw.favorites)) {
    cfg.favorites = [...new Set(raw.favorites.filter((p) => typeof p === 'string' && p !== ''))]
  }
  if (raw.profileLabels && typeof raw.profileLabels === 'object' && !Array.isArray(raw.profileLabels)) {
    for (const [k, v] of Object.entries(raw.profileLabels)) {
      if (PROFILE_RE.test(k) && typeof v === 'string' && v.trim() !== '') {
        cfg.profileLabels[k] = v.trim().slice(0, LABEL_MAX)
      }
    }
  }
  return cfg
}

/* ------------------------------ 日志与原子写入 ------------------------------ */

function normalizeLogEntry(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}
  const ok = Boolean(r.ok)
  const level = r.level === 'info' || r.level === 'warn' || r.level === 'error' ? r.level : (ok ? 'info' : 'error')
  const time = typeof r.time === 'string' && r.time.trim() ? r.time.trim().slice(0, 64) : new Date().toISOString()
  const action = typeof r.action === 'string' && r.action.trim() ? r.action.trim().slice(0, 40) : 'unknown'
  const target = typeof r.target === 'string' ? r.target.trim().slice(0, 200) : ''
  const durationMs = typeof r.durationMs === 'number' && Number.isFinite(r.durationMs) && r.durationMs >= 0 ? Math.round(r.durationMs) : 0
  const summary = typeof r.summary === 'string' ? r.summary.trim().slice(0, 300) : ''
  const detail = typeof r.detail === 'string' ? r.detail.slice(0, LOG_DETAIL_MAX) : ''
  return { time, level, action, target, ok, durationMs, summary, detail }
}

function isErrorLog(entry) {
  return Boolean(entry && (!entry.ok || entry.level === 'error'))
}

function readLogs() {
  const file = logPath()
  if (!existsSync(file)) return []
  try {
    const lines = readFileSync(file, 'utf8').split(/\r?\n/)
    const out = []
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed) continue
      try {
        out.push(normalizeLogEntry(JSON.parse(trimmed)))
      } catch {
        /* 跳过损坏行 */
      }
    }
    return out
  } catch {
    return []
  }
}

function writeLogsAtomic(entries) {
  const file = logPath()
  mkdirSync(dirname(file), { recursive: true })
  const tmp = file + '.tmp'
  const text = entries.length ? entries.map((e) => JSON.stringify(e)).join('\n') + '\n' : ''
  try {
    writeFileSync(tmp, text, 'utf8')
    renameSync(tmp, file)
  } catch (error) {
    try { if (existsSync(tmp)) rmSync(tmp, { force: true }) } catch { /* ignore */ }
    throw error
  }
}

function appendLog(raw) {
  const entry = normalizeLogEntry(raw)
  try {
    const list = readLogs()
    list.push(entry)
    const trimmed = list.length > MAX_LOGS ? list.slice(-MAX_LOGS) : list
    writeLogsAtomic(trimmed)
  } catch {
    /* 日志写入失败不阻塞主流程 */
  }
  return entry
}

function clearLogs() {
  const file = logPath()
  if (existsSync(file)) rmSync(file, { force: true })
}

function envSummary() {
  const snap = listProfiles()
  return {
    plugin: '@local/dsh-cross-profile',
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    dshHome: dshHome(),
    runningProfile: runningProfileName(),
    profileCount: (snap.profiles || []).length,
    profiles: (snap.profiles || []).map((p) => p.name),
    logFile: logPath(),
    now: new Date().toISOString(),
  }
}

function writeJsonAtomic(file, data, { backup = true } = {}) {
  mkdirSync(dirname(file), { recursive: true })
  if (backup && existsSync(file)) {
    copyFileSync(file, file + '.bak')
  }
  const tmp = file + '.tmp'
  try {
    writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8')
    renameSync(tmp, file)
  } catch (error) {
    try { if (existsSync(tmp)) rmSync(tmp, { force: true }) } catch { /* ignore */ }
    throw error
  }
}

function readConfig() {
  const path = configPath()
  if (existsSync(path)) {
    try {
      return sanitizeConfig(JSON.parse(readFileSync(path, 'utf8')))
    } catch (error) {
      appendLog({
        level: 'error',
        action: 'config',
        target: path,
        ok: false,
        summary: '读取 cross-profile.json 失败',
        detail: String(error && error.message ? error.message : error),
      })
      return defaultConfig()
    }
  }
  const legacy = legacyNotesPath()
  if (existsSync(legacy)) {
    try {
      const raw = JSON.parse(readFileSync(legacy, 'utf8'))
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        const notes = {}
        for (const [k, v] of Object.entries(raw)) {
          if (typeof v === 'string' && v !== '') notes[k] = v
        }
        const cfg = { ...defaultConfig(), notes }
        writeJsonAtomic(path, cfg, { backup: false })
        return cfg
      }
    } catch (error) {
      appendLog({
        level: 'error',
        action: 'config',
        target: legacy,
        ok: false,
        summary: '迁移旧配置失败',
        detail: String(error && error.message ? error.message : error),
      })
    }
  }
  return defaultConfig()
}

function writeConfig(cfg) {
  const file = configPath()
  try {
    writeJsonAtomic(file, cfg)
  } catch (error) {
    appendLog({
      level: 'error',
      action: 'config',
      target: file,
      ok: false,
      summary: '写入 cross-profile.json 失败',
      detail: String(error && error.message ? error.message : error),
    })
    throw error
  }
  // ponytail: 单文件写、最后写赢；并发量大了再上 per-pkg 锁。
}

function readNotes() {
  return readConfig().notes
}

function setNote(pkg, text) {
  const cfg = readConfig()
  const clean = typeof text === 'string' ? text.trim() : ''
  if (clean === '') delete cfg.notes[pkg]
  else cfg.notes[pkg] = clean
  writeConfig(cfg)
}

/* ------------------------------ 写操作 ------------------------------ */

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
  writeJsonAtomic(manifestPath(n), m)
}

function backupManifest(n) {
  const src = manifestPath(n)
  if (existsSync(src)) copyFileSync(src, src + '.bak')
}

// DSH profile 必须带这三项，否则 pnpm 11 默认 autoInstallPeers=true 会去 npm 补装运行时内置的
// @deepseek-ai/* peer（如 dsh-client-ui-settings），在 npmmirror 上无匹配的非预发布版 → ERR_PNPM_NO_MATCHING_VERSION。
const WORKSPACE_YAML = 'packages:\n  - .\n\nnodeLinker: hoisted\nautoInstallPeers: false\n'

function ensureWorkspaceConfig(n) {
  const file = join(profileDir(n), 'pnpm-workspace.yaml')
  let existing = ''
  try { existing = existsSync(file) ? readFileSync(file, 'utf8') : '' } catch { existing = '' }
  const intact = existing.includes('packages') && existing.includes('nodeLinker') && existing.includes('autoInstallPeers')
  if (!intact) {
    try {
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, WORKSPACE_YAML, 'utf8')
    } catch (error) {
      appendLog({
        level: 'warn',
        action: 'config',
        target: file,
        ok: false,
        summary: '写入 pnpm-workspace.yaml 失败: ' + n,
        detail: String(error && error.message ? error.message : error),
      })
    }
  }
}

function cleanupPkgNodeModules(n, pkg) {
  try {
    const nmRoot = join(profileDir(n), 'node_modules')
    const pkgDir = join(nmRoot, ...pkg.split('/'))
    rmSync(pkgDir, { recursive: true, force: true })
    if (pkg.startsWith('@')) {
      const scopeDir = dirname(pkgDir)
      if (existsSync(scopeDir) && readdirSync(scopeDir).length === 0) {
        rmSync(scopeDir, { recursive: true, force: true })
      }
    }
  } catch {
    /* 忽略空目录清理失败 */
  }
}

function cleanupStalePackageConfig(pkg, profiles) {
  const stillUsed = (profiles || []).some((pr) =>
    (pr.bundles || []).includes(pkg) ||
    Boolean(pr.deps && Object.prototype.hasOwnProperty.call(pr.deps, pkg)) ||
    Boolean(pr.installed && pr.installed[pkg]),
  )
  if (stillUsed) return false
  const cfg = readConfig()
  let changed = false
  for (const g of cfg.groups) {
    if (g.packages.includes(pkg)) {
      g.packages = g.packages.filter((p) => p !== pkg)
      changed = true
    }
  }
  if (cfg.hidden.includes(pkg)) {
    cfg.hidden = cfg.hidden.filter((p) => p !== pkg)
    changed = true
  }
  if (cfg.favorites.includes(pkg)) {
    cfg.favorites = cfg.favorites.filter((p) => p !== pkg)
    changed = true
  }
  if (changed) writeConfig(cfg)
  return changed
}

function runLine(line, cwd, timeoutMs) {
  return new Promise((resolve) => {
    let out = ''
    let settled = false
    const finish = (ok, message) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      const full = out.trim()
      resolve({ ok, message, detail: full ? full.slice(-LOG_DETAIL_MAX) : message })
    }
    let child
    try {
      child = spawn(line, { cwd, shell: true, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    } catch (error) {
      const msg = String(error && error.message ? error.message : error)
      resolve({ ok: false, message: msg, detail: msg })
      return
    }
    const timer = setTimeout(() => {
      try { child.kill() } catch { /* 已退出 */ }
      finish(false, '超时 ' + Math.round(timeoutMs / 1000) + 's，已中止')
    }, timeoutMs)
    child.stdout.on('data', (d) => { out += String(d) })
    child.stderr.on('data', (d) => { out += String(d) })
    child.on('error', (error) => finish(false, String(error.message || error)))
    child.on('close', (code) => {
      finish(code === 0, out.trim().slice(-600) || 'exit ' + code)
    })
  })
}

/* ------------------------------ AI 能力（对比 & 智能分组） ------------------------------ */

async function callDefaultLlm(ctx, system, userText, maxTokens = 1600) {
  let selected = null
  let llm = null
  try {
    selected = ctx?.get?.('agentDefaultModel', false)?.currentSelection?.()
    llm = ctx?.get?.('llm', false)
  } catch {
    /* 宿主服务未就绪 */
  }
  if (!selected?.provider || !selected?.model || typeof llm?.prepareCall !== 'function') {
    return {
      ok: false,
      unavailable: true,
      error: '当前未配置默认模型或宿主 llm 服务不可用，请先在 DSH 设置中配置默认模型。',
    }
  }

  const own = new AbortController()
  const timer = setTimeout(() => own.abort(), 60000)
  try {
    const lightweight = (controls, info) => {
      const efforts = info?.reasoning?.efforts
      const chosen = efforts?.find((e) => e.id === 'low') ?? efforts?.[0]
      return chosen ? { ...controls, reasoningEffort: chosen.id } : controls
    }
    const prepared = await llm.prepareCall(
      { provider: selected.provider, model: selected.model, maxTokens },
      own.signal,
      lightweight,
    )
    if (!prepared || typeof prepared.stream !== 'function') {
      return { ok: false, error: '模型调用初始化失败' }
    }
    const blocks = new Map()
    const stream = prepared.stream({
      ...prepared.config,
      system,
      messages: [{ role: 'user', content: [{ type: 'text', text: userText }] }],
      tools: [],
      signal: own.signal,
    })
    for await (const c of stream) {
      if (!c) continue
      if (c.type === 'text-delta' && typeof c.text === 'string') {
        blocks.set(c.index ?? 0, (blocks.get(c.index ?? 0) || '') + c.text)
      } else if (c.type === 'block-end' && c.block?.type === 'text' && typeof c.block.text === 'string') {
        blocks.set(c.index ?? 0, c.block.text)
      } else if (c.type === 'finish' && c.reason?.kind === 'error') {
        throw new Error(c.reason?.failure?.code || '模型返回错误')
      }
    }
    const text = [...blocks].sort(([a], [b]) => a - b).map(([, v]) => v).join('').trim()
    if (!text) return { ok: false, error: '模型未返回有效文本' }
    return { ok: true, model: selected.model, text }
  } catch (error) {
    return { ok: false, error: String(error && error.message ? error.message : error) }
  } finally {
    clearTimeout(timer)
  }
}

async function runAiCompare(ctx, pkgs, focus) {
  const snap = listProfiles()
  const notes = (readConfig().notes) || {}
  const details = pkgs.map((pkg) => {
    const d = detailOf(pkg)
    const states = (snap.profiles || []).map((pr) => {
      const mounted = pr.bundles.includes(pkg)
      const installed = Boolean(pr.installed?.[pkg] || (pr.deps && pkg in pr.deps))
      return `${pr.name}:${mounted ? '已启用' : installed ? '已停用' : '未安装'}`
    })
    const note = typeof notes[pkg] === 'string' ? notes[pkg].trim().slice(0, 200) : ''
    return {
      pkg,
      description: d.description,
      ...(note ? { note } : {}),
      capabilities: d.capabilities,
      readme: d.readme.slice(0, 1200),
      profileStates: states,
    }
  })

  const focusHint = focus === 'code'
    ? '侧重编程开发、仓库理解与工具效率'
    : focus === 'light'
      ? '侧重轻量精简、减少工具数与上下文负载'
      : '侧重功能重叠排查与各 Profile 合理分工'

  const system = [
    '你是 DeepSeek Harness (DSH) 插件选型顾问。',
    '根据提供的插件本地说明、用户备注、声明能力以及各 Profile 的当前启用状态，用简洁中文给出对比结论：',
    '1. 核心定位与主要差异（一两句话讲清每个插件适合什么）',
    '2. 是否存在功能重叠或冗余',
    '3. 针对当前各个 Profile 的保留/停用建议（' + focusHint + '）。',
    '不要编造未提供的数据，字数控制在 350 字以内，条理清晰。',
  ].join('\n')

  const res = await callDefaultLlm(ctx, system, JSON.stringify({ focus: focusHint, plugins: details }), 1600)
  if (!res.ok) return res
  return { ok: true, model: res.model, analysis: res.text }
}

function collectPackageBriefs(pkgs, snap, cfg) {
  const meta = snap.meta || {}
  const notes = cfg.notes || {}
  const profiles = snap.profiles || []
  const roots = [
    profilesRoot() + '/node_modules',
    OFFICIAL_NODE_MODULES,
    ...profiles.map((p) => profileDir(p.name) + '/node_modules'),
  ]
  const specMap = new Map()
  for (const p of profiles) {
    for (const [k, v] of Object.entries(p.deps || {})) {
      if (!specMap.has(k)) specMap.set(k, v)
    }
  }
  return pkgs.map((pkg) => {
    const m = meta[pkg] || {}
    const dir = resolvePackageDir(pkg, roots, specMap.get(pkg) || '')
    const pj = dir ? readJsonSafe(join(dir, 'package.json')) : null
    const caps = Array.isArray(pj?.dsh?.capabilities)
      ? pj.dsh.capabilities.filter((x) => typeof x === 'string').slice(0, 8)
      : []
    let desc = (m.description || '').slice(0, 120)
    const note = typeof notes[pkg] === 'string' ? notes[pkg].slice(0, 80) : ''
    if (!desc && !note && dir) {
      for (const rel of ['README.zh.md', 'README.md', 'readme.md']) {
        const raw = readTextSafe(join(dir, rel), 400)
        if (raw) {
          desc = raw.replace(/<[^>]+>/g, ' ').replace(/[#*`>\[\]()]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)
          break
        }
      }
    }
    const item = { pkg }
    if (m.title && m.title !== pkg) item.title = String(m.title).slice(0, 48)
    if (desc) item.desc = desc
    if (caps.length) item.caps = caps
    if (note) item.note = note
    return item
  })
}

export function parseAiGroups(rawText, poolPkgs) {
  let cleaned = String(rawText || '').trim()
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fence) cleaned = fence[1].trim()

  let parsed = null
  const tryParse = (str) => {
    try { return JSON.parse(str) } catch { return null }
  }
  parsed = tryParse(cleaned)
  if (!parsed) {
    const objStart = cleaned.indexOf('{')
    const objEnd = cleaned.lastIndexOf('}')
    if (objStart >= 0 && objEnd > objStart) parsed = tryParse(cleaned.slice(objStart, objEnd + 1))
  }
  if (!parsed) {
    const arrStart = cleaned.indexOf('[')
    const arrEnd = cleaned.lastIndexOf(']')
    if (arrStart >= 0 && arrEnd > arrStart) parsed = tryParse(cleaned.slice(arrStart, arrEnd + 1))
  }

  const rawList = Array.isArray(parsed)
    ? parsed
    : (parsed && Array.isArray(parsed.groups) ? parsed.groups : null)
  if (!rawList) return null

  const poolSet = new Set(poolPkgs)
  const claimed = new Set()
  const byName = new Map()
  const order = []

  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') continue
    const name = typeof entry.name === 'string' ? entry.name.trim().slice(0, 40) : ''
    if (!name || !Array.isArray(entry.packages)) continue
    for (const p of entry.packages) {
      if (typeof p !== 'string') continue
      const pkg = p.trim()
      if (!poolSet.has(pkg) || claimed.has(pkg)) continue
      claimed.add(pkg)
      if (!byName.has(name)) {
        byName.set(name, [])
        order.push(name)
      }
      byName.get(name).push(pkg)
    }
  }

  const missed = poolPkgs.filter((p) => !claimed.has(p))
  if (missed.length > 0) {
    const fallbackName = byName.has('其他插件') ? '其他插件' : (byName.has('其他') ? '其他' : '其他插件')
    if (!byName.has(fallbackName)) {
      byName.set(fallbackName, [])
      order.push(fallbackName)
    }
    byName.get(fallbackName).push(...missed)
  }

  return order
    .map((name) => ({ name, packages: byName.get(name) }))
    .filter((g) => g.packages.length > 0)
}

export function mergeGroupsPlan(existingGroups, aiGroups, targetPkgs, mode) {
  const out = []
  const indexByName = new Map()

  if (mode !== 'all') {
    for (const g of existingGroups || []) {
      if (!g || typeof g.name !== 'string') continue
      const name = g.name.trim()
      if (!name) continue
      const kept = Array.isArray(g.packages) ? g.packages : []
      if (!indexByName.has(name)) {
        indexByName.set(name, out.length)
        out.push({ name, packages: [...kept] })
      } else {
        const existing = out[indexByName.get(name)]
        for (const p of kept) if (!existing.packages.includes(p)) existing.packages.push(p)
      }
    }
  }

  for (const g of aiGroups || []) {
    if (!g || !g.name || !Array.isArray(g.packages) || g.packages.length === 0) continue
    if (indexByName.has(g.name)) {
      const existing = out[indexByName.get(g.name)]
      for (const p of g.packages) if (!existing.packages.includes(p)) existing.packages.push(p)
    } else {
      indexByName.set(g.name, out.length)
      out.push({ name: g.name, packages: [...g.packages] })
    }
  }
  return out
}

async function runAiGroup(ctx, targetPkgs, mode, hint) {
  const snap = listProfiles()
  const cfg = readConfig()
  const existingGroups = Array.isArray(cfg.groups) ? cfg.groups : []
  const occupied = new Set()
  for (const g of existingGroups) {
    for (const p of g.packages || []) occupied.add(p)
  }

  const poolPkgs = mode === 'all'
    ? [...targetPkgs]
    : targetPkgs.filter((p) => !occupied.has(p))

  if (poolPkgs.length === 0) {
    return {
      ok: false,
      empty: true,
      error: '当前已无未分组插件，可切换为「全量重新分组」。',
    }
  }

  const briefs = collectPackageBriefs(poolPkgs, snap, cfg)
  const existingGroupNames = existingGroups.map((g) => g.name).filter(Boolean)
  const cleanHint = typeof hint === 'string' ? hint.trim().slice(0, 120) : ''

  const system = [
    '你是 DeepSeek Harness (DSH) 插件整理助手。',
    '请根据提供的插件包名、标题、简介、声明能力与用户备注，将它们归类为语义清晰、数量合理的中文分组。',
    '要求：',
    '1. 严格只输出 JSON，格式为：{"groups":[{"name":"分组名","packages":["pkg1","pkg2"]}]}，不要输出任何额外解释文字。',
    '2. 每个分组名 2–8 个汉字为宜（最多不超过 20 字），总分组数控制在 2–8 个之间（插件少时可更少）。',
    '3. 每个插件必须且只能出现在一个分组中，packages 内必须原样使用输入里的 pkg 字符串，不得遗漏或编造。',
    mode === 'ungrouped' && existingGroupNames.length
      ? '4. 已有自定义分组：' + JSON.stringify(existingGroupNames) + '。如果新插件适合归入已有分组，优先复用同名分组；不够再建新组。'
      : '4. 按功能领域或使用场景划分，避免「插件」「工具」这种过于宽泛的单一分组把所有项堆在一起。',
    cleanHint ? '5. 用户补充偏好：' + cleanHint : '',
  ].filter(Boolean).join('\n')

  const llmRes = await callDefaultLlm(
    ctx,
    system,
    JSON.stringify({ mode, existingGroups: mode === 'ungrouped' ? existingGroupNames : [], plugins: briefs }),
    2400,
  )
  if (!llmRes.ok) return llmRes

  const aiGroups = parseAiGroups(llmRes.text, poolPkgs)
  if (!aiGroups || aiGroups.length === 0) {
    return { ok: false, error: '模型返回的分组格式无法解析，请重试。' }
  }

  const mergedGroups = mergeGroupsPlan(existingGroups, aiGroups, poolPkgs, mode)
  return {
    ok: true,
    model: llmRes.model,
    mode,
    analyzedCount: poolPkgs.length,
    aiGroups,
    groups: mergedGroups,
  }
}

/* ------------------------------ HTTP 样板 ------------------------------ */

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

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

function badName(value, re, label) {
  if (typeof value !== 'string' || !re.test(value.trim())) return '非法' + label + ': ' + JSON.stringify(value)
  return undefined
}

function postGuard(req, res) {
  if (!isLoopback(req)) { writeJson(res, 403, { error: '仅允许本机访问' }); return false }
  if (req.method !== 'POST') { writeJson(res, 405, { error: '只支持 POST' }); return false }
  return true
}

/* ------------------------------ 路由 ------------------------------ */

function makeRoutes(ctx, opts) {
  const execLine = (opts && typeof opts.run === 'function') ? opts.run : runLine
  return [
    {
      kind: 'exact',
      path: ROUTE_PREFIX + 'asset',
      handler: async (req, res) => {
        if (!isLoopback(req)) return writeJson(res, 403, { error: '仅允许本机访问' })
        if (req.method !== 'GET') return writeJson(res, 405, { error: '只支持 GET' })
        let url
        try { url = new URL(req.url || '', 'http://127.0.0.1') } catch { return writeJson(res, 400, { error: '非法 URL' }) }
        const pkg = url.searchParams.get('pkg') || ''
        const file = url.searchParams.get('file') || ''
        const bad = badName(pkg, PKG_RE, '包名')
        if (bad !== undefined || !file) return writeJson(res, 400, { error: bad || '缺少 file 参数' })
        const ext = extname(file).toLowerCase()
        const ctype = ASSET_TYPES[ext]
        if (!ctype) return writeJson(res, 400, { error: '不支持的图片格式' })
        const { roots, spec } = packageRootsAndSpec(pkg.trim())
        const dir = resolvePackageDir(pkg.trim(), roots, spec)
        if (!dir) return writeJson(res, 404, { error: '未找到包目录' })
        const pkgRoot = resolve(dir)
        const abs = resolve(pkgRoot, file)
        if (!abs.startsWith(pkgRoot + sep) || !existsSync(abs)) {
          return writeJson(res, 404, { error: '未找到资源文件' })
        }
        try {
          const st = statSync(abs)
          if (!st.isFile() || st.size > MAX_ASSET_BYTES) return writeJson(res, 400, { error: '文件过大' })
          const buf = readFileSync(abs)
          res.writeHead(200, {
            'content-type': ctype,
            'cache-control': 'public, max-age=300',
            'x-content-type-options': 'nosniff',
          })
          res.end(buf)
        } catch {
          writeJson(res, 500, { error: '读取图片失败' })
        }
      },
    },
    {
      kind: 'exact',
      path: ROUTE_PREFIX + 'state',
      handler: async (req, res) => {
        if (!isLoopback(req)) return writeJson(res, 403, { error: '仅允许本机访问' })
        if (req.method !== 'GET') return writeJson(res, 405, { error: '只支持 GET' })
        try {
          if (typeof req.url === 'string' && req.url.includes('refresh=1')) {
            metaCache.clear()
            baselineCache = null
          }
          writeJson(res, 200, stateWithBaseline())
        } catch (error) {
          writeJson(res, 500, { error: String(error && error.message ? error.message : error) })
        }
      },
    },
    {
      kind: 'exact',
      path: ROUTE_PREFIX + 'mount',
      handler: async (req, res) => {
        if (!postGuard(req, res)) return
        const body = await readJsonBody(req)
        if (body === undefined) return writeJson(res, 400, { error: '请求体不是合法 JSON 对象' })
        const bad = badName(body.profile, PROFILE_RE, ' profile 名') || badName(body.pkg, PKG_RE, '包名')
        if (bad !== undefined) return writeJson(res, 400, { error: bad })
        if (typeof body.mounted !== 'boolean') return writeJson(res, 400, { error: 'mounted 必须是布尔值' })
        const profile = body.profile.trim()
        const pkg = body.pkg.trim()
        const t0 = Date.now()
        try {
          setMounted(profile, pkg, body.mounted)
          appendLog({
            level: 'info',
            action: 'mount',
            target: profile + '/' + pkg,
            ok: true,
            durationMs: Date.now() - t0,
            summary: (body.mounted ? '已启用 ' : '已停用 ') + pkg,
          })
          writeJson(res, 200, { ok: true, profile: snapshot(profile) })
        } catch (error) {
          const msg = String(error && error.message ? error.message : error)
          appendLog({
            level: 'error',
            action: 'mount',
            target: profile + '/' + pkg,
            ok: false,
            durationMs: Date.now() - t0,
            summary: (body.mounted ? '启用 ' : '停用 ') + pkg + ' 失败',
            detail: msg,
          })
          writeJson(res, 400, { error: msg })
        }
      },
    },
    {
      kind: 'exact',
      path: ROUTE_PREFIX + 'fill',
      handler: async (req, res) => {
        if (!postGuard(req, res)) return
        const body = await readJsonBody(req)
        if (body === undefined) return writeJson(res, 400, { error: '请求体不是合法 JSON 对象' })
        const bad =
          badName(body.pkg, PKG_RE, '包名') ||
          (body.version === undefined ? undefined : badName(body.version, VERSION_RE, '安装源'))
        if (bad !== undefined) return writeJson(res, 400, { error: bad })
        const targets = Array.isArray(body.profiles) ? body.profiles : []
        if (targets.length === 0) return writeJson(res, 400, { error: 'profiles 不能为空' })
        for (const t of targets) {
          const nameBad = badName(t, PROFILE_RE, ' profile 名')
          if (nameBad !== undefined) return writeJson(res, 400, { error: nameBad })
        }
        const pkg = body.pkg.trim()
        const spec = body.version === undefined ? pkg : (String(body.version).includes(':') ? String(body.version) : pkg + '@' + body.version)
        const results = []
        for (const profile of targets) {
          const t0 = Date.now()
          if (!existsSync(manifestPath(profile))) {
            results.push({ profile, ok: false, message: 'profile 不存在' })
            appendLog({
              level: 'error',
              action: 'fill',
              target: profile + '/' + pkg,
              ok: false,
              durationMs: Date.now() - t0,
              summary: '装入失败：profile 不存在',
              detail: 'profile 不存在: ' + profile,
            })
            continue
          }
          let outcome
          // 统一走 pnpm add + setMounted：避免 `dsh plugin add` 命中 PATH 上的旧全局 dsh CLI，
          // 旧 CLI 按自身 0.2.2-rc.5 做 engines 兼容校验，会误拒 engines.dsh>=0.2.3 的插件。
          ensureWorkspaceConfig(profile)
          backupManifest(profile)
          outcome = await execLine('pnpm add "' + spec + '"', profileDir(profile), 180000)
          // pnpm 对未授权的构建脚本会返回 ERR_PNPM_IGNORED_BUILDS（非零退出），但依赖与目录其实已经装好。
          // 这里核对 package.json + node_modules，确认真的装入后按成功处理并同步 bundles，避免误报失败。
          if (!outcome.ok && /ERR_PNPM_IGNORED_BUILDS/.test(String(outcome.detail || '') + ' ' + String(outcome.message || ''))) {
            const m = readManifest(profile)
            const depOk = Boolean(m && m.dependencies && Object.prototype.hasOwnProperty.call(m.dependencies, pkg))
            const pkgJsonOk = existsSync(join(profileDir(profile), 'node_modules', ...pkg.split('/'), 'package.json'))
            if (depOk && pkgJsonOk) {
              outcome = {
                ok: true,
                warning: 'ERR_PNPM_IGNORED_BUILDS',
                message: '已装入 ' + spec + '（部分构建脚本被 pnpm 忽略）',
                detail: outcome.detail || outcome.message,
              }
            }
          }
          if (outcome.ok) {
            const pkgJson = readJsonSafe(join(profileDir(profile), 'node_modules', ...pkg.split('/'), 'package.json'))
            if (pkgJson && pkgJson.dsh && pkgJson.dsh.bundle !== undefined) {
              try { setMounted(profile, pkg, true) } catch { /* 忽略挂载同步失败 */ }
            }
          }
          appendLog({
            level: outcome.warning ? 'warn' : (outcome.ok ? 'info' : 'error'),
            action: 'fill',
            target: profile + '/' + pkg,
            ok: outcome.ok,
            durationMs: Date.now() - t0,
            summary: outcome.ok ? '已装入 ' + spec + (outcome.warning ? '（部分构建脚本被跳过）' : '') : '装入失败: ' + outcome.message,
            detail: outcome.detail || outcome.message,
          })
          results.push({ profile, ...outcome })
        }
        metaCache.clear()
        writeJson(res, 200, { ok: results.every((r) => r.ok), results, state: stateWithBaseline() })
      },
    },
    {
      kind: 'exact',
      path: ROUTE_PREFIX + 'uninstall',
      handler: async (req, res) => {
        if (!postGuard(req, res)) return
        const body = await readJsonBody(req)
        if (body === undefined) return writeJson(res, 400, { error: '请求体不是合法 JSON 对象' })
        const bad = badName(body.pkg, PKG_RE, '包名')
        if (bad !== undefined) return writeJson(res, 400, { error: bad })
        const pkg = body.pkg.trim()
        if (PROTECTED.has(pkg)) {
          appendLog({
            level: 'warn',
            action: 'uninstall',
            target: pkg,
            ok: false,
            summary: '拒绝卸载基础包: ' + pkg,
          })
          return writeJson(res, 400, { error: 'dsh 自带的基础包不允许卸载: ' + pkg })
        }
        const targets = Array.isArray(body.profiles) ? body.profiles : []
        if (targets.length === 0) return writeJson(res, 400, { error: 'profiles 不能为空' })
        for (const t of targets) {
          const nameBad = badName(t, PROFILE_RE, ' profile 名')
          if (nameBad !== undefined) return writeJson(res, 400, { error: nameBad })
        }
        const results = []
        for (const profile of targets) {
          const t0 = Date.now()
          if (!existsSync(manifestPath(profile))) {
            results.push({ profile, ok: false, message: 'profile 不存在' })
            appendLog({
              level: 'error',
              action: 'uninstall',
              target: profile + '/' + pkg,
              ok: false,
              durationMs: Date.now() - t0,
              summary: '卸载失败：profile 不存在',
              detail: 'profile 不存在: ' + profile,
            })
            continue
          }
          // 先确保从 bundles 摘除，再跑 CLI remove 清理依赖与包
          const m = readManifest(profile)
          const hasDep = Boolean(m && m.dependencies && Object.prototype.hasOwnProperty.call(m.dependencies, pkg))
          try { setMounted(profile, pkg, false) } catch { /* 若未在 bundles 则忽略 */ }
          let outcome
          if (hasDep) {
            backupManifest(profile)
            outcome = await execLine('pnpm remove ' + pkg, profileDir(profile), 180000)
            if (outcome.ok) cleanupPkgNodeModules(profile, pkg)
          } else {
            cleanupPkgNodeModules(profile, pkg)
            outcome = { ok: true, message: '已从 bundles 与目录移除', detail: 'Not in dependencies; removed from bundles and node_modules.' }
          }
          appendLog({
            level: outcome.ok ? 'info' : 'error',
            action: 'uninstall',
            target: profile + '/' + pkg,
            ok: outcome.ok,
            durationMs: Date.now() - t0,
            summary: outcome.ok ? '已卸载 ' + pkg : '卸载失败: ' + outcome.message,
            detail: outcome.detail || outcome.message,
          })
          results.push({ profile, ...outcome })
        }
        metaCache.clear()
        let nextState = stateWithBaseline()
        if (cleanupStalePackageConfig(pkg, nextState.profiles)) {
          nextState = stateWithBaseline()
        }
        writeJson(res, 200, { ok: results.every((r) => r.ok), results, state: nextState })
      },
    },
    {
      kind: 'exact',
      path: ROUTE_PREFIX + 'detail',
      handler: async (req, res) => {
        if (!postGuard(req, res)) return
        const body = await readJsonBody(req)
        if (body === undefined) return writeJson(res, 400, { error: '请求体不是合法 JSON 对象' })
        const bad = badName(body.pkg, PKG_RE, '包名')
        if (bad !== undefined) return writeJson(res, 400, { error: bad })
        try {
          writeJson(res, 200, detailOf(body.pkg.trim()))
        } catch (error) {
          writeJson(res, 500, { error: String(error && error.message ? error.message : error) })
        }
      },
    },
    {
      kind: 'exact',
      path: ROUTE_PREFIX + 'favorite',
      handler: async (req, res) => {
        if (!postGuard(req, res)) return
        const body = await readJsonBody(req)
        if (body === undefined) return writeJson(res, 400, { error: '请求体不是合法 JSON 对象' })
        const bad = badName(body.pkg, PKG_RE, '包名')
        if (bad !== undefined) return writeJson(res, 400, { error: bad })
        if (typeof body.favorite !== 'boolean') return writeJson(res, 400, { error: 'favorite 必须是布尔值' })
        try {
          const cfg = readConfig()
          const pkg = body.pkg.trim()
          const set = new Set(cfg.favorites)
          if (body.favorite) set.add(pkg)
          else set.delete(pkg)
          cfg.favorites = [...set]
          writeConfig(cfg)
          writeJson(res, 200, { ok: true, favorites: cfg.favorites })
        } catch (error) {
          writeJson(res, 400, { error: String(error && error.message ? error.message : error) })
        }
      },
    },
    {
      kind: 'exact',
      path: ROUTE_PREFIX + 'note',
      handler: async (req, res) => {
        if (!postGuard(req, res)) return
        const body = await readJsonBody(req)
        if (body === undefined) return writeJson(res, 400, { error: '请求体不是合法 JSON 对象' })
        const bad = badName(body.pkg, PKG_RE, '包名')
        if (bad !== undefined) return writeJson(res, 400, { error: bad })
        if (body.text !== undefined && typeof body.text !== 'string') return writeJson(res, 400, { error: 'text 必须是字符串' })
        const text = body.text === undefined ? '' : body.text
        if (text.length > NOTE_MAX) return writeJson(res, 400, { error: '备注最多 ' + NOTE_MAX + ' 字' })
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
        if (!postGuard(req, res)) return
        const body = await readJsonBody(req)
        if (body === undefined) return writeJson(res, 400, { error: '请求体不是合法 JSON 对象' })
        const bad = badName(body.pkg, PKG_RE, '包名')
        if (bad !== undefined) return writeJson(res, 400, { error: bad })
        if (typeof body.hidden !== 'boolean') return writeJson(res, 400, { error: 'hidden 必须是布尔值' })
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
        if (!postGuard(req, res)) return
        const body = await readJsonBody(req)
        if (body === undefined) return writeJson(res, 400, { error: '请求体不是合法 JSON 对象' })
        if (!Array.isArray(body.groups)) return writeJson(res, 400, { error: 'groups 必须是数组' })
        const groups = []
        const seen = new Set()
        for (const g of body.groups) {
          if (g === null || typeof g !== 'object' || Array.isArray(g)) return writeJson(res, 400, { error: '分组必须是对象' })
          const grpName = typeof g.name === 'string' ? g.name.trim() : ''
          if (grpName === '' || grpName.length > 40) return writeJson(res, 400, { error: '分组名须为 1-40 字' })
          if (seen.has(grpName)) return writeJson(res, 400, { error: '分组名重复: ' + grpName })
          seen.add(grpName)
          if (!Array.isArray(g.packages)) return writeJson(res, 400, { error: '分组 packages 必须是数组' })
          const packages = []
          for (const p of g.packages) {
            const bad = badName(p, PKG_RE, '包名')
            if (bad !== undefined) return writeJson(res, 400, { error: bad })
            packages.push(String(p).trim())
          }
          groups.push({ name: grpName, packages })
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
    {
      kind: 'exact',
      path: ROUTE_PREFIX + 'profile',
      handler: async (req, res) => {
        if (!postGuard(req, res)) return
        const body = await readJsonBody(req)
        if (body === undefined) return writeJson(res, 400, { error: '请求体不是合法 JSON 对象' })
        const action = body.action
        if (!['create', 'rename', 'delete'].includes(action)) {
          return writeJson(res, 400, { error: 'action 必须是 create / rename / delete' })
        }
        const bad = badName(body.name, PROFILE_RE, ' profile 名')
        if (bad !== undefined) return writeJson(res, 400, { error: bad })
        const target = body.name.trim()
        const t0 = Date.now()

        try {
          if (action === 'create') {
            if (existsSync(profileDir(target))) return writeJson(res, 400, { error: 'Profile 已存在: ' + target })
            let deps = {}
            let bundles = ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app']
            let extraDsh = {}
            const baseName = typeof body.base === 'string' ? body.base.trim() : ''
            if (baseName === '__import') {
              const snap = body.snapshot
              if (snap === null || typeof snap !== 'object' || Array.isArray(snap)) {
                return writeJson(res, 400, { error: '导入快照格式无效' })
              }
              if (snap.bundles !== undefined) {
                if (!Array.isArray(snap.bundles)) return writeJson(res, 400, { error: '快照 bundles 必须是数组' })
                const cleanBundles = []
                for (const b of snap.bundles) {
                  const bBad = badName(b, PKG_RE, '包名')
                  if (bBad !== undefined) return writeJson(res, 400, { error: bBad })
                  const clean = String(b).trim()
                  if (!cleanBundles.includes(clean)) cleanBundles.push(clean)
                }
                for (const reqBase of ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app']) {
                  if (!cleanBundles.includes(reqBase)) cleanBundles.unshift(reqBase)
                }
                bundles = cleanBundles
              }
              if (snap.dependencies !== undefined) {
                if (snap.dependencies === null || typeof snap.dependencies !== 'object' || Array.isArray(snap.dependencies)) {
                  return writeJson(res, 400, { error: '快照 dependencies 必须是对象' })
                }
                for (const [k, v] of Object.entries(snap.dependencies)) {
                  const kBad = badName(k, PKG_RE, '包名')
                  const vBad = badName(String(v), VERSION_RE, '版本号')
                  if (kBad !== undefined) return writeJson(res, 400, { error: kBad })
                  if (vBad !== undefined) return writeJson(res, 400, { error: vBad })
                  deps[k.trim()] = String(v).trim()
                }
              }
            } else if (baseName && baseName !== '__template') {
              const baseBad = badName(baseName, PROFILE_RE, '源 profile 名')
              if (baseBad !== undefined) return writeJson(res, 400, { error: baseBad })
              const baseManifest = readManifest(baseName)
              if (baseManifest === null) return writeJson(res, 400, { error: '源 profile 不存在: ' + baseName })
              deps = depsOf(baseManifest)
              bundles = bundlesOf(baseManifest)
              if (baseManifest.dsh && typeof baseManifest.dsh === 'object') {
                const { profile: _p, ...rest } = baseManifest.dsh
                extraDsh = rest
              }
            }
            writeJsonAtomic(manifestPath(target), {
              name: 'dsh-profile-' + target,
              private: true,
              dependencies: deps,
              dsh: { ...extraDsh, profile: { bundles } },
            }, { backup: false })
            ensureWorkspaceConfig(target)

            let installOutcome = { ok: true, message: '', detail: '' }
            if (Object.keys(deps).length > 0) {
              installOutcome = await execLine('pnpm install', profileDir(target), 180000)
            }
            const label = typeof body.label === 'string' ? body.label.trim().slice(0, LABEL_MAX) : ''
            if (label) {
              const cfg = readConfig()
              cfg.profileLabels[target] = label
              writeConfig(cfg)
            }
            appendLog({
              level: installOutcome.ok ? 'info' : 'error',
              action: 'profile',
              target,
              ok: installOutcome.ok,
              durationMs: Date.now() - t0,
              summary: installOutcome.ok ? '新建 Profile: ' + target : '新建 Profile 装依赖提示: ' + installOutcome.message,
              detail: installOutcome.detail || installOutcome.message,
            })
            return writeJson(res, 200, {
              ok: installOutcome.ok,
              warning: installOutcome.ok ? '' : installOutcome.message,
              state: stateWithBaseline(),
            })
          }

          if (action === 'rename') {
            if (!existsSync(manifestPath(target))) return writeJson(res, 400, { error: 'profile 不存在: ' + target })
            if (body.label !== undefined && typeof body.label !== 'string') {
              return writeJson(res, 400, { error: 'label 必须是字符串' })
            }
            const cfg = readConfig()
            const clean = (body.label || '').trim().slice(0, LABEL_MAX)
            if (clean === '') delete cfg.profileLabels[target]
            else cfg.profileLabels[target] = clean
            writeConfig(cfg)
            appendLog({
              level: 'info',
              action: 'profile',
              target,
              ok: true,
              durationMs: Date.now() - t0,
              summary: clean ? '更新 Profile 备注: ' + clean : '清除 Profile 备注',
            })
            return writeJson(res, 200, { ok: true, state: stateWithBaseline() })
          }

          // action === 'delete'
          if (target === runningProfileName()) {
            appendLog({
              level: 'warn',
              action: 'profile',
              target,
              ok: false,
              durationMs: Date.now() - t0,
              summary: '拒绝删除运行中 Profile: ' + target,
            })
            return writeJson(res, 400, { error: '当前正在运行的 Profile 不可删除: ' + target })
          }
          if (!existsSync(profileDir(target))) return writeJson(res, 400, { error: 'profile 不存在: ' + target })
          rmSync(profileDir(target), { recursive: true, force: true })
          const cfg = readConfig()
          delete cfg.profileLabels[target]
          writeConfig(cfg)
          appendLog({
            level: 'info',
            action: 'profile',
            target,
            ok: true,
            durationMs: Date.now() - t0,
            summary: '已删除 Profile: ' + target,
          })
          return writeJson(res, 200, { ok: true, state: stateWithBaseline() })
        } catch (error) {
          const msg = String(error && error.message ? error.message : error)
          appendLog({
            level: 'error',
            action: 'profile',
            target,
            ok: false,
            durationMs: Date.now() - t0,
            summary: 'Profile 操作失败 (' + action + ')',
            detail: msg,
          })
          return writeJson(res, 500, { error: msg })
        }
      },
    },
    {
      kind: 'exact',
      path: ROUTE_PREFIX + 'ai-compare',
      handler: async (req, res) => {
        if (!postGuard(req, res)) return
        const body = await readJsonBody(req)
        if (body === undefined) return writeJson(res, 400, { error: '请求体不是合法 JSON 对象' })
        const pkgs = Array.isArray(body.pkgs) ? body.pkgs : []
        if (pkgs.length === 0 || pkgs.length > 12) return writeJson(res, 400, { error: '请选择 1-12 个插件进行对比' })
        for (const p of pkgs) {
          const bad = badName(p, PKG_RE, '包名')
          if (bad !== undefined) return writeJson(res, 400, { error: bad })
        }
        const focus = typeof body.focus === 'string' ? body.focus : 'balance'
        const cleanPkgs = pkgs.map((p) => p.trim())
        const t0 = Date.now()
        const result = await runAiCompare(ctx, cleanPkgs, focus)
        appendLog({
          level: result.ok ? 'info' : 'error',
          action: 'ai-compare',
          target: cleanPkgs.join(', '),
          ok: Boolean(result.ok),
          durationMs: Date.now() - t0,
          summary: result.ok ? 'AI 对比完成 (' + result.model + ')' : 'AI 对比失败: ' + (result.error || '未知错误'),
          detail: result.ok ? '' : (result.error || ''),
        })
        writeJson(res, 200, result)
      },
    },
    {
      kind: 'exact',
      path: ROUTE_PREFIX + 'ai-group',
      handler: async (req, res) => {
        if (!postGuard(req, res)) return
        const body = await readJsonBody(req)
        if (body === undefined) return writeJson(res, 400, { error: '请求体不是合法 JSON 对象' })
        const mode = body.mode === 'all' ? 'all' : 'ungrouped'
        const hint = typeof body.hint === 'string' ? body.hint.trim().slice(0, 120) : ''
        let targetPkgs = []
        if (body.pkgs !== undefined) {
          if (!Array.isArray(body.pkgs) || body.pkgs.length === 0 || body.pkgs.length > 120) {
            return writeJson(res, 400, { error: '请选择 1-120 个插件进行智能分组' })
          }
          const seen = new Set()
          for (const p of body.pkgs) {
            const bad = badName(p, PKG_RE, '包名')
            if (bad !== undefined) return writeJson(res, 400, { error: bad })
            const clean = p.trim()
            if (!seen.has(clean)) { seen.add(clean); targetPkgs.push(clean) }
          }
        } else {
          const snap = listProfiles()
          const hiddenSet = new Set(snap.hidden || [])
          const set = new Set()
          for (const pr of snap.profiles || []) {
            for (const k of Object.keys(pr.deps || {})) set.add(k)
            for (const b of pr.bundles || []) set.add(b)
          }
          targetPkgs = [...set].filter((p) => !p.startsWith('@deepseek-ai/') && !hiddenSet.has(p)).sort((a, b) => a.localeCompare(b))
        }
        const t0 = Date.now()
        const result = await runAiGroup(ctx, targetPkgs, mode, hint)
        appendLog({
          level: result.ok || result.empty ? 'info' : 'error',
          action: 'ai-group',
          target: mode + ' (' + targetPkgs.length + ')',
          ok: Boolean(result.ok),
          durationMs: Date.now() - t0,
          summary: result.ok
            ? 'AI 智能分组完成 (' + result.model + ', ' + result.aiGroups.length + ' 组)'
            : 'AI 智能分组未完成: ' + (result.error || '未知错误'),
          detail: result.ok ? '' : (result.error || ''),
        })
        writeJson(res, 200, result)
      },
    },
    {
      kind: 'exact',
      path: ROUTE_PREFIX + 'logs',
      handler: async (req, res) => {
        if (!isLoopback(req)) return writeJson(res, 403, { error: '仅允许本机访问' })
        if (req.method === 'GET') {
          let errorsOnly = false
          try {
            const url = new URL(req.url || '', 'http://127.0.0.1')
            errorsOnly = url.searchParams.get('errorsOnly') === '1'
          } catch { /* ignore */ }
          const all = readLogs()
          const errorCount = all.filter(isErrorLog).length
          const logs = (errorsOnly ? all.filter(isErrorLog) : all).slice().reverse()
          return writeJson(res, 200, { ok: true, logs, total: all.length, errorCount, env: envSummary() })
        }
        if (req.method === 'POST') {
          const body = await readJsonBody(req)
          if (body === undefined) return writeJson(res, 400, { error: '请求体不是合法 JSON 对象' })
          const action = typeof body.action === 'string' ? body.action.trim() : ''
          if (action === 'clear') {
            clearLogs()
            return writeJson(res, 200, { ok: true, logs: [], total: 0, errorCount: 0, env: envSummary() })
          }
          if (action === 'append') {
            const src = body.entry && typeof body.entry === 'object' && !Array.isArray(body.entry) ? body.entry : body
            const summary = typeof src.summary === 'string' ? src.summary.trim() : ''
            const detail = typeof src.detail === 'string' ? src.detail : ''
            if (!summary && !detail) return writeJson(res, 400, { error: '缺少日志摘要或详情' })
            const entry = appendLog({
              time: src.time,
              level: src.level === 'info' || src.level === 'warn' || src.level === 'error' ? src.level : 'error',
              action: src === body ? (typeof body.logAction === 'string' ? body.logAction : (typeof body.source === 'string' ? body.source : 'client')) : (src.action || 'client'),
              target: src.target,
              ok: typeof src.ok === 'boolean' ? src.ok : false,
              durationMs: src.durationMs,
              summary: summary || '前端上报错误',
              detail,
            })
            return writeJson(res, 200, { ok: true, entry })
          }
          return writeJson(res, 400, { error: '不支持的日志操作: ' + action })
        }
        return writeJson(res, 405, { error: '只支持 GET 或 POST' })
      },
    },
  ]
}

/* ------------------------------ 生命周期 ------------------------------ */

export function apply(ctx, opts) {
  activeCtx = ctx || null
  const routes = makeRoutes(ctx, opts)
  ctx.inject(['webServer'], (webCtx) => {
    webCtx.effect(() => {
      const server = webCtx.webServer
      // DSH 0.2.3+ admits every route through its auth policy before the handler runs.
      // Per-handler isLoopback/postGuard checks remain as defence in depth only.
      const disposers = routes.map((route) => server.register({ ...route, auth: 'required' }))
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
