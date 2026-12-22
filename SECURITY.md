# 安全说明

这是一个**非官方、未经独立安全审计**的 DeepSeek Harness 社区插件，不附带任何明示或默示的担保。

## 它在本机做什么

- 声明并使用了 `fs:read`、`fs:write`、`subprocess`、`network:egress`、`network:ingress` 能力，以及 `remote-access` 标签。
- 注册 `/api/dsh-cross-profile/*` 路由，校验请求来自本机回环并拒绝跨站写请求。
- `mount`、`groups`、`favorite`、`note`、`hide`、`profile` 等修改本机 `<DSH_HOME>` 下的 profile manifest（`package.json`）或插件自己的 `cross-profile.json`。
- `fill`、`uninstall` 通过本机 `dsh plugin` 子进程调用 pnpm 安装、移除包。
- `ai-compare` 会把所选插件的本地元数据/说明发送到你在 DSH 中配置的默认模型服务；不会发送其他 profile 文件。

## 使用边界

- 启停/同步只改目标 profile 的 `package.json`；首次修改前生成 `package.json.bak`。
- 正在运行的 profile 不应被删除；工具会拒绝删除当前运行中的 profile。
- 不要用它管理来源不可信的插件包；安装的代码将在你启用它的 profile 中运行。

## 报告问题

如发现漏洞或危险行为，请通过本仓库的 GitHub Issues 反馈；不要在公开 issue 中附带真实密钥、token、个人 profile 路径或账号数据。
