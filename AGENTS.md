# 求职工作台 Agent Instructions

## 项目边界

本目录 `job-workbench/` 是独立项目根目录；插件包位于 `docs/prototypes/workbench/`，安装名 `@local/job-workbench`。Git、文档与原型全部属于本项目；父目录只作会话工作区容器，不得向父目录写入本项目源码、配置、文档或 Git 元数据。它是 DSH 插件，不是独立 Web 应用。业务实现现状以代码为准，产品范围见 [PRODUCT.md](PRODUCT.md)。

业务契约与操作边界见 [BOSS 业务实现](docs/development/boss-core-business.md)及[回复起草与审核队列](docs/development/inbox-ai-queue.md)。实号开发验收只允许读取；对外发送必须由本人核对确切对象和完整草稿后点击。未核实的平台入口必须保持阻断，受控成功不能替代实号证据。

## 工作规则

- 修改前先读目标文件、关联入口及[任务阅读地图](docs/agents/reading-map.md)要求的文档。保留用户已有修改。
- 原型默认通过 `.tgz` 快照安装，运行文件不链接源码目录；修改代码后需重新打包并经 DSH 插件管理器安装。保留安装归档以便重装，不要手写 DSH profile 的包元数据或 Loader patch。
- 当前不创建第二个应用壳、独立服务器、monorepo 或预留空模块；新增模块须有真实代码和职责。
- 招聘平台业务只在用户在线发起的前台执行会话中，通过已登录的 Ego 有界面浏览器操作；不建设后台定时执行、离线补跑、无头浏览器或直接请求平台接口的替代通道。任务保存与人工恢复不构成继续执行授权，见 [ADR 0008](docs/decisions/0008-run-foreground-tasks-with-persistent-recovery.md)。
- 求职意向优先读取各平台账号的已有设置，在岗位与投递中展示；目标平台缺少投递必需内容时，引导到平台补齐。工作台自身的数量、动作范围、排除和跟进规则单独维护，不能覆盖平台前提，见 [ADR 0002](docs/decisions/0002-drive-execution-from-explicit-job-search-plans.md)。
- 未经用户明确要求不推送远程仓库或改写远程历史；提交与分支操作遵循当前工单与评审流程。
- 不把招聘平台 Cookie、验证码、简历原件、私人对话、浏览器资料目录或账号凭证纳入版本控制。
- 中文维护产品与决策文档；代码标识符和路径使用稳定英文命名。
- `README.md` 按开源产品首页维护，保留产品介绍、功能、安装命令、快速开始和必要的开发说明；不写版本进度、原型完成度、待办或验收状态。具体进度维护在 GitHub Issues 和 roadmap，详细原型约定维护在 `docs/prototypes/README.md`。不得把“不写进度”理解为删除安装与使用命令。

### 前端UI/UX原则

- 避免不要的次要标签, 说明文字、辅助文案、描述性文字和冗余的微文案,让布局、视觉层级、间距和清晰的主操作自己完成解释
- 具体要求:
  - 优先用强视觉层级和自解释的结构,而不是用文字去解释
  - 默认不要添加slogan式的文字、教学引导段落,或者每个区块下都加"帮助说明",如果确实需要补充信息,优先使用"图标+tooltip", 而不是始终显示的次要文字
- 保留必要的表单标签和可访问的名称,界面清爽不能牺牲可访问性
- 危险或不可逆操作(删除、支付、提交等永久性不可撤回变更操作),必须要保留清晰的后果提示(confirm)
- 去掉说明文字后, 第一次使用的人仍能看懂下一步的操作、点了会发生什么变化
- 重写已有界面时, 先考虑去掉冗余标签和说明, 如果操作清晰度下降,再优化布局和按钮文案

## Agent skills

### Issue tracker

使用 GitHub Issues 跟踪规格与工单，通过 `gh` CLI 读写，目标仓库为 `Olsondy/dsh-in-transition`。不得新建 `.scratch/` 工单或维护平行的本地规格。见 [issue-tracker.md](docs/agents/issue-tracker.md)。

### Domain docs

单一领域上下文，术语位于 `CONTEXT.md`，ADR 位于 `docs/decisions/`。见 [domain.md](docs/agents/domain.md)。不创建平行的 `GLOSSARY.md`、`GLOSSARY-MAP.md` 或 `docs/adr/`。

