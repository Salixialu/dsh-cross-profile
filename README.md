# 跨 Profile 插件搭配（dsh-cross-profile）

> 一个面向 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）的**非官方社区插件**：用一张 Linear 风格的全局矩阵，管理所有 profile 的插件「装没装、开没开、搭不搭」。

当你有多个 DSH profile（工作、学习、游戏开发……），插件经常在几个 profile 之间各装各的、开关不一致。这个插件把 `插件 × profile` 铺成一张表，让你一眼看出差异，并直接在表里启停、同步、卸载，还能让默认模型帮你对比选型。新版补上了长任务进度与中止、运行日志、崩溃兜底和一键诊断。

> 非官方插件，非 DeepSeek 官方出品或背书，未经安全审计；使用前请阅读[能力与限制](#能力与限制)。

## 截图

### 全局矩阵

![全局矩阵：每列一个 Profile，格子显示已启用 / 已停用 / 未安装](docs/screenshots/matrix.png)

### Profile 管理

![Profile 管理：左侧 Profile 列表，右侧按组展示插件状态，可备注、引入搭配或删除](docs/screenshots/profiles.png)

### 运行日志与报错

![运行日志与报错：环境摘要、操作耗时与结果、子进程输出，可仅看报错、复制诊断或清空](docs/screenshots/logs.png)

### 详情抽屉

![详情抽屉：在 DSH 内读取插件本地 README、能力声明与各 Profile 状态](docs/screenshots/detail.png)

## 功能

- **全局矩阵**：行是插件、列是 profile；每格显示「● 已启用 / ○ 已停用 / — 未安装」。
  - 点击已启用/已停用的格子即可切换挂载状态；未安装的格子二次确认后装入。
  - 运行中的 profile 列头带绿点；点击列头可聚焦单个 profile。
  - 支持搜索插件、筛选「全部 / ★ 好用 / 有差异」。
- **分组与标记**：新建分组、拖动行首握柄换组、折叠分组、对整组勾选；★ 标好用、屏蔽插件、按需显示官方包。
- **多选与批量操作**：勾选多个插件后可同步到多个 profile、批量移入分组，或对 1–12 个插件发起 AI 对比。
- **AI 对比与选型**：结合插件的本地说明和各 profile 搭配，用 DSH 默认模型给出「去重精简 / 编程研发 / 轻量低载」三种视角的取舍建议；结果在侧边抽屉展示，可随时增删对比项。模型不可用时如实报错，不会伪造结论。
- **详情抽屉**：点击插件名即可在 DSH 内读取本地 README、功能简介、能力声明与各 profile 状态；支持写个人备注、标好用、跳转仓库主页。
- **Profile 管理**：按官方基础模板新建、克隆已有 profile 的插件搭配、写用途备注、从其他 profile 引入搭配；删除需输入确认，且禁止删除当前正在运行的 profile。
- **长任务进度与安全中止**：安装、卸载、批量同步逐项串行执行；右下角进度胶囊显示当前步骤/总数、目标与已耗时。多步任务可点「停止后续」，等当前子进程安全结束后停止；任务运行期间阻止相冲突的操作，避免重复点击。
- **更可靠的安装与卸载**：桌面 profile（`desktop`）直接调用本机 `pnpm add/remove`，其他 profile 仍走 `dsh plugin add/remove`。彻底卸载会清理依赖、`bundles` 引用、`node_modules` 里的包目录和空 scope 目录，仅挂载在 `bundles` 的残留包也能直接清理；仍保护 DSH 基础包。
- **运行日志与报错**：在「更多 → 运行日志与报错」查看最近 200 条操作记录、耗时、子进程输出和运行环境摘要；支持全部/仅看报错、刷新、展开输出、清空日志与「复制诊断信息」。
- **崩溃兜底**：界面渲染出错时由错误边界接住，不再整页白屏；可点「重试」恢复，或复制诊断信息反馈问题。
- **原子写入与备份**：插件配置和目标 profile 的 `package.json` 都先写临时文件再替换；每次写入 manifest 前把上一版保存为 `package.json.bak`。
- **中英双语界面**，跟随 DSH 当前语言。

## 安装

需要已安装 DeepSeek Harness（在 `0.2.2-rc.5` 上开发与验证）。本仓库只通过 GitHub 分发，未发布到 npm。

```bash
dsh plugin --profile <你的 profile> add github:Salixialu/dsh-cross-profile
```

重启该 profile 后，左侧栏出现「跨 profile 插件」，点开即可使用。也可以固定到最新版本：

```bash
dsh plugin --profile <你的 profile> add github:Salixialu/dsh-cross-profile#v0.2.0
```

卸载：

```bash
dsh plugin --profile <你的 profile> remove @local/dsh-cross-profile
```

> 本插件调整的是 profile 的磁盘配置；**修改后需重启对应 profile 才生效**。正在运行的 profile 退出时可能写回旧 manifest，建议先关闭目标 profile 再改。

## 使用方式

1. **矩阵页**：先点「刷新」读取当前所有 profile。绿色「● 已启用」点一下停用，灰色「○ 已停用」点一下启用；「—」表示未安装，确认后装入。
2. **同步搭配**：行尾「同步」或勾选后「同步到 Profile」，选择目标 profile，把插件在目标里装入/启用；可在右下角查看进度或停止后续步骤。
3. **整理**：拖动行左侧握柄换组；点 ★ 标记好用；「⋯」菜单可看介绍、移动分组、同步、屏蔽、彻底卸载。
4. **对比选型**：勾选 1–12 个插件 → 点「AI 对比这 N 个」→ 在抽屉里查看结论或切换分析侧重。AI 输出仅供参考，应用前请自行核对。
5. **管理 Profile**：「Profile 管理」页可新建/克隆 profile、写备注、引入其他 profile 的搭配，或在二次输入确认后安全删除非运行中的 profile。
6. **排查问题**：操作失败时点提示里的「查看详情」或「更多 → 运行日志与报错」，查看输出、复制诊断信息；分享前检查是否含本机路径或敏感信息。

## 工作原理

- 路由只在**本机回环地址**注册（`/api/dsh-cross-profile/*`），写操作校验同源；日志接口同样校验回环与同源。
- 读取 `<DSH_HOME>/profiles/*/package.json` 的依赖与 `dsh.profile.bundles` 判断状态；启停只改 `dsh.profile.bundles`。
- 配置和 manifest 采用「写临时文件 → rename」原子替换；每次改写 manifest 前把上一版保存为 `package.json.bak`（下一次写入覆盖）。
- `desktop` 用本机 `pnpm add/remove`（装入后为带 `dsh.bundle` 的包挂载 bundles），其余 profile 用 `dsh plugin --profile <名> add|remove`。需要对应命令在 PATH 中且能访问 npm registry。彻底卸载还会清理 `node_modules` 目标包、空 `@scope` 目录，以及全局已不再使用的收藏/屏蔽/分组条目。
- 不触碰 `cordis.patch.yml`；停用只改 bundles，只有「彻底卸载」才删包目录。
- 分组、★、屏蔽、备注、profile 备注存于 `<DSH_HOME>/cross-profile.json`（旧 `cross-profile-notes.json` 首次读取时自动迁移）。
- 运行日志存于 `<DSH_HOME>/cross-profile.log.jsonl`（最多 200 条，输出详情单条最多 8,000 字符），仅本机读写。

## 能力与限制

插件在 `package.json` 声明 `fs:read`、`fs:write`、`subprocess`、`network:egress`、`network:ingress`，并带 `remote-access` 标签。实际用于读写本机 profile 配置与插件文档、启动子进程装卸包、调用宿主默认模型做 AI 对比，以及注册仅限本机访问的路由。

- **数据和隐私**：插件不会上传日志或 profile 数据；AI 对比仅把所选插件的本地说明发给你在 DSH 中配置的默认模型。日志含操作摘要、本机路径、环境摘要与命令输出，仅存本机；「复制诊断信息」只在你点击时把环境摘要、最近最多 30 条日志与错误栈写入剪贴板，请确认后再分享。
- **重启生效**：落盘的是 profile manifest，正在运行的进程不会热切换插件。
- **卸载 ≠ 停用**：从矩阵切回未挂载只改 `bundles`，保留磁盘上的包；「卸载」才会移除依赖并清理包目录。DSH 的三个基础包 `@deepseek-ai/dsh-base`、`@deepseek-ai/dsh-web-app`、`@deepseek-ai/dsh-headless` 禁止卸载。
- **官方包默认隐藏**：`@deepseek-ai/*` 自带包不计入矩阵计数和「有差异」筛选，可在「更多」里选择显示。
- **装新包需要网络**：需要 pnpm/npm registry 可用；失败会如实提示并记入日志。
- **数据索引方式**：分组/备注按包名与 profile 名存储；删除 profile 会清理其用途备注，彻底卸载且所有 profile 都不再使用某包时会清理该包的收藏/屏蔽/分组条目。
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
index.js        宿主半体：路由、profile 读写、AI 对比、安装/卸载、日志
client.js       客户端半体：矩阵、Profile 管理、详情/AI/日志抽屉、弹窗与错误边界
cordis.patch.yml DSH bundle 挂载声明
locale/         中英文元数据
assets/         插件图标
docs/           详细说明与真实界面截图
test.mjs        宿主路由自检
test-client.mjs 客户端渲染自检
```

## 许可与声明

[MIT](LICENSE) © 2026 Salixialu

本项目为独立社区作品，与 DeepSeek 官方无隶属或背书关系；不提供任何担保，也不声称经过安全审计或认证。请自行评估后再用于重要环境，并阅读 [SECURITY.md](SECURITY.md)。
