# 跨 Profile 插件搭配 — 详细说明

> 非官方社区插件，未经安全审计。界面截图见 [docs/screenshots](screenshots/)。

左侧栏「跨 profile 插件」打开一整页，包含两个页签：**全局矩阵** 和 **Profile 管理**。这个插件只管「插件存在与搭配」，不做版本更新管理。

## 矩阵与三种状态

行是包、列是 profile。每格是一枚状态按钮：

| 格子 | 含义 | 点击后 |
|---|---|---|
| **● 已启用**（绿） | 包在目标 profile 的 `dsh.profile.bundles` 中 | 从 bundles 摘掉（停用）；只改 manifest，不删磁盘上的包 |
| **○ 已停用**（灰框） | 已安装但不在 bundles | 追加进 bundles（启用） |
| **—**（未安装，悬停显示「+ 装入」） | 该 profile 既没装也没挂载 | 二次确认后装入并启用 |

列头下方显示该 profile 的用途备注与已启用数；当前运行中的 profile 带绿点。点击列头可以只显示该 profile 有装/可用的插件，再点取消。

官方自带包（`@deepseek-ai/*`）默认隐藏，不计入计数和「有差异」筛选；可在「更多」里切换显示官方插件 / 显示已屏蔽。

## 全局矩阵能做什么

- **搜索与筛选**：按插件名/用途过滤；「全部」「★ 好用」「有差异」三个计数筛选器。
- **启停与装入**：点状态格子即可启停；未安装需确认后装入。选中多个插件后可打开「AI 对比这 N 个」「同步到 Profile」「移入分组」。
- **分组**：点「更多 → 新建分组」建组；拖动行首握柄把插件移入其他分组；组头可折叠，或对整组全选/取消全选。
- **★ 好用**：点星标把常用插件标记为「好用」，顶部「★ 好用」可以只看它们。
- **屏蔽**：行尾「⋯」菜单里的「屏蔽该插件」把它默认从矩阵隐藏；「显示已屏蔽」可恢复查看。
- **同步到多个 Profile**：行尾「同步」或批量「同步到 Profile」，在弹出的多选面板里勾选目标：已停用的启用、未安装的装入并启用。
- **彻底卸载（删包）**：行尾「⋯」菜单或 Profile 管理页行尾的「卸载」会二次确认；DSH 基础包被保护。

## 安装、卸载与长任务

- **桌面 profile 走 pnpm**：目标 profile 名称为 `desktop`（不区分大小写）时，装入直接在本机执行 `pnpm add <spec>`，卸载执行 `pnpm remove <pkg>`，绕开 DSH CLI 对桌面 profile 的独占校验。装入后，如果该包声明了 `dsh.bundle`，会自动挂载到 profile 的 `bundles`。其他 profile 仍调用 `dsh plugin --profile <名> add|remove <包>`。
- **彻底卸载**：先在所有目标 profile 停用，再移除依赖与 `node_modules` 中的包目录，并清理空的 `@scope` 目录。只在 `bundles`/`node_modules` 里、不在 `dependencies` 的残留包也能直接清理。若某包在所有 profile 都不再使用，会清理它的收藏、屏蔽和分组条目。
- **长任务进度**：批量装入、卸载或同步时逐项串行执行；右下角运行胶囊显示当前动作、目标、`(步骤/总数)` 与已耗时。存在运行中任务时，会禁用冲突按钮并在单元格显示旋转的「处理中…」，避免重复操作。
- **停止后续**：多步任务可点「停止后续」。插件会等当前子进程安全结束（不中断正在落盘的步骤），然后跳过剩余步骤；提示会汇总已完成、跳过和失败的数量，并写入日志。停止过程中按钮显示「正在收尾…」。

## 运行日志、崩溃兜底与诊断

- **入口**：「更多 → 运行日志与报错」打开右侧日志抽屉；操作失败的 toast 也可点「查看详情」直接进入并过滤报错。
- **范围**：最近 200 条操作记录（最新在前），包括装入、卸载、同步、启停、Profile 操作、AI 对比与配置异常；每条含时间、级别（OK / WARN / ERR）、动作、目标、耗时和摘要。子进程输出可在「展开输出」查看（详情最多 8,000 字符）。
- **环境摘要**：当前运行 profile、profile 总数/名称、Node 版本、平台架构、插件版本、`DSH_HOME` 和日志文件位置。
- **操作**：全部 / 仅看报错、刷新、清空日志、复制诊断信息。
- **复制诊断信息**：仅在用户点击时，把环境摘要、最近最多 30 条日志（含输出详情前 1,200 字符）、错误栈、插件版本与少量浏览器信息写入系统剪贴板；不会自动上传。分享前请检查本机路径、命令输出等敏感内容。
- **错误边界**：面板渲染发生异常时由 `ErrorBoundary` 接住并记录，不再整页白屏。兜底页提供「重试」与复制诊断；正常时不影响界面。
- **日志降级**：如果后端日志接口不可用（例如刚更新插件但宿主尚未重启），抽屉会显示客户端内存中最近最多 50 条请求/渲染错误，并提示重启。

## 详情抽屉与 AI 对比