## 项目结构

| 位置 | 唯一职责 |
| --- | --- |
| `docs/prototypes/README.md` | 原型页面说明与操作路径 |
| `docs/prototypes/proposal-v2.html` | 对齐已接受 ADR 的 v2 单文件交互方案预览 |
| `docs/prototypes/workbench/package.json` | 演示原型包元数据、导出与分发清单 |
| `docs/prototypes/workbench/cordis.patch.yml` | 演示原型 Loader 声明 |
| `docs/prototypes/workbench/index.js` | Host 入口与面试、计划、规则、附件和只读 Ego 探针 API 路由 |
| `docs/prototypes/workbench/feedback-store.js` | 面试手记校验、配置隔离、持久化与版本冲突控制 |
| `docs/prototypes/workbench/plan-store.js` | 计划与工作台规则校验、配置隔离、持久化与版本冲突控制 |
| `docs/prototypes/workbench/resume-store.js` | 简历附件字节存储、版本元数据、摘要校验与来源检查 |
| `docs/prototypes/workbench/ego-readiness.js` | Ego 只读版本与可选健康适配器探针 |
| `docs/prototypes/workbench/interview-review.js` | 专用 Agent、原文依据快照、复盘存储及逐项采纳 |
| `docs/prototypes/workbench/controlled-tasks.js` | 受控任务、逐动作证据、持久化、前台门禁与恢复协调 |
| `docs/prototypes/workbench/ego-task-driver.js` | 用户明确启动的可见 Ego 受控页面操作，不接受真实平台目标 |
| `docs/prototypes/workbench/browser-coordinator.js` | 受控任务与 BOSS 只读核对共用的 Host 进程内浏览器锁 |
| `docs/prototypes/workbench/boss-account.js`、`boss-browser.js`、`boss-dom.js` | BOSS 只读会话、官方登录交接、可见 DOM 观察与明确选择 |
| `docs/prototypes/workbench/boss-applications.js`、`boss-jobs-dom.js` | 岗位读取、明确批次、双来源引用、独立回执与恢复 |
| `docs/prototypes/workbench/boss-conversations.js`、`boss-messages-dom.js` | 近期对话、审核队列、有限批次起草、事实版本、本人决策与发送回执 |
| `docs/prototypes/workbench/reply-agent.js` | 固定默认模型快照的隔离起草 Agent、工具门禁与输出引用校验 |
| `docs/prototypes/workbench/boss-live-browser.js`、`boss-live-operations.js`、`boss-fixture.js` | 可见 Ego 平台操作与隔离的合成受控页面；未核实简历入口保持阻断 |
| `docs/prototypes/workbench/personal-materials.js`、`resume-parser.js`、`resume-parser-worker.js` | 本地正文草稿、不可变资料版本、显式事实确认与有界解析 |
| `docs/prototypes/workbench/today-items.js` | 原记录投影与独立提醒偏好，不复制任务完成状态 |
| `docs/prototypes/workbench/client.js` | Client 原型、交互与演示数据 |
| `docs/prototypes/workbench/locale/`、`docs/prototypes/workbench/icon.svg` | 原型显示资源 |
| `.impeccable/design.json` | 既有设计工具使用的结构化侧车，不是第二份产品规范 |
| `.impeccable/review/` | 本地临时验证材料，Git 忽略 |
| `tests/*.test.mjs` | 使用真实 DSH 存储、附件与 API 载体的集成验证，以及受控 Agent／浏览器边界验证 |

后续拆分 Host 服务、Client 组件、存储与浏览器执行模块时，先审查已有结构和对应 ADR；本轮不为规划创建空 `src/`、`packages/` 或测试目录。

## 验证

- 文档改动：检查相对链接、ADR 连续编号、术语、状态与当前代码是否一致；检查本次差异的空白问题。
- 插件 JavaScript 改动：对受影响文件执行 `node --check`，再按行为验证；安装变化还需核对 DSH 返回的生效状态和 live Client 注册。
- 本仓库使用 Node 内置测试运行器验证面试手记，准备与运行命令见[开发说明](docs/development/feedback-persistence.md)；没有外部测试框架、构建脚本和独立开发服务器，不得编造 `pnpm test`、类型检查或构建通过。
- 没有有效浏览器截图和操作证据时，明确记录视觉及实际点击验证未完成。
