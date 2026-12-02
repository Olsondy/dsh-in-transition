---
status: accepted
date: 2026-11-29
---

# ADR 0001：将个人求职工作台作为 DSH 插件承载

## 背景与取舍

用户要求在 DSH 内使用求职面板，并已查看原型、认可整体方向。独立网站会引入第二套应用壳、模型配置和运行环境；因此继续采用 DSH bundle 与 Host/Client 扩展，不另起一个求职网站或复制聊天应用。

## 决策

- 当前先服务个人，首批支持 BOSS 直聘和智联招聘。平台可选，求职基本方向优先读取各平台账号已有求职意向，工作台独立维护执行规则与本次临时筛选，不固化对话里的示例，见 [ADR 0002](0002-drive-execution-from-explicit-job-search-plans.md)。
- Client 负责工作台界面和交互，Host 承担后续共享业务操作、任务记录和前台执行协调；用户主动发起的 Agent 通过已登录的 Ego 有界面浏览器操作平台。Host 不承载无人值守执行循环；实际接口必须根据当前 DSH 能力核实，执行边界见 [ADR 0008](0008-run-foreground-tasks-with-persistent-recovery.md)。
- `job-workbench/`（仓库 `Olsondy/dsh-in-transition`）是独立仓库根目录，父目录只作工作区容器。随着面试持久化、计划规则、附件版本、模型复盘与 BOSS 读写能力落地，正式插件包已于 2026-12-02 提升至仓库根目录（包名 `dsh-in-transition`，源码位于 `src/`，资源位于 `locale/` 与 `icon.svg`），支持通过 `dsh plugin --profile web add https://github.com/Olsondy/dsh-in-transition` 或本地 `.tgz` 快照安装；`docs/prototypes/` 仅保留交互方案预览稿与说明。不为未实现功能创建空服务层或 monorepo。
- 复用 DSH 的主题与 Agent 能力；不在插件里另造模型凭证管理或第二套应用运行时。

## 影响

工作台记录需要覆盖岗位、沟通、简历引用、面试反馈和执行结果；正式使用不能继续只依赖页面内存。持久化和跨会话可见范围尚未选型，不能据此假定某种数据库或 DSH 存储 API 已确定。

目录链接曾随源码搬迁失效，当前改用本地 `.tgz` 快照安装，将运行文件解包到 DSH profile，不再链接开发目录。原型改动后需重新打包安装；本地快照恢复不代表正式版本发布或跨机器分发验收。

## 当前证据与实现边界

`0.1.3` 插件原型已嵌入 DSH，其 Host 入口为空、业务状态全部在 Client 内存中；`docs/prototypes/proposal-v2.html` 提供了对齐新边界的交互方案预览。本 ADR 已获接受作为实现依据，不宣称 Host 业务、平台连接或持久化已实现。
