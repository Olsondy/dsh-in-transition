# 任务阅读地图

本文只维护主题到阅读入口的映射；不维护实施进度、验证结论或部署状态。

| 主题 | 必读入口 |
| --- | --- |
| 产品范围与领域术语 | [PRODUCT.md](../../PRODUCT.md)、[CONTEXT.md](../../CONTEXT.md) |
| 仓库结构、开发与验证 | [AGENTS.md](../../AGENTS.md) |
| 技能、工单与领域文档 | [issue-tracker.md](issue-tracker.md)、[domain.md](domain.md) |
| DSH 插件承载、分发、目录安装 | [ADR 0001](../decisions/0001-embed-the-workbench-in-dsh.md) |
| 平台求职意向、工作台执行规则、计划与内部指令 | [ADR 0002](../decisions/0002-drive-execution-from-explicit-job-search-plans.md) |
| Ego 初始化、官方登录、平台账号与浏览器状态 | [ADR 0003](../decisions/0003-use-ego-and-official-platform-login.md) |
| 发消息、重复联系与执行结果 | [ADR 0004](../decisions/0004-scope-outbound-actions-and-record-observed-results.md)、[ADR 0013](../decisions/0013-replace-batch-applications-with-reviewed-greetings.md)、[ADR 0014](../decisions/0014-send-the-attachment-resume-from-one-conversation.md) |
| 沟通辅助、人工接管、面试反馈与复盘 | [ADR 0005](../decisions/0005-separate-communication-and-interview-assistance.md)、[真实复盘实现](../development/interview-reviews.md) |
| 模型默认值与执行模型选择 | [ADR 0006](../decisions/0006-propose-inherited-model-selection.md) |
| 内置工作原则、用户表达偏好与生成依据 | [工作原则与偏好](../development/workbench-principles.md)、[ADR 0006](../decisions/0006-propose-inherited-model-selection.md) |
| 简历来源、「关于我」、版本与附件 | [ADR 0007](../decisions/0007-model-resume-facts-versions-and-platform-mappings.md)、[ADR 0011](../decisions/0011-keep-one-owner-list-for-every-agent.md)、[正文与「关于我」](../development/personal-materials.md) |
| 读取 BOSS 在线简历 | [在线简历](../development/online-resume.md)、[ADR 0012](../decisions/0012-read-the-online-resume-without-writing-it.md) |
| BOSS 官方登录交接、身份与已有意向观察 | [BOSS 只读核对](../development/boss-account.md)、[ADR 0003](../decisions/0003-use-ego-and-official-platform-login.md) |
| BOSS 岗位与招聘对话 | [BOSS 业务实现](../development/boss-core-business.md)、[ADR 0004](../decisions/0004-scope-outbound-actions-and-record-observed-results.md)、[ADR 0005](../decisions/0005-separate-communication-and-interview-assistance.md) |
| 智联账号与岗位读取、多平台岗位 | [智联岗位读取](../development/zhaopin-jobs.md)、[ADR 0003](../decisions/0003-use-ego-and-official-platform-login.md) |
| 岗位合适度判断、收藏池与本人决定 | [合适度判断](../development/job-fit.md)、[工作原则与偏好](../development/workbench-principles.md) |
| 岗位薪资明文、批量首句草稿与建联边界 | [薪资与首句草稿](../development/job-openings.md)、[工作原则与偏好](../development/workbench-principles.md) |
| 岗位卡片元数据、详情补齐与本地列表筛选 | [岗位元数据与本地筛选](../development/job-list-metadata.md)、[BOSS 业务实现](../development/boss-core-business.md) |
| 收件箱对话、助手起草、来源检查与本人发送 | [起草与发送](../development/inbox-ai-queue.md)、[ADR 0006](../decisions/0006-propose-inherited-model-selection.md)、[ADR 0010](../decisions/0010-turn-the-inbox-into-a-drafting-chat.md) |
| 今日待处理与原流程回跳 | [今日投影](../development/today-items.md)、[ADR 0005](../decisions/0005-separate-communication-and-interview-assistance.md) |
| 在线前台执行、持久化、暂停、人工恢复与浏览器协调 | [ADR 0008](../decisions/0008-run-foreground-tasks-with-persistent-recovery.md)、[受控前台实现](../development/controlled-foreground-tasks.md) |
| Client 界面实现、共用控件与构建 | [ADR 0009](../decisions/0009-build-the-client-with-react-components.md)、[DESIGN.md](../../DESIGN.md) |
| 原型布局、视觉令牌与交互现状 | [DESIGN.md](../../DESIGN.md)、[原型页面约定](../prototypes/README.md) |

新增 ADR 只在对应主题下维护入口；没有合适主题时新增一行。原型与目标行为有差异时，分别阅读代码和目标 ADR，不从设计记录恢复已经修正的产品假设。