- **读介绍**：点击插件名称（或「⋯ → 查看插件介绍」）打开右侧抽屉。内容来自该包在本机的 README / 元数据，自动清洗掉远程徽章，只加载包内本地图片；同时列出能力声明与各 Profile 的搭配状态。可在抽屉里填写个人备注、标好用、跳仓库主页。
- **AI 对比**：矩阵里勾选 1–12 个插件（可跨分组），点「AI 对比」。抽屉中先展示已选插件，可移除或继续添加；分析侧重有「去重精简」「编程研发」「轻量低载」。后端会收集所选插件的本地摘要并调用宿主默认模型，以流式方式返回对比建议。若模型未配置或调用失败会提示错误并记录日志。

## Profile 管理

- **+ 新建 / 克隆**：可以基于官方基础模板新建一个干净 profile，或选择已有 profile 克隆其依赖、bundles 和 `dsh` 附加配置；可填写用途备注。
- **备注**：修改 profile 的用途说明（最多 60 字），显示在矩阵列头、Profile 列表与详情抽屉。
- **引入其他搭配…**：把一个源 profile 中的插件批量引入当前 profile（启用或装入）。
- **删除**：必须输入 profile 名确认；当前正在运行的 profile 禁止删除。删除会递归移除该 profile 目录并清理其用途备注。

## 它改的是哪些文件

- 挂载/停用改目标 profile 的 `package.json` 中 `dsh.profile.bundles`。
- 装入/卸载：`desktop` 直接走 pnpm；其余走 `dsh plugin add|remove`。彻底卸载会清理对应 profile 的 `node_modules/<包>` 和空的 `@scope` 目录。
- **原子写入与备份**：插件配置和目标 profile 的 `package.json` 都先写 `*.tmp` 再 rename 替换；每次写入 `package.json` 前把上一版复制为同目录的 `package.json.bak`（下一次写入覆盖为更新的上一版，不是多版本备份）。
- **不碰** `cordis.patch.yml`；停用/切回未挂载不会删除 `node_modules`。
- 用户配置（favorites、groups、hidden、notes、profileLabels）保存在 `<DSH_HOME>/cross-profile.json`；旧 `<DSH_HOME>/cross-profile-notes.json` 在首次读取时自动迁移。
- 日志保存在 `<DSH_HOME>/cross-profile.log.jsonl`，最多 200 条。
- `<DSH_HOME>` 默认是 `~/.dsh`，可用环境变量 `DSH_HOME` 覆盖。

## 声明的能力与隐私

`package.json` 声明 `fs:read`、`fs:write`、`subprocess`、`network:egress`、`network:ingress`，并带 `remote-access` 标签。其中 `subprocess` 与 `network:ingress` 实际在用，但部分静态检查只识别 `ctx.subprocess` / `ctx.webServer` 字面量：

- **subprocess**：实现用 `node:child_process` 的 `spawn` 调用 `dsh plugin` 或 `pnpm`；未走 `ctx.subprocess` 门面。
- **network:ingress**：实现用 `ctx.inject(['webServer'])` 取 web 上下文再 `server.register(route)` 注册仅本机回环访问的路由（包括日志读取/清空/追加接口）；未命中 `ctx.webServer` 字面量。
- **network:egress**：通过宿主 `ctx.llm` 调用默认模型进行 AI 对比；使用进程级网络出口。

不要为了消除静态 WARN 删除这些真实声明。官方包目录默认按 `APPDATA/npm/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai` 推断；也可用 `DSH_OFFICIAL_NODE_MODULES` 覆盖（测试用它隔离真实环境）。

日志与诊断数据只在本机：插件不会上传日志，也不会把 profile 数据发给第三方。AI 对比时只把所选插件的说明交给 DSH 配置的默认模型服务。只有点击「复制诊断信息」才会写入剪贴板，「清空日志」会清空 `<DSH_HOME>/cross-profile.log.jsonl`。

## 必须知道的限制

- **重启才生效**：改动落在磁盘上的 manifest，运行中的 profile 读的是启动快照；如果它正在运行，退出时可能把内存里的旧 manifest 写回覆盖你的改动。建议先关闭目标 profile 再调整。
- **停用 ≠ 删除**：切到未挂载只从 bundles 移除；要释放磁盘或移除依赖，用行尾「卸载」或 CLI `dsh plugin --profile <名> remove <包>`。
- **装入依赖环境**：未安装插件补齐需要 `dsh`（或 `desktop` 的 `pnpm`）在 PATH、pnpm 与 npm registry 可达；失败会如实报告并记入日志，不会假装成功。
- **停止不强制终止当前步骤**：点「停止后续」只会在当前子进程返回后跳过余下步骤；正在执行的 `pnpm`/`dsh` 不会被 kill。
- **基础包保护**：`@deepseek-ai/dsh-base`、`@deepseek-ai/dsh-web-app`、`@deepseek-ai/dsh-headless` 拒绝卸载。
- **数据按名字索引**：分组/备注/屏蔽按包名或 profile 名存储；包改名后旧记录不会自动迁移，删除 profile 会清理其用途备注。
- **日志不是审计或遥测**：只保留最近 200 条，可能包含本机路径和命令输出；清空不可恢复。复制诊断前请自行检查。
- **AI 结论仅供辅助**：由当前 DSH 默认模型生成，可能不准确；插件说明中的外部命令/文本只作为资料，不应盲信。应用前请自行核对。
- **非官方**：本项目不是 DeepSeek 官方插件，未经独立审计或认证，不提供担保。
