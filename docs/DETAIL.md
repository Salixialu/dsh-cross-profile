# 跨 profile 插件矩阵

![面板：左侧栏网格图标打开一张包 × profile 矩阵，每格一枚状态胶囊](preview.svg)

左侧栏多一个网格图标，点开是主栏一整页。页里是一张 **包 × profile** 的矩阵：行是包，列是 profile，每格一枚胶囊按钮，三种状态循环切换。

## 三种状态

| 状态 | 含义 | 点击后 |
|---|---|---|
| **启用**（绿） | 在该 profile 的 `dsh.profile.bundles` 里，且 `node_modules` 真的装着 | 从 bundles 里摘掉 —— 只是不挂载，包还留在磁盘上 |
| **未挂载**（灰框） | 包装着，但不在 bundles 里，占磁盘不生效 | 追加进 bundles，重启该 profile 后生效 |
| **未安装**（淡） | 该 profile 既没装也没挂 | 调 `dsh plugin --profile <名> add <包>` 装进去并挂载 |

顶部可筛包名，右上角刷新。列头显示每列 profile 当前的 bundle 数。

## 它改的是哪个文件

只改目标 profile 的 `package.json`：`dependencies` 与 `dsh.profile.bundles`。**不碰** `cordis.patch.yml`（那是禁用行、插行、覆盖配置的地方，语义不同），也**不删** `node_modules`。

首次写入前会给该 profile 的 `package.json` 留一份 `package.json.bak`；已经存在就不再覆盖，所以永远只有一份，不按时间戳堆积。

## 声明的能力

本插件在 `package.json` 里声明了 `capabilities: [fs:read, fs:write, subprocess, network:egress, network:ingress]`。其中 `subprocess` 与 `network:ingress` 是真实在用的能力，但 `dsh-standards` 的静态检查看不到——因为它只识别 `ctx.subprocess`、`ctx.webServer` 这两个字面量写法：

- **subprocess**：实现里用的是 `node:child_process` 的裸 `spawn`（调 `dsh plugin` CLI 和 `npm`），没走 `ctx.subprocess` 门面，所以静态 trigger 匹配不到。
- **network:ingress**：用的是 `ctx.inject(['webServer'])` 拿 web 上下文再 `server.register(route)`，也没命中 `ctx.webServer` 字面量 trigger。

这两条是「声明了但静态不可见」，不是没用，不要为了消 WARN 删掉声明。

## 必须知道的限制

- **重启才生效**。改动落地的是磁盘上的 manifest，运行中的进程读的是启动快照；那个 profile 正在跑，退出时还可能把内存里的旧 manifest 写回去，覆盖你的改动。
- **卸载 ≠ 删除**。要真的腾磁盘，去目标 profile 目录用 `dsh plugin --profile <名> remove <包>`。
- **「未安装」的补齐走 CLI**，需要 `dsh` 在 PATH 上、能访问 npm registry。任一条不满足会如实报错，不会假装装上。
- **dsh 自带的三个基础包**（`@deepseek-ai/dsh-base`、`dsh-web-app`、`dsh-headless`）拒绝卸载，卸了那个 profile 就起不来。
