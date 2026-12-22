# 安全说明

这是一个**非官方、未经独立安全审计**的 DeepSeek Harness 社区插件，不附带任何明示或默示的担保。

## 它在本机做什么

- 声明并使用了 `fs:read`、`fs:write`、`subprocess`、`network:egress`、`network:ingress` 能力，以及 `remote-access` 标签。
- 注册 `/api/dsh-cross-profile/*` 路由，校验请求来自本机回环并拒绝跨站写请求。
- `mount`、`groups`、`favorite`、`note`、`hide`、`profile` 等修改本机 `<DSH_HOME>` 下的 profile manifest（`package.json`）或插件自己的 `cross-profile.json`；写入采用临时文件 + rename，并在改写 manifest 前保留上一版为 `package.json.bak`。
- `fill`、`uninstall` 通过本机子进程安装、移除包：`desktop` profile 直接调用 `pnpm add/remove`，其余 profile 调用 `dsh plugin`。彻底卸载会移除目标 profile 的 `node_modules` 中对应包目录和空的 `@scope` 目录。
- `ai-compare` 会把所选插件的本地元数据/说明发送到你在 DSH 中配置的默认模型服务；不会发送其他 profile 文件。
- 运行日志写入本机 `<DSH_HOME>/cross-profile.log.jsonl`（最多 200 条），包含操作摘要、环境摘要、本机路径和子进程输出；插件不会自动上传日志。只有用户主动点击「复制诊断信息」时，才会把环境摘要、最近日志和错误栈写入系统剪贴板。

## 使用边界

- 启停/同步/装卸只改目标 profile；每次修改 `package.json` 前会生成或更新同目录的 `package.json.bak`。
- 正在运行的 profile 不应被删除；工具会拒绝删除当前运行中的 profile。
- 不要用它管理来源不可信的插件包；安装的代码将在你启用它的 profile 中运行。
- 分享日志或「复制诊断信息」的内容前，请先移除本机路径、包名、命令输出等你不希望公开的信息。

## 报告问题

如发现漏洞或危险行为，请通过本仓库的 GitHub Issues 反馈；不要在公开 issue 中附带真实密钥、token、个人 profile 路径或账号数据。
