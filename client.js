/**
 * @local/dsh-cross-profile — 客户端半体（左栏入口 + 主栏矩阵页）。
 *
 * 一个侧栏图标（`sidebar.panellist`，id 与主栏 key 同名），点开是一张
 * 「包 × profile」的矩阵：每格三种状态，点一下就在原地切换。
 *   启用     → 在 bundles 里且 node_modules 有   → 点击卸载
 *   未挂载   → 装了但不在 bundles            → 点击挂载
 *   未安装   → 这个 profile 没有它            → 点击补齐（装 + 挂载）
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-cross-profile',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useState } = React

    const PANEL_ID = 'cross-profile'
    const ROUTE = '/api/dsh-cross-profile/'
    const NS = 'dsh-cross-profile'

    const DICT = {
      zh: {
        'label': '跨 profile 插件',
        'title': '跨 profile 插件矩阵',
        'desc': '看每个 profile 装了什么、挂了什么，就地挂载或补齐。',
        'refresh': '刷新',
        'filter': '筛选包名…',
        'package': '插件包',
        'loading': '读取 profile…',
        'empty': '没有可显示的插件。',
        'all': '全部',
        'on': '启用',
        'off': '未挂载',
        'none': '未安装',
        'busy': '处理中…',
        'retry': '重试',
        'countOn': '启用',
        'countOff': '未挂载',
        'hintOn': '点击卸载（改 bundles，不删包）',
        'hintOff': '点击挂载到该 profile',
        'hintNone': '点击安装并挂载到该 profile',
        'restart': '改动写进目标 profile 的 package.json，重启那个 profile 后生效；它正在运行时退出会覆盖改动。',
        'failed': '失败',
        'noProfiles': '没找到任何 profile 目录。',
        'link': '链接',
        'git': 'git',
        'file': '本地',
        'workspace': '工作区',
        'remote': '远程',
        'note': '备注',
        'notePlaceholder': '添加备注…',
        'save': '保存',
        'cancel': '取消',
        'noteMax': '最多 300 字',
        'countBundle': (n) => n + ' 个包',
      },
      en: {
        'label': 'Cross-profile plugins',
        'title': 'Cross-profile plugin matrix',
        'desc': 'See what each profile installs and mounts, then mount or fill packages in place.',
        'refresh': 'Refresh',
        'filter': 'Filter packages…',
        'package': 'Package',
        'loading': 'Reading profiles…',
        'empty': 'No plugins to show.',
        'all': 'All',
        'on': 'Mounted',
        'off': 'Installed',
        'none': 'Missing',
        'busy': 'Working…',
        'retry': 'Retry',
        'countOn': 'mounted',
        'countOff': 'installed',
        'hintOn': 'Click to unmount (edits bundles, keeps the package)',
        'hintOff': 'Click to mount into this profile',
        'hintNone': 'Click to install and mount into this profile',
        'restart': 'Changes land in the target profile package.json and apply after that profile restarts; quitting a running one overwrites them.',
        'failed': 'Failed',
        'noProfiles': 'No profile directory found.',
        'link': 'link',
        'git': 'git',
        'file': 'file',
        'workspace': 'workspace',
        'remote': 'remote',
        'note': 'Note',
        'notePlaceholder': 'Add note…',
        'save': 'Save',
        'cancel': 'Cancel',
        'noteMax': '300 chars max',
        'countBundle': (n) => n + ' bundles',
      },
    }

    const CSS = `
.cxp{display:flex;flex-direction:column;gap:14px;padding:20px 24px;height:100%;box-sizing:border-box;overflow:hidden;color:var(--dsw-alias-label-primary)}
.cxpHead{display:flex;align-items:flex-start;gap:12px}
.cxpHeadText{flex:1;min-width:0}
.cxpTitle{margin:0;font-size:16px;font-weight:600;line-height:24px}
.cxpDesc{margin:2px 0 0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.cxpBtn{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-primary);font-size:12px;cursor:pointer}
.cxpBtn:hover{background:var(--dsw-alias-bg-layer-2)}
.cxpBtn:disabled{opacity:.45;cursor:default}
.cxpToolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.cxpInput{flex:1 1 200px;min-width:160px;height:30px;padding:0 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:12px;outline:none}
.cxpInput:focus{border-color:var(--dsw-alias-brand-primary)}
.cxpBody{flex:1;min-height:0;overflow:auto;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1)}
.cxpTable{border-collapse:separate;border-spacing:0;width:100%;font-size:12px}
.cxpTable th,.cxpTable td{padding:7px 10px;text-align:left;border-bottom:1px solid var(--dsw-alias-border-l1);white-space:nowrap}
.cxpTable thead th{position:sticky;top:0;z-index:1;background:var(--dsw-alias-bg-layer-2);font-weight:600;font-size:11px;color:var(--dsw-alias-label-secondary)}
.cxpTable tbody tr:last-child td{border-bottom:none}
.cxpTable tbody tr:hover td{background:var(--dsw-alias-bg-layer-2)}
.cxpPkgCell{max-width:340px;min-width:180px}
.cxpPkgLine{display:flex;align-items:center;gap:6px}
.cxpPkgName{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11.5px;color:var(--dsw-alias-label-primary);text-decoration:none}
.cxpPkgName[href]:hover{text-decoration:underline;color:var(--dsw-alias-brand-primary)}
.cxpPkgNote{display:block;max-width:340px;width:100%;text-align:left;padding:0;border:none;background:transparent;font:inherit;font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:2px;cursor:text}
.cxpPkgNote:hover{color:var(--dsw-alias-label-primary)}
.cxpNoteEmpty{display:none;padding:0;border:none;background:transparent;font:inherit;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));opacity:.7;margin-top:2px;cursor:text}
.cxpPkgCell:hover .cxpNoteEmpty{display:block}
.cxpEditBtn{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border:none;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;border-radius:4px;opacity:0;flex:none}
.cxpPkgCell:hover .cxpEditBtn{opacity:.85}
.cxpEditBtn:hover{color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-3,var(--dsw-alias-bg-layer-2))}
.cxpNoteEdit{display:flex;align-items:flex-start;gap:4px;margin-top:2px}
.cxpNoteText{flex:1;min-width:0;resize:none;font:inherit;font-size:11px;line-height:16px;padding:3px 6px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);outline:none}
.cxpNoteText:focus{border-color:var(--dsw-alias-brand-primary)}
.cxpNoteBtn{height:20px;padding:0 6px;border-radius:5px;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-primary);font-size:10.5px;cursor:pointer;flex:none}
.cxpNoteBtn:hover{background:var(--dsw-alias-bg-layer-2)}
.cxpNoteBtn:disabled{opacity:.45;cursor:default}
.cxpKind{font-size:10px;line-height:1;padding:1px 5px;border-radius:4px;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary);flex:none}
.cxpCol{min-width:96px}
.cxpColHead{display:flex;flex-direction:column;gap:1px}
.cxpColName{font-weight:600}
.cxpColMeta{font-weight:400;font-size:10.5px;color:var(--dsw-alias-label-secondary)}
.cxpCell{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 8px;border-radius:999px;border:1px solid transparent;font-size:11px;cursor:pointer;background:transparent}
.cxpCell.on{color:var(--dsw-alias-state-success-primary);border-color:currentColor;background:color-mix(in srgb,currentColor 10%,transparent)}
.cxpCell.off{color:var(--dsw-alias-label-secondary);border-color:var(--dsw-alias-border-l2)}
.cxpCell.none{color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));opacity:.75}
.cxpCell.none:hover{color:var(--dsw-alias-brand-primary);border-color:currentColor;opacity:1}
.cxpCell:hover{filter:brightness(1.08)}
.cxpCell:disabled{opacity:.5;cursor:default;filter:none}
.cxpDot{width:6px;height:6px;border-radius:50%;background:currentColor;flex:none}
.cxpMsg{display:flex;flex-direction:column;gap:10px;padding:18px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.cxpErr{color:var(--dsw-alias-state-error-primary)}
.cxpFoot{font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary);margin:0}
`

    const t = (key, arg) => {
      const lang = (typeof navigator !== 'undefined' && navigator.language || '').toLowerCase()
      const pack = lang.startsWith('zh') ? DICT.zh : DICT.en
      let v = pack[key] !== undefined ? pack[key] : (DICT.zh[key] !== undefined ? DICT.zh[key] : key)
      if (typeof v === 'function') return arg === undefined ? v() : v(arg)
      return v
    }

    function injectCss() {
      const style = document.createElement('style')
      style.textContent = CSS
      document.head.appendChild(style)
      return () => {
        style.remove()
      }
    }

    /* ------------------------------ 图标 ------------------------------ */

    function GridIcon({ size, active }) {
      const edge = size || 16
      const fill = active ? 'currentColor' : 'none'
      const cells = [
        [1.5, 1.5],
        [8.5, 1.5],
        [1.5, 8.5],
        [8.5, 8.5],
      ]
      return h(
        'svg',
        { width: edge, height: edge, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        cells.map(([x, y], i) =>
          h('rect', {
            key: i,
            x,
            y,
            width: 6,
            height: 6,
            rx: 1.6,
            fill: i === 0 ? 'currentColor' : fill,
            stroke: 'currentColor',
            strokeWidth: 1.4,
            opacity: i === 0 ? 1 : 0.75,
          }),
        ),
      )
    }

    function EditIcon({ size }) {
      const edge = size || 14
      return h(
        'svg',
        { width: edge, height: edge, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        h('path', {
          d: 'M11.3 2.1l2.6 2.6L5.2 13.4l-3.1.5.5-3.1 8.7-8.7z',
          stroke: 'currentColor',
          strokeWidth: 1.4,
          strokeLinejoin: 'round',
        }),
      )
    }

    /* ------------------------------ 页 ------------------------------ */

    function stateOf(profile, pkg) {
      const mounted = profile.bundles.indexOf(pkg) >= 0
      const installed = profile.installed[pkg] === true || profile.deps[pkg] !== undefined
      if (mounted) return 'on'
      return installed ? 'off' : 'none'
    }

    function MatrixPage() {
      const [state, setState] = useState({ status: 'loading', data: null, error: '' })
      const [filter, setFilter] = useState('')
      const [busy, setBusy] = useState('')
      const [toast, setToast] = useState('')
      const [editingPkg, setEditingPkg] = useState('')
      const [draft, setDraft] = useState('')
      const [savingNote, setSavingNote] = useState(false)

      const load = useCallback(() => {
        setState((prev) => ({ ...prev, status: 'loading', error: '' }))
        fetch(ROUTE + 'state', { method: 'GET', headers: { accept: 'application/json' } })
          .then((res) => res.json())
          .then((data) => {
            if (data && data.error) setState({ status: 'error', data: null, error: String(data.error) })
            else setState({ status: 'ready', data, error: '' })
          })
          .catch((error) => setState({ status: 'error', data: null, error: String(error && error.message || error) }))
      }, [])

      useEffect(() => {
        load()
      }, [load])

      const profiles = useMemo(() => {
        const list = state.data && Array.isArray(state.data.profiles) ? state.data.profiles : []
        return list
      }, [state.data])

      const metaMap = useMemo(() => {
        const m = state.data && state.data.meta && typeof state.data.meta === 'object' ? state.data.meta : {}
        return m
      }, [state.data])

      const notes = useMemo(() => {
        const n = state.data && state.data.notes && typeof state.data.notes === 'object' ? state.data.notes : {}
        return n
      }, [state.data])

      const kindLabel = (kind) =>
        kind === 'link' ? t('link') :
        kind === 'git' ? t('git') :
        kind === 'file' ? t('file') :
        kind === 'workspace' ? t('workspace') :
        kind === 'remote' ? t('remote') : ''

      const versionLabel = (kind, version) =>
        kind === 'semver' || !kind ? (version || '') : kindLabel(kind) + (version ? ' ' + version : '')

      const packages = useMemo(() => {
        const map = new Map()
        for (const p of profiles) {
          for (const pkg of Object.keys(p.deps)) {
            if (!map.get(pkg)) map.set(pkg, p.deps[pkg])
          }
          for (const pkg of p.bundles) {
            if (!map.get(pkg)) map.set(pkg, p.deps[pkg] || '')
          }
        }
        return [...map.entries()]
          .map(([pkg, version]) => ({ pkg, version: version || '' }))
          .sort((a, b) => a.pkg.localeCompare(b.pkg))
      }, [profiles])

      const shown = useMemo(() => {
        const q = filter.trim().toLowerCase()
        if (q === '') return packages
        return packages.filter((p) => p.pkg.toLowerCase().indexOf(q) >= 0)
      }, [packages, filter])

      const startEdit = (pkg) => {
        setEditingPkg(pkg)
        setDraft(notes[pkg] || '')
      }

      const cancelEdit = () => {
        setEditingPkg('')
        setDraft('')
        setSavingNote(false)
      }

      const saveNote = (pkg) => {
        setSavingNote(true)
        fetch(ROUTE + 'note', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ pkg, text: draft }),
        })
          .then((res) => res.json())
          .then((data) => {
            if (data && data.error) setToast(String(data.error))
            else if (data && data.notes) {
              setState((prev) => ({ ...prev, data: { ...prev.data, notes: data.notes } }))
              setEditingPkg('')
              setDraft('')
            } else setToast(t('failed'))
          })
          .catch((error) => setToast(String(error && error.message || error)))
          .finally(() => setSavingNote(false))
      }

      const toggle = useCallback(
        (profile, pkg, kind) => {
          const key = profile + '|' + pkg
          setBusy(key)
          setToast('')
          if (kind === 'none') {
            fetch(ROUTE + 'fill', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ pkg, profiles: [profile], version: undefined }),
            })
              .then((res) => res.json())
              .then((data) => {
                if (data && Array.isArray(data.state)) {
                  setState({ status: 'ready', data: data, error: '' })
                } else if (data && data.state) {
                  setState({ status: 'ready', data: data.state, error: '' })
                }
                if (data && data.ok === false) {
                  const bad = (data.results || []).filter((r) => !r.ok).map((r) => r.profile + ': ' + r.message)
                  setToast(t('failed') + ' ' + (bad.join(' · ') || ''))
                }
              })
              .catch((error) => setToast(String(error && error.message || error)))
              .finally(() => setBusy(''))
            return
          }
          fetch(ROUTE + 'mount', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ profile, pkg, mounted: kind === 'off' }),
          })
            .then((res) => res.json())
            .then((data) => {
              if (data && data.error) setToast(String(data.error))
              load()
            })
            .catch((error) => setToast(String(error && error.message || error)))
            .finally(() => setBusy(''))
        },
        [load],
      )

      const head = h(
        'div',
        { className: 'cxpHead' },
        h(
          'div',
          { className: 'cxpHeadText' },
          h('h2', { className: 'cxpTitle' }, t('title')),
          h('p', { className: 'cxpDesc' }, t('desc')),
        ),
        h(
          'button',
          { className: 'cxpBtn', type: 'button', onClick: load, disabled: state.status === 'loading' },
          t('refresh'),
        ),
      )

      if (state.status === 'loading' && state.data === null) {
        return h('div', { className: 'cxp' }, head, h('div', { className: 'cxpMsg' }, t('loading')))
      }
      if (state.status === 'error') {
        return h(
          'div',
          { className: 'cxp' },
          head,
          h(
            'div',
            { className: 'cxpMsg' },
            h('span', { className: 'cxpErr' }, state.error),
            h('div', null, h('button', { className: 'cxpBtn', type: 'button', onClick: load }, t('retry'))),
          ),
        )
      }
      if (profiles.length === 0) {
        return h('div', { className: 'cxp' }, head, h('div', { className: 'cxpMsg' }, t('noProfiles')))
      }

      const rows = shown.map(({ pkg, version }) => {
        const meta = metaMap[pkg] || {}
        const noteText = typeof notes[pkg] === 'string' ? notes[pkg] : ''
        const kind = meta.versionKind
        const vLabel = versionLabel(kind, version)
        const href = typeof meta.repo === 'string' && meta.repo !== '' ? meta.repo : (typeof meta.homepage === 'string' && meta.homepage !== '' ? meta.homepage : null)
        const editing = editingPkg === pkg
        const cells = profiles.map((profile) => {
          const cellKind = stateOf(profile, pkg)
          const key = profile.name + '|' + pkg
          const working = busy === key
          const hint = cellKind === 'on' ? t('hintOn') : cellKind === 'off' ? t('hintOff') : t('hintNone')
          const label = working ? t('busy') : cellKind === 'on' ? t('on') : cellKind === 'off' ? t('off') : t('none')
          return h(
            'td',
            { key: profile.name, className: 'cxpCol' },
            h(
              'button',
              {
                type: 'button',
                className: 'cxpCell ' + cellKind,
                title: profile.name + ' · ' + hint,
                'aria-label': profile.name + ' · ' + hint,
                disabled: working,
                onClick: () => toggle(profile.name, pkg, cellKind),
              },
              h('span', { className: 'cxpDot' }),
              label,
            ),
          )
        })
        const noteLine = editing
          ? h(
              'div',
              { className: 'cxpNoteEdit' },
              h('textarea', {
                className: 'cxpNoteText',
                rows: 2,
                maxLength: 300,
                autoFocus: true,
                spellCheck: false,
                value: draft,
                onChange: (event) => setDraft(event.target.value),
                onKeyDown: (event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault()
                    saveNote(pkg)
                  } else if (event.key === 'Escape') {
                    event.preventDefault()
                    cancelEdit()
                  }
                },
              }),
              h('button', { className: 'cxpNoteBtn', type: 'button', onClick: () => saveNote(pkg), disabled: savingNote }, t('save')),
              h('button', { className: 'cxpNoteBtn', type: 'button', onClick: cancelEdit, disabled: savingNote }, t('cancel')),
            )
          : noteText !== ''
            ? h('button', { className: 'cxpPkgNote', type: 'button', title: noteText, onClick: () => startEdit(pkg) }, noteText)
            : h('button', { className: 'cxpNoteEmpty', type: 'button', onClick: () => startEdit(pkg) }, t('notePlaceholder'))
        return h(
          'tr',
          { key: pkg },
          h(
            'td',
            { className: 'cxpPkgCell' },
            h(
              'div',
              { className: 'cxpPkgLine' },
              href
                ? h('a', { className: 'cxpPkgName', href, target: '_blank', rel: 'noopener noreferrer', title: href }, pkg)
                : h('span', { className: 'cxpPkgName' }, pkg),
              vLabel ? h('span', { className: 'cxpKind', title: version || '' }, vLabel) : null,
              h(
                'button',
                {
                  className: 'cxpEditBtn',
                  type: 'button',
                  title: t('note'),
                  'aria-label': t('note') + ': ' + pkg,
                  onClick: () => startEdit(pkg),
                },
                h(EditIcon, { size: 13 }),
              ),
            ),
            noteLine,
          ),
          cells,
        )
      })

      return h(
        'div',
        { className: 'cxp' },
        head,
        h(
          'div',
          { className: 'cxpToolbar' },
          h('input', {
            className: 'cxpInput',
            type: 'search',
            placeholder: t('filter'),
            value: filter,
            onChange: (event) => setFilter(event.target.value),
          }),
          h('span', { className: 'cxpDesc' }, shown.length + ' / ' + packages.length),
        ),
        h(
          'div',
          { className: 'cxpBody' },
          shown.length === 0
            ? h('div', { className: 'cxpMsg' }, t('empty'))
            : h(
                'table',
                { className: 'cxpTable' },
                h(
                  'thead',
                  null,
                  h(
                    'tr',
                    null,
                    h('th', null, t('package')),
                    profiles.map((profile) =>
                      h(
                        'th',
                        { key: profile.name, className: 'cxpCol' },
                        h(
                          'div',
                          { className: 'cxpColHead' },
                          h('span', { className: 'cxpColName' }, profile.name),
                          h(
                            'span',
                            { className: 'cxpColMeta' },
                            t('countBundle', profile.bundles.length),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
                h('tbody', null, rows),
              ),
        ),
        toast ? h('p', { className: 'cxpFoot cxpErr' }, toast) : null,
        h('p', { className: 'cxpFoot' }, t('restart')),
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply: function* (ctx) {
        ctx.effect(() => injectCss(), 'dsh-cross-profile: stylesheet')
        ctx.effect(() => ctx.locale.register(NS, DICT), 'dsh-cross-profile: dictionaries')
        yield ctx.slots.inject(
          'main',
          () =>
            ctx.slots.register(
              { name: 'main', key: PANEL_ID, locale: NS },
              MatrixPage,
            ),
        )
        yield ctx.slots.inject(
          'sidebar.panellist',
          () =>
            ctx.slots.register(
              { name: 'sidebar.panellist', id: PANEL_ID, order: 7, label: () => t('label'), locale: NS },
              GridIcon,
            ),
        )
      },
    }
  },
})
