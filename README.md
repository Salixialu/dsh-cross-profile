# 跨 Profile 插件搭配（dsh-cross-profile）

> 一个面向 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）的**非官方社区插件**：用一张 Linear 风格的全局矩阵，管理所有 profile 的插件「装没装、开没开、搭不搭」。

本插件把多个 DSH profile 的插件铺成矩阵，让你筛选、对比、同步、卸载并用默认模型选型；Profile 仪表盘还能统计闲置包一键清理、查看独有插件、导出/导入搭配快照。

> 非官方插件，非 DeepSeek 官方出品或背书，未经安全审计；使用前请阅读[能力与限制](#能力与限制)。

## 截图

### 全局矩阵

![全局矩阵：插件按组展示，列是 Profile，绿点为运行中](docs/screenshots/matrix.png)

### 多列筛选与差异对比

![多列筛选与差异对比：选中 desktop 和 game_develop，只看所选差异](docs/screenshots/compare.png)

### Profile 仪表盘

![Profile 仪表盘：启用/停用/独有统计、闲置包清理与插件标签墙](docs/screenshots/profiles.png)

### 管理插件分组

![管理插件分组：内联新建、重命名、删除分组，不卸载插件](docs/screenshots/groups.png)

### 运行日志与报错

![运行日志与报错：环境摘要、耗时、子进程输出与诊断操作](docs/screenshots/logs.png)

### 详情抽屉

![详情抽屉：DSH 内读本地 README、能力与 Profile 状态，带仓库外链](docs/screenshots/detail.png)

## 功能

- **全局矩阵**：行是插件、列是 profile；格子显示「● 已启用 / ○ 已停用 / — 未安装」，点击可启停，未安装二次确认后装入。运行中的列头带绿点。
- **列头筛选与多列对比**：单击列头筛选单列；`Ctrl`（macOS `Cmd`）/`Shift` 多选列头后，点「只看所选差异」仅看挂载或安装状态不同的插件；可叠加搜索与「全部 / ★ 好用」。
- **分组与整理**：拖动握柄换组、折叠整组；「更多 → 管理分组…」内联新建、重命名、删除分组（只删分组不卸载，成员回到未分组）。支持 ★、屏蔽、按需显示官方包；行尾「⋯」菜单自动向上/向下弹出防裁剪。
- **批量与 AI 对比**：勾选 1–12 个插件可同步到多个 profile、批量移入分组，或让 DSH 默认模型从「去重精简 / 编程研发 / 轻量低载」三种视角给出选型建议；结果在侧边抽屉展示，可随时增删对比项，模型不可用时如实报错。
- **详情抽屉**：点击插件名在 DSH 内读取本地 README、功能简介、能力声明与各 profile 状态；支持个人备注、标好用，标题旁有仓库主页/源码外链。
- **Profile 仪表盘**：「Profile 管理」页显示启用数、已停用/占盘数、独有插件数，侧栏显示启用/停用计数。
  - **闲置包清理**：对已停用的闲置包逐个卸载或「一键清理」，两步确认并显示进度，可停止后续。
  - **标签墙**：分别展示「本 Profile 独有启用插件」与可折叠的「全部已启用插件」，点标签名打开详情。
  - **快捷操作**：「去矩阵查看 →」只看当前 Profile；「导出 JSON」复制搭配快照。
- **Profile 管理**：新建（官方基础模板）、克隆已有 Profile、填写用途备注、从其他 Profile 引入搭配；删除需输入确认并禁止删除运行中的 Profile。
- **搭配快照导出 / 导入**：「导出 JSON」复制当前 Profile 的 `bundles`、`dependencies`、名称与备注（失败时弹只读文本可手动复制）。新建/克隆时「从搭配快照 JSON 导入…」粘贴后创建**新** Profile 并装依赖；后端校验包名/版本、去重 bundles、补回官方基础 bundle，不覆盖已有 Profile。
- **长任务进度与安全停止**：安装、卸载、同步、闲置清理逐项串行执行；右下角进度胶囊显示 `当前步骤/总数`、目标与已耗时，可「停止后续」（等当前子进程安全收尾），运行中阻止冲突操作。
- **更可靠的安装 / 卸载**：`desktop` 直接调用本机 `pnpm add/remove`，其他 Profile 走 `dsh plugin add/remove`。彻底卸载清理依赖、`bundles`、`node_modules` 包目录与空 `@scope` 目录，仅挂 `bundles` 的残留包也能清理；DSH 基础包受保护。
- **运行日志与诊断**：「更多 → 运行日志与报错」看最近 200 条操作、耗时、环境摘要和子进程输出，可仅看报错、展开、清空、复制诊断；ErrorBoundary 防渲染白屏。
- **中英双语界面**，跟随 DSH 当前语言。

## 安装

DeepSeek Harness **0.2.3+**（已验 `0.3.0-rc.3`）；仅 GitHub 分发。

```bash
dsh plugin --profile <你的 profile> add github:Salixialu/dsh-cross-profile
```

重启该 Profile 后，左侧栏出现「跨 profile 插件」。固定到最新版：

```bash
dsh plugin --profile <你的 profile> add github:Salixialu/dsh-cross-profile#v0.4.0
```

卸载：

```bash
dsh plugin --profile <你的 profile> remove @local/dsh-cross-profile
```

> 插件修改的是 Profile 磁盘配置，**重启对应 Profile 后生效**。运行中的 Profile 退出时可能写回旧 manifest，建议先关闭目标 Profile 再改。

## 使用方式

1. **看全局**：点格子启停；点列头筛选，`Ctrl`/`Shift` 多选列 →「只看所选差异」聚焦差异；搜索与「全部 / ★ 好用」可叠加。
2. **整理、同步与 AI**：拖动握柄换组，「管理分组…」集中管理；勾选或行尾「⋯」同步到多个 Profile；勾选 1–12 个插件点「AI 对比」看选型建议（仅供参考）。
3. **清理 Profile**：「Profile 管理」看统计与闲置包，逐项或一键清理；点标签墙插件名看介绍。
4. **迁移与排查**：源 Profile「导出 JSON」→ 目标「+ 新建 / 克隆」→「从搭配快照 JSON 导入…」粘贴即可。失败时从提示「查看详情」或「更多 → 运行日志与报错」排查；复制/分享诊断前先检查本机路径与敏感信息。

## 工作原理

- 13 条 `/api/dsh-cross-profile/*` 路由在 `server.register` 时显式声明 `auth: 'required'`，由 DSH 0.2.3+ 路由准入校验登录会话，匿名请求无法进入 handler；`engines.dsh >=0.2.3` 阻止忽略该字段的旧宿主安装。handler 内保留本机回环、Host/Origin 与同源校验作纵深防御。
- 读取 `<DSH_HOME>/profiles/*/package.json` 的依赖与 `dsh.profile.bundles` 判断状态；启停只改 `dsh.profile.bundles`。
- 配置和 manifest 原子替换（临时文件 → rename）；每次改写 manifest 前把上一版保存为 `package.json.bak`。
- `desktop` 用本机 `pnpm add/remove`（装入后为带 `dsh.bundle` 的包挂载 bundles），其余 Profile 用 `dsh plugin add|remove`；导入快照在新 Profile 调用 `dsh plugin install`。需要命令在 PATH 且可访问 npm registry。
- 不触碰 `cordis.patch.yml`；停用只改 bundles，只有「彻底卸载」才删包目录，并清理不再使用的收藏/屏蔽/分组条目。
- 配置（favorites、groups、hidden、notes、profileLabels）存于 `<DSH_HOME>/cross-profile.json`，旧 `cross-profile-notes.json` 首次读取时自动迁移。
- 运行日志存于 `<DSH_HOME>/cross-profile.log.jsonl`（最多 200 条，输出详情单条最多 8,000 字符），仅本机读写。

## 能力与限制

- 声明 `fs:read`、`fs:write`、`subprocess`、`network:egress`、`network:ingress` 与 `remote-access`：读写本机 Profile/插件文档、启动子进程装卸包、调用默认模型做 AI 对比、注册受 DSH 路由准入保护的本机路由。

- **数据与隐私**：插件不上传日志或 Profile 数据；AI 对比仅发送所选插件说明给 DSH 配置的模型。日志只存本机；仅当点击「复制诊断信息」/「导出 JSON」时写剪贴板（分别含最近 30 条日志与错误栈、依赖来源串；`link:` 依赖可能含本机路径）。导入会按来源装包，**不要导入不可信 JSON**；分享前请检查。
- **重启生效**：落盘的是 Profile manifest，运行中的进程不会热切换插件。
- **卸载 ≠ 停用**：从矩阵切回未挂载只改 `bundles`，保留磁盘上的包；「卸载」才会移除依赖并清理包目录。DSH 的三个基础包 `@deepseek-ai/dsh-base`、`@deepseek-ai/dsh-web-app`、`@deepseek-ai/dsh-headless` 禁止卸载。
- **官方包默认隐藏**：`@deepseek-ai/*` 自带包不计入矩阵计数与差异筛选，可在「更多」里选择显示。
- **需要网络**：装新包或导入含依赖快照需要 pnpm/npm registry 可用，失败会如实提示并记入日志。
- **数据索引方式**：分组/备注按包名与 Profile 名存储；删除 Profile 会清理其用途备注，彻底卸载且所有 Profile 都不再使用某包时会清理该包的收藏/屏蔽/分组条目。
- **AI 对比可能不准确**：结论由当前 DSH 默认模型生成，不保证完整或正确，也不代表官方评价。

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
index.js        宿主半体：路由、profile 读写、快照导入、AI 对比、装卸、日志
client.js       客户端半体：矩阵/多列差异、Profile 仪表盘、分组/详情/AI/日志抽屉、快照导出
locale/         中英文元数据
docs/           详细说明与真实界面截图
```

## 许可与声明

[MIT](LICENSE) © 2026 Salixialu

本项目为独立社区作品，与 DeepSeek 官方无隶属或背书关系；不提供担保，也不声称经过安全审计或认证。请自行评估后再用于重要环境，并阅读 [SECURITY.md](SECURITY.md)。
