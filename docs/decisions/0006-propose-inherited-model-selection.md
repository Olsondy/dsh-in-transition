---
status: proposed
date: 2026-11-26
---

# ADR 0006：提议继承 DSH 默认模型，并允许执行场景覆盖

## 决策来源与审核重点

本项源于用户询问“模型另选还是默认”后的继承配置建议；本轮将其与前台执行边界对齐。已核实当前安装包中的默认模型与 Agent 静态接口，以及实际 profile 的服务挂载与只读模型目录；前台会话绑定和执行行为仍待验证。本 ADR 整体为 `proposed`，不据此修改 DSH 模型配置。

## 背景与取舍

要求每个计划必选模型会增加配置负担；直接跟随任意聊天，则会让用户主动发起的前台任务受无关会话临时状态影响。建议先使用稳定的工作台默认来源，确有需要时再覆盖，不在首版强制区分多个模型角色。2026-11-28 明确的在线前台执行边界见 [ADR 0008](0008-run-foreground-tasks-with-persistent-recovery.md)。

## 待审核方案

- 默认执行模型继承 DSH 可供当前前台 Agent 调用的稳定默认配置，不隐式读取任意聊天临时选中的模型。
- 第一版计划执行、沟通分析和面试复盘共用同一个默认模型，主流程不暴露逐面板模型选择器；仅在工作台设置或计划高级设置中预留覆盖入口。
- 每次执行记录实际使用的模型标识；已开始的一次执行保持模型不变。
- 指定模型不可用时报告原因，不悄悄换模型或改变费用、执行能力和行为。
- Provider 和凭证管理复用 DSH，不在工作台要求重复填写同一密钥。

## 待验证

DSH 的任务模型引用、执行权限、不可用状态和整任务前台生命周期仍需按运行环境验证，不能把服务已挂载或目录可读视为前台执行已就绪。当前已有明确的宿主默认来源，但普通会话仍可修改它；是否接受“发起时快照并固定”的策略须单独审核，不为实现候选方案增加后台 Agent 或调度服务。

本轮只形成可审核方案，不调用模型、不新增依赖、不修改运行时。

## 宿主接口证据与方案影响

