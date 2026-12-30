# 安全说明

这是一个**非官方、未经独立安全审计**的 DeepSeek Harness 社区插件，不附带任何明示或默示的担保。

## 它在本机做什么

- 声明并使用了 `fs:read`、`fs:write`、`subprocess`、`network:egress`、`network:ingress` 能力，以及 `remote-access` 标签。
- 所有 `/api/dsh-cross-profile/*` 路由（共 14 条）在 `webServer.register` 时显式声明 `auth: 'required'`，由 DSH 0.2.3+ 的宿主路由准入在进入 handler 前验证登录会话/连接，匿名请求会被拒绝；`engines.dsh >=0.2.3` 阻止会忽略 `WebRoute.auth` 的 DSH 0.2.2 及更早版本安装。handler 内仍保留本机回环、Host/Origin 与同源写校验作为纵深防御，但它们不是宿主准入的替代品。
- `mount`、`groups`、`favorite`、`note`、`hide`、`profile` 等修改本机 `<DSH_HOME>` 下的 profile manifest（`package.json`）或插件自己的 `cross-profile.json`；写入采用临时文件 + rename，并在改写 manifest 前保留上一版为 `package.json.bak`。
- `fill`、`uninstall` 统一在目标 Profile 目录通过本机子进程调用 `pnpm add/remove`，并在缺失/损坏时自动补齐标准 `pnpm-workspace.yaml`。彻底卸载会移除目标 profile 的 `node_modules` 中对应包目录和空的 `@scope` 目录。Profile 闲置包一键清理复用同一卸载接口。
- `profile` 的快照导入（`base: "__import"`）只在目标名不存在时创建**新** Profile：校验 bundles 包名并去重、补回官方基础 bundle，校验 dependencies 的包名与来源字符串；写入标准 `pnpm-workspace.yaml` 后，若含依赖则在本机执行 `pnpm install`，会下载并安装依赖中指定的第三方代码。不覆盖已有 Profile，也不会自动执行快照中的任何命令。
- `ai-compare` 会把所选插件的本地元数据/说明与用户备注发送到你在 DSH 中配置的默认模型服务；`ai-group` 会把可见（或非官方且未屏蔽）插件的包名、标题、简介、能力声明与用户备注发送给同一默认模型以生成分组方案；两者都不会发送其他 profile 文件或日志。AI 分组只返回方案供预览，写回本地 `groups` 需用户点击「应用分组」，不会安装、卸载或启停插件。
- 运行日志写入本机 `<DSH_HOME>/cross-profile.log.jsonl`（最多 200 条），包含操作摘要、环境摘要、本机路径和子进程输出；插件不会自动上传日志。只有用户主动点击「复制诊断信息」时，才会把环境摘要、最近日志和错误栈写入系统剪贴板。
- 「导出 JSON」只在用户主动点击时把当前 Profile 的搭配快照（`bundles`、`dependencies` 来源串、名称与用途备注）写入剪贴板；若剪贴板不可用则显示只读文本框。导出的 `link:` 依赖可能包含本机路径；导入快照会按其依赖来源安装包。

## 使用边界

- 启停/同步/装卸只改目标 profile；每次修改 `package.json` 前会生成或更新同目录的 `package.json.bak`。
- 正在运行的 profile 不应被删除；工具会拒绝删除当前运行中的 profile。
- 不要用它管理来源不可信的插件包；安装的代码将在你启用它的 profile 中运行。
- 不要导入来源不可信的搭配快照 JSON；它会创建 Profile 并触发依赖安装，依赖代码可在新 Profile 中运行。
- 分享日志、「复制诊断信息」或导出的快照 JSON 前，请先检查本机路径（含 `link:` 来源）、包名、命令输出等你不希望公开的信息。

## 报告问题

如发现漏洞或危险行为，请通过本仓库的 GitHub Issues 反馈；不要在公开 issue 中附带真实密钥、token、个人 profile 路径或账号数据。
