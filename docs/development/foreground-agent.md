# DSH 前台 Agent 与模型接口调研

本文件记录 [#2](https://github.com/Olsondy/dsh-in-transition/issues/2) 的调研证据，不是第二份模型政策。调研结束后，用户已接受 [ADR 0006](../decisions/0006-propose-inherited-model-selection.md)：首版只继承发起时的宿主默认并固定于专用 Agent，不暴露模型覆盖。下文候选与未验证项保留调研时的证据范围；后续真实实现见[面试复盘](interview-reviews.md)和[受控前台任务](controlled-foreground-tasks.md)。

## 结论与证据范围

2026-12-01 核对本机 DSH `0.2.1-rc.5` 的官方安装包及运行中的 `web` profile：有可调用的 Session Remote、独立宿主默认模型来源、Agent 创建／释放和工具作用域接口，但没有从已检查接口取得能直接满足 ADR 0008 的完整工作台前台生命周期契约。

因此不能把普通会话的 `prompt`、浏览器可见或进程存在当作已经实现前台执行。尤其不能用普通会话的 `selectModel` 实现无副作用的单任务覆盖：它还会保存宿主默认。调研本身未接入模型或执行器；后续实现与实际验证以对应开发文档及工单为准。

证据分为实际只读调用、分发代码／声明检查，以及仍需实现验证的行为。没有创建／恢复 Agent、发送 Prompt、调用模型、修改模型配置、读取凭证或招聘平台内容。

## 实际运行核对

从已登录 Ego 中的真实 DSH 页面，复用 Connection 的本人认证载体读取：

| 核对 | 结果 | 不证明什么 |
| --- | --- | --- |
| `pluginManager/listPlugins` | `dsh-llm`、`dsh-agent`、`dsh-agent-default-model`、`dsh-agent-loop`、`dsh-api-session-controller` 均为 enabled / active | 不证明创建、授权、取消或模型调用已经通过 |
| `session/modelCatalog` | HTTP 200，`result.ok: true`；返回 `default`、`routableProviders`、`groups`、`failures` | 目录可用不代表实际推理、余额、调用权限或前台工具权限满足 |
| 当前默认 | `provider: deepseek-account`、`model: deepseek-flash`、`reasoningEffort: high` | 只是当时的宿主值，不固化为工作台默认或用户产品偏好 |
| 当前目录 | `deepseek-official`、`deepseek-account` 各公开 `deepseek-flash`、`deepseek-v4-pro`；`failures: []` | 不是兼容矩阵，也不保证未来目录相同 |
| 同一路由，`credentials: omit` | HTTP 401 | 只验证未认证拒绝，不冒充非本人身份或推断全部远程权限策略 |

只读请求的信封为：

```json
{
  "type": "client-request",
  "rpcId": "<new-request-id>",
  "method": "session/modelCatalog",
  "payload": { "args": {} }
}
```

向当前页面的 `/api/session/modelCatalog` 发送 POST，`Content-Type: application/json`。读取目录不要求 Session ID，也不需要打开或读取聊天。仅保留模型标识与状态摘要，不转储 profile、Cookie、凭证、原始 Provider 错误或私人历史。生产 Client 应使用 `ctx.remote.session.modelCatalog()`；这里的信封用于复现认证载体观察，不增加插件自建端口。

## 已核实的代码契约

以下包名省略 `@deepseek-ai/` 前缀；路径均相对于当前 DSH 安装包的 `node_modules`。

| 能力 | 声明与分发实现 | 适用边界 |
| --- | --- | --- |
| 默认来源 | `dsh-agent-default-model/lib/types/index.d.ts`、`lib/index.js`：`currentSelection()` 返回独立的 provider/model/reasoning 值 | 可作为候选的发起时快照来源；配置仍可被后续普通会话修改 |
| Client Remote | `dsh-api-session-controller/lib/typert.remote-client.d.ts`：`session/create`、`prompt`、`cancel`、`modelCatalog`、`selectModel` | Host 服务名是 `ctx.sessionController`，Client namespace 是 `ctx.remote.session`，两者不能混用 |
| 专用 Agent | `dsh-agent/lib/types/index.d.ts`：`ctx.agents.create({ sessionId, agentOptions, setup, signal })` 返回 `{ agent, dispose }` | Host 可信同进程接口，不是 Client 随意传函数；创建信号仅覆盖创建阶段，返回前解绑 |
| 创建期作用域 | 同上：`setup(agentCtx, agent)` 在发布前建立工具／提示／监听器，可返回同步 `commit()` 复核发布前提 | setup 是组合而非驱动阶段；它拥有可信完整上下文，不是安全沙箱；调用方仍须实现前台门禁 |
| 工具限制 | `dsh-tools/lib/types/index.d.ts`：作用域 `register()`、`restrict({ allow, deny })`、`guard()` | restrict 只过滤继承的全局工具，不覆盖作用域新工具和保留的 PTC transport；guard 单调拒绝，不能以允许结果撤销别处拒绝；不能只隐藏工具名就宣称动作受控 |
| 发起与结果 | `SessionController.prompt()` 在接收前检查信号、构造 user 来源，再由 command 调用 Agent 的 followup/steer；返回 `{ accepted: true }` | 不把接收、LLM 文本或 idle 当作页面动作成功；需单独保存派发与前后观察 |
| 取消与释放 | Session cancel 调用 `agent.cancel(..., { keepInbox: true })`；owned handle 的 `dispose()` 停止并等待循环退出、注销 Agent、释放作用域 | cancel 保留待处理输入，不是撤销已派发动作；关闭 Remote、取消创建信号或停止 follow stream 均未建立整任务派发停止证明 |
| 模型选择 | Session `selectModel()` 检查目录及配置，写入下次选择，并异步调用 `agentDefaultModel.saveSelection()` | 不是无副作用的仅本任务覆盖；普通会话还可能优先采用历史选择，而非当前默认 |
| 固定粒度 | `dsh-agent` 的 model-selection 声明及实现按一次 Prompt 组装捕获选择；后续步骤可以改变 | Provider/model/reasoning 标识不等于整个任务已固定，更不保证服务端模型权重版本固定 |
| 错误 | Session 选型的 `session/model-unavailable`，LLM 未注册 Provider 的 `NO_ADAPTER`，能力／推理等级／配置校验错误 | 静态错误分支已找到；未为制造错误而切换运行中配置，也未验证所有适配器的网络重试和回退行为 |
| 权限层 | `dsh-api-gateway/lib/index.js` 的 `prepareInvocation()` 对非 owner 调用 `remoteAccess.decide()`，拒绝映射为 `remote-access/denied`，再解析已挂载 Service；工具权限另走工具管线 | 认证成功、Remote 权限、模型授权、工具执行权限和平台账号前提分别核对；本次没有伪造非本人 principal 或发起授权流程 |

## 调研时的评审选择

1. **建议候选：** 本人发起时读取宿主默认，保存明确选择，在专用 Agent 及每次请求中核对本任务依据；本次覆盖不调用会写回默认的 Session 选型入口。宿主默认变化只影响后续任务。仍须验证工具门禁、作用域释放及整任务固定策略。
2. **替代方案：** 单独保存工作台明确选择，隔离普通聊天对默认的修改，但增加工作台配置负担；或显式跟随专用 Session 的逐次选择，不过它不满足整任务固定的候选要求，且需处理写回宿主默认的副作用。
3. **后续决定：** 用户已接受首版默认继承、发起时快照固定及不可用时明确失败；首版不提供覆盖。上述替代方案没有因此获得实施授权，不添加选择器或偷偷采用普通聊天。

## 下一阶段验证边界

- #6 原生依赖 #5 与 #3；用户后来修订了 #5 的首版安装范围。实际前台条件、失焦／最小化、断连与在途动作的验证须按对应实现与工单记录，不能从调研或版本探针推断。
- 获得所需浏览器条件与模型政策后，再在受控页面检查：显式启动／继续、逐动作门禁、共享浏览器串行化、作用域工具限制、断连停止新派发、保留在途未知结果、重开不自动继续，以及释放专用 Agent。
- `prompt` 的请求信号、`follow` stream 的断开和 Session cancel 都不是现成的工作台前台租约。不能把普通会话保留的队列当作允许后台续跑。
- #8、#9 还依赖 #6；#18 的模型政策门槛已由用户接受 ADR 0006 解除，不是由关闭调研 #2 自动解除。
- 若要创建受控 Agent 或实际调用模型验证上述行为，应单独明确该操作与范围；本调研不执行它们。明确指出能力缺口是本次结果，不用隐藏执行或新服务补齐。

## 源码身份与复现

用 `Get-Command dsh` 定位 CLI，再读取其包版本。此次根目录是 `D:\Development\Nodejs\nodejs\node_modules\@deepseek-ai\dsh`，不是插件用户需要填写的路径。上述包的 `lib/index.js` SHA-256：

| 包 | SHA-256 |
| --- | --- |
| `dsh-agent-default-model` | `3685a0d4665007cfd377f6555a2a0eeea061cd9e7eb87102430771858ac0bbcb` |
| `dsh-agent` | `7b59cf82c2784c25bdce4e3e24e5e5303b02b9f1003efacf50255492d17baf8b` |
| `dsh-agent-loop` | `cf57e3ecd487ac5c2553455aaa5cef2c6fb41e6bd61be5aa455675d1d7193033` |
| `dsh-api-session-controller` | `a9801acb577b03053c5d5a3191ff555c5f1d791d0acddec113bea4511e33b386` |
| `dsh-llm` | `d18d8ae4c8d961e628708c1e4698e09716a0ebb80e55a672e0bde1029bec1155` |
| `dsh-tools` | `1e53932e7c4213ea24a7d87f06960b7a7702cb21f8a5741c97242b4a470a442a` |
| `dsh-api-gateway` | `4fbe460fec585ebc2cf2887261f6c33f024081a539d9fb5d6557a9002324b23f` |

升级宿主后重新核对声明、实现和实际只读结果。哈希证明所检查的文件身份，不证明没有调用的运行行为。
