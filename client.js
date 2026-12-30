/**
 * @local/dsh-cross-profile — 跨 Profile 插件搭配（Linear 风格客户端半体）。
 *
 * 只管「存在与搭配」，不管版本更新：
 *   - 全局矩阵：分组对比、拖拽归类、★ 好用标记、隐藏官方包、自定义选框多选 AI 对比与批量同步
 *   - 详情抽屉：留在 DSH 内直读本地 README / 能力 / 备注与各 Profile 状态
 *   - Profile 管理：新建 / 克隆 / 用途备注 / 引入搭配 / 安全删除（禁删运行中）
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
    const THEME_KEY = 'dsh-cross-profile.theme'
    const CACHE_KEY = 'dsh-cross-profile.cache'
    const PKG_RE = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/
    const PROFILE_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

    const DICT = {
      zh: {
        label: '跨 profile 插件',
        title: '跨 Profile 插件搭配',
        tabMatrix: '全局矩阵',
        tabProfiles: 'Profile 管理',
        installNew: '+ 安装插件',
        manageGroups: '管理分组',
        more: '更多',
        refresh: '刷新',
        newGroup: '+ 新建分组',
        aiGroup: 'AI 智能分组…',
        showOfficial: '显示官方插件',
        showHidden: '显示已屏蔽',
        searchPlaceholder: '搜索插件、用途或备注…',
        filterAll: '全部',
        filterFav: '好用',
        filterNote: '有备注',
        filterDiff: '有差异',
        hintBar: '勾选多插件可 AI 对比 · 拖动可换分组',
        pluginCol: '插件',
        collapseAll: '全部折叠',
        expandAll: '全部展开',
        collapseAllGroups: '折叠当前全部组',
        expandAllGroups: '展开当前全部组',
        loading: '读取 profile…',
        retry: '重试',
        noProfiles: '没找到任何 profile 目录。',
        empty: '没有匹配的插件',
        ungrouped: '未分组',
        gOfficialUi: '官方 UI',
        gOfficialExp: '官方实验',
        gOfficialCore: '官方核心',
        gSearch: '搜索与联网',
        gMemory: '记忆与上下文',
        gOffice: '文档与阅读',
        gUi: '界面与布局',
        gPlugin: '效率与工具',
        on: '启用',
        off: '停用',
        none: '—',
        mountHover: '装入',
        sync: '同步',
        viewDetail: '查看插件介绍',
        editNote: '编辑备注…',
        addNote: '添加备注…',
        noteSaved: '备注已保存',
        noteCleared: '已清除备注',
        clearNote: '清空',
        notePlaceholder: '记录使用心得、适用场景或注意事项（留空即清除）…',
        syncToProfiles: '同步启用到 Profile…',
        moveToGroup: '移至其他分组…',
        hidePkg: '屏蔽该插件',
        unhidePkg: '取消屏蔽',
        uninstallPkg: '彻底卸载（删包）…',
        footHint: '修改当前运行 Profile 后需重启生效',
        hiddenNote: '已隐藏官方',
        toastOk: '已完成',
        failed: '失败',
        selectedCount: (n) => '已选 ' + n,
        aiCompareN: (n) => (n >= 2 ? 'AI 对比这 ' + n + ' 个' : 'AI 分析已选'),
        batchSync: '同步启用',
        batchMove: '移入分组',
        cancel: '取消',
        close: '关闭',
        confirm: '确定',
        save: '保存',
        running: '运行中',
        createProfile: '+ 新建 / 克隆',
        remark: '用途标签',
        importPairing: '引入其他搭配…',
        deleteProfile: '删除',
        uninstall: '卸载',
        viewLogDetail: '查看详情',
        openLogs: '运行日志与报错',
        unreadErrorsHint: '有未读报错',
        logsTitle: '运行日志与报错',
        logsSub: '最近 200 条操作记录与异常输出',
        logsAll: '全部',
        logsErrorsOnly: '仅看报错',
        copyDiagnostics: '复制诊断信息',
        clearLogs: '清空日志',
        expandOutput: '展开输出',
        collapseOutput: '收起输出',
        noLogs: '暂无日志记录',
        crashTitle: '面板渲染发生异常',
        crashHint: '已拦截渲染异常以免白屏，可重试或复制诊断信息排查。',
        processing: '处理中…',
        stopRemaining: '停止后续',
        stopping: '正在收尾…',
        stoppingHint: '等待当前步骤安全落盘后停止，避免残留',
        taskBusy: '已有安装/卸载任务正在运行，请稍候',
      },
      en: {
        label: 'Cross-profile plugins',
        title: 'Cross-profile plugins',
        tabMatrix: 'Matrix',
        tabProfiles: 'Profiles',
        installNew: '+ Install',
        manageGroups: 'Manage groups',
        more: 'More',
        refresh: 'Refresh',
        newGroup: '+ New group',
        aiGroup: 'AI Smart Group…',
        showOfficial: 'Show built-in plugins',
        showHidden: 'Show hidden',
        searchPlaceholder: 'Search plugins, descriptions, or notes…',
        filterAll: 'All',
        filterFav: 'Starred',
        filterNote: 'Noted',
        filterDiff: 'Diff',
        hintBar: 'Select to compare with AI · Drag to regroup',
        pluginCol: 'Plugin',
        collapseAll: 'Collapse all',
        expandAll: 'Expand all',
        collapseAllGroups: 'Collapse all groups',
        expandAllGroups: 'Expand all groups',
        loading: 'Loading profiles…',
        retry: 'Retry',
        noProfiles: 'No profile directory found.',
        empty: 'No matching plugins',
        ungrouped: 'Ungrouped',
        gOfficialUi: 'Built-in UI',
        gOfficialExp: 'Built-in Experimental',
        gOfficialCore: 'Built-in Core',
        gSearch: 'Search & Web',
        gMemory: 'Memory & Context',
        gOffice: 'Docs & Reading',
        gUi: 'UI & Layout',
        gPlugin: 'Tools & Efficiency',
        on: 'Enabled',
        off: 'Disabled',
        none: '—',
        mountHover: '+ Install',
        sync: 'Sync',
        viewDetail: 'View details',
        editNote: 'Edit note…',
        addNote: 'Add note…',
        noteSaved: 'Note saved',
        noteCleared: 'Note cleared',
        clearNote: 'Clear',
        notePlaceholder: 'Add usage notes or reminders (leave empty to clear)…',
        syncToProfiles: 'Sync to profiles…',
        moveToGroup: 'Move to group…',
        hidePkg: 'Hide plugin',
        unhidePkg: 'Unhide plugin',
        uninstallPkg: 'Uninstall completely…',
        footHint: 'Click plugin name to read docs inside DSH; green dot indicates running profile.',
        hiddenNote: 'Built-in hidden',
        toastOk: 'Done',
        failed: 'Failed',
        selectedCount: (n) => n + ' selected',
        aiCompareN: (n) => (n >= 2 ? 'AI Compare (' + n + ')' : 'AI Analyze'),
        batchSync: 'Sync to profiles',
        batchMove: 'Move group',
        cancel: 'Cancel',
        close: 'Close',
        confirm: 'Confirm',
        save: 'Save',
        running: 'Running',
        createProfile: '+ New / Clone',
        remark: 'Label',
        importPairing: 'Import pairing…',
        deleteProfile: 'Delete',
        uninstall: 'Uninstall',
        viewLogDetail: 'Details',
        openLogs: 'Logs & Errors',
        unreadErrorsHint: 'Unread errors',
        logsTitle: 'Logs & Errors',
        logsSub: 'Latest 200 operations & errors',
        logsAll: 'All',
        logsErrorsOnly: 'Errors',
        copyDiagnostics: 'Copy diagnostics',
        clearLogs: 'Clear logs',
        expandOutput: 'Show output',
        collapseOutput: 'Hide output',
        noLogs: 'No logs yet',
        crashTitle: 'Panel render error',
        crashHint: 'Render error caught to prevent blank screen. Retry or copy diagnostics.',
        processing: 'Working…',
        stopRemaining: 'Stop next',
        stopping: 'Finishing…',
        stoppingHint: 'Stopping cleanly after current step to avoid residue',
        taskBusy: 'Another install/uninstall task is running',
      },
    }

    const CSS = `
.cxp{
  --cxp-canvas:#0b0d12;
  --cxp-s1:#12151d;
  --cxp-s2:#181c26;
  --cxp-s3:#202634;
  --cxp-s4:#283042;
  --cxp-line:#2a3142;
  --cxp-line-s:#3d465e;
  --cxp-line-t:#5a657e;
  --cxp-ink:#f3f6fc;
  --cxp-ink-m:#d7dfee;
  --cxp-ink-s:#a2aec4;
  --cxp-ink-t:#7f8ca4;
  --cxp-pri:#6b78f5;
  --cxp-pri-h:#8a95ff;
  --cxp-pri-t:rgba(107,120,245,.16);
  --cxp-focus-head:#1a1e30;
  --cxp-on-pri:var(--dsw-alias-label-inverse,#ffffff);
  --cxp-ok:#34d399;
  --cxp-ok-t:rgba(52,211,153,.13);
  --cxp-ok-b:rgba(52,211,153,.32);
  --cxp-warn:#f5b041;
  --cxp-err:#f26d74;
  --cxp-err-t:rgba(242,109,116,.15);
  --cxp-mono:"JetBrains Mono","Cascadia Mono",ui-monospace,Consolas,monospace;
  flex:1 1 0;height:100%;min-height:0;overflow-y:auto;container-type:inline-size;
  background:var(--cxp-canvas);color:var(--cxp-ink);
  font-size:13px;line-height:1.5;letter-spacing:-0.005em;
  scrollbar-width:thin;scrollbar-color:var(--cxp-line-s) transparent;
}
.cxp.cxpLight{
  --cxp-canvas:#ffffff;
  --cxp-s1:#f5f6f6;
  --cxp-s2:#ededef;
  --cxp-s3:#e4e5e8;
  --cxp-s4:#dcdde1;
  --cxp-line:#e5e6e9;
  --cxp-line-s:#d0d2d7;
  --cxp-line-t:#b8bbc2;
  --cxp-ink:#111214;
  --cxp-ink-m:#3a3d45;
  --cxp-ink-s:#6b6f78;
  --cxp-ink-t:#9498a1;
  --cxp-pri:#5e6ad2;
  --cxp-pri-h:#4e5ac2;
  --cxp-pri-t:rgba(94,106,210,.10);
  --cxp-focus-head:#e7e9f2;
  --cxp-ok:#1f8a38;
  --cxp-ok-t:rgba(31,138,56,.10);
  --cxp-ok-b:rgba(31,138,56,.28);
  --cxp-warn:#b7791f;
  --cxp-err:#cf363c;
  --cxp-err-t:rgba(207,54,60,.10);
}
.cxp *{box-sizing:border-box}
.cxpShell{width:100%;max-width:1520px;margin:0 auto;padding:20px 28px 84px}
.cxpShell.cxpMatrixMode{min-height:100%;height:100%;display:flex;flex-direction:column;padding:16px 22px 10px}
.cxpTopbar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}
.cxpTopL{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.cxpBrand{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:600;letter-spacing:-0.02em;margin:0}
.cxpBrandMark{width:18px;height:18px;border-radius:4px;background:var(--cxp-pri);color:var(--cxp-on-pri);display:inline-grid;place-items:center;flex:none}
.cxpSegTabs{display:inline-flex;padding:2px;border-radius:8px;background:var(--cxp-s1);border:1px solid var(--cxp-line);gap:2px}
.cxp .cxpSegTab{border:none;background:transparent;padding:4px 12px;border-radius:6px;font-size:12.5px;font-weight:500;color:var(--cxp-ink-s);cursor:pointer;transition:color .12s,background .12s}
.cxp .cxpSegTab:hover{color:var(--cxp-ink-m)}
.cxp .cxpSegTab.active{background:var(--cxp-s3);color:var(--cxp-ink)}
.cxpTopR{display:flex;align-items:center;gap:7px;position:relative}
.cxp .cxpBtn{
  display:inline-flex;align-items:center;justify-content:center;gap:5px;
  height:30px;padding:0 12px;border-radius:8px;border:1px solid var(--cxp-line);
  background:var(--cxp-s1);color:var(--cxp-ink);font-size:12.5px;font-weight:500;cursor:pointer;white-space:nowrap;
  transition:background .12s,border-color .12s;
}
.cxp .cxpBtn:hover:not(:disabled){background:var(--cxp-s2);border-color:var(--cxp-line-s)}
.cxp .cxpBtn.pri{background:var(--cxp-pri);border-color:var(--cxp-pri);color:var(--cxp-on-pri)}
.cxp .cxpBtn.pri:hover:not(:disabled){background:var(--cxp-pri-h);border-color:var(--cxp-pri-h)}
.cxp .cxpBtn.ghost{background:transparent;border-color:transparent;color:var(--cxp-ink-s)}
.cxp .cxpBtn.ghost:hover:not(:disabled){background:var(--cxp-s2);color:var(--cxp-ink)}
.cxp .cxpBtn.danger{background:var(--cxp-err-t);border-color:transparent;color:var(--cxp-err)}
.cxp .cxpBtn.danger:hover:not(:disabled){border-color:rgba(229,72,77,.35)}
.cxp .cxpBtn.sm{height:26px;padding:0 9px;font-size:12px;border-radius:6px}
.cxp .cxpBtn:disabled{opacity:.38;cursor:not-allowed}

.cxpPanel{background:var(--cxp-s1);border:1px solid var(--cxp-line);border-radius:12px;max-width:100%;overflow:visible;box-shadow:inset 0 1px 0 rgba(255,255,255,.04)}
.cxpMatrixPanel{flex:1 1 0;min-height:240px;display:flex;flex-direction:column;overflow:hidden}
.cxp.cxpLight .cxpPanel{box-shadow:none}

.cxpToolbar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 14px;border-bottom:1px solid var(--cxp-line)}
.cxpToolL,.cxpToolR{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.cxpSearch{display:flex;align-items:center;gap:7px;height:30px;padding:0 10px;border-radius:8px;border:1px solid var(--cxp-line);background:var(--cxp-s2);transition:border-color .12s,box-shadow .12s}
.cxpSearch:focus-within{border-color:var(--cxp-line-s);box-shadow:0 0 0 2px rgba(94,105,209,.35)}
.cxpSearch input{border:none;outline:none;background:transparent;width:155px;font-size:12.5px;color:var(--cxp-ink)}
.cxpSearch input::placeholder{color:var(--cxp-ink-t)}
.cxp .cxpSearchClear{
  border:none;background:transparent;width:18px;height:18px;padding:0;border-radius:4px;
  color:var(--cxp-ink-t);cursor:pointer;display:inline-grid;place-items:center;font-size:13px;line-height:1;flex:none;
}
.cxp .cxpSearchClear:hover{background:var(--cxp-s3);color:var(--cxp-ink)}
.cxpPills{display:inline-flex;gap:4px;flex-wrap:wrap}
.cxp .cxpPill{
  height:28px;padding:0 10px;border-radius:9999px;corner-shape:round;border:1px solid transparent;
  background:transparent;color:var(--cxp-ink-s);font-size:12px;font-weight:500;cursor:pointer;
  display:inline-flex;align-items:center;gap:5px;transition:color .12s,background-color .12s,border-color .12s;
}
.cxp .cxpPill:hover{color:var(--cxp-ink-m)}
.cxp .cxpPill.active{background:var(--cxp-s3);color:var(--cxp-ink)}
.cxpPillNum{color:var(--cxp-ink-t);font-size:11px;font-variant-numeric:tabular-nums}
.cxpHintText{font-size:11.5px;color:var(--cxp-ink-t)}

/* Custom Vector Checkbox */
.cxp .cxpVchk{
  width:15px;height:15px;border-radius:4px;border:1px solid var(--cxp-line-s);
  background:transparent;display:inline-grid;place-items:center;cursor:pointer;flex:none;padding:0;color:transparent;
  transition:color .12s,background-color .12s,border-color .12s,opacity .12s;
}
.cxp .cxpVchk:hover{border-color:var(--cxp-ink-s);background:var(--cxp-s3)}
.cxp .cxpVchk.checked,.cxp .cxpVchk.indet{background:var(--cxp-pri);border-color:var(--cxp-pri);color:var(--cxp-on-pri)}
.cxpRow .cxpVchk{opacity:.82}
.cxpRow:hover .cxpVchk,.cxpRow.selected .cxpVchk,.cxpVchk.checked{opacity:1}

/* Matrix */
.cxpTableWrap{overflow-x:auto;max-width:100%}
.cxpMatrixPanel .cxpTableWrap{flex:1 1 0;min-height:0;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--cxp-line-s) transparent}
table.cxpMatrix{width:100%;border-collapse:collapse;min-width:540px;table-layout:fixed}
.cxpMatrix th,.cxpMatrix td{padding:9px 12px;border-bottom:1px solid var(--cxp-line);text-align:left;vertical-align:middle}
.cxpMatrix thead th{font-size:11.5px;font-weight:500;color:var(--cxp-ink-s);padding:10px 12px;background:var(--cxp-s1)}
.cxpMatrixPanel .cxpMatrix thead th{position:sticky;top:0;z-index:3;border-bottom:none;box-shadow:inset 0 -1px 0 var(--cxp-line)}
.cxpMatrix th.sticky,.cxpMatrix td.sticky{position:sticky;left:0;z-index:1;background:var(--cxp-s1);width:280px}
.cxpMatrix th:not(.sticky),.cxpMatrix td:not(.sticky){min-width:108px}
.cxpMatrix thead th.sticky{z-index:2}
.cxpMatrixPanel .cxpMatrix thead th.sticky{z-index:4}
.cxpRow:hover td,.cxpRow:hover td.sticky{background:var(--cxp-s2)}
.cxpRow.selected td,.cxpRow.selected td.sticky{background:rgba(94,106,210,.075)}
.cxpRow.selected td.sticky{box-shadow:inset 2px 0 0 var(--cxp-pri)}
.cxpRow.dragging{opacity:.38}
.cxpRow.hiddenPkg{opacity:.55}
.cxpMatrix th.cxpColFocus,.cxpMatrix td.cxpColFocus{background:rgba(107,120,245,.055)}
.cxpMatrix thead th.cxpColFocus{background:var(--cxp-focus-head);box-shadow:inset 0 2px 0 var(--cxp-pri)}
.cxpMatrixPanel .cxpMatrix thead th.cxpColFocus{box-shadow:inset 0 2px 0 var(--cxp-pri),inset 0 -1px 0 var(--cxp-line)}
.cxpMatrix th,.cxpMatrix td{transition:background-color .15s}

.cxpGrpRow td{
  background:rgba(255,255,255,.032);padding:8px 12px;
  border-top:1px solid var(--cxp-line);border-bottom:1px solid var(--cxp-line);
  cursor:pointer;user-select:none;transition:background .12s,box-shadow .12s;
}
.cxpGrpRow:hover td{background:rgba(255,255,255,.052)}
.cxp.cxpLight .cxpGrpRow td{background:rgba(17,18,20,.032)}
.cxp.cxpLight .cxpGrpRow:hover td{background:rgba(17,18,20,.052)}
.cxpGrpRow td:first-child{box-shadow:inset 2px 0 0 var(--cxp-pri)}
.cxpGrpRow.dropOver td{background:var(--cxp-pri-t);box-shadow:inset 0 0 0 1px var(--cxp-pri)}
.cxpGrpBar{display:flex;align-items:center;justify-content:space-between;gap:10px}
.cxpGrpL{display:flex;align-items:center;gap:8px}
.cxp .cxpGrpBtn{border:none;background:transparent;padding:2px 6px 2px 4px;margin-left:-4px;border-radius:6px;display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:600;letter-spacing:-0.01em;color:var(--cxp-ink);cursor:pointer;transition:background .12s}
.cxp .cxpGrpBtn:hover{background:var(--cxp-s3)}
.cxpGrpArrow{color:var(--cxp-ink-t);font-size:11px;width:10px;display:inline-block;text-align:center}
.cxp .cxpGrpAct{
  border:1px solid var(--cxp-line);background:var(--cxp-s2);height:22px;padding:0 8px;border-radius:6px;
  font-size:11px;font-weight:500;color:var(--cxp-ink-s);cursor:pointer;white-space:nowrap;
  transition:background-color .12s,border-color .12s,color .12s;
}
.cxp .cxpGrpAct:hover{background:var(--cxp-s3);border-color:var(--cxp-line-s);color:var(--cxp-ink)}
.cxp .cxpCollapseAllBtn{color:var(--cxp-ink-s)}
.cxp .cxpCollapseAllBtn:hover{color:var(--cxp-ink)}
.cxpGrpCnt{
  font-size:10.5px;line-height:1.25;color:var(--cxp-ink-s);font-weight:500;font-variant-numeric:tabular-nums;
  padding:1px 6px;border-radius:999px;background:var(--cxp-s3);border:1px solid var(--cxp-line);
}
.cxpLiveDot{width:6px;height:6px;border-radius:50%;corner-shape:round;background:var(--cxp-ok);flex:none}