2026-11-30 为 [调研工单 #2](https://github.com/Olsondy/dsh-in-transition/issues/2) 只读检查了本机已安装的 DSH `0.2.1-rc.5`。以下结论来自该版本的类型声明与分发实现，不代表动态调用、权限校验或真实浏览器执行已经通过。

| 能力 | 已核实接口与行为 | 对候选方案的影响 |
| --- | --- | --- |
| 宿主默认模型 | `@deepseek-ai/dsh-agent-default-model` 提供 `ctx.agentDefaultModel.currentSelection()`，返回独立的 `provider`、`model` 与可选 `reasoningEffort`；数据来自该服务的配置引用 | 有明确默认来源，无需读取任意活动聊天；该来源仍可被宿主后续配置修改，不等于任务全程固定 |
| Agent 创建与驱动 | `ctx.agents.create()` 接受 `agentOptions`，返回可释放的 `AgentHandle`；`Agent.followup()`、`send()`、`cancel()` 与 `whenIdle()` 提供驱动和取消边界 | 具备由 Host 管理专用 Agent 的候选接口，但创建、恢复和排队工作不能代替工作台的用户发起与前台条件检查 |
| 会话调用入口 | `ctx.sessionController` 声明 `create()`、`prompt()`、`cancel()`、`modelCatalog()` 等入口；`prompt()` 回执只有 `accepted: true` | 接收输入不代表执行完成，不能据此记录岗位动作成功；具体 Client Remote 接入仍需验证 |
| 模型目录与解析 | `ctx.llm.listProviders()`、`listModels(provider)`、`resolveModelInfo(provider, model)` 与 `resolveCallConfig()` 提供提供方、目录和能力解析；目录是否包含某模型不约束底层所有路由 | 需要先确定使用宿主目录策略还是精确路由策略，不自行把“列表有模型”认定为当前账号有可执行权限 |
| 会话选择的副作用 | `sessionController.selectModel()` 在写入该会话选择后调用 `agentDefaultModel.saveSelection()`；会话当前选择按待使用选择、历史请求头、宿主默认的顺序解析 | 不能直接将普通会话选择器当作“仅本次任务覆盖”，否则可能改写宿主默认值；不能假设复用旧聊天一定继承当前默认 |
| 模型切换粒度 | `installModelSelection()` 在一次 Prompt 组装时捕获选择；下一步可使用不同选择，并记录模型切换提示 | 宿主按步骤一致的机制不自动满足“整次工作台任务保持同一模型”的候选要求 |
| 不可用状态 | 会话显式选型存在 `session/model-unavailable`；LLM 对不存在的提供方抛出 `NO_ADAPTER`，对无效目录、能力与请求配置分别校验 | 可以设计可解释的失败状态；所有适配器与实际 profile 的重试、凭证及替代行为尚未动态验证，不能宣称已经证明全链路无模型回退 |
| 取消与连接生命周期 | `sessionController.cancel()` 调用 `agent.cancel(..., { keepInbox: true })`；`prompt()` 的调用信号在接收前检查，并未在该路径绑定为整个 Agent 生命周期 | 一次取消可能保留待处理输入；断开 Remote 或关闭页面不能仅凭这些接口认定整个任务已停止，仍需实现 ADR 0008 的前台派发门禁与恢复核对 |

若接受默认继承方案，建议在用户发起本次任务时读取并保存一份明确的默认选择，在本任务专用的 Agent 范围内保持该选择；覆盖只改变本次执行依据，不调用会写回宿主默认的会话选择入口。此处仍是待评审的实现方向，不自动接受“单次任务模型固定”或新增覆盖配置字段。

`initializeDefaultModel()` 在特定登录与凭证条件下会挑选账号模型并保存默认；工作台不应把该宿主初始化操作作为任务模型不可用时的静默恢复方式。

复核时从 `Get-Command dsh` 定位实际 CLI 安装，确认其 `package.json` 的版本，再检查以下包的声明与实现；不要转储含凭证的 profile 配置：

- `@deepseek-ai/dsh-agent-default-model`：`lib/types/index.d.ts` 与 `lib/index.js`。
- `@deepseek-ai/dsh-agent`：`lib/types/index.d.ts`、`lib/types/runtime-types.d.ts`、`lib/types/model-selection.d.ts` 与 `lib/index.js`。
- `@deepseek-ai/dsh-api-session-controller`：`lib/types/index.d.ts`、`lib/types/types.d.ts` 与 `lib/index.js`。
- `@deepseek-ai/dsh-llm`：`lib/types/index.d.ts` 与 `lib/index.js`。
- `@deepseek-ai/dsh-agent-loop`：`lib/index.js` 中的输入驱动与取消实现。

此前尚待核对的服务挂载及目录调用已在下节补充；实际模型调用权限与错误行为、专用 Agent 的工具范围与释放，以及前台离开、断连和在途动作之间的派发停止仍未动态验证。上述实现验证和本 ADR 的接受分别处理；本次只读调研不启动 Agent、不调用模型、不读取招聘账号或私人对话。

## 2026-12-01 运行核对补充

通过真实 DSH 的本人认证载体，已核对 `web` profile 的五项相关 Host 服务均为 active；`session/modelCatalog` 成功返回宿主默认、两个 Provider 的目录与空失败列表；省略认证的同一路由返回 HTTP 401。Host 服务为 `ctx.sessionController`，Client Remote namespace 为 `ctx.remote.session`。这补齐了上一轮服务挂载与只读目录的证据，不扩大为模型调用、工具权限或前台执行验收。

专用 Agent 创建期的 `setup`／`commit`、工具 `restrict`／单调 `guard` 及 owned handle 的释放接口已按分发声明核对；它们提供组合与限制能力，不提供现成的整个工作台前台租约。创建信号在返回前解绑，普通 Session 取消保留队列，Prompt 接收也不意味着实际页面成功。调查的明确限制、替代方案、源码哈希与复现信封见[前台 Agent 调研](../development/foreground-agent.md)。

调研 #2 完成只表示接口与缺口已提交评审；本 ADR 继续 `proposed`，没有接受或实现默认继承、共用模型、覆盖或固定策略。#6 仍按 #5 的原生依赖推进；#18 仍需本 ADR 得到本人明确接受后才进入模型依赖实现。
