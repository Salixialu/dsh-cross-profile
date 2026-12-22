# 跨 Profile 插件搭配 — 详细说明

> 非官方社区插件，未经安全审计。界面截图见 [docs/screenshots](screenshots/)。

左侧栏「跨 profile 插件」打开一整页，包含两个页签：**全局矩阵** 和 **Profile 管理**。这个插件只管「插件存在与搭配」，不做版本更新管理。

## 矩阵与三种状态

行是包、列是 profile。每格是一枚状态按钮：

| 格子 | 含义 | 点击后 |
|---|---|---|
| **● 已启用**（绿） | 包在目标 profile 的 `dsh.profile.bundles` 中 | 从 bundles 摘掉（停用）；只改 manifest，不删磁盘上的包 |
| **○ 已停用**（灰框） | 已安装但不在 bundles | 追加进 bundles（启用） |
| **—**（未安装，悬停显示「+ 装入」） | 该 profile 既没装也没挂载 | 二次确认后调 `dsh plugin --profile <名> add <源>` 装入 |

列头下方显示该 profile 的用途备注与已启用数；当前运行中的 profile 带绿点。点击列头可以只显示该 profile 有装/可用的插件，再点取消。

官方自带包（`@deepseek-ai/*`）默认隐藏，不计入计数和「有差异」筛选；可在「更多」里切换显示官方插件 / 显示已屏蔽。

## 全局矩阵能做什么

- **搜索与筛选**：按插件名/用途过滤；「全部」「★ 好用」「有差异」三个计数筛选器。点列头可再按单个 Profile 聚焦。
- **启停与装入**：点状态格子即可启停；未安装需确认后走 `dsh plugin add`。选中多个插件后可打开「AI 对比这 N 个」「同步到 Profile」或「移入分组」。
- **分组**：点「更多 → 新建分组」建组；拖动行首握柄把插件移入其他分组；组头可折叠，或对整组全选/取消全选。组头若提示「某几个 profile 同时启用多个」，说明这组里有两个插件在那些 profile 中同时启用，可能功能重叠。
- **★ 好用**：点星标把常用插件标记为「好用」，顶部「★ 好用」可以只看它们。
- **屏蔽**：行尾「⋯」菜单里的「屏蔽该插件」把它默认从矩阵隐藏；「显示已屏蔽」可恢复查看。
- **同步到多个 Profile**：行尾「同步」或批量「同步到 Profile」，在弹出的多选面板里勾选目标：已停用的启用、未安装的调用 CLI 装入。
- **彻底卸载（删包）**：行尾「⋯」菜单或 Profile 管理页行尾的「卸载」会二次确认后调用 `dsh plugin --profile <名> remove <包>`；DSH 基础包被保护。

## 详情抽屉与 AI 对比

- **读介绍**：点击插件名称（或「⋯ → 查看插件介绍」）打开右侧抽屉。内容来自该包在本机的 README / 元数据，自动清洗掉远程徽章，只加载包内本地图片；同时列出能力声明与各 Profile 的搭配状态。可在抽屉里填写个人备注、标好用、跳仓库主页。
- **AI 对比**：矩阵里勾选 1–12 个插件（可跨分组），点「AI 对比」。抽屉中先展示已选插件，可移除或继续添加；分析侧重有「去重精简」「编程研发」「轻量低载」。后端会收集所选插件的本地摘要并调用宿主默认模型，以流式方式返回对比建议。若模型未配置或调用失败会提示错误。

## Profile 管理

- **+ 新建 / 克隆**：可以基于官方基础模板新建一个干净 profile，或选择已有 profile 克隆其依赖、bundles 和 `dsh` 附加配置；可填写用途备注。
- **备注**：修改 profile 的用途说明（最多 60 字），显示在矩阵列头、Profile 列表与详情抽屉。
- **引入其他搭配…**：把一个源 profile 中的插件批量引入当前 profile（启用或装入）。
- **删除**：必须输入 profile 名确认；当前正在运行的 profile 禁止删除。删除会递归移除该 profile 目录。

## 它改的是哪些文件

- 挂载/停用改目标 profile 的 `package.json` 中 `dsh.profile.bundles`；装入/卸载走 `dsh plugin add|remove`，由 DSH（pnpm）维护依赖和 `node_modules`。
- 首次写入 `package.json` 前会生成一份 `package.json.bak`，已有备份时不覆盖。
- **不碰** `cordis.patch.yml`。
- **不直接删除** `node_modules`。
- 用户配置（favorites、groups、hidden、notes、profileLabels）保存在 `<DSH_HOME>/cross-profile.json`；旧 `<DSH_HOME>/cross-profile-notes.json` 在首次读取时自动迁移。`<DSH_HOME>` 默认是 `~/.dsh`，可用环境变量 `DSH_HOME` 覆盖。

## 声明的能力

`package.json` 声明 `fs:read`、`fs:write`、`subprocess`、`network:egress`、`network:ingress`，并带 `remote-access` 标签。其中 `subprocess` 与 `network:ingress` 实际在用，但部分静态检查只识别 `ctx.subprocess` / `ctx.webServer` 字面量：

- **subprocess**：实现用 `node:child_process` 的 `spawn` 调用 `dsh plugin`；未走 `ctx.subprocess` 门面。
- **network:ingress**：实现用 `ctx.inject(['webServer'])` 取 web 上下文再 `server.register(route)` 注册仅本机回环访问的路由；未命中 `ctx.webServer` 字面量。
- **network:egress**：通过宿主 `ctx.llm` 调用默认模型进行 AI 对比；使用进程级网络出口。

不要为了消除静态 WARN 删除这些真实声明。官方包目录默认按 `APPDATA/npm/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai` 推断；也可用 `DSH_OFFICIAL_NODE_MODULES` 覆盖（测试用它隔离真实环境）。

## 必须知道的限制

- **重启才生效**：改动落在磁盘上的 manifest，运行中的 profile 读的是启动快照；如果它正在运行，退出时可能把内存里的旧 manifest 写回覆盖你的改动。建议先关闭目标 profile 再调整。
- **禁用 ≠ 删除**：切到未挂载只从 bundles 移除；要释放磁盘或移除依赖，用行尾「卸载」或 CLI `dsh plugin --profile <名> remove <包>`。
- **装入依赖环境**：未安装插件补齐走 CLI，需要 `dsh` 在 PATH、pnpm 与 npm registry 可达；失败会如实报告，不会假装成功。
- **基础包保护**：`@deepseek-ai/dsh-base`、`@deepseek-ai/dsh-web-app`、`@deepseek-ai/dsh-headless` 拒绝卸载。
- **数据按名字索引**：分组/备注/屏蔽按包名或 profile 名存储；包改名后旧记录不会自动迁移。删除 profile 会清理其用途备注，但分组内历史包名仍在配置中。
- **AI 结论仅供辅助**：由当前 DSH 默认模型生成，可能不准确；插件说明中的外部命令/文本只作为资料，不应盲信。应用前请自行核对。
- **非官方**：本项目不是 DeepSeek 官方插件，未经独立审计或认证，不提供担保。
