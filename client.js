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
    const { useCallback, useEffect, useMemo, useRef, useState } = React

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
        'on': '启用',
        'off': '未挂载',
        'none': '未安装',
        'busy': '处理中…',
        'retry': '重试',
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
        'notePlaceholder': '添加备注…（可贴图片链接）',
        'save': '保存',
        'cancel': '取消',
        'countBundle': (n) => n + ' 个包',
        'hide': '屏蔽',
        'showHidden': '显示已屏蔽',
        'hiddenBadge': '已屏蔽',
        'group': '分组',
        'ungrouped': '未分组',
        'newGroup': '新建分组',
        'rename': '重命名',
        'deleteGroup': '删除分组',
        'moveUp': '上移',
        'moveDown': '下移',
        'expand': '展开',
        'collapse': '收起',
        'groupPlaceholder': '输入分组名…',
        'repo': '在 GitHub 查看',
        'autoGroup': '智能分组',
        'checkVersions': '检查更新',
        'noUpgradable': '没有可检查的第三方包',
        'upgrading': '检查中…',
        'outdated': '可升级',
        'current': '最新',
        'versionCol': '版本',
        'upgradePkg': '升级所有装了它的 profile',
        'confirmInstall': '确认安装?',
        'confirmUpgrade': (n) => '确认升级 ' + n + ' 个 profile?',
        'toastOk': '完成',
        'shownCount': (a, b) => '显示 ' + a + ' / ' + b,
        'clearFilter': '清空筛选',
        'emptyFiltered': '没有匹配的插件',
        'emptyHint': '换个关键字，或清空筛选看看全部。',
        'editHint': 'Enter 保存 · Esc 取消',
        'gOfficialUi': '官方 UI',
        'gOfficialExp': '官方实验',
        'gOfficialCore': '官方核心',
        'gSearch': '搜索与联网',
        'gMemory': '记忆',
        'gOffice': '办公文档',
        'gUi': '界面',
        'gPlugin': 'DSH 插件',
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
        'on': 'Mounted',
        'off': 'Installed',
        'none': 'Missing',
        'busy': 'Working…',
        'retry': 'Retry',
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
        'notePlaceholder': 'Add note… (image links ok)',
        'save': 'Save',
        'cancel': 'Cancel',
        'countBundle': (n) => n + ' bundles',
        'hide': 'Hide',
        'showHidden': 'Show hidden',
        'hiddenBadge': 'Hidden',
        'group': 'Group',
        'ungrouped': 'Ungrouped',
        'newGroup': 'New group',
        'rename': 'Rename',
        'deleteGroup': 'Delete group',
        'moveUp': 'Move up',
        'moveDown': 'Move down',
        'expand': 'Expand',
        'collapse': 'Collapse',
        'groupPlaceholder': 'Group name…',
        'repo': 'View on GitHub',
        'autoGroup': 'Auto-group',
        'checkVersions': 'Check updates',
        'noUpgradable': 'No third-party packages to check',
        'upgrading': 'Checking…',
        'outdated': 'Outdated',
        'current': 'Latest',
        'versionCol': 'Version',
        'upgradePkg': 'Upgrade all profiles that have it',
        'confirmInstall': 'Confirm install?',
        'confirmUpgrade': (n) => 'Upgrade ' + n + ' profiles?',
        'toastOk': 'Done',
        'shownCount': (a, b) => a + ' / ' + b + ' shown',
        'clearFilter': 'Clear filter',
        'emptyFiltered': 'No matching bundles',
        'emptyHint': 'Try another keyword, or clear the filter to see everything.',
        'editHint': 'Enter saves · Esc cancels',
        'gOfficialUi': 'Official UI',
        'gOfficialExp': 'Official experimental',
        'gOfficialCore': 'Official core',
        'gSearch': 'Search & network',
        'gMemory': 'Memory',
        'gOffice': 'Office docs',
        'gUi': 'UI',
        'gPlugin': 'DSH plugins',
      },
    }

    const CSS = `
.cxp{display:flex;flex-direction:column;gap:16px;padding:24px 28px;height:100%;box-sizing:border-box;overflow:hidden;color:var(--dsw-alias-label-primary)}
.cxpHead{display:flex;align-items:flex-start;gap:12px}
.cxpHeadText{flex:1;min-width:0}
.cxpTitle{margin:0;font-size:16px;font-weight:600;line-height:24px}
.cxpDesc{margin:2px 0 0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.cxpBtn{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-primary);font-size:12px;cursor:pointer;transition:background .15s ease,color .15s ease,border-color .15s ease,opacity .15s ease}
.cxpBtn:hover{background:var(--dsw-alias-bg-layer-2)}
.cxpBtn:disabled{opacity:.45;cursor:default}
.cxpToolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.cxpInput{flex:1 1 200px;min-width:160px;height:30px;padding:0 10px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:12px;outline:none}
.cxpInput:focus{border-color:var(--dsw-alias-brand-primary)}
.cxpBody{flex:1;min-height:0;overflow:auto;border:1px solid var(--dsw-alias-border-l1);border-radius:16px;background:var(--dsw-alias-bg-layer-1)}
.cxpTable{border-collapse:separate;border-spacing:0;width:100%;font-size:12px}
.cxpTable th,.cxpTable td{padding:9px 12px;text-align:left;border-bottom:1px solid var(--dsw-alias-border-l1);white-space:nowrap}
.cxpTable thead th{position:sticky;top:0;z-index:2;background:var(--dsw-alias-bg-layer-2);font-weight:600;font-size:11px;color:var(--dsw-alias-label-secondary)}
.cxpTable tbody tr:last-child td{border-bottom:none}
.cxpTable tbody tr:hover td{background:var(--dsw-alias-bg-layer-2);transition:background .15s ease}
.cxpPkgCell{max-width:340px;min-width:180px}
.cxpPkgLine{display:flex;align-items:center;gap:6px}
.cxpPkgName{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11.5px;color:var(--dsw-alias-label-primary);text-decoration:none}
.cxpPkgName[href]:hover{text-decoration:underline;color:var(--dsw-alias-brand-primary)}
.cxpOutdated{color:var(--dsw-alias-text-warning,var(--dsw-alias-brand-warning));font-weight:600}
.cxpUpgradeBtn{cursor:pointer;background:none;border:none;padding:0}
.cxpUpgradeBtn:hover{text-decoration:underline}
.cxpCurrent{color:var(--dsw-alias-text-success,var(--dsw-alias-brand-success))}
.cxpUnknown{color:var(--dsw-alias-label-secondary)}
.cxpPkgNote{display:block;max-width:340px;width:100%;text-align:left;padding:0;border:none;background:transparent;font:inherit;font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:2px;cursor:pointer}
.cxpPkgNote:hover{color:var(--dsw-alias-label-primary)}
.cxpPkgNote.cxpExpanded{white-space:normal;overflow:visible;text-overflow:clip;cursor:pointer}
.cxpNoteEmpty{visibility:hidden;display:block;padding:0;border:none;background:transparent;font:inherit;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));opacity:.7;margin-top:2px;cursor:text;height:16px}
.cxpPkgCell:hover .cxpNoteEmpty{visibility:visible}
.cxpNoteShots{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;max-width:340px}
.cxpNoteShot{display:block;width:56px;height:56px;border-radius:6px;overflow:hidden;border:1px solid var(--dsw-alias-border-l1);flex:none}
.cxpNoteShot img{width:100%;height:100%;object-fit:cover;display:block}
.cxpHideBtn{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border:none;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;border-radius:4px;opacity:.55;flex:none}
.cxpHideBtn:hover,.cxpHideBtn:focus-visible{opacity:1}
.cxpHideBtn:hover{color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-3,var(--dsw-alias-bg-layer-2))}
.cxpGroupRow td{background:var(--dsw-alias-bg-layer-2);font-weight:600;color:var(--dsw-alias-label-secondary);font-size:11.5px;position:sticky;top:var(--cxp-thead-h,29px);z-index:1;padding:10px 12px;box-shadow:inset 0 1px 0 var(--dsw-alias-border-l1)}
.cxpGroupBar{display:flex;align-items:center;gap:8px;cursor:pointer;user-select:none;border-radius:8px;padding:2px 4px;transition:background .15s ease}
.cxpGroupBar:hover{background:var(--dsw-alias-bg-layer-3,var(--dsw-alias-bg-layer-2))}
.cxpGroupName{font-weight:600;flex:1}
.cxpGroupCount{font-weight:400;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary))}
.cxpGroupActions{display:inline-flex;align-items:center;gap:2px;margin-left:auto}
.cxpIconBtn{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border:none;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;border-radius:4px;font-size:12px;transition:background .15s ease,color .15s ease}
.cxpIconBtn:hover{color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-3,var(--dsw-alias-bg-layer-2))}
.cxpIconBtn:disabled{opacity:.4;cursor:default}
.cxpGroupInput{height:22px;padding:0 6px;border:1px solid var(--dsw-alias-border-l1);border-radius:5px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:11px;outline:none}
.cxpGroupInput:focus{border-color:var(--dsw-alias-brand-primary)}
.cxpGroupSelect{height:20px;padding:0 4px;border:1px solid var(--dsw-alias-border-l1);border-radius:4px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-size:10.5px;outline:none;opacity:.55;cursor:pointer}
.cxpGroupSelect:hover,.cxpGroupSelect:focus-visible{opacity:1}
.cxpBadge{font-size:10px;line-height:1;padding:1px 5px;border-radius:4px;border:1px solid var(--dsw-alias-state-warning-primary,var(--dsw-alias-border-l2));color:var(--dsw-alias-state-warning-primary,var(--dsw-alias-label-secondary));flex:none}
.cxpRowHidden td{opacity:.55}

.cxpEditBtn{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border:none;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;border-radius:4px;opacity:.55;flex:none}
.cxpEditBtn:hover,.cxpEditBtn:focus-visible{opacity:1}
.cxpEditBtn:hover{color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-3,var(--dsw-alias-bg-layer-2))}
.cxpNoteEdit{display:flex;align-items:flex-start;gap:4px;margin-top:2px}.cxpNoteText{flex:1;min-width:0;resize:none;font:inherit;font-size:11px;line-height:16px;padding:3px 6px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);outline:none}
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
.cxpErr{color:var(--dsw-alias-state-error-primary)}
.cxpFoot{font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary);margin:0;display:flex;align-items:center;gap:8px}
.cxpFootCount{margin-left:auto;flex:none;font-variant-numeric:tabular-nums}
.cxpToast{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:6px;font-size:11.5px;line-height:16px;border:1px solid transparent}
.cxpToast.ok{color:var(--dsw-alias-state-success-primary);border-color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb,currentColor 8%,transparent)}
.cxpToast.err{color:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb,currentColor 8%,transparent)}
.cxpPrimary{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
.cxpPrimary:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)}
.cxpSecondary{opacity:.8}
.cxpSecondary:hover{opacity:1}
.cxpBtn[aria-pressed="true"]{background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-layer-1);border-color:var(--dsw-alias-brand-primary)}
.cxpCell:focus-visible,.cxpBtn:focus-visible,.cxpInput:focus-visible,.cxpNoteText:focus-visible,.cxpGroupInput:focus-visible,.cxpNoteBtn:focus-visible,.cxpIconBtn:focus-visible,.cxpHideBtn:focus-visible,.cxpEditBtn:focus-visible,.cxpUpgradeBtn:focus-visible,.cxpPkgNote:focus-visible,.cxpNoteEmpty:focus-visible,.cxpGroupSelect:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.cxpCell.confirm{color:var(--dsw-alias-state-error-primary);border-color:currentColor;background:color-mix(in srgb,currentColor 10%,transparent);font-weight:600}
.cxpCell,.cxpHideBtn,.cxpEditBtn{transition:background .15s ease,color .15s ease,border-color .15s ease,opacity .15s ease}

/* 首列固定：profile 多到横向滚动时包名不跟着跑 */
.cxpTable th:first-child,.cxpPkgCell{position:sticky;left:0;z-index:1;background:var(--dsw-alias-bg-layer-1)}
.cxpTable thead th:first-child{z-index:3;background:var(--dsw-alias-bg-layer-2)}
.cxpTable tbody tr:hover .cxpPkgCell{background:var(--dsw-alias-bg-layer-2)}
.cxpGroupRow td{left:0}

/* 行内操作只在悬停/聚焦时露头，但键盘 Tab 到就可见 */
.cxpHideBtn,.cxpEditBtn{opacity:0}
.cxpPkgCell:hover .cxpHideBtn,.cxpPkgCell:hover .cxpEditBtn,
.cxpHideBtn:focus-visible,.cxpEditBtn:focus-visible{opacity:.55}
.cxpHideBtn:hover,.cxpEditBtn:hover{opacity:1}
/* 触屏没有 hover，行内按钮必须常驻，否则永远按不到 */
@media (hover:none){.cxpHideBtn,.cxpEditBtn{opacity:.55}}

/* 单元格按下反馈 + 处理中转圈 */
.cxpCell{transition:background .15s ease,color .15s ease,border-color .15s ease,opacity .15s ease,transform .12s ease}
.cxpCell:active:not(:disabled){transform:scale(.96)}
.cxpSpin{width:8px;height:8px;border-radius:50%;border:1.5px solid currentColor;border-right-color:transparent;flex:none;animation:cxpSpin .7s linear infinite}
@keyframes cxpSpin{to{transform:rotate(360deg)}}

/* 分组箭头旋转而非换图标 */
.cxpChevron{display:inline-flex;transition:transform .18s ease}
.cxpChevron.open{transform:rotate(90deg)}

/* 骨架屏：结构撑住版式，1.4s 扫一轮 */
@keyframes cxpShimmer{from{background-position:100% 0}to{background-position:-100% 0}}
.cxpSkelBar{display:block;height:10px;border-radius:5px;background:linear-gradient(90deg,var(--dsw-alias-bg-layer-2) 8%,var(--dsw-alias-bg-layer-3,var(--dsw-alias-bg-layer-2)) 16%,var(--dsw-alias-bg-layer-2) 8%);background-size:400% 100%;animation:cxpShimmer 1.4s ease-in-out infinite}
.cxpSkelTable td{height:44px}
.cxpSkelTable .cxpSkelBar{height:12px;width:26px;border-radius:999px}
.cxpSkelTable td:first-child .cxpSkelBar{width:64%;border-radius:5px}

/* 空状态 / 错误态 */
.cxpEmpty{display:flex;flex-direction:column;align-items:center;gap:10px;padding:48px 24px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}
.cxpEmptyIcon{color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));opacity:.6}
.cxpEmptyText{max-width:420px}
.cxpEmptyHint{font-size:11px;opacity:.8}

/* 通知浮层：不挤占底栏布局 */
.cxp{position:relative}
.cxpToast{position:absolute;right:28px;bottom:52px;z-index:5;animation:cxpToastIn .16s ease-out both;box-shadow:0 6px 20px rgba(0,0,0,.12);backdrop-filter:blur(6px)}
@keyframes cxpToastIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}

/* 搜索框清除键 */
.cxpSearch{position:relative;flex:1 1 200px;min-width:160px;display:flex}
.cxpSearch .cxpInput{padding-right:26px;width:100%}
.cxpSearch .cxpClear{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:18px;height:18px;display:inline-flex;align-items:center;justify-content:center;border:none;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;border-radius:4px;opacity:.7}
.cxpSearch .cxpClear:hover{opacity:1;background:var(--dsw-alias-bg-layer-2)}
.cxpNoteCount{font-size:10px;line-height:16px;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));flex:none;font-variant-numeric:tabular-nums;align-self:center}
.cxpNoteHint{font-size:10px;line-height:16px;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));flex:none;align-self:center;white-space:nowrap;opacity:.85}
.cxpNoteEdit{flex-wrap:wrap}
.cxpNoteEdit .cxpNoteText{flex:1 0 100%}
.cxpToolbar{position:relative}
.cxpBtn:active:not(:disabled){transform:scale(.97)}
.cxpBtn{transition:background .15s ease,color .15s ease,border-color .15s ease,opacity .15s ease,transform .12s ease}

@media (prefers-reduced-motion:reduce){
  .cxpSkelBar,.cxpSpin{animation:none}
  .cxpToast{animation:none}
  .cxpChevron,.cxpCell,.cxpBtn{transition:none}
}
`

    const t = (key, ...args) => {
      const lang = (typeof navigator !== 'undefined' && navigator.language || '').toLowerCase()
      const pack = lang.startsWith('zh') ? DICT.zh : DICT.en
      let v = pack[key] !== undefined ? pack[key] : (DICT.zh[key] !== undefined ? DICT.zh[key] : key)
      if (typeof v === 'function') return v(...args)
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

    function EyeIcon({ size }) {
      const edge = size || 14
      return h(
        'svg',
        { width: edge, height: edge, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        h('path', {
          d: 'M1.5 8s2.2-4 6.5-4 6.5 4 6.5 4-2.2 4-6.5 4-6.5-4-6.5-4z',
          stroke: 'currentColor',
          strokeWidth: 1.4,
          strokeLinejoin: 'round',
        }),
        h('circle', { cx: 8, cy: 8, r: 2, stroke: 'currentColor', strokeWidth: 1.4, fill: 'none' }),
      )
    }

    function EyeOffIcon({ size }) {
      const edge = size || 14
      return h(
        'svg',
        { width: edge, height: edge, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        h('path', {
          d: 'M2 2l12 12M6.7 3.1A7 7 0 0 1 8 3c4.3 0 6.5 5 6.5 5a12 12 0 0 1-1.5 2.1M9.5 6.5a2.2 2.2 0 0 0-3 3M4.2 4.3A11 11 0 0 0 1.5 8s2.2 5 6.5 5a7 7 0 0 0 2.2-.4',
          stroke: 'currentColor',
          strokeWidth: 1.3,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          fill: 'none',
        }),
      )
    }

    function ChevronRightIcon({ size }) {
      const edge = size || 12
      return h(
        'svg',
        { width: edge, height: edge, viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': true },
        h('path', { d: 'M6 4l4 4-4 4', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
      )
    }

    function ChevronDownIcon({ size }) {
      const edge = size || 12
      return h(
        'svg',
        { width: edge, height: edge, viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': true },
        h('path', { d: 'M4 6l4 4 4-4', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
      )
    }

    function ArrowUpIcon({ size }) {
      const edge = size || 12
      return h(
        'svg',
        { width: edge, height: edge, viewBox: '0 0 16 16', fill: 'none', 'stroke': 'currentColor', 'aria-hidden': true },
        h('path', { d: 'M8 13V3M4 6l4-4 4 4', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
      )
    }

    function ArrowDownIcon({ size }) {
      const edge = size || 12
      return h(
        'svg',
        { width: edge, height: edge, viewBox: '0 0 16 16', fill: 'none', 'stroke': 'currentColor', 'aria-hidden': true },
        h('path', { d: 'M8 3v10M4 10l4 4 4-4', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
      )
    }

    function XIcon({ size }) {
      const edge = size || 12
      return h(
        'svg',
        { width: edge, height: edge, viewBox: '0 0 16 16', fill: 'none', 'stroke': 'currentColor', 'aria-hidden': true },
        h('path', { d: 'M4 4l8 8M12 4l-8 8', 'stroke-width': 1.6, 'stroke-linecap': 'round' }),
      )
    }

    function RefreshIcon({ size }) {
      const edge = size || 13
      return h(
        'svg',
        { width: edge, height: edge, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        h('path', {
          d: 'M13 8a5 5 0 1 1-1.55-3.6M13 2.6V6H9.6',
          stroke: 'currentColor',
          'stroke-width': 1.5,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        }),
      )
    }

    /* ------------------------------ 页 ------------------------------ */

    // 智能分组规则：按前缀 + 关键词把未分组包聚类，返回组名 DICT key；未命中返回 null。
    // 显示名在 autoGroup 里 t(key) 翻译，避免把「当前语言」写进持久化的组名。
    // ponytail: 本地规则表，等真要 AI 语义分组再换 agentLoop。
    function classify(pkg, meta) {
      if (pkg.startsWith('@deepseek-ai/dsh-client-ui-')) return 'gOfficialUi'
      if (pkg.startsWith('@deepseek-ai/dsh-experimental-')) return 'gOfficialExp'
      if (pkg.startsWith('@deepseek-ai/')) return 'gOfficialCore'
      const hay = (pkg + ' ' + (meta.description || '') + ' ' + (meta.author || '')).toLowerCase()
      if (/search|检索|搜索|联网/.test(hay)) return 'gSearch'
      if (/memory|记忆|hindsight/.test(hay)) return 'gMemory'
      if (/office|document|文档|表格|docx|xlsx|pdf/.test(hay)) return 'gOffice'
      if (/sidebar|侧栏|layout|界面/.test(hay)) return 'gUi'
      if (pkg.startsWith('dsh-') || pkg.includes('dsh')) return 'gPlugin'
      return null
    }

    // 备注里的图片：![alt](url) 或裸图片链接，拆成文本 + 图片列表，
    // 文本继续走省略号/展开逻辑，图片单独渲染缩略图。
    // ponytail: 只看 http(s) + 图片后缀，不做完整 markdown；要富文本再换 parser。
    const NOTE_MAX = 1000 // 与 index.js 的 NOTE_MAX 保持一致

    function parseNote(raw) {
      const images = []
      const text = String(raw || '')
        .replace(/!\[[^\]]*\]\(([^)\s]+)\)/g, (_, url) => {
          images.push(url)
          return ' '
        })
        .replace(/https?:\/\/\S+?\.(?:png|jpe?g|gif|webp|svg|avif)(?:\?\S*)?/gi, (url) => {
          images.push(url)
          return ' '
        })
        .replace(/\s+/g, ' ')
        .trim()
      return { text, images }
    }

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
      const [toastKind, setToastKind] = useState('ok')
      const [pendingInstall, setPendingInstall] = useState('')
      const [pendingUpgrade, setPendingUpgrade] = useState('')
      const toastTimer = useRef(null)
      const [editingPkg, setEditingPkg] = useState('')
      const [draft, setDraft] = useState('')
      const [savingNote, setSavingNote] = useState(false)
      const cancelledRef = useRef(false)
      const savingRef = useRef(false)
      const [showHidden, setShowHidden] = useState(false)
      const [expandedPkg, setExpandedPkg] = useState('')
      const [newGroupName, setNewGroupName] = useState('')
      const [addingGroup, setAddingGroup] = useState(false)
      const [renamingGroup, setRenamingGroup] = useState('')
      const [renameDraft, setRenameDraft] = useState('')
      const [collapsed, setCollapsed] = useState(() => new Set())
      const [versionRows, setVersionRows] = useState(null)
      const [versionLoading, setVersionLoading] = useState(false)
      const bodyRef = useRef(null)
      const theadRef = useRef(null)

      // 分组行 sticky 要贴在表头下沿；表头高度随字体/主题变化，所以实测而不是写死。
      useEffect(() => {
        const body = bodyRef.current
        const thead = theadRef.current
        if (body && thead) body.style.setProperty('--cxp-thead-h', thead.offsetHeight + 'px')
      })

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

      // 通知语义化：kind ok(成功, 2.5s) / err(失败, 6s)，自动清除。
      // 成功用 role=status，失败用 role=alert，两处都挂 aria-live。
      const showToast = useCallback((text, kind = 'ok') => {
        if (toastTimer.current) clearTimeout(toastTimer.current)
        setToast(String(text))
        setToastKind(kind === 'err' ? 'err' : 'ok')
        toastTimer.current = setTimeout(() => setToast(''), kind === 'err' ? 6000 : 2500)
      }, [])

      useEffect(() => () => {
        if (toastTimer.current) clearTimeout(toastTimer.current)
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

      const hiddenSet = useMemo(() => {
        const h = state.data && Array.isArray(state.data.hidden) ? state.data.hidden : []
        return new Set(h)
      }, [state.data])

      const groups = useMemo(() => {
        const g = state.data && Array.isArray(state.data.groups) ? state.data.groups : []
        return g
      }, [state.data])

      const kindLabel = (kind) =>
        kind === 'link' ? t('link') :
        kind === 'git' ? t('git') :
        kind === 'file' ? t('file') :
        kind === 'workspace' ? t('workspace') :
        kind === 'remote' ? t('remote') : ''

      // 装了某包的 profile 数（升级确认里展示影响面）。
      const targetsOf = (pkg) => profiles.filter((p) => stateOf(p, pkg) !== 'none').length

      const versionLabel = (kind, version) =>
        kind === 'semver' || !kind ? (version || '') : kindLabel(kind)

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
        return [...map.entries()].map(([pkg, version]) => ({ pkg, version: version || '' }))
      }, [profiles])

      // 分组归属：pkg -> 组名；组名 -> 组内包序（数组）。
      const groupOf = useMemo(() => {
        const m = new Map()
        for (const g of groups) {
          for (const pkg of g.packages) {
            if (!m.has(pkg)) m.set(pkg, g.name)
          }
        }
        return m
      }, [groups])

      const groupIndex = useMemo(() => {
        const m = new Map()
        groups.forEach((g, i) => m.set(g.name, i))
        return m
      }, [groups])

      // 排序：先按组顺序，组内按配置顺序；未分组按包名排最后。
      const sortedPackages = useMemo(() => {
        const list = [...packages]
        const posOf = (pkg) => {
          const gname = groupOf.get(pkg)
          if (gname === undefined) return null
          const g = groups.find((x) => x.name === gname)
          const idx = g ? g.packages.indexOf(pkg) : -1
          return { gi: groupIndex.get(gname), pi: idx }
        }
        list.sort((a, b) => {
          const pa = posOf(a.pkg)
          const pb = posOf(b.pkg)
          if (pa && pb) {
            if (pa.gi !== pb.gi) return pa.gi - pb.gi
            return pa.pi - pb.pi
          }
          if (pa) return -1
          if (pb) return 1
          return a.pkg.localeCompare(b.pkg)
        })
        return list
      }, [packages, groupOf, groupIndex, groups])

      const shown = useMemo(() => {
        const q = filter.trim().toLowerCase()
        return sortedPackages.filter((p) => {
          if (q !== '' && p.pkg.toLowerCase().indexOf(q) < 0) return false
          if (hiddenSet.has(p.pkg) && !showHidden) return false
          return true
        })
      }, [sortedPackages, filter, hiddenSet, showHidden])

      // 把 shown 切成 [{group, rows}]，未分组一组 group=null。
      const groupedRows = useMemo(() => {
        const out = []
        let cur = null
        const push = (gname, row) => {
          if (cur === null || cur.group !== gname) {
            cur = { group: gname, rows: [] }
            out.push(cur)
          }
          cur.rows.push(row)
        }
        for (const p of shown) {
          const gname = groupOf.get(p.pkg) || null
          push(gname, p)
        }
        return out
      }, [shown, groupOf])

      const startEdit = (pkg) => {
        cancelledRef.current = false
        setEditingPkg(pkg)
        setDraft(notes[pkg] || '')
      }

      // 原地编辑：Enter/blur 保存、Esc 取消。Esc 先置 cancelledRef 再收起编辑框，
      // 否则失焦的 blur 会把刚取消的内容又存回去。savingNote 期间不重入。
      const cancelEdit = () => {
        cancelledRef.current = true
        setEditingPkg('')
        setDraft('')
        setSavingNote(false)
      }

      const saveNote = (pkg) => {
        if (savingRef.current || cancelledRef.current) return
        savingRef.current = true
        setSavingNote(true)
        fetch(ROUTE + 'note', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ pkg, text: draft }),
        })
          .then((res) => res.json())
          .then((data) => {
            if (data && data.error) showToast(String(data.error), 'err')
            else if (data && data.notes) {
              setState((prev) => ({ ...prev, data: { ...prev.data, notes: data.notes } }))
              // 只收起自己这一格：失焦保存期间用户可能已经点开另一行的编辑框，
              // 无条件清空会把新打开的编辑器一起关掉。
              setEditingPkg((cur) => (cur === pkg ? '' : cur))
              setDraft((cur) => (cur === draft ? '' : cur))
            } else showToast(t('failed'), 'err')
          })
          .catch((error) => showToast(String(error && error.message || error), 'err'))
          .finally(() => {
            savingRef.current = false
            setSavingNote(false)
          })
      }

      const toggle = useCallback(
        (profile, pkg, kind) => {
          const key = profile + '|' + pkg
          // 安装 = 危险动作（会装包+挂载），两段式确认：首点进入确认态，5s 超时还原，再点才执行。
          if (kind === 'none') {
            if (pendingInstall !== key) {
              setPendingInstall(key)
              setToast('')
              setTimeout(() => {
                setPendingInstall((cur) => (cur === key ? '' : cur))
              }, 5000)
              return
            }
            setPendingInstall('')
            setBusy(key)
            setToast('')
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
                  showToast(t('failed') + ' ' + (bad.join(' · ') || ''), 'err')
                } else if (data && !data.error) {
                  showToast(t('toastOk'))
                }
              })
              .catch((error) => showToast(String(error && error.message || error), 'err'))
              .finally(() => setBusy(''))
            return
          }
          setBusy(key)
          setToast('')
          fetch(ROUTE + 'mount', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ profile, pkg, mounted: kind === 'off' }),
          })
            .then((res) => res.json())
            .then((data) => {
              if (data && data.error) showToast(String(data.error), 'err')
              else {
                showToast(t('toastOk'))
                load()
              }
            })
            .catch((error) => showToast(String(error && error.message || error), 'err'))
            .finally(() => setBusy(''))
        },
        [load, pendingInstall],
      )

      const persistGroups = (next) => {
        const prev = groups
        setState((s) => ({ ...s, data: { ...s.data, groups: next } }))
        fetch(ROUTE + 'groups', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ groups: next }),
        })
          .then((res) => res.json())
          .then((data) => {
            if (data && data.error) {
              showToast(String(data.error), 'err')
              setState((s) => ({ ...s, data: { ...s.data, groups: prev } }))
            } else if (data && data.groups) {
              setState((s) => ({ ...s, data: { ...s.data, groups: data.groups } }))
            }
          })
          .catch((error) => {
            showToast(String(error && error.message || error), 'err')
            setState((s) => ({ ...s, data: { ...s.data, groups: prev } }))
          })
      }

      const moveGroup = (gname, delta) => {
        const i = groups.findIndex((g) => g.name === gname)
        const j = i + delta
        if (i < 0 || j < 0 || j >= groups.length) return
        const next = [...groups]
        const tmp = next[i]
        next[i] = next[j]
        next[j] = tmp
        persistGroups(next)
      }

      const renameGroup = (gname, name) => {
        const clean = name.trim()
        if (clean === '' || clean.length > 40) return
        if (groups.some((g) => g.name === clean && g.name !== gname)) {
          showToast(t('failed'), 'err')
          return
        }
        persistGroups(groups.map((g) => (g.name === gname ? { ...g, name: clean } : g)))
        setRenamingGroup('')
        setRenameDraft('')
      }

      const deleteGroup = (gname) => {
        persistGroups(groups.filter((g) => g.name !== gname))
      }

      const toggleCollapse = (gname) => {
        setCollapsed((prev) => {
          const next = new Set(prev)
          if (next.has(gname)) next.delete(gname)
          else next.add(gname)
          return next
        })
      }

      // 拉第三方包的最新版本，与本地 real 版本比对。官方包 meta.repo 是 monorepo
      // deepseek-harness，不参与升级判断；无 repo 的 link:/file: 引用也不比。
      const checkVersions = () => {
        const targets = packages
          .map((p) => p.pkg)
          .filter((pkg) => !pkg.startsWith('@deepseek-ai/') && (metaMap[pkg] || {}).repo)
        if (targets.length === 0) {
          showToast(t('noUpgradable'), 'err')
          return
        }
        setVersionLoading(true)
        setToast('')
        fetch(ROUTE + 'versions', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ pkgs: targets }),
        })
          .then((res) => res.json())
          .then((data) => {
            if (data && data.error) showToast(String(data.error), 'err')
            else if (data && data.rows) setVersionRows(data.rows)
            else showToast(t('failed'), 'err')
          })
          .catch((error) => showToast(String(error && error.message || error), 'err'))
          .finally(() => setVersionLoading(false))
      }

      // 升级：对装了该包的所有 profile 发 fill pkg@latest。fill 走 dsh plugin add，
      // 会改写这些 profile 的 dependencies，纯 host 侧操作，完成后整表重载。
      const upgradePkg = (pkg, latest) => {
        const targets = profiles.filter((p) => stateOf(p, pkg) !== 'none').map((p) => p.name)
        if (targets.length === 0) {
          showToast(t('failed'), 'err')
          return
        }
        // 升级同样两段式：首点确认（提示目标数），再点才执行。
        if (pendingUpgrade !== pkg) {
          setPendingUpgrade(pkg)
          setToast('')
          setTimeout(() => {
            setPendingUpgrade((cur) => (cur === pkg ? '' : cur))
          }, 5000)
          return
        }
        setPendingUpgrade('')
        setBusy('upgrade|' + pkg)
        setToast('')
        fetch(ROUTE + 'fill', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ pkg, profiles: targets, version: latest }),
        })
          .then((res) => res.json())
          .then((data) => {
            if (data && data.error) showToast(String(data.error), 'err')
            else if (data && data.ok === false) {
              const bad = (data.results || []).filter((r) => !r.ok).map((r) => r.profile + ': ' + r.message)
              showToast(t('failed') + ' ' + (bad.join(' · ') || ''), 'err')
            } else {
              showToast(t('toastOk'))
            }
            if (data && data.state) setState({ status: 'ready', data: data.state, error: '' })
            else load()
          })
          .catch((error) => showToast(String(error && error.message || error), 'err'))
          .finally(() => {
            setBusy('')
            setVersionRows(null)
          })
      }

      const autoGroup = () => {
        const next = groups.map((g) => ({ ...g, packages: [...g.packages] }))
        const indexOf = (name) => next.findIndex((g) => g.name === name)
        let changed = false
        for (const { pkg } of packages) {
          if (groupOf.get(pkg) !== undefined) continue
          const key = classify(pkg, metaMap[pkg] || {})
          if (!key) continue
          const name = t(key)
          const gi = indexOf(name)
          const group = gi >= 0 ? next[gi] : { name, packages: [] }
          if (group.packages.indexOf(pkg) < 0) {
            group.packages.push(pkg)
            changed = true
          }
          if (gi >= 0) next[gi] = group
          else next.push(group)
        }
        if (changed) persistGroups(next)
      }

      const addGroup = () => {
        const clean = newGroupName.trim()
        if (clean === '' || clean.length > 40) return
        if (groups.some((g) => g.name === clean)) {
          showToast(t('failed'), 'err')
          return
        }
        persistGroups([...groups, { name: clean, packages: [] }])
        setNewGroupName('')
        setAddingGroup(false)
      }

      const setGroupOfPkg = (pkg, gname) => {
        const next = groups.map((g) => {
          const pkgs = g.packages.filter((p) => p !== pkg)
          if (g.name === gname) pkgs.push(pkg)
          return { ...g, packages: pkgs }
        })
        persistGroups(next)
      }

      const toggleHide = (pkg) => {
        const hidden = hiddenSet.has(pkg)
        setState((s) => {
          const h = new Set(s.data.hidden || [])
          if (hidden) h.delete(pkg)
          else h.add(pkg)
          return { ...s, data: { ...s.data, hidden: [...h] } }
        })
        fetch(ROUTE + 'hide', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ pkg, hidden: !hidden }),
        })
          .then((res) => res.json())
          .then((data) => {
            if (data && data.error) showToast(String(data.error), 'err')
            else if (data && data.hidden) setState((s) => ({ ...s, data: { ...s.data, hidden: data.hidden } }))
          })
          .catch((error) => showToast(String(error && error.message || error), 'err'))
      }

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
          // 次级样式：整页只留「检查更新」一个主按钮，刷新是日常操作不该抢焦点。
          { className: 'cxpBtn cxpSecondary', type: 'button', onClick: load, disabled: state.status === 'loading', title: t('refresh') },
          state.status === 'loading' && state.data ? h('span', { className: 'cxpSpin' }) : h(RefreshIcon, { size: 13 }),
          t('refresh'),
        ),
      )

      if (state.status === 'loading' && state.data === null) {
        // 骨架屏：结构与真实表格一致（首列包名 + N 个 profile 列），加载完直接换上内容。
        return h(
          'div',
          { className: 'cxp' },
          head,
          h(
            'div',
            { className: 'cxpBody' },
            h(
              'table',
              { className: 'cxpTable cxpSkelTable', 'aria-busy': 'true', 'aria-label': t('loading') },
              h('tbody', null,
                [0, 1, 2, 3, 4].map((r) =>
                  h('tr', { key: r },
                    h('td', { className: 'cxpPkgCell' }, h('span', { className: 'cxpSkelBar' })),
                    [0, 1, 2].map((c) => h('td', { key: c, className: 'cxpCol' }, h('span', { className: 'cxpSkelBar' }))),
                  ),
                ),
              ),
            ),
          ),
        )
      }
      if (state.status === 'error') {
        return h(
          'div',
          { className: 'cxp' },
          head,
          h(
            'div',
            { className: 'cxpEmpty' },
            h('span', { className: 'cxpEmptyIcon' }, h(XIcon, { size: 26 })),
            h('span', { className: 'cxpEmptyText cxpErr' }, state.error),
            h('button', { className: 'cxpBtn cxpPrimary', type: 'button', onClick: load }, t('retry')),
          ),
        )
      }
      if (profiles.length === 0) {
        return h('div', { className: 'cxp' }, head, h('div', { className: 'cxpEmpty' },
          h('span', { className: 'cxpEmptyIcon' }, h(GridIcon, { size: 28 })),
          h('span', { className: 'cxpEmptyText' }, t('noProfiles'))))
      }

      const colCount = profiles.length + 1

      const renderPkgRow = (pkg, version) => {
        const meta = metaMap[pkg] || {}
        const noteRaw = typeof notes[pkg] === 'string' ? notes[pkg] : ''
        const noteParsed = parseNote(noteRaw)
        const noteText = noteParsed.text
        const kind = meta.versionKind
        const vLabel = versionLabel(kind, version)
        const repoHref = typeof meta.repo === 'string' && meta.repo !== '' ? meta.repo : null
        const homepageHref = typeof meta.homepage === 'string' && meta.homepage !== '' ? meta.homepage : null
        const fallbackHref = repoHref || homepageHref
        const editing = editingPkg === pkg
        const isHidden = hiddenSet.has(pkg)
        const isLong = noteText.length > 40
        const expanded = expandedPkg === pkg
        const curGroup = groupOf.get(pkg) || ''
        const cells = profiles.map((profile) => {
          const cellKind = stateOf(profile, pkg)
          const key = profile.name + '|' + pkg
          const working = busy === key
          const confirming = pendingInstall === key
          const hint = cellKind === 'on' ? t('hintOn') : cellKind === 'off' ? t('hintOff') : t('hintNone')
          const label = confirming ? t('confirmInstall') : working ? t('busy') : cellKind === 'on' ? t('on') : cellKind === 'off' ? t('off') : t('none')
          return h(
            'td',
            { key: profile.name, className: 'cxpCol' },
            h(
              'button',
              {
                type: 'button',
                className: 'cxpCell ' + cellKind + (confirming ? ' confirm' : ''),
                title: profile.name + ' · ' + (confirming ? t('confirmInstall') : hint),
                'aria-label': profile.name + ' · ' + (confirming ? t('confirmInstall') : hint),
                disabled: working,
                onClick: () => toggle(profile.name, pkg, cellKind),
              },
              working ? h('span', { className: 'cxpSpin' }) : h('span', { className: 'cxpDot' }),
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
                maxLength: NOTE_MAX,
                autoFocus: true,
                spellCheck: false,
                value: draft,
                onFocus: (event) => event.target.select(),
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
                onBlur: () => {
                  // 失焦即保存（原地编辑约定）；Esc 已经先把 cancelledRef 置位，不会被这里覆盖。
                  saveNote(pkg)
                },
              }),
              h('span', { className: 'cxpNoteCount', 'aria-hidden': 'true' }, draft.length + '/' + NOTE_MAX),
              h('span', { className: 'cxpNoteHint' }, t('editHint')),
            )
          : noteRaw === ''
            ? h('button', { className: 'cxpNoteEmpty', type: 'button', onClick: () => startEdit(pkg) }, t('notePlaceholder'))
            : noteText === ''
              ? null
              : isLong && !expanded
                ? h('button', { className: 'cxpPkgNote', type: 'button', onClick: () => setExpandedPkg(pkg) }, noteText, ' ', h('span', { className: 'cxpKind' }, t('expand')))
                : isLong && expanded
                  ? h('button', { className: 'cxpPkgNote cxpExpanded', type: 'button', onClick: () => setExpandedPkg('') }, noteText, ' ', h('span', { className: 'cxpKind' }, t('collapse')))
                  : h('span', { className: 'cxpPkgNote' }, noteText)
        const noteShots = editing || noteParsed.images.length === 0
          ? null
          : h(
              'div',
              { className: 'cxpNoteShots' },
              noteParsed.images.map((src, i) => h('a', {
                key: i,
                className: 'cxpNoteShot',
                href: src,
                target: '_blank',
                rel: 'noopener noreferrer',
                title: src,
              }, h('img', { src, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer' }))),
            )
        const groupOptions = [
          h('option', { key: '', value: '' }, t('ungrouped')),
          ...groups.map((g) => h('option', { key: g.name, value: g.name }, g.name)),
        ]
        const vRow = versionRows ? versionRows[pkg] : null
        const upgrading = pendingUpgrade === pkg
        const vBadge =
          vRow && vRow.state === 'outdated'
            ? h('button', { className: 'cxpKind cxpOutdated cxpUpgradeBtn' + (upgrading ? ' confirm' : ''), type: 'button', disabled: busy === 'upgrade|' + pkg, title: (vRow.current || '') + ' → ' + vRow.latest + ' · ' + t('upgradePkg'), onClick: () => upgradePkg(pkg, vRow.latest) }, upgrading ? t('confirmUpgrade', targetsOf(pkg).length) : t('outdated') + ' ' + vRow.latest + ' ↑')
            : vRow && vRow.state === 'current'
              ? h('span', { className: 'cxpKind cxpCurrent', title: vRow.latest }, t('current'))
              : vRow && vRow.latest
                ? h('span', { className: 'cxpKind cxpUnknown', title: vRow.latest }, t('versionCol') + ': ' + vRow.latest)
                : null
        return h(
          'tr',
          { key: pkg, className: isHidden ? 'cxpRowHidden' : '' },
          h(
            'td',
            { className: 'cxpPkgCell' },
            h(
              'div',
              { className: 'cxpPkgLine' },
              fallbackHref
                ? h(
                    'a',
                    {
                      className: 'cxpPkgName',
                      href: fallbackHref,
                      target: '_blank',
                      rel: 'noopener noreferrer',
                      title: t('repo') + ': ' + fallbackHref,
                      'aria-label': t('repo') + ': ' + pkg,
                    },
                    pkg,
                  )
                : h('span', { className: 'cxpPkgName' }, pkg),
              vBadge,
              vLabel ? h('span', { className: 'cxpKind', title: version || '' }, vLabel) : null,
              isHidden ? h('span', { className: 'cxpBadge' }, t('hiddenBadge')) : null,
              h('select', {
                className: 'cxpGroupSelect',
                value: curGroup,
                title: t('group'),
                onChange: (event) => setGroupOfPkg(pkg, event.target.value),
              }, groupOptions),
              h(
                'button',
                {
                  className: 'cxpHideBtn',
                  type: 'button',
                  title: t('hide'),
                  'aria-label': t('hide') + ': ' + pkg,
                  onClick: () => toggleHide(pkg),
                },
                isHidden ? h(EyeOffIcon, { size: 13 }) : h(EyeIcon, { size: 13 }),
              ),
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
            noteShots,
          ),
          cells,
        )
      }

      const groupBar = (gname, rows) => {
        const gi = groupIndex.get(gname)
        const isRename = renamingGroup === gname
        return h(
          'tr',
          { key: 'group|' + gname, className: 'cxpGroupRow' },
          h(
            'td',
            { colSpan: colCount },
            h(
              'div',
              isRename
                ? { className: 'cxpGroupBar' }
                : {
                    className: 'cxpGroupBar',
                    title: collapsed.has(gname) ? t('expand') : t('collapse'),
                    onClick: () => toggleCollapse(gname),
                  },
              isRename
                ? h(
                    'div',
                    { className: 'cxpNoteEdit' },
                    h('input', {
                      className: 'cxpGroupInput',
                      value: renameDraft,
                      autoFocus: true,
                      onChange: (event) => setRenameDraft(event.target.value),
                      onKeyDown: (event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          renameGroup(gname, renameDraft)
                        } else if (event.key === 'Escape') {
                          setRenamingGroup('')
                          setRenameDraft('')
                        }
                      },
                    }),
                    h('button', { className: 'cxpNoteBtn', type: 'button', onClick: () => renameGroup(gname, renameDraft) }, t('save')),
                    h('button', { className: 'cxpNoteBtn', type: 'button', onClick: () => { setRenamingGroup(''); setRenameDraft('') } }, t('cancel')),
                  )
                : h(
                    'span',
                    { className: 'cxpGroupName' },
                    gname,
                    h('span', { className: 'cxpGroupCount' }, ' ' + rows.length),
                  ),
              h(
                'span',
                { className: 'cxpGroupActions' },
                h('button', { className: 'cxpIconBtn', type: 'button', title: collapsed.has(gname) ? t('expand') : t('collapse'), 'aria-expanded': !collapsed.has(gname), 'aria-label': collapsed.has(gname) ? t('expand') + ': ' + gname : t('collapse') + ': ' + gname, onClick: (event) => { event.stopPropagation(); toggleCollapse(gname) } }, h('span', { className: 'cxpChevron' + (collapsed.has(gname) ? '' : ' open') }, h(ChevronRightIcon, { size: 12 }))),
                h('button', { className: 'cxpIconBtn', type: 'button', title: t('moveUp'), 'aria-label': t('moveUp') + ': ' + gname, disabled: gi === 0, onClick: (event) => { event.stopPropagation(); moveGroup(gname, -1) } }, h(ArrowUpIcon, { size: 12 })),
                h('button', { className: 'cxpIconBtn', type: 'button', title: t('moveDown'), 'aria-label': t('moveDown') + ': ' + gname, disabled: gi === groups.length - 1, onClick: (event) => { event.stopPropagation(); moveGroup(gname, 1) } }, h(ArrowDownIcon, { size: 12 })),
                h('button', { className: 'cxpIconBtn', type: 'button', title: t('rename'), 'aria-label': t('rename') + ': ' + gname, onClick: (event) => { event.stopPropagation(); setRenamingGroup(gname); setRenameDraft(gname) } }, h(EditIcon, { size: 12 })),
                h('button', { className: 'cxpIconBtn', type: 'button', title: t('deleteGroup'), 'aria-label': t('deleteGroup') + ': ' + gname, onClick: (event) => { event.stopPropagation(); deleteGroup(gname) } }, h(XIcon, { size: 12 })),
              ),
            ),
          ),
        )
      }

      const rows = []
      for (const block of groupedRows) {
        if (block.group !== null) rows.push(groupBar(block.group, block.rows))
        if (block.group !== null && collapsed.has(block.group)) continue
        for (const { pkg, version } of block.rows) rows.push(renderPkgRow(pkg, version))
      }

      return h(
        'div',
        { className: 'cxp' },
        head,
        h(
          'div',
          { className: 'cxpToolbar' },
          h(
            'div',
            { className: 'cxpSearch' },
            h('input', {
              className: 'cxpInput',
              type: 'search',
              placeholder: t('filter'),
              'aria-label': t('filter'),
              value: filter,
              onChange: (event) => setFilter(event.target.value),
              onKeyDown: (event) => {
                if (event.key === 'Escape' && filter !== '') {
                  event.preventDefault()
                  setFilter('')
                }
              },
            }),
            filter === ''
              ? null
              : h('button', { className: 'cxpClear', type: 'button', title: t('clearFilter'), 'aria-label': t('clearFilter'), onClick: () => setFilter('') }, h(XIcon, { size: 11 })),
          ),
          addingGroup
            ? h(
                'div',
                { className: 'cxpNoteEdit' },
                h('input', {
                  className: 'cxpGroupInput',
                  placeholder: t('groupPlaceholder'),
                  value: newGroupName,
                  autoFocus: true,
                  onChange: (event) => setNewGroupName(event.target.value),
                  onKeyDown: (event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      addGroup()
                    } else if (event.key === 'Escape') {
                      setAddingGroup(false)
                      setNewGroupName('')
                    }
                  },
                }),
                h('button', { className: 'cxpNoteBtn', type: 'button', onClick: addGroup }, t('save')),
                h('button', { className: 'cxpNoteBtn', type: 'button', onClick: () => { setAddingGroup(false); setNewGroupName('') } }, t('cancel')),
              )
            : h('button', { className: 'cxpBtn cxpSecondary', type: 'button', onClick: () => setAddingGroup(true) }, t('newGroup')),
          h(
            'button',
            { className: 'cxpBtn cxpSecondary', type: 'button', title: t('autoGroup'), onClick: autoGroup },
            t('autoGroup'),
          ),
          h(
            'button',
            { className: 'cxpBtn cxpPrimary', type: 'button', disabled: versionLoading, onClick: checkVersions },
            versionLoading ? t('upgrading') : t('checkVersions'),
          ),
          h(
            'button',
            {
              className: 'cxpBtn cxpSecondary',
              type: 'button',
              'aria-pressed': showHidden,
              title: t('showHidden'),
              onClick: () => setShowHidden((v) => !v),
            },
            t('showHidden') + ' (' + hiddenSet.size + ')',
          ),
        ),
        h(
          'div',
          { className: 'cxpFoot' },
          h('span', null, t('restart')),
          toast ? h('span', { className: 'cxpToast ' + toastKind, role: toastKind === 'err' ? 'alert' : 'status', 'aria-live': toastKind === 'err' ? 'assertive' : 'polite' }, toast) : null,
          h('span', { className: 'cxpFootCount', 'aria-live': 'polite' }, t('shownCount', shown.length, packages.length)),
        ),
          h(
            'div',
            { className: 'cxpBody', ref: bodyRef },
            shown.length === 0
            ? h('div', { className: 'cxpEmpty' },
                h('span', { className: 'cxpEmptyIcon' }, h(GridIcon, { size: 28 })),
                h('span', { className: 'cxpEmptyText' }, filter === '' ? t('empty') : t('emptyFiltered')),
                filter === '' ? null : h('span', { className: 'cxpEmptyText cxpEmptyHint' }, t('emptyHint')),
                filter === '' ? null : h('button', { className: 'cxpBtn cxpSecondary', type: 'button', onClick: () => setFilter('') }, t('clearFilter')))
            : h(
                'table',
                { className: 'cxpTable' },
                h(
                  'thead',
                  { ref: theadRef },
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
      )
    }

    return {
      inject: ['slots', 'locale'],
      classify,
      parseNote,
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