.cxpPkgCell{display:flex;align-items:center;gap:9px}
.cxpGrip{width:12px;display:inline-grid;place-items:center;cursor:grab;color:var(--cxp-ink-t);opacity:0;transition:opacity .12s,color .12s;flex:none;user-select:none}
.cxpRow:hover .cxpGrip{opacity:.75}
.cxpGrip:hover{opacity:1 !important;color:var(--cxp-ink-m)}
.cxp .cxpStar{border:none;background:transparent;padding:0;width:16px;height:16px;display:inline-grid;place-items:center;cursor:pointer;color:var(--cxp-ink-t);opacity:.35;transition:opacity .12s,color .12s;flex:none}
.cxpRow:hover .cxpStar,.cxp .cxpStar.on{opacity:1}
.cxp .cxpStar.on{color:var(--cxp-warn)}
.cxp .cxpStar:hover{color:var(--cxp-warn)}
.cxpPkgInfo{min-width:0;flex:1}
.cxpPkgNameRow{display:flex;align-items:center;gap:6px}
.cxp .cxpPkgName{min-width:0;border:none;background:transparent;padding:0;cursor:pointer;text-align:left;font-size:13px;font-weight:500;color:var(--cxp-ink);letter-spacing:-0.01em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;transition:color .12s}
.cxp .cxpPkgName:hover{color:var(--cxp-pri-h)}
.cxpPkgNoteRow{display:flex;align-items:center;margin-top:3px;min-width:0}
.cxp .cxpPkgNoteTag{
  display:inline-flex;align-items:center;gap:4px;max-width:100%;padding:1px 6px;border-radius:4px;
  border:1px solid rgba(107,120,245,.28);background:var(--cxp-pri-t);color:var(--cxp-pri-h);
  font-size:11px;line-height:1.35;font-weight:500;cursor:pointer;text-align:left;
  transition:border-color .12s,background-color .12s;
}
.cxp .cxpPkgNoteTag:hover{border-color:var(--cxp-pri)}
.cxpPkgNoteTxt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.cxp .cxpNoteAct{
  border:none;background:transparent;width:18px;height:18px;padding:0;border-radius:4px;color:var(--cxp-ink-t);
  cursor:pointer;display:inline-grid;place-items:center;flex:none;opacity:0;
  transition:opacity .12s,background-color .12s,color .12s;
}
.cxpRow:hover .cxpNoteAct,.cxp .cxpNoteAct:focus-visible{opacity:.75}
.cxp .cxpNoteAct:hover{opacity:1 !important;background:var(--cxp-s3);color:var(--cxp-ink)}
.cxpPkgSub{font-size:11.5px;color:var(--cxp-ink-s);margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cxpMiniTag{font-size:10px;font-weight:500;padding:1px 5px;border-radius:4px;background:var(--cxp-s3);color:var(--cxp-ink-s);flex:none}

.cxpPHead{display:flex;flex-direction:column;gap:1px}
.cxpPHeadTop{display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;color:var(--cxp-ink);width:100%}
.cxpPHeadName{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1}
.cxpPHeadSub{font-size:11px;color:var(--cxp-ink-t);font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cxp .cxpPHeadBtn{
  border:1px solid transparent;background:transparent;padding:4px 8px;margin:-4px -6px;border-radius:7px;
  cursor:pointer;text-align:left;display:inline-flex;flex-direction:column;gap:1px;width:100%;
  transition:background-color .12s,border-color .12s;
}
.cxp .cxpPHeadBtn:hover{background:var(--cxp-s2);border-color:var(--cxp-line)}
.cxp .cxpPHeadBtn.colSelect:not(.active){border-style:dashed;border-color:var(--cxp-line-s)}
.cxp .cxpPHeadBtn.active{background:var(--cxp-pri-t);border-color:var(--cxp-pri)}
.cxp .cxpPHeadBtn.active .cxpPHeadTop{color:var(--cxp-pri-h)}

.cxp .cxpStBtn{
  display:inline-flex;align-items:center;justify-content:center;gap:6px;height:26px;min-width:64px;padding:0 9px;border-radius:6px;
  font-size:12px;font-weight:500;cursor:pointer;border:1px solid transparent;background:transparent;
  transition:background-color .12s,border-color .12s,color .12s;white-space:nowrap;
}
.cxp .cxpStBtn.on{color:var(--cxp-ok);background:var(--cxp-ok-t);border-color:var(--cxp-ok-b)}
.cxp .cxpStBtn.on:hover{border-color:var(--cxp-ok)}
.cxp .cxpStBtn.off{color:var(--cxp-ink-s);background:var(--cxp-s2);border-color:var(--cxp-line)}
.cxp .cxpStBtn.off:hover{border-color:var(--cxp-line-s);color:var(--cxp-ink)}
.cxp .cxpStBtn.none{color:var(--cxp-line-t);display:inline-grid;place-items:center}
.cxp .cxpStBtn.none .lblIdle,.cxp .cxpStBtn.none .lblHover{grid-area:1/1;transition:opacity .1s}
.cxp .cxpStBtn.none .lblHover{opacity:0;color:var(--cxp-ink-s)}
.cxpRow:hover .cxpStBtn.none .lblIdle{opacity:0}
.cxpRow:hover .cxpStBtn.none .lblHover{opacity:1}
.cxp .cxpStBtn.none:hover{background:var(--cxp-s2);color:var(--cxp-ink);border-color:var(--cxp-line)}
.cxp .cxpStBtn.none:hover .lblHover{color:var(--cxp-ink)}
.cxp .cxpStBtn.pending{color:var(--cxp-pri-h);background:var(--cxp-pri-t);border-color:rgba(107,120,245,.35);cursor:wait}
.cxpStDot{width:6px;height:6px;border-radius:50%;corner-shape:round;flex:none}
.cxpStDot.on{background:var(--cxp-ok)}
.cxpStDot.off{border:1.5px solid var(--cxp-ink-t);background:transparent}

.cxpRowActs{display:flex;align-items:center;justify-content:flex-end;gap:4px;position:relative;min-width:68px}
.cxp .cxpHoverAct{border:none;background:transparent;height:24px;padding:0 7px;border-radius:6px;font-size:11.5px;color:var(--cxp-ink-s);cursor:pointer;opacity:0;transition:color .12s,background-color .12s,opacity .12s}
.cxpRow:hover .cxpHoverAct{opacity:1}
.cxp .cxpHoverAct:hover{background:var(--cxp-s3);color:var(--cxp-ink)}
.cxp .cxpDotsBtn{border:none;background:transparent;width:26px;height:26px;padding:0;border-radius:6px;color:var(--cxp-ink-t);cursor:pointer;display:inline-grid;place-items:center}
.cxp .cxpDotsBtn:hover{background:var(--cxp-s3);color:var(--cxp-ink)}

.cxpMenu{
  position:absolute;right:0;top:32px;min-width:176px;padding:4px;border-radius:8px;
  background:var(--cxp-s3);border:1px solid var(--cxp-line-s);box-shadow:0 14px 36px rgba(0,0,0,.45);
  z-index:35;display:flex;flex-direction:column;gap:1px;
}
.cxp .cxpMenuItem{
  border:none;background:transparent;text-align:left;padding:7px 10px;border-radius:6px;font-size:12px;
  cursor:pointer;color:var(--cxp-ink-m);display:flex;align-items:center;justify-content:space-between;gap:8px;
}
.cxp .cxpMenuItem:hover{background:var(--cxp-s4);color:var(--cxp-ink)}
.cxp .cxpMenuItem.danger{color:var(--cxp-err)}
.cxpMenuSep{height:1px;background:var(--cxp-line);margin:3px 6px}

.cxpFoot{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:9px 14px;font-size:11.5px;color:var(--cxp-ink-t)}

/* Floating Selection Dock */
.cxpDock{
  position:sticky;bottom:16px;margin:14px auto 0;width:max-content;max-width:100%;
  display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 10px 7px 14px;border-radius:10px;
  background:var(--cxp-s3);border:1px solid var(--cxp-line-s);box-shadow:0 16px 40px rgba(0,0,0,.48);z-index:40;
}
.cxpShell.cxpMatrixMode .cxpDock{position:fixed;left:50%;transform:translateX(-50%);bottom:16px;margin:0}
.cxpDockCnt{font-size:12.5px;font-weight:500;color:var(--cxp-ink);padding-right:8px;border-right:1px solid var(--cxp-line-s)}

/* Profile Management View */
.cxpPmGrid{display:grid;grid-template-columns:204px minmax(0,1fr);min-height:420px}
.cxpPmRail{border-right:1px solid var(--cxp-line);padding:12px;display:flex;flex-direction:column;gap:10px;background:var(--cxp-s1);border-radius:12px 0 0 12px}
.cxpPmList{display:flex;flex-direction:column;gap:2px}
.cxp .cxpPmItem{text-align:left;padding:8px 10px;border-radius:8px;border:1px solid transparent;background:transparent;cursor:pointer;display:flex;flex-direction:column;gap:1px;min-width:126px;transition:background-color .12s,border-color .12s}
.cxp .cxpPmItem:hover{background:var(--cxp-s2)}
.cxp .cxpPmItem.active{background:var(--cxp-s3);border-color:var(--cxp-line)}
.cxpPmItemT{display:flex;align-items:center;justify-content:space-between;font-size:12.5px;font-weight:500;color:var(--cxp-ink)}
.cxpPmItemS{font-size:11px;color:var(--cxp-ink-t)}
.cxpPmBody{min-width:0;padding:16px 18px;display:flex;flex-direction:column;gap:16px}
.cxpPmHead{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-bottom:14px;border-bottom:1px solid var(--cxp-line);min-width:0}
.cxpPmCard{min-width:0;border:1px solid var(--cxp-line);border-radius:8px;overflow:hidden;background:var(--cxp-s2)}
.cxpPmRow{min-width:0;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 12px;border-bottom:1px solid var(--cxp-line)}
.cxpPmRowInfo{min-width:0;flex:1;overflow:hidden}
.cxpPmRow:last-child{border-bottom:none}
.cxpPmRow:hover{background:var(--cxp-s3)}
.cxpStatGrid{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.cxpStatBox{flex:1 1 120px;padding:8px 12px;border-radius:9px;background:var(--cxp-s2);border:1px solid var(--cxp-line);display:flex;align-items:baseline;justify-content:space-between;gap:8px}
.cxpStatNum{font-size:16px;font-weight:600;font-variant-numeric:tabular-nums;color:var(--cxp-ink)}
.cxpStatLbl{font-size:12px;color:var(--cxp-ink-s)}
.cxpSubCard{padding:14px;border-radius:10px;background:var(--cxp-s2);border:1px solid var(--cxp-line);display:flex;flex-direction:column;gap:10px}
.cxpSubHead{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12.5px;font-weight:600;color:var(--cxp-ink)}
.cxpChipWall{display:flex;flex-wrap:wrap;gap:6px}
.cxp .cxpPkgChip{display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:7px;background:var(--cxp-s1);border:1px solid var(--cxp-line);font-size:12px;color:var(--cxp-ink-m);cursor:pointer;transition:border-color .12s,color .12s}
.cxp .cxpPkgChip:hover{border-color:var(--cxp-line-s);color:var(--cxp-ink)}
.cxp .cxpTextarea{height:110px;padding:8px 10px;font-family:var(--cxp-mono);font-size:11.5px;line-height:1.45;resize:vertical}
.cxp .cxpNoteTextarea{height:84px;padding:8px 10px;line-height:1.5;resize:vertical;font-family:inherit}
.cxpNoteCount{font-size:11px;color:var(--cxp-ink-t);font-variant-numeric:tabular-nums;text-align:right}

/* Drawer & Modal */
.cxpDrawerMask{position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;justify-content:flex-end;z-index:80}
.cxpDrawer{width:100%;max-width:520px;height:100%;background:var(--cxp-s1);border-left:1px solid var(--cxp-line-s);display:flex;flex-direction:column}
.cxpDrawerHead{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:42px 18px 14px;border-bottom:1px solid var(--cxp-line)}
.cxpDrawerIcon{width:34px;height:34px;border-radius:8px;background:var(--cxp-s3);border:1px solid var(--cxp-line);object-fit:contain;padding:5px;flex:none}
.cxpDrawerBody{padding:16px 18px 28px;overflow-y:auto;flex:1;display:flex;flex-direction:column;gap:14px}
.cxpDCard{padding:14px;border-radius:10px;background:var(--cxp-s2);border:1px solid var(--cxp-line);font-size:12.5px;line-height:1.65}
.cxpDCard h4{margin:0 0 8px;font-size:11.5px;font-weight:600;color:var(--cxp-ink-s)}
.cxpDCard p{margin:0 0 8px;color:var(--cxp-ink-m)}
.cxpDCard p:last-child{margin-bottom:0}
.cxpGallery{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;margin-top:8px}
.cxpGalleryImg{height:160px;width:auto;max-width:100%;border-radius:8px;border:1px solid var(--cxp-line);background:var(--cxp-s1);object-fit:contain;flex:none}
.cxpCapRow{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 0;border-bottom:1px solid var(--cxp-line);font-size:12px}
.cxpCapRow:last-child{border-bottom:none}
.cxpMd h3{margin:12px 0 6px;font-size:13.5px;font-weight:600;color:var(--cxp-ink)}
.cxpMd h3:first-child{margin-top:0}
.cxpMd h5{margin:10px 0 5px;font-size:12.5px;font-weight:600;color:var(--cxp-ink-m)}
.cxpMd p{margin:0 0 8px;color:var(--cxp-ink-m)}
.cxpMd ul,.cxpMd ol{margin:4px 0 10px;padding-left:18px;color:var(--cxp-ink-m)}
.cxpMd li{margin-bottom:4px}
.cxpMd blockquote{margin:6px 0 10px;padding:6px 10px;border-left:2px solid var(--cxp-pri);background:var(--cxp-s1);border-radius:0 6px 6px 0;color:var(--cxp-ink-s)}
.cxpMd code{font-family:var(--cxp-mono);font-size:11.5px;padding:1px 5px;border-radius:4px;background:var(--cxp-s3);color:var(--cxp-ink)}
.cxpCode{margin:6px 0 10px;padding:10px 12px;border-radius:8px;background:var(--cxp-s1);border:1px solid var(--cxp-line);font-family:var(--cxp-mono);font-size:11.5px;line-height:1.5;color:var(--cxp-ink-m);overflow-x:auto;white-space:pre-wrap}
.cxpMdImg{display:block;max-width:100%;max-height:220px;border-radius:8px;border:1px solid var(--cxp-line);margin:8px 0;background:var(--cxp-s1)}
.cxpMd a{color:var(--cxp-pri-h);text-decoration:none}
.cxpMd a:hover{text-decoration:underline}
.cxpMd table{width:100%;border-collapse:collapse;margin:8px 0 12px;font-size:12px}
.cxpMd th,.cxpMd td{padding:6px 8px;border:1px solid var(--cxp-line);text-align:left;vertical-align:top}
.cxpMd th{background:var(--cxp-s1);color:var(--cxp-ink);font-weight:600}
.cxpMd td{color:var(--cxp-ink-m)}
.cxpSelChips{display:flex;flex-wrap:wrap;gap:6px}
.cxpSelChip{display:inline-flex;align-items:center;gap:6px;padding:3px 8px;border-radius:6px;background:var(--cxp-pri-t);color:var(--cxp-pri-h);font-size:12px;font-weight:500}
.cxp .cxpSelChip button{border:none;background:transparent;cursor:pointer;padding:0;color:inherit;opacity:.75;font-size:13px;line-height:1}

.cxpModalMask{position:fixed;inset:0;background:rgba(0,0,0,.62);display:flex;align-items:center;justify-content:center;padding:16px;z-index:85}
.cxpModal{width:100%;max-width:430px;background:var(--cxp-s2);border:1px solid var(--cxp-line-s);border-radius:12px;padding:18px}
.cxpModal h3{margin:0 0 6px;font-size:14.5px;font-weight:600}
.cxpModal p{margin:0 0 12px;font-size:12.5px;color:var(--cxp-ink-s)}
.cxpModalBox{padding:12px;border-radius:8px;background:var(--cxp-s1);border:1px solid var(--cxp-line);margin-bottom:14px;display:flex;flex-direction:column;gap:8px}
.cxpMoveNew{display:flex;gap:6px;align-items:center;padding-top:8px;margin-top:2px;border-top:1px dashed var(--cxp-line)}
.cxpMoveList{display:flex;flex-direction:column;gap:6px;max-height:300px;overflow-y:auto}
.cxpMoveRow{
  display:flex;align-items:center;gap:4px;padding:3px 6px 3px 4px;border-radius:7px;
  border:1px solid var(--cxp-line);background:var(--cxp-s2);transition:border-color .12s,background-color .12s;
}
.cxpMoveRow:hover{border-color:var(--cxp-line-s)}
.cxpMoveRow.active{background:var(--cxp-pri-t);border-color:rgba(94,106,210,.45)}
.cxp .cxpMovePick{
  flex:1;min-width:0;border:none;background:transparent;padding:4px 6px;display:flex;align-items:center;justify-content:space-between;gap:8px;
  text-align:left;font-size:12px;color:var(--cxp-ink-m);cursor:pointer;
}
.cxpMoveRow.active .cxpMovePick{color:var(--cxp-ink)}
.cxp .cxpMoveIcon{
  border:none;background:transparent;width:22px;height:22px;padding:0;border-radius:5px;color:var(--cxp-ink-t);
  cursor:pointer;display:inline-grid;place-items:center;font-size:12px;flex:none;opacity:.65;transition:opacity .12s,background-color .12s,color .12s;
}
.cxpMoveRow:hover .cxpMoveIcon,.cxp .cxpMoveIcon:focus-visible{opacity:1}
.cxp .cxpMoveIcon:hover{background:var(--cxp-s3);color:var(--cxp-ink)}
.cxp .cxpMoveIcon.danger:hover{background:var(--cxp-err-t);color:var(--cxp-err)}
.cxpWarnBox{padding:10px 12px;border-radius:8px;background:var(--cxp-err-t);border:1px solid rgba(242,109,116,.38);color:var(--cxp-ink);font-size:12px;line-height:1.6;margin-bottom:12px}
.cxpModalActs{display:flex;justify-content:flex-end;gap:8px}
.cxp .cxpInp{height:32px;padding:0 10px;border-radius:8px;border:1px solid var(--cxp-line);background:var(--cxp-s2);font-size:12.5px;width:100%;outline:none;color:var(--cxp-ink)}
.cxp .cxpInp:focus{border-color:var(--cxp-line-s);box-shadow:0 0 0 2px rgba(94,105,209,.35)}
.cxpOptGrid{display:flex;flex-wrap:wrap;gap:6px}
.cxp .cxpOptPill{display:inline-flex;align-items:center;gap:7px;padding:5px 10px;border-radius:6px;border:1px solid var(--cxp-line);background:var(--cxp-s2);cursor:pointer;font-size:12px;color:var(--cxp-ink-m);user-select:none;transition:color .12s,background-color .12s,border-color .12s}
.cxp .cxpOptPill:hover{border-color:var(--cxp-line-s);color:var(--cxp-ink)}
.cxp .cxpOptPill.active{background:var(--cxp-pri-t);border-color:rgba(94,106,210,.45);color:var(--cxp-ink)}

.cxpEmpty{display:flex;flex-direction:column;align-items:center;gap:10px;padding:48px 24px;text-align:center;color:var(--cxp-ink-s);font-size:12.5px}
.cxpErr{color:var(--cxp-err)}
.cxpToastStack{
  position:fixed;right:18px;bottom:18px;z-index:90;display:flex;flex-direction:column;align-items:flex-end;gap:8px;pointer-events:none;
}
.cxpToast{
  pointer-events:auto;padding:8px 12px;border-radius:8px;
  background:var(--cxp-s4);border:1px solid var(--cxp-line-s);color:var(--cxp-ink);font-size:12px;font-weight:500;
  display:inline-flex;align-items:center;gap:10px;max-width:min(460px,calc(100vw - 36px));
  box-shadow:0 10px 28px rgba(0,0,0,.35);
}
.cxpToast.err{border-color:var(--cxp-err);color:var(--cxp-err)}
.cxpToast.running{border-color:var(--cxp-pri);background:var(--cxp-s3);color:var(--cxp-ink);padding:9px 12px}
.cxpToastBody{display:flex;flex-direction:column;gap:2px;min-width:0}
.cxpToastTitle{display:flex;align-items:center;gap:4px;flex-wrap:wrap;font-size:12px;font-weight:500}
.cxpToastProg{color:var(--cxp-pri-h);font-variant-numeric:tabular-nums}
.cxpToastTime{color:var(--cxp-ink-t);font-size:11px;font-family:var(--cxp-mono);font-variant-numeric:tabular-nums}
.cxpToastSub{font-size:11px;color:var(--cxp-ink-s);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:290px}
.cxp .cxpToastAct{
  border:1px solid var(--cxp-line-s);background:var(--cxp-s2);color:var(--cxp-ink-m);padding:3px 9px;border-radius:6px;
  font-size:11.5px;font-weight:500;cursor:pointer;flex:none;white-space:nowrap;
}
.cxp .cxpToastAct:hover:not(:disabled){background:var(--cxp-s1);color:var(--cxp-ink)}
.cxp .cxpToastAct:disabled{opacity:.5;cursor:not-allowed}
.cxpSpin{
  width:13px;height:13px;border-radius:50%;border:1.8px solid var(--cxp-line-s);border-top-color:var(--cxp-pri);
  animation:cxpSpin .75s linear infinite;flex:none;display:inline-block;
}
.cxpSpin.sm{width:10px;height:10px;border-width:1.5px}
@keyframes cxpSpin{to{transform:rotate(360deg)}}
.cxp .cxpToastLink{
  border:none;background:rgba(242,109,116,.18);color:var(--cxp-err);padding:2px 8px;border-radius:5px;
  font-size:11.5px;font-weight:600;cursor:pointer;flex:none;white-space:nowrap;
}
.cxp .cxpToastLink:hover{background:rgba(242,109,116,.28)}
.cxpMoreBtn{position:relative}
.cxpRedDot{
  width:7px;height:7px;border-radius:50%;background:var(--cxp-err);display:inline-block;flex:none;
  box-shadow:0 0 0 2px var(--cxp-s1);
}
.cxpLogBar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.cxpLogList{display:flex;flex-direction:column;gap:8px}
.cxpLogItem{padding:10px 12px;border-radius:9px;background:var(--cxp-s2);border:1px solid var(--cxp-line);display:flex;flex-direction:column;gap:6px}
.cxpLogItem.err{border-color:rgba(242,109,116,.45);background:rgba(242,109,116,.06)}
.cxpLogHead{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:11.5px}
.cxpLogMeta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}
.cxpLogLvl{font-size:10.5px;font-weight:600;padding:1px 6px;border-radius:4px;text-transform:uppercase}
.cxpLogLvl.ok{background:var(--cxp-ok-t);color:var(--cxp-ok)}
.cxpLogLvl.warn{background:rgba(245,176,65,.15);color:var(--cxp-warn)}
.cxpLogLvl.err{background:var(--cxp-err-t);color:var(--cxp-err)}
.cxpLogTime{font-size:11px;color:var(--cxp-ink-t);font-family:var(--cxp-mono);flex:none}
.cxpLogSummary{font-size:12.5px;color:var(--cxp-ink-m);word-break:break-word}
.cxpLogPre{max-height:240px;overflow:auto;margin:2px 0 0}
.cxpEnvGrid{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;font-size:11.5px}
.cxpEnvGrid span:nth-child(odd){color:var(--cxp-ink-t)}
.cxpEnvGrid span:nth-child(even){color:var(--cxp-ink-m);font-family:var(--cxp-mono);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cxpFallback{max-width:620px;margin:48px auto;padding:20px;border-radius:12px;background:var(--cxp-s1);border:1px solid var(--cxp-err);display:flex;flex-direction:column;gap:12px}
.cxp .cxpRepoLink{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:6px;color:var(--cxp-ink-s);text-decoration:none;transition:color .12s,background-color .12s;flex:none}
.cxp .cxpRepoLink:hover{color:var(--cxp-ink);background:var(--cxp-s3)}
.cxpBtn:focus-visible,.cxpSegTab:focus-visible,.cxpPill:focus-visible,.cxpVchk:focus-visible,.cxpPkgName:focus-visible{outline:2px solid rgba(94,105,209,.55);outline-offset:1px}

@container (max-width:680px){
  .cxpShell{padding:14px 12px 76px}
  .cxpHintText{display:none}
  .cxpPmGrid{grid-template-columns:1fr}
  .cxpPmRail{border-right:none;border-bottom:1px solid var(--cxp-line);border-radius:12px 12px 0 0}
  .cxpPmList{flex-direction:row;overflow-x:auto}
}
`

    const t = (key, ...args) => {
      const lang = (typeof navigator !== 'undefined' && navigator.language || '').toLowerCase()
      const pack = lang.startsWith('zh') ? DICT.zh : DICT.en
      const v = pack[key] !== undefined ? pack[key] : (DICT.zh[key] !== undefined ? DICT.zh[key] : key)
      return typeof v === 'function' ? v(...args) : v
    }

    function injectCss() {
      const style = document.createElement('style')
      style.textContent = CSS
      document.head.appendChild(style)
      return () => { style.remove() }
    }

    /* ------------------------------ 图标 ------------------------------ */

    function GridIcon({ size }) {
      const edge = size || 16
      const cells = [[1.5, 1.5], [8.5, 1.5], [1.5, 8.5], [8.5, 8.5]]
      return h('svg', { width: edge, height: edge, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        cells.map(([x, y], i) => h('rect', {
          key: i, x, y, width: 6, height: 6, rx: 1.6,
          fill: i === 0 ? 'currentColor' : 'none',
          stroke: 'currentColor', strokeWidth: 1.4, opacity: i === 0 ? 1 : 0.75,
        })))
    }

    function CheckIcon() {
      return h('svg', { width: 10, height: 10, viewBox: '0 0 12 12', fill: 'none', 'aria-hidden': true },
        h('path', { d: 'M2.5 6.2L5 8.7L9.5 3.5', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    function IndetIcon() {
      return h('svg', { width: 10, height: 10, viewBox: '0 0 12 12', fill: 'none', 'aria-hidden': true },
        h('path', { d: 'M3 6h6', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' }))
    }

    function GripIcon() {
      return h('svg', { width: 10, height: 12, viewBox: '0 0 10 12', fill: 'currentColor', 'aria-hidden': true },
        [[3, 2.5], [7, 2.5], [3, 6], [7, 6], [3, 9.5], [7, 9.5]].map(([cx, cy], i) =>
          h('circle', { key: i, cx, cy, r: 1 })))
    }

    function StarIcon({ filled }) {
      if (filled) {
        return h('svg', { width: 13, height: 13, viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': true },
          h('path', { d: 'M8 1.6l1.95 3.95 4.36.63-3.15 3.07.74 4.34L8 11.54l-3.9 2.05.74-4.34L1.69 6.18l4.36-.63L8 1.6z' }))
      }
      return h('svg', { width: 13, height: 13, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, 'aria-hidden': true },
        h('path', { d: 'M8 1.9l1.85 3.76 4.15.6-3 2.93.71 4.13L8 11.37l-3.71 1.95.71-4.13-3-2.93 4.15-.6L8 1.9z', strokeLinejoin: 'round' }))
    }

    function SearchIcon() {
      return h('svg', { width: 13, height: 13, viewBox: '0 0 16 16', fill: 'none', style: { color: 'var(--cxp-ink-t)', flex: 'none' }, 'aria-hidden': true },
        h('circle', { cx: 7, cy: 7, r: 4.8, stroke: 'currentColor', strokeWidth: 1.5 }),
        h('path', { d: 'M10.8 10.8L14 14', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }))
    }

    function NoteIcon({ size }) {
      const edge = size || 12
      return h('svg', { width: edge, height: edge, viewBox: '0 0 16 16', fill: 'none', style: { flex: 'none' }, 'aria-hidden': true },
        h('path', { d: 'M11.6 2.1a1.5 1.5 0 012.1 2.1L6.2 11.7l-2.9.8.8-2.9 7.5-7.5z', stroke: 'currentColor', strokeWidth: 1.35, strokeLinejoin: 'round' }),
        h('path', { d: 'M9.9 3.8l2.3 2.3', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' }))
    }

    function GitHubIcon() {
      return h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': true },
        h('path', { d: 'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0016 8c0-4.42-3.58-8-8-8z' }))
    }

    /* ------------------------------ 纯逻辑 ------------------------------ */

    function classify(pkg, meta) {
      if (pkg.startsWith('@deepseek-ai/dsh-client-ui-')) return 'gOfficialUi'
      if (pkg.startsWith('@deepseek-ai/dsh-experimental-')) return 'gOfficialExp'
      if (pkg.startsWith('@deepseek-ai/')) return 'gOfficialCore'
      const hay = (pkg + ' ' + ((meta && meta.description) || '') + ' ' + ((meta && meta.author) || '')).toLowerCase()
      if (/search|检索|搜索|联网/.test(hay)) return 'gSearch'
      if (/memory|记忆|hindsight/.test(hay)) return 'gMemory'
      if (/office|document|文档|表格|docx|xlsx|pdf|mineru/.test(hay)) return 'gOffice'
      if (/sidebar|侧栏|layout|界面/.test(hay)) return 'gUi'
      if (pkg.startsWith('dsh-') || pkg.includes('dsh')) return 'gPlugin'
      return null
    }

    function parseNote(raw) {
      const images = []
      const text = String(raw || '')
        .replace(/!\[[^\]]*\]\(([^)\s]+)\)/g, (_, url) => { images.push(url); return ' ' })
        .replace(/https?:\/\/\S+?\.(?:png|jpe?g|gif|webp|svg|avif)(?:\?\S*)?/gi, (url) => { images.push(url); return ' ' })
        .replace(/\s+/g, ' ')
        .trim()
      return { text, images }
    }

    function isBuiltin(pkg) {
      return typeof pkg === 'string' && pkg.startsWith('@deepseek-ai/')
    }

    function mergePreviewGroups(savedGroups, previewGroups, targetPkgs, mode) {
      const out = []
      const indexByName = new Map()
      if (mode !== 'all') {
        for (const g of savedGroups || []) {
          if (!g || typeof g.name !== 'string') continue
          const gName = g.name.trim()
          if (!gName) continue
          const kept = Array.isArray(g.packages) ? g.packages : []
          if (!indexByName.has(gName)) {
            indexByName.set(gName, out.length)
            out.push({ name: gName, packages: [...kept] })
          } else {
            const ex = out[indexByName.get(gName)]
            for (const p of kept) if (!ex.packages.includes(p)) ex.packages.push(p)
          }
        }
      }
      for (const g of previewGroups || []) {
        const gName = typeof g?.name === 'string' ? g.name.trim().slice(0, 40) : ''
        const pkgs = Array.isArray(g?.packages) ? g.packages : []
        if (!gName || pkgs.length === 0) continue
        if (indexByName.has(gName)) {
          const ex = out[indexByName.get(gName)]
          for (const p of pkgs) if (!ex.packages.includes(p)) ex.packages.push(p)
        } else {
          indexByName.set(gName, out.length)
          out.push({ name: gName, packages: [...pkgs] })
        }
      }
      return out
    }

    function calcMenuPos(rect, viewport, itemCount) {
      const vh = (viewport && viewport.height) || 800
      const vw = (viewport && viewport.width) || 1200
      const estH = (itemCount || 5) * 34 + 26
      const r = rect || { top: 0, bottom: 32, right: vw - 18 }
      const right = Math.max(8, Math.round(vw - r.right))
      const openUp = r.bottom + estH + 10 > vh && r.top > estH + 10
      if (openUp) {
        return { position: 'fixed', right, bottom: Math.max(8, Math.round(vh - r.top + 6)), top: 'auto', zIndex: 75 }
      }
      return { position: 'fixed', right, top: Math.max(8, Math.round(r.bottom + 6)), zIndex: 75 }
    }

    function stateOf(profile, pkg) {
      const bundles = Array.isArray(profile.bundles) ? profile.bundles : []
      const mounted = bundles.indexOf(pkg) >= 0
      const installed = isBuiltin(pkg) || (profile.installed && profile.installed[pkg] === true) || (profile.deps && profile.deps[pkg] !== undefined)
      if (mounted) return 'on'
      return installed ? 'off' : 'none'
    }

    function hasDiffAcross(profiles, pkg) {
      if (!profiles || profiles.length <= 1) return false
      const set = new Set(profiles.map((pr) => stateOf(pr, pkg)))
      return set.size > 1
    }

    function VCheck({ checked, indet, title, onClick }) {
      const cls = 'cxpVchk' + (checked ? ' checked' : indet ? ' indet' : '')
      return h('button', {
        type: 'button',
        className: cls,
        title,
        'aria-checked': indet ? 'mixed' : Boolean(checked),
        role: 'checkbox',
        onClick: (e) => { e.stopPropagation(); if (onClick) onClick(e) },
      }, checked ? h(CheckIcon) : indet ? h(IndetIcon) : null)
    }

    const clientLogs = []
    const MAX_CLIENT_LOGS = 50

    function pushClientLog(entry) {
      const r = entry && typeof entry === 'object' ? entry : {}
      const ok = Boolean(r.ok)
      const item = {
        time: new Date().toISOString(),
        level: r.level === 'info' || r.level === 'warn' || r.level === 'error' ? r.level : (ok ? 'info' : 'error'),
        action: String(r.logAction || r.action || 'client'),
        target: String(r.target || ''),
        ok,
        durationMs: Number(r.durationMs || 0),
        summary: String(r.summary || ''),
        detail: String(r.detail || ''),
      }
      clientLogs.unshift(item)
      if (clientLogs.length > MAX_CLIENT_LOGS) clientLogs.length = MAX_CLIENT_LOGS
      return item
    }

    async function apiPost(endpoint, payload) {
      let res
      let json
      try {
        res = await fetch(ROUTE + endpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        })
        const text = await res.text()
        try {
          json = text ? JSON.parse(text) : {}
        } catch {
          throw new Error('HTTP ' + res.status + '（返回非 JSON：' + text.slice(0, 120) + '）')
        }
      } catch (error) {
        const msg = String((error && error.message) || error)
        reportClientLog({ level: 'error', logAction: 'client', target: endpoint, ok: false, summary: '请求异常: ' + endpoint, detail: msg })
        throw error
      }
      if (!res.ok || (json && json.error && !json.unavailable)) {
        const errMsg = (json && json.error) || 'HTTP ' + res.status
        pushClientLog({ level: 'error', logAction: endpoint, target: (payload && (payload.pkg || payload.name || '')) || '', ok: false, summary: errMsg, detail: JSON.stringify(payload || {}) })
        throw new Error(errMsg)
      }
      return json
    }

    function reportClientLog(entry) {
      pushClientLog(entry)
      if (typeof fetch !== 'function') return Promise.resolve()
      try {
        return fetch(ROUTE + 'logs', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action: 'append', ...entry }),
        }).catch(() => {})
      } catch {
        return Promise.resolve()
      }
    }

    async function copyText(text) {
      const str = String(text || '')
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(str)
          return true
        }
      } catch { /* fallback below */ }
      try {
        if (typeof document !== 'undefined' && document.body && typeof document.execCommand === 'function') {
          const ta = document.createElement('textarea')
          ta.value = str
          ta.style.position = 'fixed'
          ta.style.opacity = '0'
          document.body.appendChild(ta)
          ta.select()
          const ok = document.execCommand('copy')
          ta.remove()
          return ok
        }
      } catch { /* ignore */ }
      return false
    }

    function formatDiagnostics({ env, logs, error, info, extraError, profiles }) {
      const lines = ['=== @local/dsh-cross-profile diagnostics ===']
      lines.push('clientTime: ' + new Date().toISOString())
      if (typeof navigator !== 'undefined' && navigator.userAgent) {
        lines.push('userAgent: ' + navigator.userAgent)
      }
      if (env) {
        lines.push('time: ' + (env.now || new Date().toISOString()))
        lines.push('node: ' + (env.node || '') + ' (' + (env.platform || '') + '/' + (env.arch || '') + ')')
        lines.push('runningProfile: ' + (env.runningProfile || '-'))
        lines.push('profiles: ' + ((env.profiles || []).join(', ') || '-'))
        lines.push('dshHome: ' + (env.dshHome || '-'))
      } else if (Array.isArray(profiles) && profiles.length) {
        lines.push('profiles: ' + profiles.map((p) => p.name).join(', '))
      }
      if (extraError) {
        lines.push('', '--- current error ---', String(extraError))
      }
      if (error) {
        lines.push('', '--- render error ---')
        lines.push(String((error && error.message) || error))
        if (error.stack) lines.push(String(error.stack))
        if (info) lines.push(String(info))
      }
      const primary = Array.isArray(logs) && logs.length ? logs : clientLogs
      const list = primary.slice(0, 30)
      if (list.length) {
        lines.push('', '--- recent logs (' + list.length + ') ---')
        for (const item of list) {
          lines.push(`[${item.time}] [${item.level}] ${item.action}${item.target ? ' (' + item.target + ')' : ''} ok=${item.ok} ${item.durationMs || 0}ms: ${item.summary}`)
          if (item.detail) lines.push('  detail: ' + item.detail.slice(0, 1200))
        }
      } else {
        lines.push('', '(no recorded logs yet)')
      }
      return lines.join('\n')
    }

    function RunningCapsule({ task, elapsedSec, onStop }) {
      if (!task) return null
      return h('div', { className: 'cxpToast running', role: 'status', 'aria-live': 'polite' },
        h('span', { className: 'cxpSpin', 'aria-hidden': true }),
        h('div', { className: 'cxpToastBody' },
          h('div', { className: 'cxpToastTitle' },
            h('span', null, task.label),
            task.total > 1 ? h('span', { className: 'cxpToastProg' }, '(' + task.step + '/' + task.total + ')') : null,
            task.queued > 0 ? h('span', { className: 'cxpToastProg' }, '队列 +' + task.queued) : null,
            h('span', { className: 'cxpToastTime' }, '· ' + (elapsedSec || 0) + 's')),
          task.sub ? h('div', { className: 'cxpToastSub' }, task.sub) : null),
        task.cancellable ? h('button', {
          type: 'button',
          className: 'cxpToastAct',
          disabled: Boolean(task.stopping),
          onClick: onStop,
        }, task.stopping ? t('stopping') : t('stopRemaining')) : null)
    }

    function ErrorFallback({ error, info, onRetry, onCopy }) {
      const msg = String((error && error.message) || error || 'Unknown error')
      const detail = [(error && error.stack) ? String(error.stack) : '', info ? String(info) : ''].filter(Boolean).join('\n')
      return h('div', { className: 'cxp' },
        h('div', { className: 'cxpShell' },
          h('div', { className: 'cxpFallback', role: 'alert' },
            h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
              h('b', { style: { fontSize: 15, color: 'var(--cxp-err)' } }, t('crashTitle')),
              h('span', { className: 'cxpMiniTag' }, '@local/dsh-cross-profile')),
            h('p', { style: { margin: 0, fontSize: 12.5, color: 'var(--cxp-ink-s)' } }, t('crashHint')),
            h('pre', { className: 'cxpCode', style: { margin: 0 } }, msg + (detail ? '\n\n' + detail : '')),
            h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
              h('button', { type: 'button', className: 'cxpBtn pri', onClick: onRetry || (() => {}) }, t('retry')),
              h('button', {
                type: 'button', className: 'cxpBtn',
                onClick: onCopy || (() => copyText(formatDiagnostics({ error, info }))),
              }, t('copyDiagnostics'))))))
    }

    const ErrorBoundary = typeof React.Component === 'function'
      ? class ErrorBoundary extends React.Component {
          constructor(props) {
            super(props)
            this.state = { error: null, info: '' }
          }
          static getDerivedStateFromError(error) {
            return { error }
          }
          componentDidCatch(error, info) {
            const stack = (info && info.componentStack) || ''
            this.setState({ info: stack })
            reportClientLog({
              level: 'error',
              logAction: 'render',
              target: 'client',
              ok: false,
              summary: String((error && error.message) || error || 'Render error'),
              detail: [(error && error.stack) || String(error || ''), stack].filter(Boolean).join('\n'),
            })
          }
          render() {
            if (this.state && this.state.error) {
              return h(ErrorFallback, {
                error: this.state.error,
                info: this.state.info,
                onRetry: () => this.setState({ error: null, info: '' }),
              })
            }
            return this.props ? (this.props.children || null) : null
          }
        }
      : function ErrorBoundary(props) {
          return props ? (props.children || null) : null
        }

    const CAP_LABELS = {
      'fs:read': '读取本机文件与目录',
      'fs:write': '写入或修改本机文件',
      'subprocess': '运行本机命令或子进程',
      'network:egress': '访问外部网络接口',
      'network:ingress': '提供本机 HTTP 服务端口',
      'clipboard': '读写系统剪贴板',
      'llm': '调用已配置的大模型',
    }

    function sanitizeHtmlToMarkdown(raw) {
      const src = String(raw || '')
      if (!/<[a-z!/]/i.test(src)) return src
      // 优先使用浏览器原生 DOMParser 干净解析任意嵌套 HTML，绝不残留裸标签
      if (typeof DOMParser !== 'undefined') {
        try {
          const doc = new DOMParser().parseFromString(src, 'text/html')
          const walk = (node) => {
            if (!node) return ''
            if (node.nodeType === 3) return node.nodeValue || ''
            if (node.nodeType !== 1) return ''
            const tag = node.tagName.toLowerCase()
            if (tag === 'script' || tag === 'style') return ''
            if (tag === 'br') return '\n'
            if (tag === 'img') {
              const s = node.getAttribute('src') || ''
              if (!s || /(?:shields\.io|star-history|\/badge\b|\/api\/badge)/i.test(s)) return ''
              if (s.startsWith('/api/')) return `\n![${node.getAttribute('alt') || ''}](${s})\n`
              return ''
            }
            const inner = [...node.childNodes].map(walk).join('')
            if (tag === 'h1') return ''
            if (tag === 'h2') return `\n## ${inner.trim()}\n`
            if (tag === 'h3' || tag === 'h4') return `\n### ${inner.trim()}\n`
            if (tag === 'strong' || tag === 'b') return inner.trim() ? `**${inner.trim()}**` : ''
            if (tag === 'code') return inner.trim() ? `\`${inner.trim()}\`` : ''
            if (tag === 'pre') return `\n\`\`\`\n${inner.trim()}\n\`\`\`\n`
            if (tag === 'li') return `- ${inner.trim()}\n`
            if (tag === 'a') {
              const href = node.getAttribute('href') || ''
              const txt = inner.replace(/\s+/g, ' ').trim()
              if (!txt) return ''
              return /^https?:\/\//i.test(href) ? `[${txt}](${href})` : txt
            }
            if (tag === 'p' || tag === 'div' || tag === 'center' || tag === 'section') {
              if (node.querySelectorAll('a').length >= 2 && inner.includes('·') && !/[。！？]/.test(inner)) return ''
              const plain = inner.replace(/\[[^\]]+\]\([^)]+\)/g, (m) => m.slice(1, m.indexOf(']'))).replace(/[·|\s]+/g, ' ').trim()
              if (!plain || /^(?:(?:English|简体中文|中文|文档索引|更新日志|问题反馈|安装|工作原理|Changelog|Issues|Docs)\s*)+$/i.test(plain)) return ''
              return `\n${inner.trim()}\n`
            }
            return inner
          }
          return walk(doc.body).replace(/\n{3,}/g, '\n\n').trim()
        } catch { /* fallback below */ }
      }
      // Node 兜底：彻底剥离 HTML 标签
      return src.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '').replace(/\n{3,}/g, '\n\n').trim()
    }

    function renderInline(text, keyPrefix) {
      const parts = []
      const re = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g
      let last = 0
      let m
      let idx = 0
      while ((m = re.exec(text)) !== null) {
        if (m.index > last) parts.push(text.slice(last, m.index))
        const tok = m[0]
        if (tok.startsWith('`')) {
          parts.push(h('code', { key: keyPrefix + '-c' + idx++ }, tok.slice(1, -1)))
        } else if (tok.startsWith('**')) {
          parts.push(h('strong', { key: keyPrefix + '-b' + idx++, style: { color: 'var(--cxp-ink)', fontWeight: 600 } }, tok.slice(2, -2)))
        } else {
          const lm = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(tok)
          if (lm && /^https?:\/\//i.test(lm[2])) {
            parts.push(h('a', { key: keyPrefix + '-a' + idx++, href: lm[2], target: '_blank', rel: 'noopener noreferrer' }, lm[1]))
          } else if (lm) parts.push(lm[1])
          else parts.push(tok)
        }
        last = re.lastIndex
      }
      if (last < text.length) parts.push(text.slice(last))
      return parts
    }

    function renderMarkdown(raw, skipImages) {
      const cleaned = sanitizeHtmlToMarkdown(raw)
      const lines = cleaned.replace(/\r\n/g, '\n').split('\n')
      const nodes = []
      let i = 0
      let k = 0
      while (i < lines.length) {
        const line = lines[i]
        const trimmed = line.trim()
        if (!trimmed) { i++; continue }
        if (trimmed.startsWith('```')) {
          const buf = []
          i++
          while (i < lines.length && !lines[i].trim().startsWith('```')) { buf.push(lines[i]); i++ }
          i++
          nodes.push(h('pre', { key: 'md-' + k++, className: 'cxpCode' }, buf.join('\n')))
          continue
        }
        // Markdown 表格
        if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|[\s:|-]+\|?$/.test(lines[i + 1].trim())) {
          const splitRow = (r) => r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
          const headers = splitRow(trimmed)
          i += 2
          const rows = []
          while (i < lines.length && lines[i].trim().startsWith('|')) {
            rows.push(splitRow(lines[i]))
            i++
          }
          nodes.push(h('table', { key: 'md-' + k++ },
            h('thead', null, h('tr', null, headers.map((hd, hi) => h('th', { key: hi }, renderInline(hd, 'th' + k + '-' + hi))))),
            h('tbody', null, rows.map((row, ri) => h('tr', { key: ri },
              headers.map((_, ci) => h('td', { key: ci }, renderInline(row[ci] || '', 'td' + k + '-' + ri + '-' + ci))))))))
          continue
        }
        const imgM = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(trimmed)
        if (imgM) {
          if (!skipImages) nodes.push(h('img', { key: 'md-' + k++, className: 'cxpMdImg', src: imgM[2], alt: imgM[1] || '' }))
          i++
          continue
        }
        const hM = /^(#{1,4})\s+(.+)$/.exec(trimmed)
        if (hM) {
          const tag = hM[1].length <= 2 ? 'h3' : 'h5'
          nodes.push(h(tag, { key: 'md-' + k++ }, renderInline(hM[2], 'h' + k)))
          i++
          continue
        }
        if (trimmed.startsWith('>')) {
          const qLines = []
          while (i < lines.length && lines[i].trim().startsWith('>')) {
            qLines.push(lines[i].trim().replace(/^>\s?/, ''))
            i++
          }
          nodes.push(h('blockquote', { key: 'md-' + k++ }, renderInline(qLines.join(' '), 'q' + k)))
          continue
        }
        if (/^[-*]\s+/.test(trimmed)) {
          const items = []
          while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
            items.push(h('li', { key: 'li-' + items.length }, renderInline(lines[i].trim().replace(/^[-*]\s+/, ''), 'l' + k + '-' + items.length)))
            i++
          }
          nodes.push(h('ul', { key: 'md-' + k++ }, items))
          continue
        }
        if (/^\d+\.\s+/.test(trimmed)) {
          const items = []
          while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
            items.push(h('li', { key: 'oi-' + items.length }, renderInline(lines[i].trim().replace(/^\d+\.\s+/, ''), 'o' + k + '-' + items.length)))
            i++
          }
          nodes.push(h('ol', { key: 'md-' + k++ }, items))
          continue
        }
        const pLines = []
        while (i < lines.length) {
          const t2 = lines[i].trim()
          if (!t2 || t2.startsWith('```') || t2.startsWith('|') || /^(#{1,4}\s+|>\s?|[-*]\s+|\d+\.\s+|!\[[^\]]*\]\()/.test(t2)) break
          pLines.push(t2)
          i++
        }
        nodes.push(h('p', { key: 'md-' + k++ }, renderInline(pLines.join(' '), 'p' + k)))
      }
      return h('div', { className: 'cxpMd' }, nodes)
    }

    /* ------------------------------ 主应用 ------------------------------ */

    function App() {
      const [state, setState] = useState(() => {
        try {
          const raw = typeof sessionStorage !== 'undefined' && sessionStorage.getItem(CACHE_KEY)
          if (raw) {
            const parsed = JSON.parse(raw)
            if (parsed && Array.isArray(parsed.profiles)) return { status: 'ready', data: parsed, error: '' }
          }
        } catch { /* ignore cache miss */ }
        return { status: 'loading', data: null, error: '' }
      })
      const [theme, setTheme] = useState(() => {
        try {
          const saved = typeof localStorage !== 'undefined' && localStorage.getItem(THEME_KEY)
          return saved === 'light' ? 'light' : 'dark'
        } catch { return 'dark' }
      })
      const [tab, setTab] = useState('matrix')
      const [filter, setFilter] = useState('')
      const [scope, setScope] = useState('all') // all | fav
      const [focusedProfiles, setFocusedProfiles] = useState([])
      const [showOfficial, setShowOfficial] = useState(false)
      const [showHidden, setShowHidden] = useState(false)
      const [topMenuOpen, setTopMenuOpen] = useState(false)
      const [openMenu, setOpenMenu] = useState(null) // { pkg, secId, style }
      const [collapsed, setCollapsed] = useState({})
      const [selectedPkgs, setSelectedPkgs] = useState(() => new Set())
      const [dragPkg, setDragPkg] = useState('')
      const [dropGroup, setDropGroup] = useState(null)
      const [activeProfile, setActiveProfile] = useState('')
      const [drawer, setDrawer] = useState(null) // { kind:'detail'|'ai', ... }
      const [modal, setModal] = useState(null)
      const [toast, setToast] = useState('')
      const [toastKind, setToastKind] = useState('ok')
      const [runningTask, setRunningTask] = useState(null)
      const [elapsedSec, setElapsedSec] = useState(0)
      const [pendingCells, setPendingCells] = useState(() => new Set())
      const [unreadError, setUnreadError] = useState(false)
      const [selDiffOnly, setSelDiffOnly] = useState(false)
      const [showAllOnIn3A, setShowAllOnIn3A] = useState(true)
      const [colSelectMode, setColSelectMode] = useState(false)
      const toastTimer = useRef(null)
      const searchInputRef = useRef(null)
      const drawerRef = useRef(null)
      drawerRef.current = drawer
      const cancelTaskRef = useRef(false)
      // 批量排队：runningTask 只能跑一条，其他 install/uninstall 任务排进 taskQueueRef 依次执行
      const runningTaskRef = useRef(runningTask)
      runningTaskRef.current = runningTask
      const taskQueueRef = useRef([])
      const drainTaskQueueRef = useRef(null)
      const busy = Boolean(runningTask)

      useEffect(() => {
        if (!runningTask) {
          setElapsedSec(0)
          return
        }
        setElapsedSec(Math.max(0, Math.floor((Date.now() - runningTask.startedAt) / 1000)))
        const id = setInterval(() => {
          setElapsedSec(Math.max(0, Math.floor((Date.now() - runningTask.startedAt) / 1000)))
        }, 1000)
        return () => clearInterval(id)
      }, [runningTask && runningTask.startedAt])

      const showToast = useCallback((msg, kind) => {
        const isErr = kind === 'err'
        setToast(msg)
        setToastKind(isErr ? 'err' : 'ok')
        if (isErr && !(drawerRef.current && drawerRef.current.kind === 'logs')) {
          setUnreadError(true)
        }
        if (toastTimer.current) clearTimeout(toastTimer.current)
        toastTimer.current = setTimeout(() => setToast(''), isErr ? 5000 : 2600)
      }, [])

      const load = useCallback((forceRefresh) => {
        setState((s) => ({ status: 'loading', data: s.data, error: '' }))
        fetch(ROUTE + 'state' + (forceRefresh ? '?refresh=1' : ''))
          .then((r) => r.json())
          .then((data) => {
            if (data && data.error) {
              setUnreadError(true)
              setState({ status: 'error', data: null, error: String(data.error) })
            } else {
              try { if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(CACHE_KEY, JSON.stringify(data)) } catch { /* quota */ }
              setState({ status: 'ready', data, error: '' })
            }
          })
          .catch((e) => {
            const msg = String((e && e.message) || e)
            setUnreadError(true)
            reportClientLog({ level: 'error', logAction: 'client', target: 'state', ok: false, summary: '加载状态失败: ' + msg, detail: (e && e.stack) || msg })
            setState((s) => s.data ? { status: 'ready', data: s.data, error: '' } : { status: 'error', data: null, error: msg })
          })
      }, [])

      useEffect(() => { load() }, [load])

      useEffect(() => {
        if (typeof document === 'undefined' || !document.addEventListener) return
        const onKey = (e) => {
          if (e.key === 'Escape') {
            if (openMenu || topMenuOpen) { setOpenMenu(null); setTopMenuOpen(false); return }
            if (modal) { setModal(null); return }
            if (drawer) { setDrawer(null); return }
            if (filter) { setFilter(''); return }
            if (selectedPkgs.size > 0) { setSelectedPkgs(new Set()); return }
            if (focusedProfiles.length > 0 || colSelectMode) { setFocusedProfiles([]); setSelDiffOnly(false); setColSelectMode(false) }
            return
          }
          if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            const tag = e.target && e.target.tagName
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || modal || drawer) return
            e.preventDefault()
            if (searchInputRef.current && typeof searchInputRef.current.focus === 'function') searchInputRef.current.focus()
          }
        }
        const onDocClick = () => { setOpenMenu(null); setTopMenuOpen(false) }
        const onWinResize = () => { setOpenMenu(null) }
        document.addEventListener('keydown', onKey)
        document.addEventListener('click', onDocClick)
        if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('resize', onWinResize)
        return () => {
          document.removeEventListener('keydown', onKey)
          document.removeEventListener('click', onDocClick)
          if (typeof window !== 'undefined' && window.removeEventListener) window.removeEventListener('resize', onWinResize)
        }
      }, [openMenu, topMenuOpen, modal, drawer, filter, selectedPkgs, focusedProfiles, colSelectMode])

      const data = state.data || {}
      const profiles = data.profiles || []
      const metaMap = data.meta || {}
      const notes = data.notes || {}
      const savedGroups = data.groups || []
      const hiddenSet = useMemo(() => new Set(data.hidden || []), [data.hidden])
      const favSet = useMemo(() => new Set(data.favorites || []), [data.favorites])
      const profileLabels = data.profileLabels || {}
      const runningProfile = data.runningProfile || ''
      const baseline = data.baseline || {}

      useEffect(() => {
        if (!activeProfile && profiles.length) {
          setActiveProfile(runningProfile && profiles.some((p) => p.name === runningProfile) ? runningProfile : profiles[0].name)
        }
      }, [profiles, activeProfile, runningProfile])

      // 收集所有包名（含官方基线当 showOfficial=true）
      const allPackages = useMemo(() => {
        const set = new Set()
        for (const p of profiles) {
          for (const k of Object.keys(p.deps || {})) set.add(k)
          for (const b of p.bundles || []) set.add(b)
        }
        if (showOfficial) {
          for (const b of Object.keys(baseline)) set.add(b)
        }
        return [...set].sort((a, b) => a.localeCompare(b))
      }, [profiles, baseline, showOfficial])

      const basePackages = useMemo(() => allPackages.filter((pkg) => {
        if (!showOfficial && isBuiltin(pkg)) return false
        if (!showHidden && hiddenSet.has(pkg)) return false
        return true
      }), [allPackages, showOfficial, showHidden, hiddenSet])

      // 构建分组映射：仅按用户自定义分组划分，其余（含新装插件）统一归入「未分组」
      const sections = useMemo(() => {
        const q = filter.trim().toLowerCase()
        const focusSet = new Set(focusedProfiles)
        const filterCols = tab === 'matrix' ? focusedProfiles : []
        const selProfiles = filterCols.length >= 2 ? profiles.filter((p) => focusSet.has(p.name)) : []
        const visible = basePackages.filter((pkg) => {
          const m = metaMap[pkg] || {}
          const noteText = typeof notes[pkg] === 'string' ? notes[pkg] : ''
          if (q && !pkg.toLowerCase().includes(q) && !(m.description || '').toLowerCase().includes(q) && !noteText.toLowerCase().includes(q)) return false
          if (scope === 'fav' && !favSet.has(pkg)) return false
          if (scope === 'note' && !noteText.trim()) return false
          if (filterCols.length > 0 && !filterCols.some((n) => {
            const pr = profiles.find((p) => p.name === n)
            return pr ? stateOf(pr, pkg) !== 'none' : false
          })) return false
          if (selProfiles.length >= 2 && selDiffOnly && !hasDiffAcross(selProfiles, pkg)) return false
          return true
        })

        const assigned = new Map()
        for (const g of savedGroups) {
          for (const p of g.packages || []) {
            if (!assigned.has(p)) assigned.set(p, g.name)
          }
        }

        const bucket = new Map()
        for (const g of savedGroups) bucket.set(g.name, [])

        for (const pkg of visible) {
          const gName = assigned.get(pkg)
          if (gName) {
            if (!bucket.has(gName)) bucket.set(gName, [])
            bucket.get(gName).push(pkg)
          } else {
            if (!bucket.has('')) bucket.set('', [])
            bucket.get('').push(pkg)
          }
        }

        const out = []
        const unfiltered = q === '' && scope === 'all' && filterCols.length === 0
        for (const g of savedGroups) {
          const items = bucket.get(g.name) || []
          if (unfiltered ? true : items.length > 0) {
            out.push({ id: g.name, name: g.name, items })
          }
        }
        const ungrouped = bucket.get('') || []
        if (ungrouped.length > 0 || unfiltered) {
          out.push({ id: '', name: t('ungrouped'), items: ungrouped })
        }
        return out
      }, [basePackages, tab, filter, scope, focusedProfiles, selDiffOnly, savedGroups, metaMap, notes, favSet, profiles])

      const patchState = useCallback((nextData) => {
        if (nextData) setState({ status: 'ready', data: nextData, error: '' })
      }, [])

      const patchProfileInState = useCallback((updatedProfile) => {
        if (!updatedProfile || !updatedProfile.name) return
        setState((s) => {
          if (!s.data || !Array.isArray(s.data.profiles)) return s
          return {
            ...s,
            data: {
              ...s.data,
              profiles: s.data.profiles.map((p) => (p.name === updatedProfile.name ? updatedProfile : p)),
            },
          }
        })
      }, [])

      const doToggleMount = useCallback(async (profileName, pkg, mounted) => {
        if (runningTask && runningTask.busyProfiles && runningTask.busyProfiles.has(profileName)) {
          showToast(profileName + ' 正在执行安装/卸载，请稍候', 'err')
          return
        }
        const cellKey = profileName + '/' + pkg
        if ([...pendingCells].some((k) => k.startsWith(profileName + '/'))) return
        setPendingCells((prev) => {
          const next = new Set(prev)
          next.add(cellKey)
          return next
        })
        try {
          const res = await apiPost('mount', { profile: profileName, pkg, mounted })
          if (res && res.profile) patchProfileInState(res.profile)
          else load()
          showToast(profileName + (mounted ? '：已启用 ' : '：已停用 ') + pkg + (profileName === runningProfile ? '（重启生效）' : ''))
        } catch (e) {
          showToast(String(e.message || e), 'err')
        } finally {
          setPendingCells((prev) => {
            const next = new Set(prev)
            next.delete(cellKey)
            return next
          })
        }
      }, [load, patchProfileInState, pendingCells, runningProfile, runningTask, showToast])

      const runFillStep = useCallback(async (pkg, profileName) => {
        let spec
        for (const pr of profiles) {
          if (pr.deps && typeof pr.deps[pkg] === 'string' && pr.deps[pkg]) { spec = pr.deps[pkg]; break }
        }
        return apiPost('fill', { pkg, profiles: [profileName], ...(spec ? { version: spec } : {}) })
      }, [profiles])

      const doFillOne = useCallback(async (pkg, targetProfiles) => {
        const targets = [...targetProfiles]
        if (!targets.length) return
        if (runningTaskRef.current) {
          taskQueueRef.current.push({ kind: 'fill', pkg, targets })
          setRunningTask((cur) => (cur ? { ...cur, queued: taskQueueRef.current.length } : cur))
          showToast('已加入队列：' + pkg + '（排队 ' + taskQueueRef.current.length + ' 个）')
          return
        }
        cancelTaskRef.current = false
        const task = {
          action: 'fill',
          label: '正在装入 ' + pkg,
          sub: targets[0],
          step: 1,
          total: targets.length,
          queued: 0,
          targets: new Set(targets.map((p) => p + '/' + pkg)),
          busyProfiles: new Set(targets),
          cancellable: targets.length > 1,
          stopping: false,
          startedAt: Date.now(),
        }
        runningTaskRef.current = task
        setRunningTask(task)
        const fails = []
        let doneCount = 0
        let stopped = false
        try {
          for (let i = 0; i < targets.length; i++) {
            if (cancelTaskRef.current) { stopped = true; break }
            const profileName = targets[i]
            setRunningTask((cur) => (cur ? { ...cur, step: i + 1, sub: cur.stopping ? cur.sub : profileName } : cur))
            try {
              const res = await runFillStep(pkg, profileName)
              if (res.state) patchState(res.state)
              if (res.ok === false) {
                const msg = (res.results || []).filter((r) => !r.ok).map((r) => r.message).join(' · ') || t('failed')
                fails.push(profileName + ': ' + msg)
              } else {
                doneCount += 1
              }
            } catch (e) {
              fails.push(profileName + ': ' + String(e.message || e))
            }
          }
          if (!targets.length) load()
          if (stopped) {
            const skipCount = targets.length - doneCount - fails.length
            reportClientLog({ level: 'warn', logAction: 'fill', target: pkg, ok: true, summary: '用户中止剩余装入（完成 ' + doneCount + '，跳过 ' + skipCount + '）' })
            showToast('已停止后续装入：完成 ' + doneCount + ' 个' + (fails.length ? '，失败 ' + fails.length + ' 个' : ''), fails.length ? 'err' : 'ok')
          } else if (fails.length) {
            showToast(fails.join(' · '), 'err')
          } else {
            showToast('已装入 ' + pkg)
          }
        } finally {
          cancelTaskRef.current = false
          runningTaskRef.current = null
          setRunningTask(null)
          if (drainTaskQueueRef.current) drainTaskQueueRef.current()
        }
      }, [load, patchState, runFillStep, showToast])

      const doUninstall = useCallback(async (pkg, targetProfiles) => {
        const targets = [...targetProfiles]
        if (!targets.length) return
        if (runningTaskRef.current) {
          taskQueueRef.current.push({ kind: 'uninstall', pkg, targets })
          setRunningTask((cur) => (cur ? { ...cur, queued: taskQueueRef.current.length } : cur))
          showToast('已加入队列：卸载 ' + pkg + '（排队 ' + taskQueueRef.current.length + ' 个）')
          return
        }
        cancelTaskRef.current = false
        const task = {
          action: 'uninstall',
          label: '正在卸载 ' + pkg,
          sub: targets[0],
          step: 1,
          total: targets.length,
          queued: 0,
          targets: new Set(targets.map((p) => p + '/' + pkg)),
          busyProfiles: new Set(targets),
          cancellable: targets.length > 1,
          stopping: false,
          startedAt: Date.now(),
        }
        runningTaskRef.current = task
        setRunningTask(task)
        const fails = []
        let doneCount = 0
        let stopped = false
        try {
          for (let i = 0; i < targets.length; i++) {
            if (cancelTaskRef.current) { stopped = true; break }
            const profileName = targets[i]
            setRunningTask((cur) => (cur ? { ...cur, step: i + 1, sub: cur.stopping ? cur.sub : profileName } : cur))
            try {
              const res = await apiPost('uninstall', { pkg, profiles: [profileName] })
              if (res.state) patchState(res.state)
              if (res.ok === false) {
                const msg = (res.results || []).filter((r) => !r.ok).map((r) => r.message).join(' · ') || t('failed')
                fails.push(profileName + ': ' + msg)
              } else {
                doneCount += 1
              }
            } catch (e) {
              fails.push(profileName + ': ' + String(e.message || e))
            }
          }
          if (stopped) {
            const skipCount = targets.length - doneCount - fails.length
            reportClientLog({ level: 'warn', logAction: 'uninstall', target: pkg, ok: true, summary: '用户中止剩余卸载（完成 ' + doneCount + '，跳过 ' + skipCount + '）' })
            showToast('已停止后续卸载：完成 ' + doneCount + ' 个' + (fails.length ? '，失败 ' + fails.length + ' 个' : ''), fails.length ? 'err' : 'ok')
          } else if (fails.length) {
            showToast(fails.join(' · '), 'err')
          } else {
            showToast('已彻底卸载 ' + pkg)
          }
        } finally {
          cancelTaskRef.current = false
          runningTaskRef.current = null
          setRunningTask(null)
          if (drainTaskQueueRef.current) drainTaskQueueRef.current()
        }
      }, [patchState, showToast])

      // 当前任务结束后从队列取出下一条；队列里是整包的多 Profile 任务，逐条串行执行
      drainTaskQueueRef.current = () => {
        const next = taskQueueRef.current.shift()
        if (!next) return
        if (next.kind === 'fill') doFillOne(next.pkg, next.targets)
        else doUninstall(next.pkg, next.targets)
      }

      const doCleanupUnused = useCallback(async (profileName, pkgs) => {
        if (runningTask) {
          showToast(t('taskBusy'), 'err')
          return
        }
        const list = [...pkgs]
        if (!list.length) return
        cancelTaskRef.current = false
        setRunningTask({
          action: 'cleanup',
          label: '正在清理 ' + profileName + ' 闲置插件',
          sub: list[0],
          step: 1,
          total: list.length,
          targets: new Set(list.map((pkg) => profileName + '/' + pkg)),
          busyProfiles: new Set([profileName]),
          cancellable: list.length > 1,
          stopping: false,
          startedAt: Date.now(),
        })
        const fails = []
        let doneCount = 0
        let stopped = false
        try {
          for (let i = 0; i < list.length; i++) {
            if (cancelTaskRef.current) { stopped = true; break }
            const pkg = list[i]
            setRunningTask((cur) => (cur ? { ...cur, step: i + 1, sub: cur.stopping ? cur.sub : pkg } : cur))
            try {
              const res = await apiPost('uninstall', { pkg, profiles: [profileName] })
              if (res.state) patchState(res.state)
              if (res.ok === false) {
                const msg = (res.results || []).filter((r) => !r.ok).map((r) => r.message).join(' · ') || t('failed')
                fails.push(pkg + ': ' + msg)
              } else {
                doneCount += 1
              }
            } catch (e) {
              fails.push(pkg + ': ' + String(e.message || e))
            }
          }
          if (stopped) {
            const skipCount = list.length - doneCount - fails.length
            reportClientLog({ level: 'warn', logAction: 'uninstall', target: profileName, ok: true, summary: '用户中止清理闲置插件（完成 ' + doneCount + '，跳过 ' + skipCount + '）' })
            showToast('已停止后续清理：完成 ' + doneCount + ' 个' + (fails.length ? '，失败 ' + fails.length + ' 个' : ''), fails.length ? 'err' : 'ok')
          } else if (fails.length) {
            showToast(fails.join(' · '), 'err')
          } else {
            showToast('已清理 ' + doneCount + ' 个闲置插件')
          }
        } finally {
          cancelTaskRef.current = false
          runningTaskRef.current = null
          setRunningTask(null)
          if (drainTaskQueueRef.current) drainTaskQueueRef.current()
        }
      }, [patchState, runningTask, showToast])

      const exportProfileSnapshot = useCallback(async (pr) => {
        const payload = JSON.stringify({
          format: 'dsh-cross-profile-snapshot',
          version: 1,
          name: pr.name,
          label: profileLabels[pr.name] || '',
          bundles: pr.bundles || [],
          dependencies: pr.deps || {},
        }, null, 2)
        const ok = await copyText(payload)
        if (ok) showToast('已复制 ' + pr.name + ' 搭配快照 JSON')
        else setModal({ kind: 'exportSnapshot', name: pr.name, text: payload })
      }, [profileLabels, showToast])

      const doToggleFav = useCallback(async (pkg) => {
        const next = !favSet.has(pkg)
        try {
          const res = await apiPost('favorite', { pkg, favorite: next })
          setState((s) => s.data ? { ...s, data: { ...s.data, favorites: res.favorites } } : s)
          showToast(next ? '已标为好用：' + pkg : '已取消标记')
        } catch (e) {
          showToast(String(e.message || e), 'err')
        }
      }, [favSet, showToast])

      const doBatchFav = useCallback(async (pkgs, favorite) => {
        const list = (pkgs || []).filter((p) => favSet.has(p) !== favorite)
        if (!list.length) return
        try {
          let lastRes = null
          for (const pkg of list) {
            lastRes = await apiPost('favorite', { pkg, favorite })
          }
          if (lastRes && Array.isArray(lastRes.favorites)) {
            setState((s) => s.data ? { ...s, data: { ...s.data, favorites: lastRes.favorites } } : s)
          }
          showToast(favorite ? '已批量标为好用（' + list.length + ' 项）' : '已取消好用标记（' + list.length + ' 项）')
        } catch (e) {
          showToast(String(e.message || e), 'err')
        }
      }, [favSet, showToast])

      const doToggleHide = useCallback(async (pkg) => {
        const next = !hiddenSet.has(pkg)
        try {
          const res = await apiPost('hide', { pkg, hidden: next })
          setState((s) => s.data ? { ...s, data: { ...s.data, hidden: res.hidden } } : s)
          showToast(next ? '已屏蔽 ' + pkg : '已恢复显示 ' + pkg)
        } catch (e) {
          showToast(String(e.message || e), 'err')
        }
      }, [hiddenSet, showToast])

      const persistGroupMove = useCallback(async (pkgs, targetGroupName) => {
        const moveSet = new Set(pkgs)
        const nextGroups = savedGroups.map((g) => ({
          name: g.name,
          packages: (g.packages || []).filter((p) => !moveSet.has(p)),
        }))
        if (targetGroupName) {
          let target = nextGroups.find((g) => g.name === targetGroupName)
          if (!target) {
            target = { name: targetGroupName, packages: [] }
            nextGroups.push(target)
          }
          for (const p of pkgs) {
            if (!target.packages.includes(p)) target.packages.push(p)
          }
        }
        try {
          const res = await apiPost('groups', { groups: nextGroups })
          setState((s) => s.data ? { ...s, data: { ...s.data, groups: res.groups } } : s)
          showToast(targetGroupName ? '已移入「' + targetGroupName + '」' : '已移至未分组')
        } catch (e) {
          showToast(String(e.message || e), 'err')
        }
      }, [savedGroups, showToast])

      const openDetailDrawer = useCallback(async (pkg) => {
        setOpenMenu(null)
        setDrawer({ kind: 'detail', pkg, loading: true, detail: null, noteDraft: notes[pkg] || '' })
        try {
          const detail = await apiPost('detail', { pkg })
          setDrawer((cur) => (cur && cur.kind === 'detail' && cur.pkg === pkg ? { ...cur, loading: false, detail } : cur))
        } catch (e) {
          setUnreadError(true)
          setDrawer((cur) => (cur && cur.kind === 'detail' && cur.pkg === pkg ? { ...cur, loading: false, error: String(e.message || e) } : cur))
        }
      }, [notes])

      const saveNote = useCallback(async (pkg, rawText) => {
        const text = String(rawText || '').trim()
        if (text.length > 1000) {
          showToast('备注最多 1000 字', 'err')
          return false
        }
        try {
          const res = await apiPost('note', { pkg, text })
          setState((s) => s.data ? { ...s, data: { ...s.data, notes: res.notes } } : s)
          setDrawer((cur) => (cur && cur.kind === 'detail' && cur.pkg === pkg ? { ...cur, noteDraft: text } : cur))
          showToast(text ? t('noteSaved') : t('noteCleared'))
          return true
        } catch (e) {
          showToast(String(e.message || e), 'err')
          return false
        }
      }, [showToast])

      const runAiCompare = useCallback(async (pkgs, focus) => {
        if (!pkgs.length) return
        setDrawer({ kind: 'ai', pkgs: [...pkgs], focus: focus || 'balance', loading: true, result: null })
        try {
          const result = await apiPost('ai-compare', { pkgs, focus: focus || 'balance' })
          if (result && result.ok === false) setUnreadError(true)
          setDrawer((cur) => (cur && cur.kind === 'ai' ? { ...cur, loading: false, result } : cur))
        } catch (e) {
          setUnreadError(true)
          setDrawer((cur) => (cur && cur.kind === 'ai' ? { ...cur, loading: false, result: { ok: false, error: String(e.message || e) } } : cur))
        }
      }, [])

      const openAiGroupModal = useCallback(() => {
        setTopMenuOpen(false)
        setOpenMenu(null)
        setModal({
          kind: 'aiGroup',
          mode: 'ungrouped',
          hint: '',
          loading: false,
          error: '',
          model: '',
          analyzedCount: 0,
          appliedMode: 'ungrouped',
          targetPkgs: [],
          preview: null,
        })
      }, [])

      const runAiGroupRequest = useCallback(async (mode, hint) => {
        const targetPkgs = [...basePackages]
        if (targetPkgs.length === 0) {
          setModal((m) => (m && m.kind === 'aiGroup' ? { ...m, error: '当前没有可分组的插件。' } : m))
          return
        }
        if (mode === 'ungrouped') {
          const occupied = new Set()
          for (const g of savedGroups) for (const p of g.packages || []) occupied.add(p)
          if (targetPkgs.every((p) => occupied.has(p))) {
            setModal((m) => (m && m.kind === 'aiGroup'
              ? { ...m, loading: false, error: '当前已无未分组插件，可切换为「全量重新分组」。' }
              : m))
            return
          }
        }
        setModal((m) => (m && m.kind === 'aiGroup' ? { ...m, loading: true, error: '' } : m))
        try {
          const res = await apiPost('ai-group', { mode, hint, pkgs: targetPkgs })
          if (!res || !res.ok) {
            if (res && !res.unavailable && !res.empty) setUnreadError(true)
            setModal((m) => (m && m.kind === 'aiGroup'
              ? { ...m, loading: false, error: (res && res.error) || '智能分组生成失败' }
              : m))
            return
          }
          setModal((m) => (m && m.kind === 'aiGroup'
            ? {
                ...m,
                loading: false,
                error: '',
                model: res.model || '',
                analyzedCount: res.analyzedCount || targetPkgs.length,
                appliedMode: res.mode || mode,
                targetPkgs,
                preview: Array.isArray(res.aiGroups) ? res.aiGroups : [],
              }
            : m))
        } catch (e) {
          setUnreadError(true)
          setModal((m) => (m && m.kind === 'aiGroup'
            ? { ...m, loading: false, error: String((e && e.message) || e) }
            : m))
        }
      }, [basePackages, savedGroups])

      const openLogsDrawer = useCallback(async (errorsOnly) => {
        const only = Boolean(errorsOnly)
        setTopMenuOpen(false)
        setUnreadError(false)
        setDrawer({ kind: 'logs', loading: true, errorsOnly: only, logs: [], total: 0, errorCount: 0, env: null, expanded: {}, error: '' })
        try {
          const res = await fetch(ROUTE + 'logs' + (only ? '?errorsOnly=1' : ''))
          const text = await res.text()
          let data = null
          try { data = text ? JSON.parse(text) : null } catch { data = null }
          if (res.status === 404 || (!res.ok && !data)) {
            throw new Error('后端日志接口未就绪（HTTP ' + res.status + '，若刚更新插件请重启 DSH 生效）')
          }
          if (!res.ok || !data || data.error) throw new Error((data && data.error) || 'HTTP ' + res.status)
          setDrawer((cur) => (cur && cur.kind === 'logs'
            ? {
                ...cur,
                loading: false,
                errorsOnly: only,
                logs: Array.isArray(data.logs) ? data.logs : [],
                total: Number(data.total || 0),
                errorCount: Number(data.errorCount || 0),
                env: data.env || null,
              }
            : cur))
        } catch (e) {
          const msg = String((e && e.message) || e)
          const fallbackLogs = only ? clientLogs.filter((l) => !l.ok || l.level === 'error') : [...clientLogs]
          setDrawer((cur) => (cur && cur.kind === 'logs'
            ? {
                ...cur,
                loading: false,
                error: msg,
                logs: fallbackLogs,
                total: clientLogs.length,
                errorCount: clientLogs.filter((l) => !l.ok || l.level === 'error').length,
              }
            : cur))
        }
      }, [])

      const handleCellClick = useCallback((pkg, pr) => {
        const st = stateOf(pr, pkg)
        if (st === 'on') doToggleMount(pr.name, pkg, false)
        else if (st === 'off') doToggleMount(pr.name, pkg, true)
        else {
          setModal({
            title: '装入并启用 ' + pkg,
            desc: '目标 Profile：' + pr.name + (profileLabels[pr.name] ? '（' + profileLabels[pr.name] + '）' : '') + '。将执行 dsh plugin add 并启用。',
            actionLabel: '确认装入',
            onConfirm: async () => { setModal(null); await doFillOne(pkg, [pr.name]) },
          })
        }
      }, [doFillOne, doToggleMount, profileLabels])

      const openSyncModal = useCallback((pkgs) => {
        setOpenMenu(null)
        setModal({
          kind: 'sync',
          pkgs,
          targets: new Set(profiles.map((p) => p.name)),
        })
      }, [profiles])

      const executeSync = useCallback(async (pkgs, targetList) => {
        if (runningTask) {
          showToast(t('taskBusy'), 'err')
          return
        }
        const steps = []
        for (const pkg of pkgs) {
          for (const pName of targetList) {
            const pr = profiles.find((x) => x.name === pName)
            if (!pr) continue
            const st = stateOf(pr, pkg)
            if (st === 'off') steps.push({ kind: 'mount', pkg, profile: pName })
            else if (st === 'none') steps.push({ kind: 'fill', pkg, profile: pName })
          }
        }
        setModal(null)
        if (!steps.length) {
          showToast('目标 Profile 已全部启用所选插件')
          return
        }
        cancelTaskRef.current = false
        setRunningTask({
          action: 'sync',
          label: '正在同步 ' + steps[0].pkg,
          sub: steps[0].profile + (steps[0].kind === 'mount' ? '（启用）' : '（装入并启用）'),
          step: 1,
          total: steps.length,
          targets: new Set(steps.map((s) => s.profile + '/' + s.pkg)),
          busyProfiles: new Set(steps.map((s) => s.profile)),
          cancellable: steps.length > 1,
          stopping: false,
          startedAt: Date.now(),
        })
        const fails = []
        let doneCount = 0
        let stopped = false
        try {
          for (let i = 0; i < steps.length; i++) {
            if (cancelTaskRef.current) { stopped = true; break }
            const st = steps[i]
            setRunningTask((cur) => (cur ? {
              ...cur,
              label: '正在同步 ' + st.pkg,
              sub: cur.stopping ? cur.sub : (st.profile + (st.kind === 'mount' ? '（启用）' : '（装入并启用）')),
              step: i + 1,
            } : cur))
            try {
              if (st.kind === 'mount') {
                const res = await apiPost('mount', { profile: st.profile, pkg: st.pkg, mounted: true })
                if (res && res.profile) patchProfileInState(res.profile)
                doneCount += 1
              } else {
                const res = await runFillStep(st.pkg, st.profile)
                if (res.state) patchState(res.state)
                if (res.ok === false) {
                  const msg = (res.results || []).filter((r) => !r.ok).map((r) => r.message).join(' · ') || t('failed')
                  fails.push(st.profile + '/' + st.pkg + ': ' + msg)
                } else {
                  doneCount += 1
                }
              }
            } catch (e) {
              fails.push(st.profile + '/' + st.pkg + ': ' + String(e.message || e))
            }
          }
          load()
          if (stopped) {
            const skipCount = steps.length - doneCount - fails.length
            reportClientLog({ level: 'warn', logAction: 'sync', target: pkgs.join(', '), ok: true, summary: '用户中止剩余同步（完成 ' + doneCount + '，跳过 ' + skipCount + '）' })
            showToast('已停止后续同步：完成 ' + doneCount + ' 项' + (fails.length ? '，失败 ' + fails.length + ' 项' : ''), fails.length ? 'err' : 'ok')
          } else if (fails.length) {
            showToast('部分同步失败：' + fails[0] + (fails.length > 1 ? ' 等 ' + fails.length + ' 项' : ''), 'err')
          } else {
            showToast('同步完成（共 ' + doneCount + ' 项）')
          }
        } finally {
          cancelTaskRef.current = false
          runningTaskRef.current = null
          setRunningTask(null)
          if (drainTaskQueueRef.current) drainTaskQueueRef.current()
        }
      }, [load, patchProfileInState, patchState, profiles, runFillStep, runningTask, showToast])

      const renderStateCell = (pkg, pr) => {
        const cellKey = pr.name + '/' + pkg
        if (pendingCells.has(cellKey) || (runningTask && runningTask.targets && runningTask.targets.has(cellKey))) {
          return h('button', {
            type: 'button', className: 'cxpStBtn pending', disabled: true, title: t('processing'),
          }, h('span', { className: 'cxpSpin sm', 'aria-hidden': true }), t('processing'))
        }
        const st = stateOf(pr, pkg)
        if (st === 'on') {
          return h('button', {
            type: 'button', className: 'cxpStBtn on', title: '已启用 · 点击停用',
            onClick: () => handleCellClick(pkg, pr),
          }, h('span', { className: 'cxpStDot on' }), t('on'))
        }
        if (st === 'off') {
          return h('button', {
            type: 'button', className: 'cxpStBtn off', title: '已停用 · 点击启用',
            onClick: () => handleCellClick(pkg, pr),
          }, h('span', { className: 'cxpStDot off' }), t('off'))
        }
        return h('button', {
          type: 'button', className: 'cxpStBtn none', title: '未安装 · 点击装入',
          onClick: () => handleCellClick(pkg, pr),
        }, h('span', { className: 'lblIdle' }, t('none')), h('span', { className: 'lblHover' }, t('mountHover')))
      }

      const toggleSelect = (pkg) => {
        setSelectedPkgs((prev) => {
          const next = new Set(prev)
          if (next.has(pkg)) next.delete(pkg)
          else next.add(pkg)
          return next
        })
      }

      const toggleGroupSelect = (items) => {
        const allSel = items.length > 0 && items.every((p) => selectedPkgs.has(p))
        setSelectedPkgs((prev) => {
          const next = new Set(prev)
          for (const p of items) {
            if (allSel) next.delete(p)
            else next.add(p)
          }
          return next
        })
      }

      /* ---- Render Matrix ---- */
      const focusSet = new Set(focusedProfiles)
      const toggleFocusCol = (e, name) => {
        const keyMulti = Boolean(e && (e.ctrlKey || e.metaKey || e.shiftKey))
        const multi = colSelectMode || keyMulti
        if (keyMulti && !colSelectMode) setColSelectMode(true)
        const next = !multi
          ? (focusedProfiles.length === 1 && focusedProfiles[0] === name ? [] : [name])
          : (focusedProfiles.includes(name) ? focusedProfiles.filter((x) => x !== name) : [...focusedProfiles, name])
        setFocusedProfiles(next)
        if (next.length < 2) setSelDiffOnly(false)
      }
      const renderMatrix = () => {
        const totalVis = sections.reduce((acc, s) => acc + s.items.length, 0)
        const notedCount = basePackages.filter((p) => typeof notes[p] === 'string' && notes[p].trim() !== '').length
        const isSearching = Boolean(filter.trim())
        const hasAnyFilter = isSearching || scope !== 'all' || focusedProfiles.length > 0
        const allCollapsed = sections.length > 0 && sections.every((s) => Boolean(collapsed[s.id]))
        const toggleAllGroups = () => {
          const nextVal = !allCollapsed
          setCollapsed((prev) => {
            const next = { ...prev }
            for (const s of sections) next[s.id] = nextVal
            return next
          })
        }
        const selProfiles = focusedProfiles.length >= 2 ? profiles.filter((p) => focusSet.has(p.name)) : []
        const selDiffCount = selProfiles.length >= 2
          ? basePackages.filter((pkg) => selProfiles.some((pr) => stateOf(pr, pkg) !== 'none') && hasDiffAcross(selProfiles, pkg)).length
          : 0
        const focusPillText = focusedProfiles.length >= 2
          ? '仅看 ' + focusedProfiles.join(' + ') + ' ×'
          : (focusedProfiles.length === 1 ? '仅看 ' + focusedProfiles[0] + ' ×' : '')
        return h('div', { className: 'cxpPanel cxpMatrixPanel' },
          h('div', { className: 'cxpToolbar' },
            h('div', { className: 'cxpToolL' },
              h('div', { className: 'cxpSearch' },
                h(SearchIcon),
                h('input', {
                  ref: searchInputRef,
                  value: filter,
                  placeholder: t('searchPlaceholder'),
                  onChange: (e) => setFilter(e.target.value),
                }),
                filter ? h('button', {
                  type: 'button', className: 'cxpSearchClear', title: '清空搜索',
                  onClick: () => setFilter(''),
                }, '×') : null),
              h('div', { className: 'cxpPills' },
                h('button', { type: 'button', className: 'cxpPill' + (scope === 'all' ? ' active' : ''), onClick: () => setScope('all') },
                  t('filterAll'), h('span', { className: 'cxpPillNum' }, basePackages.length)),
                h('button', { type: 'button', className: 'cxpPill' + (scope === 'fav' ? ' active' : ''), onClick: () => setScope('fav') },
                  '★ ' + t('filterFav'), h('span', { className: 'cxpPillNum' }, basePackages.filter((p) => favSet.has(p)).length)),
                (notedCount > 0 || scope === 'note') ? h('button', {
                  type: 'button', className: 'cxpPill' + (scope === 'note' ? ' active' : ''),
                  onClick: () => setScope('note'),
                }, t('filterNote'), h('span', { className: 'cxpPillNum' }, notedCount)) : null,
                focusedProfiles.length ? h('button', {
                  type: 'button', className: 'cxpPill active',
                  style: { background: 'var(--cxp-pri-t)', color: 'var(--cxp-pri-h)', borderColor: 'var(--cxp-pri)' },
                  title: '点击取消列筛选',
                  onClick: () => { setFocusedProfiles([]); setSelDiffOnly(false); setColSelectMode(false) },
                }, focusPillText) : null,
                (focusedProfiles.length === 1 && profiles.length >= 2 && !colSelectMode) ? h('button', {
                  type: 'button', className: 'cxpPill',
                  style: { borderColor: 'var(--cxp-line)', background: 'var(--cxp-s2)', color: 'var(--cxp-ink-m)' },
                  onClick: () => setColSelectMode(true),
                }, '+ 再选一列对比') : null,
                focusedProfiles.length >= 2 ? h('button', {
                  type: 'button', className: 'cxpPill' + (selDiffOnly ? ' active' : ''),
                  style: selDiffOnly
                    ? { background: 'var(--cxp-pri-t)', color: 'var(--cxp-pri-h)', borderColor: 'var(--cxp-pri)' }
                    : { borderColor: 'var(--cxp-line)', background: 'var(--cxp-s2)', color: 'var(--cxp-ink-m)' },
                  onClick: () => setSelDiffOnly((v) => !v),
                }, '只看所选差异', h('span', { className: 'cxpPillNum' }, selDiffCount)) : null)),
            h('div', { className: 'cxpToolR' },
              (!isSearching && sections.length >= 2) ? h('button', {
                type: 'button',
                className: 'cxpBtn sm cxpCollapseAllBtn',
                title: allCollapsed ? t('expandAllGroups') : t('collapseAllGroups'),
                onClick: toggleAllGroups,
              }, h('span', { className: 'cxpGrpArrow' }, allCollapsed ? '▸' : '▾'), h('span', null, allCollapsed ? t('expandAll') : t('collapseAll'))) : null,
              profiles.length >= 2 ? h('button', {
                type: 'button',
                className: 'cxpBtn sm' + (colSelectMode ? ' pri' : ''),
                title: '开启后直接点选多个 Profile 列头对比差异（也可按住 Ctrl 点击）',
                onClick: () => setColSelectMode((v) => !v),
              }, colSelectMode ? (focusedProfiles.length >= 2 ? '完成列选' : '点选 ≥2 个列头') : '多选列对比') : null)),

          h('div', { className: 'cxpTableWrap', onScroll: () => { if (openMenu) setOpenMenu(null) } },
            h('table', { className: 'cxpMatrix', style: { minWidth: Math.max(540, 280 + profiles.length * 124 + 78) } },
              h('thead', null,
                h('tr', null,
                  h('th', { className: 'sticky', style: { width: 280 }, 'aria-hidden': true }),
                  profiles.map((pr) => {
                    const onCount = basePackages.filter((p) => stateOf(pr, p) === 'on').length
                    const isLive = pr.name === runningProfile
                    const isFocused = focusSet.has(pr.name)
                    return h('th', { key: pr.name, className: isFocused ? 'cxpColFocus' : '', style: { width: 124 } },
                      h('button', {
                        type: 'button',
                        className: 'cxpPHeadBtn' + (isFocused ? ' active' : '') + (colSelectMode ? ' colSelect' : ''),
                        title: colSelectMode
                          ? '点击加入或移出对比'
                          : (isFocused ? '再次点击取消筛选（Ctrl+点击或点右侧「多选列对比」可多选）' : '点击筛选 ' + pr.name + '（Ctrl+点击或点右侧「多选列对比」可多选）'),
                        onClick: (e) => toggleFocusCol(e, pr.name),
                      },
                        h('div', { className: 'cxpPHeadTop' },
                          isLive ? h('span', { className: 'cxpLiveDot', title: t('running') }) : null,
                          h('span', { className: 'cxpPHeadName' }, pr.name)),
                        h('div', { className: 'cxpPHeadSub' }, (profileLabels[pr.name] ? profileLabels[pr.name] + ' · ' : '') + onCount + ' 启用')))
                  }),
                  h('th', { style: { width: 78 } }))),
              h('tbody', null,
                sections.map((sec) => {
                  const isCol = !isSearching && Boolean(collapsed[sec.id])
                  const selN = sec.items.filter((p) => selectedPkgs.has(p)).length
                  const allSel = sec.items.length > 0 && selN === sec.items.length
                  const someSel = selN > 0 && !allSel
                  return [
                    h('tr', {
                      key: 'grp-' + sec.id,
                      className: 'cxpGrpRow' + (dropGroup === sec.id ? ' dropOver' : ''),
                      onClick: () => { if (!isSearching) setCollapsed((c) => ({ ...c, [sec.id]: !c[sec.id] })) },
                      onDragOver: (e) => { if (!dragPkg) return; e.preventDefault(); setDropGroup(sec.id) },
                      onDrop: (e) => {
                        e.preventDefault()
                        const pkg = dragPkg || (e.dataTransfer && e.dataTransfer.getData('text/plain'))
                        setDragPkg(''); setDropGroup(null)
                        if (pkg) persistGroupMove([pkg], sec.id)
                      },
                    },
                      h('td', { colSpan: profiles.length + 2 },
                        h('div', { className: 'cxpGrpBar' },
                          h('div', { className: 'cxpGrpL' },
                            sec.items.length ? h(VCheck, { checked: allSel, indet: someSel, title: '全选/取消本组', onClick: () => toggleGroupSelect(sec.items) }) : null,
                            h('button', {
                              type: 'button', className: 'cxpGrpBtn',
                              'aria-expanded': !isCol,
                              onClick: (e) => { e.stopPropagation(); if (!isSearching) setCollapsed((c) => ({ ...c, [sec.id]: !c[sec.id] })) },
                            }, h('span', { className: 'cxpGrpArrow' }, isCol ? '▸' : '▾'), h('span', null, sec.name), h('span', { className: 'cxpGrpCnt' }, sec.items.length))),
                          (sec.id === '' && sec.items.length > 0 && !isSearching) ? h('button', {
                            type: 'button', className: 'cxpGrpAct',
                            onClick: (e) => { e.stopPropagation(); openAiGroupModal() },
                          }, 'AI 整理未分组') : null))),
                    ...(isCol ? [] : sec.items.map((pkg) => {
                      const m = metaMap[pkg] || {}
                      const noteText = typeof notes[pkg] === 'string' ? notes[pkg].trim() : ''
                      const isSel = selectedPkgs.has(pkg)
                      const isFav = favSet.has(pkg)
                      const isHidden = hiddenSet.has(pkg)
                      const missN = profiles.filter((pr) => stateOf(pr, pkg) !== 'on').length
                      return h('tr', {
                        key: pkg,
                        className: 'cxpRow' + (isSel ? ' selected' : '') + (dragPkg === pkg ? ' dragging' : '') + (isHidden ? ' hiddenPkg' : ''),
                        draggable: true,
                        onDragStart: (e) => { setDragPkg(pkg); if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', pkg) } },
                        onDragEnd: () => { setDragPkg(''); setDropGroup(null) },
                        onDragOver: (e) => { if (!dragPkg) return; e.preventDefault(); setDropGroup(sec.id) },
                        onDrop: (e) => {
                          e.preventDefault()
                          const dropped = dragPkg || (e.dataTransfer && e.dataTransfer.getData('text/plain'))
                          setDragPkg(''); setDropGroup(null)
                          if (dropped && dropped !== pkg) persistGroupMove([dropped], sec.id)
                        },
                      },
                        h('td', { className: 'sticky' },
                          h('div', { className: 'cxpPkgCell' },
                            h(VCheck, { checked: isSel, title: '选择用于 AI 对比或批量操作', onClick: () => toggleSelect(pkg) }),
                            h('span', { className: 'cxpGrip', title: '按住拖入其他分组' }, h(GripIcon)),
                            h('button', {
                              type: 'button', className: 'cxpStar' + (isFav ? ' on' : ''),
                              title: isFav ? '取消好用标记' : '标为好用',
                              onClick: () => doToggleFav(pkg),
                            }, h(StarIcon, { filled: isFav })),
                            h('div', { className: 'cxpPkgInfo' },
                              h('div', { className: 'cxpPkgNameRow' },
                                h('button', { type: 'button', className: 'cxpPkgName', onClick: () => openDetailDrawer(pkg), title: '点击在 DSH 内看介绍' }, pkg),
                                isBuiltin(pkg) ? h('span', { className: 'cxpMiniTag' }, '官方') : null,
                                h('button', {
                                  type: 'button',
                                  className: 'cxpNoteAct',
                                  title: noteText ? t('editNote') : t('addNote'),
                                  'aria-label': (noteText ? t('editNote') : t('addNote')) + ' ' + pkg,
                                  onClick: (e) => { e.stopPropagation(); setModal({ kind: 'editNote', pkg, text: notes[pkg] || '' }) },
                                }, h(NoteIcon))),
                              noteText ? h('div', { className: 'cxpPkgNoteRow' },
                                h('button', {
                                  type: 'button',
                                  className: 'cxpPkgNoteTag',
                                  title: noteText + '\n（点击编辑备注）',
                                  onClick: (e) => { e.stopPropagation(); setModal({ kind: 'editNote', pkg, text: notes[pkg] || '' }) },
                                }, h(NoteIcon, { size: 11 }), h('span', { className: 'cxpPkgNoteTxt' }, noteText))) : null,
                              m.description ? h('div', { className: 'cxpPkgSub', title: m.description }, m.description) : null))),
                        profiles.map((pr) => h('td', {
                          key: pr.name,
                          className: focusSet.has(pr.name) ? 'cxpColFocus' : '',
                        }, renderStateCell(pkg, pr))),
                        h('td', null,
                          h('div', { className: 'cxpRowActs', onClick: (e) => e.stopPropagation() },
                            missN > 0 ? h('button', { type: 'button', className: 'cxpHoverAct', onClick: () => openSyncModal([pkg]) }, t('sync')) : null,
                            h('button', {
                              type: 'button', className: 'cxpDotsBtn',
                              onClick: (e) => {
                                const btn = e.currentTarget
                                const rect = btn && typeof btn.getBoundingClientRect === 'function' ? btn.getBoundingClientRect() : null
                                const vp = typeof window !== 'undefined' ? { width: window.innerWidth, height: window.innerHeight } : null
                                const style = calcMenuPos(rect, vp, isBuiltin(pkg) ? 5 : 6)
                                setOpenMenu((cur) => (cur && cur.pkg === pkg ? null : { pkg, secId: sec.id, style }))
                              },
                            }, '⋯'))))
                    })),
                  ]
                }),
                totalVis === 0 ? h('tr', null, h('td', { colSpan: profiles.length + 2, style: { textAlign: 'center', padding: 36, color: 'var(--cxp-ink-t)' } },
                  h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 } },
                    h('span', null, t('empty')),
                    hasAnyFilter ? h('button', {
                      type: 'button', className: 'cxpBtn sm',
                      onClick: () => { setFilter(''); setScope('all'); setFocusedProfiles([]); setSelDiffOnly(false); setColSelectMode(false) },
                    }, '清空筛选') : null))) : null)),
            h('div', { className: 'cxpFoot' },
              h('span', null, t('footHint')),
              h('span', null, totalVis + ' / ' + basePackages.length + (!showOfficial ? ' · ' + t('hiddenNote') : '')))))
      }

      /* ---- Render Profile Management ---- */
      const renderProfiles = () => {
        const pr = profiles.find((p) => p.name === activeProfile) || profiles[0]
        if (!pr) return null
        const isLive = pr.name === runningProfile
        const onPkgs = basePackages.filter((pkg) => stateOf(pr, pkg) === 'on')
        const offPkgs = basePackages.filter((pkg) => !isBuiltin(pkg) && stateOf(pr, pkg) === 'off')
        const uniquePkgs = onPkgs.filter((pkg) => profiles.every((o) => o.name === pr.name || stateOf(o, pkg) !== 'on'))
        return h('div', { className: 'cxpPanel' },
          h('div', { className: 'cxpPmGrid' },
            h('aside', { className: 'cxpPmRail' },
              h('button', {
                type: 'button', className: 'cxpBtn pri', style: { width: '100%' },
                onClick: () => setModal({ kind: 'createProfile', name: '', label: '', base: '__template', snapshotText: '' }),
              }, t('createProfile')),
              h('div', { className: 'cxpPmList' },
                profiles.map((p) => {
                  const onN = basePackages.filter((pkg) => stateOf(p, pkg) === 'on').length
                  const offN = basePackages.filter((pkg) => !isBuiltin(pkg) && stateOf(p, pkg) === 'off').length
                  return h('button', {
                    key: p.name, type: 'button',
                    className: 'cxpPmItem' + (p.name === pr.name ? ' active' : ''),
                    onClick: () => setActiveProfile(p.name),
                  },
                    h('div', { className: 'cxpPmItemT' },
                      h('span', null, p.name),
                      p.name === runningProfile ? h('span', { className: 'cxpLiveDot' }) : null),
                    h('div', { className: 'cxpPmItemS' }, [profileLabels[p.name], onN + ' 启用', offN ? offN + ' 停用' : ''].filter(Boolean).join(' · ')))
                }))),
            h('section', { className: 'cxpPmBody' },
              h('div', { className: 'cxpPmHead' },
                h('div', { style: { minWidth: 0, flex: '1 1 240px' } },
                  h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
                    h('b', { style: { fontSize: 15, fontWeight: 600 } }, pr.name),
                    profileLabels[pr.name] ? h('span', { style: { fontSize: 12.5, color: 'var(--cxp-ink-s)' } }, profileLabels[pr.name]) : null,
                    isLive ? h('span', { style: { fontSize: 11.5, color: 'var(--cxp-ok)', display: 'inline-flex', alignItems: 'center', gap: 4 } },
                      h('span', { className: 'cxpLiveDot' }), t('running')) : null),
                  h('div', { style: { fontSize: 11.5, color: 'var(--cxp-ink-t)', marginTop: 2, fontFamily: 'var(--cxp-mono)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, pr.dir)),
                h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
                  h('button', {
                    type: 'button', className: 'cxpBtn sm',
                    onClick: () => { setFocusedProfiles([pr.name]); setSelDiffOnly(false); setTab('matrix') },
                  }, '去矩阵查看 →'),
                  h('button', {
                    type: 'button', className: 'cxpBtn sm',
                    onClick: () => setModal({ kind: 'renameProfile', name: pr.name, label: profileLabels[pr.name] || '' }),
                  }, t('remark')),
                  h('button', {
                    type: 'button', className: 'cxpBtn sm',
                    onClick: () => setModal({ kind: 'cloneFrom', target: pr.name }),
                  }, t('importPairing')),
                  h('button', {
                    type: 'button', className: 'cxpBtn sm',
                    onClick: () => exportProfileSnapshot(pr),
                  }, '导出 JSON'),
                  h('button', {
                    type: 'button', className: 'cxpBtn sm danger', disabled: isLive || busy,
                    title: isLive ? '当前正在运行的 Profile 不可删除' : (busy ? t('taskBusy') : ''),
                    onClick: () => setModal({ kind: 'deleteProfile', name: pr.name, confirmInput: '' }),
                  }, t('deleteProfile')))),
              h('div', { className: 'cxpStatGrid' },
                h('div', { className: 'cxpStatBox' },
                  h('span', { className: 'cxpStatLbl' }, '已启用'),
                  h('span', { className: 'cxpStatNum', style: { color: 'var(--cxp-ok)' } }, onPkgs.length)),
                h('div', { className: 'cxpStatBox' },
                  h('span', { className: 'cxpStatLbl' }, '已停用'),
                  h('span', { className: 'cxpStatNum', style: { color: offPkgs.length ? 'var(--cxp-warn)' : 'var(--cxp-ink)' } }, offPkgs.length)),
                h('div', { className: 'cxpStatBox' },
                  h('span', { className: 'cxpStatLbl' }, '独有'),
                  h('span', { className: 'cxpStatNum' }, uniquePkgs.length))),
              h('div', { className: 'cxpSubCard' },
                h('div', { className: 'cxpSubHead' },
                  h('span', null, '已停用插件'),
                  offPkgs.length ? h('button', {
                    type: 'button', className: 'cxpBtn sm danger', disabled: busy,
                    onClick: () => setModal({ kind: 'cleanupUnused', profile: pr.name, pkgs: offPkgs, step: 1 }),
                  }, '一键清理 (' + offPkgs.length + ')') : null),
                offPkgs.length
                  ? h('div', { className: 'cxpPmCard' },
                      offPkgs.map((pkg) => {
                        const m = metaMap[pkg] || {}
                        const noteText = typeof notes[pkg] === 'string' ? notes[pkg].trim() : ''
                        return h('div', { key: pkg, className: 'cxpPmRow' },
                          h('div', { className: 'cxpPmRowInfo' },
                            h('button', { type: 'button', className: 'cxpPkgName', onClick: () => openDetailDrawer(pkg) }, pkg),
                            noteText ? h('div', { className: 'cxpPkgNoteRow' },
                              h('button', {
                                type: 'button',
                                className: 'cxpPkgNoteTag',
                                title: noteText + '\n（点击编辑备注）',
                                onClick: () => setModal({ kind: 'editNote', pkg, text: notes[pkg] || '' }),
                              }, h(NoteIcon, { size: 11 }), h('span', { className: 'cxpPkgNoteTxt' }, noteText))) : null,
                            m.description ? h('div', { className: 'cxpPkgSub' }, m.description) : null),
                          h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flex: 'none' } },
                            renderStateCell(pkg, pr),
                            h('button', {
                              type: 'button', className: 'cxpBtn ghost sm', style: { color: 'var(--cxp-err)' }, disabled: busy,
                              onClick: () => setModal({ kind: 'uninstall', pkg, targets: new Set([pr.name]), options: [pr.name], step: 1 }),
                            }, t('uninstall'))))
                      }))
                  : h('div', { style: { fontSize: 12, color: 'var(--cxp-ink-t)' } }, '无停用插件')),
              h('div', { className: 'cxpSubCard' },
                h('div', { className: 'cxpSubHead' }, h('span', null, '独有插件')),
                uniquePkgs.length
                  ? h('div', { className: 'cxpChipWall' },
                      uniquePkgs.map((pkg) => h('button', {
                        key: pkg, type: 'button', className: 'cxpPkgChip',
                        title: (typeof notes[pkg] === 'string' && notes[pkg].trim()) ? notes[pkg].trim() : undefined,
                        onClick: () => openDetailDrawer(pkg),
                      }, h('span', { className: 'cxpLiveDot' }), h('span', null, pkg))))
                  : h('div', { style: { fontSize: 12, color: 'var(--cxp-ink-t)' } }, '暂无独有插件')),
              h('div', { className: 'cxpSubCard' },
                h('div', {
                  className: 'cxpSubHead',
                  style: { cursor: 'pointer', userSelect: 'none' },
                  onClick: () => setShowAllOnIn3A((v) => !v),
                },
                  h('span', null, (showAllOnIn3A ? '▾ ' : '▸ ') + '全部已启用（' + onPkgs.length + '）')),
                showAllOnIn3A
                  ? (onPkgs.length
                    ? h('div', { className: 'cxpChipWall' },
                        onPkgs.map((pkg) => h('button', {
                          key: pkg, type: 'button', className: 'cxpPkgChip',
                          title: (typeof notes[pkg] === 'string' && notes[pkg].trim()) ? notes[pkg].trim() : undefined,
                          onClick: () => openDetailDrawer(pkg),
                        }, h('span', { className: 'cxpLiveDot' }), h('span', null, pkg))))
                    : h('div', { style: { fontSize: 12, color: 'var(--cxp-ink-t)' } }, '暂未启用任何插件'))
                  : null))))
      }

      /* ---- Render Drawer ---- */
      const renderDrawer = () => {
        if (!drawer) return null
        if (drawer.kind === 'logs') {
          const items = drawer.logs || []
          return h('div', { className: 'cxpDrawerMask', onClick: (e) => { if (e.target === e.currentTarget) setDrawer(null) } },
            h('div', { className: 'cxpDrawer' },
              h('div', { className: 'cxpDrawerHead' },
                h('div', null,
                  h('div', { style: { fontSize: 14, fontWeight: 600 } }, t('logsTitle')),
                  h('div', { style: { fontSize: 12, color: 'var(--cxp-ink-s)', marginTop: 2 } }, t('logsSub'))),
                h('button', { type: 'button', className: 'cxpBtn sm ghost', onClick: () => setDrawer(null) }, '✕')),
              h('div', { className: 'cxpDrawerBody' },
                h('div', { className: 'cxpLogBar' },
                  h('div', { className: 'cxpPills' },
                    h('button', {
                      type: 'button', className: 'cxpPill' + (!drawer.errorsOnly ? ' active' : ''),
                      onClick: () => openLogsDrawer(false),
                    }, t('logsAll'), h('span', { className: 'cxpPillNum' }, drawer.total || 0)),
                    h('button', {
                      type: 'button', className: 'cxpPill' + (drawer.errorsOnly ? ' active' : ''),
                      onClick: () => openLogsDrawer(true),
                    }, t('logsErrorsOnly'), h('span', { className: 'cxpPillNum' }, drawer.errorCount || 0))),
                  h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
                    h('button', { type: 'button', className: 'cxpBtn sm', onClick: () => openLogsDrawer(drawer.errorsOnly) }, t('refresh')),
                    h('button', {
                      type: 'button', className: 'cxpBtn sm',
                      onClick: async () => {
                        const ok = await copyText(formatDiagnostics({
                          env: drawer.env,
                          logs: items,
                          extraError: drawer.error || (state.status === 'error' ? state.error : ''),
                          profiles,
                        }))
                        showToast(ok ? '已复制诊断信息' : '复制失败，请手动查看', ok ? 'ok' : 'err')
                      },
                    }, t('copyDiagnostics')),
                    h('button', {
                      type: 'button', className: 'cxpBtn sm danger',
                      disabled: drawer.loading || (drawer.total || 0) === 0,
                      onClick: async () => {
                        try {
                          const res = await apiPost('logs', { action: 'clear' })
                          setDrawer((cur) => (cur && cur.kind === 'logs'
                            ? { ...cur, logs: [], total: 0, errorCount: 0, expanded: {}, env: res.env || cur.env }
                            : cur))
                          showToast('日志已清空')
                        } catch (e) {
                          showToast(String(e.message || e), 'err')
                        }
                      },
                    }, t('clearLogs')))),
                drawer.env ? h('div', { className: 'cxpDCard' },
                  h('h4', null, '运行环境摘要'),
                  h('div', { className: 'cxpEnvGrid' },
                    h('span', null, '当前 Profile'), h('span', null, (drawer.env.runningProfile || '—') + '（共 ' + (drawer.env.profileCount || 0) + ' 个）'),
                    h('span', null, '运行平台'), h('span', null, (drawer.env.node || '') + ' · ' + (drawer.env.platform || '') + '/' + (drawer.env.arch || '')),
                    h('span', null, '日志文件'), h('span', { title: drawer.env.logFile || '' }, drawer.env.logFile || ''))) : null,
                drawer.loading ? h('div', { className: 'cxpDCard' }, '读取日志…') : null,
                drawer.error ? h('div', { className: 'cxpDCard cxpErr' }, drawer.error) : null,
                !drawer.loading && !drawer.error && items.length === 0 ? h('div', { className: 'cxpDCard', style: { color: 'var(--cxp-ink-t)' } }, t('noLogs')) : null,
                items.length ? h('div', { className: 'cxpLogList' },
                  items.map((item, idx) => {
                    const isErr = !item.ok || item.level === 'error'
                    const isWarn = !isErr && item.level === 'warn'
                    const lvlCls = isErr ? 'err' : isWarn ? 'warn' : 'ok'
                    const lvlTxt = isErr ? 'ERR' : isWarn ? 'WARN' : 'OK'
                    const expKey = (item.time || '') + '-' + idx
                    const isExp = Boolean(drawer.expanded && drawer.expanded[expKey])
                    return h('div', { key: expKey, className: 'cxpLogItem' + (isErr ? ' err' : '') },
                      h('div', { className: 'cxpLogHead' },
                        h('div', { className: 'cxpLogMeta' },
                          h('span', { className: 'cxpLogLvl ' + lvlCls }, lvlTxt),
                          h('span', { className: 'cxpMiniTag', style: { fontFamily: 'var(--cxp-mono)' } }, item.action || 'op'),
                          item.target ? h('span', { style: { fontFamily: 'var(--cxp-mono)', color: 'var(--cxp-ink)', fontSize: 11.5 } }, item.target) : null,
                          item.durationMs > 0 ? h('span', { style: { color: 'var(--cxp-ink-t)', fontSize: 11 } }, item.durationMs + 'ms') : null),
                        h('span', { className: 'cxpLogTime' }, String(item.time || '').replace('T', ' ').slice(0, 19))),
                      item.summary ? h('div', { className: 'cxpLogSummary' }, item.summary) : null,
                      item.detail ? h('div', null,
                        h('button', {
                          type: 'button', className: 'cxpBtn ghost sm', style: { padding: '0 6px', height: 22 },
                          onClick: () => setDrawer((cur) => (cur && cur.kind === 'logs'
                            ? { ...cur, expanded: { ...(cur.expanded || {}), [expKey]: !isExp } }
                            : cur)),
                        }, isExp ? t('collapseOutput') : t('expandOutput')),
                        isExp ? h('pre', { className: 'cxpCode cxpLogPre' }, item.detail) : null) : null)
                  })) : null)))
        }
        if (drawer.kind === 'detail') {
          const pkg = drawer.pkg
          const d = drawer.detail || {}
          const m = metaMap[pkg] || {}
          const isFav = favSet.has(pkg)
          const images = Array.isArray(d.images) ? d.images : []
          const repoUrl = d.repo || m.repo
          return h('div', { className: 'cxpDrawerMask', onClick: (e) => { if (e.target === e.currentTarget) setDrawer(null) } },
            h('div', { className: 'cxpDrawer' },
              h('div', { className: 'cxpDrawerHead' },
                h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 } },
                  d.icon ? h('img', { className: 'cxpDrawerIcon', src: d.icon, alt: '' }) : null,
                  h('div', { style: { minWidth: 0 } },
                    h('div', { style: { display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' } },
                      h('b', { style: { fontSize: 14.5, fontWeight: 600 } }, pkg),
                      isBuiltin(pkg) ? h('span', { className: 'cxpMiniTag' }, '官方') : null,
                      repoUrl ? h('a', {
                        className: 'cxpRepoLink', href: repoUrl, target: '_blank', rel: 'noopener noreferrer',
                        title: '仓库主页：' + repoUrl, 'aria-label': '仓库主页',
                      }, h(GitHubIcon)) : null),
                    h('div', { style: { fontSize: 12, color: 'var(--cxp-ink-s)', marginTop: 2 } },
                      [d.title && d.title !== pkg ? d.title : '', d.author || m.author || ''].filter(Boolean).join(' · ') || 'DSH 插件'))),
                h('button', { type: 'button', className: 'cxpBtn sm ghost', onClick: () => setDrawer(null) }, '✕')),
              h('div', { className: 'cxpDrawerBody' },
                drawer.loading ? h('div', { className: 'cxpDCard' }, '读取本地说明…') : null,
                drawer.error ? h('div', { className: 'cxpDCard cxpErr' }, drawer.error) : null,
                !drawer.loading ? h('div', { className: 'cxpDCard' },
                  h('h4', null, '功能简介'),
                  (d.description || m.description) ? h('p', { style: { color: 'var(--cxp-ink)', fontWeight: 500 } }, d.description || m.description) : null,
                  images.length ? h('div', { className: 'cxpGallery' },
                    images.map((im, idx) => h('img', { key: idx, className: 'cxpGalleryImg', src: im.url, alt: im.alt || '' }))) : null) : null,
                d.capabilities && d.capabilities.length ? h('div', { className: 'cxpDCard' },
                  h('h4', null, '声明能力（' + d.capabilities.length + '）'),
                  h('div', null,
                    d.capabilities.map((c) => h('div', { key: c, className: 'cxpCapRow' },
                      h('span', { style: { color: 'var(--cxp-ink-m)' } }, CAP_LABELS[c] || c),
                      h('span', { className: 'cxpMiniTag', style: { fontFamily: 'var(--cxp-mono)' } }, c))))) : null,
                !drawer.loading && d.readme ? h('div', { className: 'cxpDCard' },
                  h('h4', null, '详细介绍'),
                  renderMarkdown(d.readme, images.length > 0)) : null,
                h('div', { className: 'cxpDCard' },
                  h('h4', null, '各 Profile 搭配状态'),
                  h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
                    profiles.map((pr) => h('div', { key: pr.name, style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' } },
                      h('span', null, h('b', null, pr.name), profileLabels[pr.name] ? h('span', { style: { color: 'var(--cxp-ink-s)', marginLeft: 6 } }, profileLabels[pr.name]) : null),
                      renderStateCell(pkg, pr))))),
                h('div', { className: 'cxpDCard' },
                  h('h4', null, '个人备注'),
                  h('textarea', {
                    className: 'cxpInp cxpNoteTextarea',
                    maxLength: 1000,
                    value: drawer.noteDraft,
                    placeholder: t('notePlaceholder'),
                    onChange: (e) => setDrawer((cur) => cur ? { ...cur, noteDraft: e.target.value } : cur),
                    onKeyDown: (e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                        e.preventDefault()
                        saveNote(pkg, drawer.noteDraft)
                      }
                    },
                  }),
                  h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 8 } },
                    h('span', { className: 'cxpNoteCount' }, String(drawer.noteDraft || '').length + ' / 1000'),
                    h('div', { style: { display: 'flex', gap: 6 } },
                      (drawer.noteDraft || notes[pkg]) ? h('button', {
                        type: 'button', className: 'cxpBtn sm ghost',
                        onClick: () => saveNote(pkg, ''),
                      }, t('clearNote')) : null,
                      h('button', {
                        type: 'button', className: 'cxpBtn sm',
                        onClick: () => saveNote(pkg, drawer.noteDraft),
                      }, t('save'))))),
                h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 } },
                  h('button', { type: 'button', className: 'cxpBtn sm', onClick: () => doToggleFav(pkg) }, isFav ? '★ 已标好用' : '☆ 标为好用')))))
        }

        // AI Compare Drawer
        const aiPkgs = drawer.pkgs || []
        const canAdd = basePackages.filter((p) => !aiPkgs.includes(p))
        return h('div', { className: 'cxpDrawerMask', onClick: (e) => { if (e.target === e.currentTarget) setDrawer(null) } },
          h('div', { className: 'cxpDrawer' },
            h('div', { className: 'cxpDrawerHead' },
              h('div', null,
                h('div', { style: { fontSize: 14, fontWeight: 600 } }, 'AI 插件对比与选型'),
                h('div', { style: { fontSize: 12, color: 'var(--cxp-ink-s)', marginTop: 2 } }, '支持跨分组自由多选，结合各 Profile 搭配给出取舍建议')),
              h('button', { type: 'button', className: 'cxpBtn sm ghost', onClick: () => setDrawer(null) }, '✕')),
            h('div', { className: 'cxpDrawerBody' },
              h('div', { className: 'cxpDCard' },
                h('h4', null, '已选插件（' + aiPkgs.length + '）'),
                h('div', { className: 'cxpSelChips' },
                  aiPkgs.map((p) => h('span', { key: p, className: 'cxpSelChip' }, p,
                    h('button', {
                      type: 'button', title: '移出',
                      onClick: () => {
                        const next = aiPkgs.filter((x) => x !== p)
                        setSelectedPkgs(new Set(next))
                        if (next.length) runAiCompare(next, drawer.focus)
                        else setDrawer(null)
                      },
                    }, '×')))),
                canAdd.length ? h('div', { style: { marginTop: 10, display: 'flex', gap: 6 } },
                  h('select', {
                    className: 'cxpInp', style: { height: 28, fontSize: 12 }, value: '',
                    onChange: (e) => {
                      const v = e.target.value
                      if (!v) return
                      const next = [...aiPkgs, v]
                      setSelectedPkgs(new Set(next))
                      runAiCompare(next, drawer.focus)
                    },
                  },
                    h('option', { value: '' }, '+ 再选一个插件加入对比…'),
                    canAdd.map((p) => h('option', { key: p, value: p }, p)))) : null),
              h('div', { className: 'cxpDCard' },
                h('h4', null, '分析侧重'),
                h('div', { className: 'cxpPills' },
                  [['balance', '去重精简'], ['code', '编程研发'], ['light', '轻量低载']].map(([fk, fl]) =>
                    h('button', {
                      key: fk, type: 'button',
                      className: 'cxpPill' + (drawer.focus === fk ? ' active' : ''),
                      onClick: () => runAiCompare(aiPkgs, fk),
                    }, fl)))),
              h('div', { className: 'cxpDCard', style: { borderColor: 'rgba(94,106,210,.35)' } },
                h('h4', null, '分析结论' + (drawer.result && drawer.result.model ? ' · ' + drawer.result.model : '')),
                drawer.loading ? h('p', null, '正在读取各插件说明并调用默认模型分析…') : null,
                drawer.result && drawer.result.ok ? renderMarkdown(drawer.result.analysis, true) : null,
                drawer.result && !drawer.result.ok ? h('p', { className: 'cxpErr' }, drawer.result.error || '分析失败') : null))))
      }

      /* ---- Render Modal ---- */
      const renderModal = () => {
        if (!modal) return null
        if (modal.kind === 'sync') {
          const toggleT = (name) => setModal((m) => {
            const next = new Set(m.targets)
            if (next.has(name)) next.delete(name); else next.add(name)
            return { ...m, targets: next }
          })
          return h('div', { className: 'cxpModalMask', onClick: (e) => { if (e.target === e.currentTarget) setModal(null) } },
            h('div', { className: 'cxpModal' },
              h('h3', null, '同步启用（' + modal.pkgs.length + ' 项）'),
              h('p', null, '选择要装入并启用的目标 Profile：'),
              h('div', { className: 'cxpModalBox' },
                profiles.length > 1 ? h('div', { style: { display: 'flex', justifyContent: 'flex-end' } },
                  h('button', {
                    type: 'button', className: 'cxpBtn ghost sm',
                    onClick: () => setModal((m) => {
                      const allOn = m.targets.size === profiles.length
                      return { ...m, targets: allOn ? new Set() : new Set(profiles.map((p) => p.name)) }
                    }),
                  }, modal.targets.size === profiles.length ? '清空选择' : '全选')) : null,
                h('div', { className: 'cxpOptGrid' },
                  profiles.map((pr) => {
                    const on = modal.targets.has(pr.name)
                    return h('button', {
                      key: pr.name, type: 'button',
                      className: 'cxpOptPill' + (on ? ' active' : ''),
                      onClick: () => toggleT(pr.name),
                    }, h('span', { className: 'cxpVchk' + (on ? ' checked' : '') }, on ? h(CheckIcon) : null), pr.name)
                  }))),
              h('div', { className: 'cxpModalActs' },
                h('button', { type: 'button', className: 'cxpBtn', onClick: () => setModal(null) }, t('cancel')),
                h('button', {
                  type: 'button', className: 'cxpBtn pri', disabled: busy || modal.targets.size === 0,
                  onClick: () => executeSync(modal.pkgs, [...modal.targets]),
                }, '确认同步'))))
        }

        if (modal.kind === 'move') {
          const isManageOnly = !modal.pkgs || modal.pkgs.length === 0
          const createInlineGroup = async () => {
            const gName = (modal.newName || '').trim()
            if (!gName) return
            if (gName.length > 40) return showToast('分组名最多 40 字', 'err')
            const exists = savedGroups.find((g) => g.name === gName)
            if (exists) {
              setModal((m) => (m && m.kind === 'move' ? { ...m, target: exists.name, newName: '' } : m))
              return showToast('已选中已有分组：' + exists.name)
            }
            try {
              const res = await apiPost('groups', { groups: [...savedGroups, { name: gName, packages: [] }] })
              setState((s) => (s.data ? { ...s, data: { ...s.data, groups: res.groups } } : s))
              setModal((m) => (m && m.kind === 'move' ? { ...m, target: gName, newName: '' } : m))
              showToast('已新建并选中：' + gName)
            } catch (e) { showToast(String(e.message || e), 'err') }
          }
          const renameInlineGroup = async (oldName) => {
            const nextName = (modal.editDraft || '').trim()
            if (!nextName || nextName === oldName) {
              setModal((m) => (m && m.kind === 'move' ? { ...m, editingGroup: '', editDraft: '' } : m))
              return
            }
            if (nextName.length > 40) return showToast('分组名最多 40 字', 'err')
            if (savedGroups.some((g) => g.name === nextName)) return showToast('分组名已存在：' + nextName, 'err')
            try {
              const nextGroups = savedGroups.map((g) => (g.name === oldName ? { ...g, name: nextName } : g))
              const res = await apiPost('groups', { groups: nextGroups })
              setState((s) => (s.data ? { ...s, data: { ...s.data, groups: res.groups } } : s))
              setModal((m) => (m && m.kind === 'move'
                ? { ...m, editingGroup: '', editDraft: '', target: m.target === oldName ? nextName : m.target }
                : m))
              showToast('已重命名分组：' + nextName)
            } catch (e) { showToast(String(e.message || e), 'err') }
          }
          const deleteInlineGroup = async (grpName) => {
            try {
              const nextGroups = savedGroups.filter((g) => g.name !== grpName)
              const res = await apiPost('groups', { groups: nextGroups })
              setState((s) => (s.data ? { ...s, data: { ...s.data, groups: res.groups } } : s))
              setModal((m) => (m && m.kind === 'move'
                ? { ...m, confirmDelete: '', target: m.target === grpName ? '' : m.target }
                : m))
              showToast('已删除分组「' + grpName + '」')
            } catch (e) { showToast(String(e.message || e), 'err') }
          }
          return h('div', { className: 'cxpModalMask', onClick: (e) => { if (e.target === e.currentTarget) setModal(null) } },
            h('div', { className: 'cxpModal' },
              h('h3', null, isManageOnly ? '管理插件分组' : '移入分组（' + modal.pkgs.length + ' 项）'),
              isManageOnly ? h('p', null, '删除分组仅取消归类，不会卸载插件。') : null,
              h('div', { className: 'cxpModalBox' },
                h('div', { className: 'cxpMoveList' },
                  savedGroups.map((g) => {
                    const cnt = (g.packages || []).length
                    if (modal.editingGroup === g.name) {
                      return h('div', { key: 'mv-' + g.name, className: 'cxpMoveRow' },
                        h('input', {
                          className: 'cxpInp',
                          style: { height: 26, fontSize: 12, flex: 1 },
                          value: modal.editDraft || '',
                          onChange: (e) => setModal((m) => ({ ...m, editDraft: e.target.value })),
                          onKeyDown: (e) => {
                            if (e.key === 'Enter') { e.preventDefault(); renameInlineGroup(g.name) }
                            else if (e.key === 'Escape') { e.stopPropagation(); setModal((m) => ({ ...m, editingGroup: '', editDraft: '' })) }
                          },
                        }),
                        h('button', { type: 'button', className: 'cxpBtn sm pri', onClick: () => renameInlineGroup(g.name) }, t('save')),
                        h('button', { type: 'button', className: 'cxpBtn sm ghost', onClick: () => setModal((m) => ({ ...m, editingGroup: '', editDraft: '' })) }, t('cancel')))
                    }
                    if (modal.confirmDelete === g.name) {
                      return h('div', { key: 'mv-' + g.name, className: 'cxpMoveRow', style: { borderColor: 'rgba(242,109,116,.45)', background: 'var(--cxp-err-t)' } },
                        h('span', { style: { flex: 1, fontSize: 12, color: 'var(--cxp-ink)', paddingLeft: 6 } }, '删除「' + g.name + '」？' + cnt + ' 项将移回未分组'),
                        h('button', { type: 'button', className: 'cxpBtn sm danger', onClick: () => deleteInlineGroup(g.name) }, t('confirm')),
                        h('button', { type: 'button', className: 'cxpBtn sm ghost', onClick: () => setModal((m) => ({ ...m, confirmDelete: '' })) }, t('cancel')))
                    }
                    const on = !isManageOnly && modal.target === g.name
                    return h('div', { key: 'mv-' + g.name, className: 'cxpMoveRow' + (on ? ' active' : '') },
                      h('button', {
                        type: 'button', className: 'cxpMovePick',
                        onClick: () => { if (!isManageOnly) setModal((m) => ({ ...m, target: g.name })) },
                      },
                        h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
                          g.name,
                          h('span', { style: { color: 'var(--cxp-ink-t)', fontSize: 11, marginLeft: 6 } }, cnt)),
                        !isManageOnly ? h('span', { className: 'cxpVchk' + (on ? ' checked' : '') }, on ? h(CheckIcon) : null) : null),
                      h('button', {
                        type: 'button', className: 'cxpMoveIcon', title: '重命名分组', 'aria-label': '重命名分组 ' + g.name,
                        onClick: (e) => { e.stopPropagation(); setModal((m) => ({ ...m, editingGroup: g.name, editDraft: g.name, confirmDelete: '' })) },
                      }, '✎'),
                      h('button', {
                        type: 'button', className: 'cxpMoveIcon danger', title: '删除分组', 'aria-label': '删除分组 ' + g.name,
                        onClick: (e) => {
                          e.stopPropagation()
                          if (cnt === 0) deleteInlineGroup(g.name)
                          else setModal((m) => ({ ...m, confirmDelete: g.name, editingGroup: '' }))
                        },
                      }, '×'))
                  }),
                  !isManageOnly ? h('div', { className: 'cxpMoveRow' + (modal.target === '' ? ' active' : '') },
                    h('button', {
                      type: 'button', className: 'cxpMovePick',
                      onClick: () => setModal((m) => ({ ...m, target: '' })),
                    },
                      h('span', null, t('ungrouped')),
                      h('span', { className: 'cxpVchk' + (modal.target === '' ? ' checked' : '') }, modal.target === '' ? h(CheckIcon) : null))) : null,
                  isManageOnly && savedGroups.length === 0 ? h('div', { style: { fontSize: 12, color: 'var(--cxp-ink-t)', padding: '6px 4px' } }, '暂无自定义分组，可在下方新建。') : null),
                h('div', { className: 'cxpMoveNew' },
                  h('input', {
                    className: 'cxpInp',
                    style: { height: 28, fontSize: 12 },
                    value: modal.newName || '',
                    placeholder: '或输入新分组名…',
                    onChange: (e) => setModal((m) => ({ ...m, newName: e.target.value })),
                    onKeyDown: (e) => { if (e.key === 'Enter') { e.preventDefault(); createInlineGroup() } },
                  }),
                  h('button', {
                    type: 'button', className: 'cxpBtn sm',
                    disabled: !(modal.newName || '').trim(),
                    onClick: createInlineGroup,
                  }, '+ 新建'))),
              isManageOnly
                ? h('div', { className: 'cxpModalActs', style: { justifyContent: 'space-between' } },
                    h('button', { type: 'button', className: 'cxpBtn', onClick: openAiGroupModal }, 'AI 智能分组'),
                    h('button', { type: 'button', className: 'cxpBtn pri', onClick: () => setModal(null) }, t('close')))
                : h('div', { className: 'cxpModalActs' },
                    h('button', { type: 'button', className: 'cxpBtn', onClick: () => setModal(null) }, t('cancel')),
                    h('button', {
                      type: 'button', className: 'cxpBtn pri',
                      onClick: () => {
                        const typed = (modal.newName || '').trim()
                        if (typed && typed.length > 40) return showToast('分组名最多 40 字', 'err')
                        const { pkgs, target } = modal
                        setModal(null)
                        persistGroupMove(pkgs, typed || target)
                      },
                    }, t('confirm')))))
        }

        if (modal.kind === 'aiGroup') {
          const occupiedSet = new Set()
          for (const g of savedGroups) for (const p of g.packages || []) occupiedSet.add(p)
          const ungroupedCount = basePackages.filter((p) => !occupiedSet.has(p)).length
          const existingNameSet = new Set(savedGroups.map((g) => g.name))
          const presets = ['按功能场景', '官方与扩展分离', '精简 4 大类']
          const preview = Array.isArray(modal.preview) ? modal.preview : null
          const applyPreview = async () => {
            if (!preview) return
            const nextGroups = mergePreviewGroups(savedGroups, preview, modal.targetPkgs, modal.appliedMode)
            try {
              const res = await apiPost('groups', { groups: nextGroups })
              setState((s) => (s.data ? { ...s, data: { ...s.data, groups: res.groups } } : s))
              setModal(null)
              showToast('已应用智能分组（共 ' + (res.groups || []).length + ' 个分组）')
            } catch (e) {
              setModal((m) => (m && m.kind === 'aiGroup' ? { ...m, error: String((e && e.message) || e) } : m))
            }
          }
          return h('div', { className: 'cxpModalMask', onClick: (e) => { if (e.target === e.currentTarget && !modal.loading) setModal(null) } },
            h('div', { className: 'cxpModal', style: { width: 'min(580px, 94vw)' } },
              h('h3', null, 'AI 智能分组'),
              h('p', null, modal.mode === 'all'
                ? '将替换现有全部分组；不会增删插件。'
                : '仅整理当前「未分组」插件，保留已有分组；不会增删插件。'),
              h('div', { className: 'cxpModalBox', style: { display: 'flex', flexDirection: 'column', gap: 10 } },
                h('div', { className: 'cxpOptGrid' },
                  h('button', {
                    type: 'button',
                    className: 'cxpOptPill' + (modal.mode === 'ungrouped' ? ' active' : ''),
                    disabled: modal.loading,
                    onClick: () => setModal((m) => ({ ...m, mode: 'ungrouped', error: '' })),
                  },
                    h('span', { className: 'cxpVchk' + (modal.mode === 'ungrouped' ? ' checked' : '') }, modal.mode === 'ungrouped' ? h(CheckIcon) : null),
                    '仅整理未分组 (' + ungroupedCount + ')'),
                  h('button', {
                    type: 'button',
                    className: 'cxpOptPill' + (modal.mode === 'all' ? ' active' : ''),
                    disabled: modal.loading,
                    onClick: () => setModal((m) => ({ ...m, mode: 'all', error: '' })),
                  },
                    h('span', { className: 'cxpVchk' + (modal.mode === 'all' ? ' checked' : '') }, modal.mode === 'all' ? h(CheckIcon) : null),
                    '全量重新分组 (' + basePackages.length + ')')),
                h('div', { className: 'cxpOptGrid' },
                  presets.map((p) => h('button', {
                    key: p, type: 'button',
                    className: 'cxpBtn sm' + (modal.hint === p ? ' pri' : ''),
                    disabled: modal.loading,
                    onClick: () => setModal((m) => ({ ...m, hint: m.hint === p ? '' : p })),
                  }, p))),
                h('input', {
                  className: 'cxpInp',
                  value: modal.hint || '',
                  disabled: modal.loading,
                  placeholder: '可选补充要求，例如：把搜索、文档、绘图分开…',
                  onChange: (e) => setModal((m) => ({ ...m, hint: e.target.value })),
                  onKeyDown: (e) => {
                    if (e.key === 'Enter' && !modal.loading) {
                      e.preventDefault()
                      runAiGroupRequest(modal.mode, modal.hint)
                    }
                  },
                }),
                modal.error ? h('div', { className: 'cxpWarnBox', style: { marginBottom: 0 } }, modal.error) : null,
                preview ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
                  h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: 'var(--cxp-ink-s)' } },
                    h('span', null, '预览：' + preview.length + ' 组（共 ' + modal.analyzedCount + ' 项' + (modal.model ? ' · ' + modal.model : '') + '）')),
                  h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 280, overflowY: 'auto', paddingRight: 2 } },
                    preview.length === 0
                      ? h('div', { style: { fontSize: 12, color: 'var(--cxp-ink-t)', padding: '8px 4px' } }, '已清空预览分组，点击应用将不新增任何组。')
                      : preview.map((g, idx) => {
                          const isMergeExisting = modal.appliedMode === 'ungrouped' && existingNameSet.has((g.name || '').trim())
                          return h('div', { key: 'aig-' + idx, className: 'cxpSubCard', style: { gap: 8 } },
                            h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
                              h('input', {
                                className: 'cxpInp',
                                style: { height: 26, fontSize: 12, fontWeight: 600, flex: 1 },
                                value: g.name,
                                maxLength: 40,
                                onChange: (e) => {
                                  const val = e.target.value
                                  setModal((m) => (m && m.kind === 'aiGroup' && Array.isArray(m.preview)
                                    ? { ...m, preview: m.preview.map((item, i) => (i === idx ? { ...item, name: val } : item)) }
                                    : m))
                                },
                              }),
                              isMergeExisting ? h('span', { className: 'cxpTag', style: { color: 'var(--cxp-pri-h)', borderColor: 'rgba(107,120,245,.35)' } }, '合入已有组') : null,
                              h('span', { style: { fontSize: 11, color: 'var(--cxp-ink-t)', flex: 'none' } }, (g.packages || []).length + ' 项'),
                              h('button', {
                                type: 'button',
                                className: 'cxpMoveIcon danger',
                                title: '移除此分组（组内插件留在未分组）',
                                'aria-label': '移除预览分组 ' + g.name,
                                onClick: () => setModal((m) => (m && m.kind === 'aiGroup' && Array.isArray(m.preview)
                                  ? { ...m, preview: m.preview.filter((_, i) => i !== idx) }
                                  : m)),
                              }, '×')),
                            h('div', { className: 'cxpChipWall' },
                              (g.packages || []).map((pkg) => h('span', {
                                key: pkg,
                                className: 'cxpPkgChip',
                                style: { cursor: 'default' },
                                title: (metaMap[pkg] && metaMap[pkg].description) || pkg,
                              }, pkg))))
                        }))) : null),
              h('div', { className: 'cxpModalActs', style: { justifyContent: 'space-between' } },
                h('button', {
                  type: 'button',
                  className: 'cxpBtn' + (preview ? '' : ' pri'),
                  disabled: modal.loading,
                  onClick: () => runAiGroupRequest(modal.mode, modal.hint),
                },
                  modal.loading ? h('span', { className: 'cxpSpin sm' }) : null,
                  modal.loading ? '正在分析规划…' : (preview ? '重新生成' : '生成分组方案')),
                h('div', { style: { display: 'flex', gap: 8 } },
                  h('button', { type: 'button', className: 'cxpBtn', disabled: modal.loading, onClick: () => setModal(null) }, t('cancel')),
                  preview ? h('button', {
                    type: 'button',
                    className: 'cxpBtn pri',
                    disabled: modal.loading,
                    onClick: applyPreview,
                  }, '应用分组') : null))))
        }

        if (modal.kind === 'newGroup') {
          return h('div', { className: 'cxpModalMask', onClick: (e) => { if (e.target === e.currentTarget) setModal(null) } },
            h('div', { className: 'cxpModal' },
              h('h3', null, '新建插件分组'),
              h('div', { className: 'cxpModalBox' },
                h('input', {
                  className: 'cxpInp', value: modal.name, placeholder: '例如：绘图 / 自动化 / 翻译',
                  onChange: (e) => setModal((m) => ({ ...m, name: e.target.value })),
                })),
              h('div', { className: 'cxpModalActs' },
                h('button', { type: 'button', className: 'cxpBtn', onClick: () => setModal(null) }, t('cancel')),
                h('button', {
                  type: 'button', className: 'cxpBtn pri',
                  onClick: async () => {
                    const gName = (modal.name || '').trim()
                    if (!gName) return
                    setModal(null)
                    if (savedGroups.some((g) => g.name === gName)) return showToast('分组已存在', 'err')
                    try {
                      const res = await apiPost('groups', { groups: [...savedGroups, { name: gName, packages: [] }] })
                      setState((s) => s.data ? { ...s, data: { ...s.data, groups: res.groups } } : s)
                      showToast('已新建分组：' + gName)
                    } catch (e) { showToast(String(e.message || e), 'err') }
                  },
                }, '创建'))))
        }

        if (modal.kind === 'installNew') {
          const pkgList = String(modal.pkg || '').trim().split(/[\s,，]+/).filter(Boolean)
          const badPkgs = pkgList.filter((p) => !PKG_RE.test(p))
          const isNewGrp = modal.group === '__new__'
          const newGrpName = String(modal.newGroup || '').trim()
          const grpValid = !isNewGrp || (newGrpName.length > 0 && newGrpName.length <= 40)
          const pkgsValid = pkgList.length > 0 && badPkgs.length === 0
          const uniquePkgs = [...new Set(pkgList)]
          const toggleT = (name) => setModal((m) => {
            const next = new Set(m.targets)
            if (next.has(name)) next.delete(name); else next.add(name)
            return { ...m, targets: next }
          })
          return h('div', { className: 'cxpModalMask', onClick: (e) => { if (e.target === e.currentTarget) setModal(null) } },
            h('div', { className: 'cxpModal' },
              h('h3', null, '安装新插件'),
              h('div', { className: 'cxpModalBox' },
                h('input', {
                  className: 'cxpInp', value: modal.pkg, placeholder: 'npm 包名，批量用逗号或空格分隔（例如 dsh-free-search, dsh-mineru）',
                  onChange: (e) => setModal((m) => ({ ...m, pkg: e.target.value })),
                }),
                badPkgs.length ? h('div', { style: { fontSize: 11.5, color: 'var(--cxp-err)' } }, '包名格式无效：' + badPkgs.join('、')) : null,
                (uniquePkgs.length > 1 && badPkgs.length === 0) ? h('div', { className: 'cxpChipWall' },
                  uniquePkgs.map((p) => h('span', { key: p, className: 'cxpMiniTag', style: { fontFamily: 'var(--cxp-mono)' } }, p))) : null,
                h('select', {
                  className: 'cxpInp', value: modal.group,
                  onChange: (e) => setModal((m) => ({ ...m, group: e.target.value })),
                },
                  h('option', { value: '' }, '未分组（默认）'),
                  savedGroups.map((g) => h('option', { key: g.name, value: g.name }, g.name)),
                  h('option', { value: '__new__' }, '+ 新建分组…')),
                isNewGrp ? h('input', {
                  className: 'cxpInp', value: modal.newGroup || '', maxLength: 40,
                  placeholder: '输入新分组名（最多 40 字）',
                  onChange: (e) => setModal((m) => ({ ...m, newGroup: e.target.value })),
                }) : null,
                profiles.length > 1 ? h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
                  h('span', { style: { fontSize: 12, color: 'var(--cxp-ink-s)' } }, '安装到目标 Profile（' + modal.targets.size + '/' + profiles.length + '）'),
                  h('button', {
                    type: 'button', className: 'cxpBtn ghost sm',
                    onClick: () => setModal((m) => {
                      const allOn = m.targets.size === profiles.length
                      return { ...m, targets: allOn ? new Set() : new Set(profiles.map((p) => p.name)) }
                    }),
                  }, modal.targets.size === profiles.length ? '清空' : '全选')) : null,
                h('div', { className: 'cxpOptGrid' },
                  profiles.map((pr) => {
                    const on = modal.targets.has(pr.name)
                    return h('button', {
                      key: pr.name, type: 'button',
                      className: 'cxpOptPill' + (on ? ' active' : ''),
                      onClick: () => toggleT(pr.name),
                    }, h('span', { className: 'cxpVchk' + (on ? ' checked' : '') }, on ? h(CheckIcon) : null), pr.name)
                  }))),
              h('div', { className: 'cxpModalActs' },
                h('button', { type: 'button', className: 'cxpBtn', onClick: () => setModal(null) }, t('cancel')),
                h('button', {
                  type: 'button', className: 'cxpBtn pri', disabled: !pkgsValid || !grpValid || modal.targets.size === 0,
                  onClick: async () => {
                    const grp = isNewGrp ? newGrpName : modal.group
                    const targets = [...modal.targets]
                    setModal(null)
                    // 不 await 每个 doFillOne：第一个立即开跑，其余在 runningTaskRef 上排队
                    await Promise.allSettled(uniquePkgs.map((pkg) => doFillOne(pkg, targets)))
                    if (grp) await persistGroupMove(uniquePkgs, grp)
                  },
                }, uniquePkgs.length > 1 ? '安装并启用（' + uniquePkgs.length + ' 个）' : '安装并启用'))))
        }

        if (modal.kind === 'uninstall') {
          const toggleT = (name) => setModal((m) => {
            const next = new Set(m.targets)
            if (next.has(name)) next.delete(name); else next.add(name)
            return { ...m, targets: next }
          })
          const selected = [...modal.targets]
          const step = modal.step || 1
          if (step === 2) {
            const includesLive = runningProfile && modal.targets.has(runningProfile)
            return h('div', { className: 'cxpModalMask', onClick: (e) => { if (e.target === e.currentTarget) setModal(null) } },
              h('div', { className: 'cxpModal' },
                h('h3', null, '二次确认：彻底卸载 ' + modal.pkg),
                h('div', { className: 'cxpWarnBox' },
                  h('div', { style: { fontWeight: 600, marginBottom: 4 } }, '将从以下 ' + selected.length + ' 个 Profile 彻底移除：'),
                  h('div', { style: { fontFamily: 'var(--cxp-mono)', color: 'var(--cxp-err)', marginBottom: 6 } }, selected.join('、')),
                  h('div', { style: { color: 'var(--cxp-ink-m)' } }, '将从所选 Profile 移除配置并清理本地包目录，操作不可撤销。'),
                  includesLive ? h('div', { style: { color: 'var(--cxp-warn)', marginTop: 4 } }, '包含当前运行中 Profile（' + runningProfile + '），卸载后需重启 DSH 生效。') : null),
                h('div', { className: 'cxpModalActs' },
                  h('button', { type: 'button', className: 'cxpBtn', onClick: () => setModal((m) => ({ ...m, step: 1 })) }, '上一步'),
                  h('button', { type: 'button', className: 'cxpBtn', onClick: () => setModal(null) }, t('cancel')),
                  h('button', {
                    type: 'button', className: 'cxpBtn danger', disabled: selected.length === 0,
                    onClick: async () => { const { pkg, targets } = modal; setModal(null); await doUninstall(pkg, [...targets]) },
                  }, '确认彻底卸载'))))
          }
          return h('div', { className: 'cxpModalMask', onClick: (e) => { if (e.target === e.currentTarget) setModal(null) } },
            h('div', { className: 'cxpModal' },
              h('h3', null, '彻底卸载 ' + modal.pkg),
              h('p', null, modal.options.length ? '选择要移除此插件的 Profile：' : '没有任何 Profile 安装了此插件。'),
              modal.options.length ? h('div', { className: 'cxpModalBox' },
                modal.options.length > 1 ? h('div', { style: { display: 'flex', justifyContent: 'flex-end' } },
                  h('button', {
                    type: 'button', className: 'cxpBtn ghost sm',
                    onClick: () => setModal((m) => {
                      const allOn = m.targets.size === m.options.length
                      return { ...m, targets: allOn ? new Set() : new Set(m.options) }
                    }),
                  }, modal.targets.size === modal.options.length ? '清空选择' : '全选')) : null,
                h('div', { className: 'cxpOptGrid' },
                  modal.options.map((pName) => {
                    const on = modal.targets.has(pName)
                    return h('button', {
                      key: pName, type: 'button',
                      className: 'cxpOptPill' + (on ? ' active' : ''),
                      onClick: () => toggleT(pName),
                    }, h('span', { className: 'cxpVchk' + (on ? ' checked' : '') }, on ? h(CheckIcon) : null), pName + (pName === runningProfile ? '（运行中）' : ''))
                  }))) : null,
              h('div', { className: 'cxpModalActs' },
                h('button', { type: 'button', className: 'cxpBtn', onClick: () => setModal(null) }, t('cancel')),
                modal.options.length ? h('button', {
                  type: 'button', className: 'cxpBtn danger', disabled: modal.targets.size === 0,
                  onClick: () => setModal((m) => ({ ...m, step: 2 })),
                }, '下一步') : null)))
        }

        if (modal.kind === 'createProfile') {
          const isImport = modal.base === '__import'
          return h('div', { className: 'cxpModalMask', onClick: (e) => { if (e.target === e.currentTarget) setModal(null) } },
            h('div', { className: 'cxpModal' },
              h('h3', null, '新建 / 克隆 Profile'),
              h('p', null, '基于官方基础模板新建干净环境、克隆已有 Profile，或粘贴导出的快照 JSON 导入。'),
              h('div', { className: 'cxpModalBox' },
                h('input', {
                  className: 'cxpInp', value: modal.name, placeholder: 'Profile 名称（字母/数字/连字符）',
                  onChange: (e) => setModal((m) => ({ ...m, name: e.target.value })),
                }),
                h('input', {
                  className: 'cxpInp', value: modal.label, placeholder: '用途标签（如 论文翻译专用）',
                  onChange: (e) => setModal((m) => ({ ...m, label: e.target.value })),
                }),
                h('select', {
                  className: 'cxpInp', value: modal.base,
                  onChange: (e) => setModal((m) => ({ ...m, base: e.target.value })),
                },
                  h('option', { value: '__template' }, '官方基础模板（干净空环境）'),
                  h('option', { value: '__import' }, '从搭配快照 JSON 导入…'),
                  profiles.map((p) => h('option', { key: p.name, value: p.name }, '克隆自 ' + p.name + (profileLabels[p.name] ? '（' + profileLabels[p.name] + '）' : '')))),
                isImport ? h('textarea', {
                  className: 'cxpInp cxpTextarea',
                  value: modal.snapshotText || '',
                  placeholder: '粘贴导出的 JSON 快照（含 bundles / dependencies）…',
                  onChange: (e) => setModal((m) => ({ ...m, snapshotText: e.target.value })),
                }) : null),
              h('div', { className: 'cxpModalActs' },
                h('button', { type: 'button', className: 'cxpBtn', onClick: () => setModal(null) }, t('cancel')),
                h('button', {
                  type: 'button', className: 'cxpBtn pri',
                  disabled: busy || !PROFILE_RE.test((modal.name || '').trim()) || (isImport && !(modal.snapshotText || '').trim()),
                  onClick: async () => {
                    if (runningTask) return showToast(t('taskBusy'), 'err')
                    const pName = modal.name.trim()
                    let label = modal.label.trim()
                    const base = modal.base
                    let snapshot
                    if (base === '__import') {
                      try {
                        snapshot = JSON.parse(modal.snapshotText || '')
                        if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new Error('快照必须是 JSON 对象')
                        if (!label && typeof snapshot.label === 'string') label = snapshot.label.trim()
                      } catch (e) {
                        return showToast('快照 JSON 解析失败: ' + String(e.message || e), 'err')
                      }
                    }
                    setModal(null)
                    setRunningTask({
                      action: 'createProfile',
                      label: '正在创建 Profile ' + pName,
                      sub: base !== '__template' ? '安装搭配依赖…' : '初始化 Profile 配置…',
                      step: 1,
                      total: 1,
                      targets: new Set(),
                      busyProfiles: new Set([pName]),
                      cancellable: false,
                      stopping: false,
                      startedAt: Date.now(),
                    })
                    try {
                      const res = await apiPost('profile', { action: 'create', name: pName, label, base, ...(snapshot ? { snapshot } : {}) })
                      if (res.state) patchState(res.state)
                      setActiveProfile(pName)
                      showToast(res.warning ? '已创建，但装依赖提示：' + res.warning : '已创建 Profile：' + pName, res.warning ? 'err' : 'ok')
                    } catch (e) { showToast(String(e.message || e), 'err') }
                    finally {
                      runningTaskRef.current = null
                      setRunningTask(null)
                      if (drainTaskQueueRef.current) drainTaskQueueRef.current()
                    }
                  },
                }, '创建'))))
        }

        if (modal.kind === 'cleanupUnused') {
          const step = modal.step || 1
          if (step === 2) {
            return h('div', { className: 'cxpModalMask', onClick: (e) => { if (e.target === e.currentTarget) setModal(null) } },
              h('div', { className: 'cxpModal' },
                h('h3', null, '二次确认：清理 ' + modal.profile + ' 闲置插件'),
                h('div', { className: 'cxpWarnBox' },
                  h('div', { style: { fontWeight: 600, marginBottom: 4 } }, '即将彻底卸载以下 ' + modal.pkgs.length + ' 个已停用插件：'),
                  h('div', { style: { fontFamily: 'var(--cxp-mono)', color: 'var(--cxp-err)', marginBottom: 6 } }, modal.pkgs.join('、')),
                  h('div', { style: { color: 'var(--cxp-ink-m)' } }, '将逐一从该 Profile 移除依赖与本地包目录，操作不可撤销。')),
                h('div', { className: 'cxpModalActs' },
                  h('button', { type: 'button', className: 'cxpBtn', onClick: () => setModal((m) => ({ ...m, step: 1 })) }, '上一步'),
                  h('button', { type: 'button', className: 'cxpBtn', onClick: () => setModal(null) }, t('cancel')),
                  h('button', {
                    type: 'button', className: 'cxpBtn danger', disabled: busy,
                    onClick: async () => { const { profile, pkgs } = modal; setModal(null); await doCleanupUnused(profile, pkgs) },
                  }, '确认全部清理'))))
          }
          return h('div', { className: 'cxpModalMask', onClick: (e) => { if (e.target === e.currentTarget) setModal(null) } },
            h('div', { className: 'cxpModal' },
              h('h3', null, '清理 ' + modal.profile + ' 已停用插件'),
              h('p', null, '以下 ' + modal.pkgs.length + ' 个插件已安装但未启用，可一键卸载释放磁盘：'),
              h('div', { className: 'cxpModalBox', style: { maxHeight: 220, overflowY: 'auto' } },
                modal.pkgs.map((pkg) => h('div', { key: pkg, style: { fontFamily: 'var(--cxp-mono)', fontSize: 12, color: 'var(--cxp-ink-m)' } }, pkg))),
              h('div', { className: 'cxpModalActs' },
                h('button', { type: 'button', className: 'cxpBtn', onClick: () => setModal(null) }, t('cancel')),
                h('button', {
                  type: 'button', className: 'cxpBtn danger', disabled: busy,
                  onClick: () => setModal((m) => ({ ...m, step: 2 })),
                }, '下一步'))))
        }

        if (modal.kind === 'exportSnapshot') {
          return h('div', { className: 'cxpModalMask', onClick: (e) => { if (e.target === e.currentTarget) setModal(null) } },
            h('div', { className: 'cxpModal' },
              h('h3', null, modal.name + ' 搭配快照 JSON'),
              h('p', null, '可复制此 JSON 用于在其他环境「从搭配快照 JSON 导入」新建 Profile：'),
              h('div', { className: 'cxpModalBox' },
                h('textarea', { className: 'cxpInp cxpTextarea', readOnly: true, value: modal.text })),
              h('div', { className: 'cxpModalActs' },
                h('button', { type: 'button', className: 'cxpBtn', onClick: () => setModal(null) }, t('close')),
                h('button', {
                  type: 'button', className: 'cxpBtn pri',
                  onClick: async () => {
                    const ok = await copyText(modal.text)
                    showToast(ok ? '已复制快照 JSON' : '请手动全选复制', ok ? 'ok' : 'err')
                  },
                }, '复制 JSON'))))
        }

        if (modal.kind === 'renameProfile') {
          return h('div', { className: 'cxpModalMask', onClick: (e) => { if (e.target === e.currentTarget) setModal(null) } },
            h('div', { className: 'cxpModal' },
              h('h3', null, '设置 ' + modal.name + ' 用途标签'),
              h('div', { className: 'cxpModalBox' },
                h('input', {
                  className: 'cxpInp', value: modal.label, placeholder: '例如：日常编码 / 文档写作（留空清除）',
                  onChange: (e) => setModal((m) => ({ ...m, label: e.target.value })),
                })),
              h('div', { className: 'cxpModalActs' },
                h('button', { type: 'button', className: 'cxpBtn', onClick: () => setModal(null) }, t('cancel')),
                h('button', {
                  type: 'button', className: 'cxpBtn pri',
                  onClick: async () => {
                    const { name: pName, label } = modal
                    setModal(null)
                    try {
                      const res = await apiPost('profile', { action: 'rename', name: pName, label })
                      if (res.state) patchState(res.state)
                      showToast('已更新用途标签')
                    } catch (e) { showToast(String(e.message || e), 'err') }
                  },
                }, t('save')))))
        }

        if (modal.kind === 'editNote') {
          const canClear = Boolean(String(modal.text || '').trim() || notes[modal.pkg])
          return h('div', { className: 'cxpModalMask', onClick: (e) => { if (e.target === e.currentTarget) setModal(null) } },
            h('div', { className: 'cxpModal' },
              h('h3', null, '编辑插件备注'),
              h('p', { style: { fontFamily: 'var(--cxp-mono)', fontSize: 12 } }, modal.pkg),
              h('div', { className: 'cxpModalBox' },
                h('textarea', {
                  className: 'cxpInp cxpNoteTextarea',
                  maxLength: 1000,
                  value: modal.text,
                  placeholder: t('notePlaceholder'),
                  onChange: (e) => setModal((m) => ({ ...m, text: e.target.value })),
                  onKeyDown: async (e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault()
                      const ok = await saveNote(modal.pkg, modal.text)
                      if (ok) setModal(null)
                    }
                  },
                }),
                h('div', { className: 'cxpNoteCount' }, String(modal.text || '').length + ' / 1000')),
              h('div', { className: 'cxpModalActs' },
                canClear ? h('button', {
                  type: 'button', className: 'cxpBtn ghost', style: { marginRight: 'auto' },
                  onClick: async () => {
                    const ok = await saveNote(modal.pkg, '')
                    if (ok) setModal(null)
                  },
                }, t('clearNote')) : null,
                h('button', { type: 'button', className: 'cxpBtn', onClick: () => setModal(null) }, t('cancel')),
                h('button', {
                  type: 'button', className: 'cxpBtn pri',
                  onClick: async () => {
                    const ok = await saveNote(modal.pkg, modal.text)
                    if (ok) setModal(null)
                  },
                }, t('save')))))
        }

        if (modal.kind === 'deleteProfile') {
          return h('div', { className: 'cxpModalMask', onClick: (e) => { if (e.target === e.currentTarget) setModal(null) } },
            h('div', { className: 'cxpModal' },
              h('h3', null, '删除 Profile：' + modal.name),
              h('p', { style: { color: 'var(--cxp-err)' } }, '将永久删除该 Profile 目录及独立配置。请输入 ' + modal.name + ' 确认：'),
              h('div', { className: 'cxpModalBox' },
                h('input', {
                  className: 'cxpInp', value: modal.confirmInput, placeholder: '输入 ' + modal.name,
                  onChange: (e) => setModal((m) => ({ ...m, confirmInput: e.target.value })),
                })),
              h('div', { className: 'cxpModalActs' },
                h('button', { type: 'button', className: 'cxpBtn', onClick: () => setModal(null) }, t('cancel')),
                h('button', {
                  type: 'button', className: 'cxpBtn danger', disabled: busy || modal.confirmInput.trim() !== modal.name,
                  onClick: async () => {
                    if (runningTask) return showToast(t('taskBusy'), 'err')
                    const pName = modal.name
                    setModal(null)
                    setRunningTask({
                      action: 'deleteProfile',
                      label: '正在删除 Profile ' + pName,
                      sub: '清理目录与配置…',
                      step: 1,
                      total: 1,
                      targets: new Set(),
                      busyProfiles: new Set([pName]),
                      cancellable: false,
                      stopping: false,
                      startedAt: Date.now(),
                    })
                    try {
                      const res = await apiPost('profile', { action: 'delete', name: pName })
                      if (res.state) {
                        patchState(res.state)
                        const first = res.state.profiles && res.state.profiles[0]
                        setActiveProfile(first ? first.name : '')
                      }
                      showToast('已删除 Profile：' + pName)
                    } catch (e) { showToast(String(e.message || e), 'err') }
                    finally {
                      runningTaskRef.current = null
                      setRunningTask(null)
                      if (drainTaskQueueRef.current) drainTaskQueueRef.current()
                    }
                  },
                }, '永久删除'))))
        }

        if (modal.kind === 'cloneFrom') {
          const targetPr = profiles.find((p) => p.name === modal.target)
          const others = profiles.filter((p) => p.name !== modal.target)
          return h('div', { className: 'cxpModalMask', onClick: (e) => { if (e.target === e.currentTarget) setModal(null) } },
            h('div', { className: 'cxpModal' },
              h('h3', null, '从其他 Profile 引入搭配到 ' + modal.target),
              h('p', null, '只增不删，把源 Profile 已启用的插件补齐到 ' + modal.target + '：'),
              h('div', { className: 'cxpModalBox' },
                others.map((o) => {
                  const toAdd = basePackages.filter((pkg) => stateOf(o, pkg) === 'on' && targetPr && stateOf(targetPr, pkg) !== 'on')
                  return h('div', { key: o.name, style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
                    h('span', null, h('b', null, o.name), h('span', { style: { color: 'var(--cxp-ink-t)', marginLeft: 6 } }, '可补入 ' + toAdd.length + ' 个')),
                    h('button', {
                      type: 'button', className: 'cxpBtn sm', disabled: busy || toAdd.length === 0,
                      onClick: () => executeSync(toAdd, [modal.target]),
                    }, '引入'))
                })),
              h('div', { className: 'cxpModalActs' },
                h('button', { type: 'button', className: 'cxpBtn', onClick: () => setModal(null) }, t('close')))))
        }

        // Generic Confirm Modal
        return h('div', { className: 'cxpModalMask', onClick: (e) => { if (e.target === e.currentTarget) setModal(null) } },
          h('div', { className: 'cxpModal' },
            h('h3', null, modal.title),
            h('p', null, modal.desc),
            h('div', { className: 'cxpModalActs' },
              h('button', { type: 'button', className: 'cxpBtn', onClick: () => setModal(null) }, t('cancel')),
              h('button', { type: 'button', className: 'cxpBtn ' + (modal.danger ? 'danger' : 'pri'), onClick: modal.onConfirm }, modal.actionLabel || t('confirm')))))
      }

      /* ---- Shell ---- */
      const topbar = h('header', { className: 'cxpTopbar' },
        h('div', { className: 'cxpTopL' },
          h('h2', { className: 'cxpBrand' },
            h('span', { className: 'cxpBrandMark' }, h(GridIcon, { size: 11 })),
            h('span', null, t('title'))),
          h('nav', { className: 'cxpSegTabs', role: 'tablist' },
            h('button', { type: 'button', className: 'cxpSegTab' + (tab === 'matrix' ? ' active' : ''), onClick: () => setTab('matrix') }, t('tabMatrix')),
            h('button', { type: 'button', className: 'cxpSegTab' + (tab === 'profiles' ? ' active' : ''), onClick: () => setTab('profiles') }, t('tabProfiles')))),
        h('div', { className: 'cxpTopR', onClick: (e) => e.stopPropagation() },
          h('button', {
            type: 'button', className: 'cxpBtn pri',
            onClick: () => setModal({ kind: 'move', pkgs: [], target: '' }),
          }, t('manageGroups')),
          h('button', { type: 'button', className: 'cxpBtn', onClick: () => load(true), disabled: state.status === 'loading' }, t('refresh')),
          h('button', { type: 'button', className: 'cxpBtn cxpMoreBtn', onClick: () => setTopMenuOpen((v) => !v) },
            t('more'),
            unreadError ? h('span', { className: 'cxpRedDot', title: t('unreadErrorsHint'), 'aria-label': t('unreadErrorsHint') }) : null),
          topMenuOpen ? h('div', { className: 'cxpMenu', style: { top: 36 } },
            h('button', {
              type: 'button', className: 'cxpMenuItem',
              onClick: () => { setTopMenuOpen(false); setModal({ kind: 'installNew', pkg: '', group: '', newGroup: '', targets: new Set(profiles.map((p) => p.name)) }) },
            }, t('installNew')),
            h('div', { className: 'cxpMenuSep' }),
            h('button', { type: 'button', className: 'cxpMenuItem', onClick: openAiGroupModal }, t('aiGroup')),
            h('button', { type: 'button', className: 'cxpMenuItem', onClick: () => { setTopMenuOpen(false); setShowOfficial((v) => !v) } },
              h('span', null, t('showOfficial')), h('span', { style: { color: 'var(--cxp-pri)' } }, showOfficial ? '✓' : '')),
            hiddenSet.size > 0 ? h('button', { type: 'button', className: 'cxpMenuItem', onClick: () => { setTopMenuOpen(false); setShowHidden((v) => !v) } },
              h('span', null, t('showHidden') + ' (' + hiddenSet.size + ')'), h('span', { style: { color: 'var(--cxp-pri)' } }, showHidden ? '✓' : '')) : null,
            h('div', { className: 'cxpMenuSep' }),
            h('button', { type: 'button', className: 'cxpMenuItem', onClick: () => openLogsDrawer(false) },
              h('span', null, t('openLogs')),
              unreadError ? h('span', { className: 'cxpRedDot', title: t('unreadErrorsHint') }) : null),
            h('button', {
              type: 'button', className: 'cxpMenuItem',
              onClick: () => {
                setTopMenuOpen(false)
                setTheme((cur) => {
                  const next = cur === 'dark' ? 'light' : 'dark'
                  try { if (typeof localStorage !== 'undefined') localStorage.setItem(THEME_KEY, next) } catch { /* ignore */ }
                  return next
                })
              },
            }, theme === 'dark' ? '切换为浅色主题' : '切换为深色主题')) : null))

      let content
      let isMatrixView = false
      if (state.status === 'loading' && state.data === null) {
        content = h('div', { className: 'cxpPanel' }, h('div', { className: 'cxpEmpty' }, t('loading')))
      } else if (state.status === 'error') {
        content = h('div', { className: 'cxpPanel' },
          h('div', { className: 'cxpEmpty' },
            h('span', { className: 'cxpErr' }, state.error),
            h('button', { type: 'button', className: 'cxpBtn pri', onClick: load }, t('retry'))))
      } else if (profiles.length === 0) {
        content = h('div', { className: 'cxpPanel' }, h('div', { className: 'cxpEmpty' }, t('noProfiles')))
      } else {
        isMatrixView = tab === 'matrix'
        content = tab === 'matrix' ? renderMatrix() : renderProfiles()
      }

      const selList = [...selectedPkgs].filter((p) => basePackages.includes(p))
      const allSelFav = selList.length > 0 && selList.every((p) => favSet.has(p))
      const dock = tab === 'matrix' && selList.length > 0 ? h('div', { className: 'cxpDock' },
        h('span', { className: 'cxpDockCnt' }, t('selectedCount', selList.length)),
        h('button', { type: 'button', className: 'cxpBtn pri sm', onClick: () => runAiCompare(selList, 'balance') }, t('aiCompareN', selList.length)),
        h('button', { type: 'button', className: 'cxpBtn sm', onClick: () => openSyncModal(selList) }, t('batchSync')),
        h('button', { type: 'button', className: 'cxpBtn sm', onClick: () => setModal({ kind: 'move', pkgs: selList, target: savedGroups[0] ? savedGroups[0].name : '' }) }, t('batchMove')),
        h('button', { type: 'button', className: 'cxpBtn sm', onClick: () => doBatchFav(selList, !allSelFav) }, allSelFav ? '取消好用' : '★ 标好用'),
        h('button', { type: 'button', className: 'cxpBtn ghost sm', onClick: () => setSelectedPkgs(new Set()) }, '清空')) : null

      const renderRowMenu = () => {
        if (!openMenu) return null
        const pkg = openMenu.pkg
        const isHidden = hiddenSet.has(pkg)
        return h('div', { className: 'cxpMenu', style: openMenu.style, onClick: (e) => e.stopPropagation() },
          h('button', { type: 'button', className: 'cxpMenuItem', onClick: () => openDetailDrawer(pkg) }, t('viewDetail')),
          h('button', { type: 'button', className: 'cxpMenuItem', onClick: () => { setOpenMenu(null); setModal({ kind: 'editNote', pkg, text: notes[pkg] || '' }) } }, notes[pkg] ? t('editNote') : t('addNote')),
          h('button', { type: 'button', className: 'cxpMenuItem', onClick: () => openSyncModal([pkg]) }, t('syncToProfiles')),
          h('button', { type: 'button', className: 'cxpMenuItem', onClick: () => { const secId = openMenu.secId; setOpenMenu(null); setModal({ kind: 'move', pkgs: [pkg], target: secId }) } }, t('moveToGroup')),
          h('button', { type: 'button', className: 'cxpMenuItem', onClick: () => { setOpenMenu(null); doToggleHide(pkg) } }, isHidden ? t('unhidePkg') : t('hidePkg')),
          !isBuiltin(pkg) ? h('div', { className: 'cxpMenuSep' }) : null,
          !isBuiltin(pkg) ? h('button', {
            type: 'button', className: 'cxpMenuItem danger',
            onClick: () => {
              setOpenMenu(null)
              const installedOn = profiles.filter((pr) => stateOf(pr, pkg) !== 'none').map((pr) => pr.name)
              setModal({ kind: 'uninstall', pkg, targets: new Set(), options: installedOn, step: 1 })
            },
          }, t('uninstallPkg')) : null)
      }

      return h('div', { className: 'cxp' + (theme === 'light' ? ' cxpLight' : ''), onScroll: () => { if (openMenu) setOpenMenu(null) } },
        h('div', { className: 'cxpShell' + (isMatrixView ? ' cxpMatrixMode' : '') }, topbar, content, dock),
        renderRowMenu(),
        renderDrawer(),
        renderModal(),
        (toast || runningTask) ? h('div', { className: 'cxpToastStack' },
          toast ? h('div', { className: 'cxpToast ' + toastKind, role: 'status' },
            h('span', null, toast),
            toastKind === 'err' ? h('button', {
              type: 'button',
              className: 'cxpToastLink',
              onClick: () => { setToast(''); openLogsDrawer(true) },
            }, t('viewLogDetail')) : null) : null,
          runningTask ? h(RunningCapsule, {
            task: runningTask,
            elapsedSec,
            onStop: () => {
              cancelTaskRef.current = true
              setRunningTask((cur) => (cur ? { ...cur, stopping: true, sub: t('stoppingHint') } : cur))
            },
          }) : null) : null)
    }

    function RootApp() {
      return h(ErrorBoundary, null, h(App))
    }

    return {
      inject: ['slots', 'locale'],
      classify,
      parseNote,
      isBuiltin,
      mergePreviewGroups,
      stateOf,
      hasDiffAcross,
      calcMenuPos,
      renderMarkdown,
      formatDiagnostics,
      RunningCapsule,
      ErrorFallback,
      ErrorBoundary,
      App,
      RootApp,
      apply: function* (ctx) {
        ctx.effect(() => injectCss(), 'dsh-cross-profile: stylesheet')
        ctx.effect(() => ctx.locale.register(NS, DICT), 'dsh-cross-profile: dictionaries')
        yield ctx.slots.inject(
          'main',
          () => ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS }, RootApp),
        )
        yield ctx.slots.inject(
          'sidebar.panellist',
          () => ctx.slots.register({ name: 'sidebar.panellist', id: PANEL_ID, order: 7, label: () => t('label'), locale: NS }, GridIcon),
        )
      },
    }
  },
})
