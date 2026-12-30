# 跨 Profile 插件搭配（dsh-cross-profile）

> 面向 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）的**非官方社区插件**：用 Linear 风格全局矩阵管理所有 profile 的插件搭配。

把多个 DSH profile 的插件铺成矩阵，支持筛选对比、同步、卸载、AI 选型/分组、闲置清理与快照迁移。

> 非官方插件，非 DeepSeek 官方出品或背书，未经安全审计；使用前请阅读[能力与限制](#能力与限制)。

## 截图

### 全局矩阵

![全局矩阵：按组展示插件与各 Profile 状态](docs/screenshots/matrix.png)

### 多列筛选与差异对比

![多列筛选与差异对比](docs/screenshots/compare.png)

### Profile 仪表盘

![Profile 仪表盘](docs/screenshots/profiles.png)

### 管理插件分组

![管理插件分组](docs/screenshots/groups.png)

### 运行日志与报错

![运行日志与报错](docs/screenshots/logs.png)

### 详情抽屉

![详情抽屉](docs/screenshots/detail.png)

## 功能

- **全局矩阵**：行是插件、列是 profile；显示已启用/已停用/未安装，点击启停，未安装需二次确认。运行中的列头带绿点。
- **列头筛选与多列对比**：单击列头筛选单列（工具栏给出「+ 再选一列对比」引导）；点击「多选列对比」开关或按住 `Ctrl`/`Shift` 多选列头后，点「只看所选差异」仅看状态不同的插件；支持 `/` 聚焦搜索、`×` 清空及「全部 / ★ 好用 / 有备注」叠加。
- **插件全局备注**：每个插件一条全局备注，在包名下方以独立小标签展示（保留官方简介）；支持点击标签、行悬停编辑图标、`⋯` 菜单或详情抽屉弹窗编辑（最多 1000 字，支持 `Ctrl/Cmd + Enter` 保存与一键清空），并在闲置包列表、标签墙悬停与 AI 对比选型中同步透出。
- **统一分组与录入**：所有未分配到自定义分组的插件（含新装插件）统一归入「未分组」；「安装新插件」支持默认放入未分组、选已有组或就地 `+ 新建分组…`（带包名校验与目标全选）。支持拖动握柄换组、单组折叠与工具栏「全部折叠/展开」，以及顶栏「管理分组」内联维护。
- **AI 智能分组**：在「更多 → AI 智能分组…」、管理分组弹窗或「未分组」栏右侧「AI 整理未分组」启动。默认模型读取可见插件摘要生成分组建议；可选「仅整理未分组」或「全量重新分组」，并可输入补充要求。结果先预览，可改组名、移除预览组，确认「应用分组」后才写入本地，不会装卸或启停插件。
- **批量与 AI 对比**：勾选插件可在底部悬浮栏「AI 对比」「同步启用」「移入分组」「★ 标好用 / 取消好用」；AI 对比结合本地说明与你的插件备注，从「去重精简 / 编程研发 / 轻量低载」三种视角给出选型建议。
- **详情抽屉**：点击插件名在 DSH 内读取本地 README、功能简介、能力声明与各 profile 状态；支持个人备注、标好用，标题旁有仓库主页/源码外链。
- **Profile 仪表盘**：「Profile 管理」页显示启用数、已停用/占盘数、独有插件数，侧栏显示启用/停用计数。
  - **闲置包清理**：对已停用的闲置包逐个卸载或「一键清理」，两步确认并显示进度，可停止后续。
  - **标签汇总**：分别展示「独有插件」与可折叠的「全部已启用」，点标签名打开详情。
  - **快捷操作**：「去矩阵查看 →」只看当前 Profile；「导出 JSON」复制搭配快照。
- **Profile 管理**：新建、克隆、设置「用途标签」、引入其他搭配；优先通过宿主 `profileContext` 准确识别运行中 Profile，删除需输入确认并禁止删除运行中 Profile。
- **搭配快照导出 / 导入**：「导出 JSON」复制当前 Profile 的 `bundles`、`dependencies`、名称与备注。新建/克隆时「从搭配快照 JSON 导入…」粘贴后创建**新** Profile 并装依赖；后端校验包名/版本、去重 bundles、补回官方基础 bundle，不覆盖已有 Profile。
- **长任务进度与停止**：安装、卸载、同步、闲置清理逐项串行执行；右下角进度胶囊显示步骤/总数、目标与耗时，可「停止后续」（等当前子进程收尾），运行中阻止冲突操作。
- **更可靠的安装 / 卸载**：新建 Profile 与装入前自动写入/修复标准 `pnpm-workspace.yaml`（`nodeLinker: hoisted`、`autoInstallPeers: false`），避免 pnpm 11 误装运行时内置 `@deepseek-ai/*` 预发布 peer；所有 Profile 统一走本机 `pnpm add/remove/install` 并自动同步 `bundles`，绕开旧版全局 `dsh` CLI 的错误版本拦截；遇到已落盘的 `ERR_PNPM_IGNORED_BUILDS` 核对文件后记为警告并完成挂载。彻底卸载清理依赖、`bundles`、`node_modules` 包目录与空 `@scope` 目录，仅挂 `bundles` 的残留包也能清理；基础包受保护。
- **运行日志与诊断**：「更多 → 运行日志与报错」看最近 200 条操作、耗时、环境摘要和输出，支持仅看报错、展开、清空、复制诊断；ErrorBoundary 防白屏。
- **中英双语界面**，跟随 DSH 当前语言。

## 安装

DeepSeek Harness **0.2.3+**（已验 `0.3.0-rc.3`）；仅 GitHub 分发。

```bash
dsh plugin --profile <你的 profile> add github:Salixialu/dsh-cross-profile
```

重启该 Profile 后，左侧栏出现「跨 profile 插件」。固定到最新版：

```bash
dsh plugin --profile <你的 profile> add github:Salixialu/dsh-cross-profile#v0.7.0
```

卸载：

```bash
dsh plugin --profile <你的 profile> remove @local/dsh-cross-profile
```

> 插件修改的是 Profile 磁盘配置，**重启对应 Profile 后生效**。运行中的 Profile 退出时可能写回旧 manifest，建议先关闭目标 Profile 再改。

## 使用方式

1. **看全局**：点格子启停；点列头筛选，或点工具栏「多选列对比」（及「+ 再选一列对比」）→「只看所选差异」；`/` 快速搜索，工具栏右侧可一键「全部折叠 / 展开」。
2. **整理、同步与 AI**：新插件默认入「未分组」或安装时就地选组；拖动握柄换组，「管理分组」集中维护；勾选插件在底部栏批量「同步启用 / 移入分组 / 标好用 / AI 对比」；点「AI 整理未分组」一键规划分组。
3. **清理 Profile**：「Profile 管理」看统计与闲置包，逐项或一键清理；点标签墙插件名看介绍。
4. **迁移与排查**：源 Profile「导出 JSON」→ 目标「+ 新建 / 克隆」→「从搭配快照 JSON 导入…」。失败时从「更多 → 运行日志与报错」排查；分享诊断前先检查敏感信息。

## 工作原理

- 14 条 `/api/dsh-cross-profile/*` 路由在 `server.register` 显式声明 `auth: 'required'`，由 DSH 0.2.3+ 路由准入校验登录会话，匿名请求无法进入 handler；`engines.dsh >=0.2.3` 阻止忽略该字段的旧宿主安装。handler 内的回环、Host/Origin 与同源校验仅作纵深防御。
- 读取 `<DSH_HOME>/profiles/*/package.json` 的依赖与 `dsh.profile.bundles` 判断状态；启停只改 `dsh.profile.bundles`。配置和 manifest 原子替换，每次改写前把上一版保存为 `package.json.bak`。
- 全部 Profile 统一在本机目录执行 `pnpm add/remove`（带 `dsh.bundle` 的包自动挂载），新建或导入快照有依赖时执行 `pnpm install`，并确保存在标准 `pnpm-workspace.yaml`（`nodeLinker: hoisted`、`autoInstallPeers: false`）。需要 `pnpm` 在 PATH 且可访问 npm registry。
- 不触碰 `cordis.patch.yml`；停用只改 bundles，「彻底卸载」才删包目录并清理不再使用的收藏/屏蔽/分组条目。
- 配置（favorites、groups、hidden、notes、profileLabels）存于 `<DSH_HOME>/cross-profile.json`，旧 `cross-profile-notes.json` 首次读取时自动迁移。
- 运行日志存于 `<DSH_HOME>/cross-profile.log.jsonl`（最多 200 条，输出详情单条最多 8,000 字符），仅本机读写。

## 能力与限制

- 声明 `fs:read`、`fs:write`、`subprocess`、`network:egress`、`network:ingress` 与 `remote-access`：读写本机 Profile/插件文档、启动子进程装卸包、调用默认模型做 AI 对比/分组、注册受 DSH 准入保护的本机路由。
- **AI 智能分组可能不准确**：解析时会过滤不存在的包名与跨组重复，遗漏的可见插件归入「其他插件」，合理性需预览确认。应用只改本地 `groups`；全量模式替换原有自定义分组，增量模式保留并合并同名组。
- **数据与隐私**：插件不上传日志或 Profile 数据；AI 对比发送所选插件说明与用户备注，AI 智能分组发送可见插件的名称、标题、简介、能力与备注，均由 DSH 配置的默认模型处理。日志只存本机；仅点击「复制诊断信息」/「导出 JSON」时写剪贴板（分别含最近 30 条日志与错误栈、依赖来源串；`link:` 依赖可能含本机路径）。导入会按来源装包，**不要导入不可信 JSON**；分享前请检查。
- **重启生效**：落盘的是 Profile manifest，运行中的进程不会热切换插件。
- **卸载 ≠ 停用**：切回未挂载只改 `bundles`，保留磁盘上的包；「卸载」才移除依赖并清理包目录。基础包 `@deepseek-ai/dsh-base`、`@deepseek-ai/dsh-web-app`、`@deepseek-ai/dsh-headless` 禁止卸载。
- **官方包默认隐藏**：`@deepseek-ai/*` 自带包不计入矩阵计数与差异筛选，可在「更多」里选择显示。
- **需要网络**：装新包或导入含依赖快照需要 pnpm/npm registry 可用，失败会如实提示并记入日志。
- **数据索引方式**：分组/备注按包名与 Profile 名存储；删除 Profile 会清理其用途备注，彻底卸载且所有 Profile 都不再使用某包时会清理该包的收藏/屏蔽/分组条目。

详细说明见 [docs/DETAIL.md](docs/DETAIL.md)。

## 开发与测试

仓库包含两个零依赖自检脚本（Node ≥ 20）：

```bash
npm test
# 等价于：
node test.mjs          # 宿主半体：临时 DSH_HOME + 真实 HTTP handler 路由行为
node test-client.mjs   # 客户端半体：stub 环境渲染与纯逻辑
```

目录结构：

```text
index.js        宿主半体：路由、profile 读写、快照导入、AI 对比/分组、装卸、日志
client.js       客户端半体：矩阵/多列差异、Profile 仪表盘、分组/详情/AI/日志抽屉、快照导出
locale/         中英文元数据
docs/           详细说明与真实界面截图
```

## 许可与声明

[MIT](LICENSE) © 2026 Salixialu

本项目为独立社区作品，与 DeepSeek 官方无隶属或背书关系；不提供担保，也不声称经过安全审计或认证。请自行评估后再用于重要环境，并阅读 [SECURITY.md](SECURITY.md)。
