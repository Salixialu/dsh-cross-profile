# 跨 Profile 插件搭配（dsh-cross-profile）

> 一个面向 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）的**非官方社区插件**：用一张 Linear 风格的全局矩阵，管理所有 profile 的插件「装没装、开没开、搭不搭」。

当你有多个 DSH profile（工作、学习、游戏开发……），插件经常在几个 profile 之间各装各的、开关不一致。这个插件把 `插件 × profile` 铺成一张表，让你一眼看出差异，并直接在表里启停、同步、卸载，还能让默认模型帮你对比选型。

> 非官方插件，非 DeepSeek 官方出品或背书，未经安全审计；使用前请阅读[能力与限制](#能力与限制)。

## 截图

### 全局矩阵

![全局矩阵：插件按组展示，每列是一个 Profile，绿点为当前运行 Profile，格子显示已启用 / 已停用 / 未安装](docs/screenshots/matrix.png)

### Profile 管理

![Profile 管理：左侧列出 Profile 与备注，右侧按分组展示该 Profile 中每个插件的状态，可备注、引入搭配或删除](docs/screenshots/profiles.png)

### 详情抽屉

![详情抽屉：在 DSH 内直接阅读插件的本地 README、能力声明与各 Profile 搭配状态](docs/screenshots/detail.png)

## 功能

- **全局矩阵**：行是插件、列是 profile；每格显示「已启用 / 已停用 / 未安装」。
  - 点击已启用/已停用的格子即可切换挂载状态；未安装的格子二次确认后调用 `dsh plugin add` 装入。
  - 运行中的 profile 列头带绿点。
  - 点击列头可聚焦单个 profile；支持搜索插件、筛选「全部 / ★ 好用 / 有差异」。
- **分组与标记**：支持新建分组、拖拽插件换组、折叠分组、★ 标好用、屏蔽或显示官方包。若一组里有两个插件可在同一 profile 同时启用，组头会提醒，避免功能重叠。
- **多选与批量操作**：勾选多个插件后可一键同步到多个 profile、批量移入分组，或发起 AI 对比。
- **AI 对比与选型**：结合插件的本地说明和各 profile 搭配，用 DSH 默认模型给出「去重精简 / 编程研发 / 轻量低载」三种视角的取舍建议；结果在侧边抽屉展示，可随时增删对比项。模型不可用时如实报错，不会伪造结论。
- **详情抽屉**：点击插件名即可在 DSH 内读取本地 README、功能简介、能力声明与各 profile 状态；支持写个人备注、标好用、跳转仓库主页。
- **Profile 管理**：按官方基础模板新建、克隆已有 profile 的插件搭配、写用途备注、从其他 profile 引入搭配；删除需输入确认，且禁止删除当前正在运行的 profile。
- **中英双语界面**，跟随 DSH 当前语言。

## 安装

需要已安装 DeepSeek Harness（在 `0.2.2-rc.5` 上开发与验证）。本仓库只通过 GitHub 分发，未发布到 npm。

```bash
dsh plugin --profile <你的 profile> add github:Salixialu/dsh-cross-profile
```

重启该 profile 后，左侧栏出现「跨 profile 插件」，点开即可使用。也可以固定版本：

```bash
dsh plugin --profile <你的 profile> add github:Salixialu/dsh-cross-profile#v0.1.0
```

卸载：

```bash
dsh plugin --profile <你的 profile> remove @local/dsh-cross-profile
```

> 本插件调整的是 profile 的磁盘配置；**修改后需重启对应 profile 才生效**。正在运行的 profile 退出时可能写回旧 manifest，建议先关闭目标 profile 再改。

## 使用方式

1. **矩阵页**：先点「刷新」读取当前所有 profile。绿色「● 已启用」点一下停用，灰色「○ 已停用」点一下启用；「—」表示未安装，确认后走 CLI 装入。
2. **同步搭配**：行尾「同步」或勾选后「同步到 Profile」，选择目标 profile，把插件在目标里装入/启用。
3. **整理**：拖动行左侧握柄换组；点 ★ 标记好用；「⋯」菜单可看介绍、移动分组、屏蔽、彻底卸载。
4. **对比选型**：勾选 2 个以上插件 → 点「AI 对比这 N 个」→ 在抽屉里查看结论或切换分析侧重。AI 输出仅供参考，应用前请自行核对。
5. **管理 Profile**：「Profile 管理」页可新建/克隆 profile、写备注、引入其他 profile 的搭配，或在二次输入确认后安全删除非运行中的 profile。

## 工作原理

- 插件只在**本机回环地址**注册路由（`/api/dsh-cross-profile/*`），写操作校验同源。
- 读取 `<DSH_HOME>/profiles/*/package.json` 的依赖与 `dsh.profile.bundles` 来判断每个插件的状态。
- 启停只改目标 profile 的 `package.json`；首次写入前生成一份 `package.json.bak`（不覆盖已有备份）。
- 真安装/卸载调用当前环境里的 `dsh plugin --profile <名> add|remove ...`（DSH 会转发给 pnpm），所以需要 `dsh` 在 PATH 中并能访问 npm registry。
- 分组、★、屏蔽、备注、profile 用途备注存放在 `<DSH_HOME>/cross-profile.json`；旧版 `cross-profile-notes.json` 会自动迁移。
- 绝不触碰 `cordis.patch.yml`，也不直接删除 `node_modules`；卸载走 CLI 清理。

## 能力与限制

插件在 `package.json` 声明了 `fs:read`、`fs:write`、`subprocess`、`network:egress`、`network:ingress`，并带 `remote-access` 标签。实际用途：读取/改写本机 profile 配置与插件文档、启动 `dsh` 子进程完成安装和卸载、调用宿主默认模型做 AI 对比、注册仅限本机访问的监听路由。它不会把你的 profile 数据上传到第三方；AI 对比时插件说明会交给你在 DSH 中配置的模型服务。

- **重启生效**：落盘的是 profile manifest，正在运行的进程不会热切换插件。
- **卸载 ≠ 删除包**：从矩阵「已启用/已停用」切回未挂载只改 `bundles`，会保留磁盘上的包；「彻底卸载」才走 CLI。DSH 的三个基础包 `@deepseek-ai/dsh-base`、`@deepseek-ai/dsh-web-app`、`@deepseek-ai/dsh-headless` 禁止卸载。
- **官方包默认隐藏**：`@deepseek-ai/*` 自带包不计入矩阵计数和「有差异」筛选，可在「更多」里选择显示。
- **装新包需要网络**：目标 profile 未安装的插件走 `dsh plugin add`，依赖 `dsh` 在 PATH、pnpm 与 npm registry 可用；失败会如实提示。
- **数据索引方式**：分组/备注按包名与 profile 名存储，重命名或删除 profile 不会自动清理其中所有历史条目；应用会清理被删 profile 的备注。
- **AI 对比可能不准确**：结论由当前 DSH 默认模型生成，不保证完整或正确，也不代表官方评价。

更详细的中文说明见 [docs/DETAIL.md](docs/DETAIL.md)。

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
index.js        宿主半体：路由、profile 读写、AI 对比、安装/卸载
client.js       客户端半体：矩阵、Profile 管理、详情与 AI 抽屉、弹窗
cordis.patch.yml DSH bundle 挂载声明
locale/         中英文元数据
docs/           详细说明与真实界面截图
test.mjs        宿主路由自检
test-client.mjs 客户端渲染自检
```

## 许可与声明

[MIT](LICENSE) © 2026 Salixialu

本项目为独立社区作品，与 DeepSeek 官方无隶属或背书关系；不提供任何担保，也不声称经过安全审计或认证。请自行评估后再用于重要环境，并阅读 [SECURITY.md](SECURITY.md)。
