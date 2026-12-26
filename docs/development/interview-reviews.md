# 真实面试 AI 复盘

`interview-review.js` 为 [#18](https://github.com/Olsondy/dsh-in-transition/issues/18) 提供真实 DSH 专用 Agent、复盘存储与逐项采纳；不调用 Ego、不需要平台登录或简历解析。布局仍为左原文、右复盘，不引入新应用壳。

## 依据与保存范围

基于已经显式保存的手记生成，同时提供「关于我」的内容（`basis.about`），只用来指出手记没讲到的相关经历，不能写进事实与感受。请求包含独立 UUID、手记 ID 和预期修订号；Host 自行读取该版本，拒绝过期依据、未知字段与未保存内容。每次保存完整的原始依据、公司／岗位／轮次、原文修订号、发起时模型选择、生成时间、状态及采纳索引。后续原文编辑不改变历史复盘；界面提示旧版依据，不自动重新生成。

复盘领域为 `job_workbench_reviews_<profile-directory-hash>`，在当前 DSH 配置内跨工作空间共享、其他配置隔离；生成按钮前展示范围说明。原始手记领域没有任何复盘写入路径。模型调用前先保存请求记录；初次存储失败时不调用模型。最多读取 50000 字符，不截断更长手记后伪装成完整分析。

同一请求 UUID 重复发送返回同一记录或正在进行的同一 Promise，不重复生成。结果未确认时应先重新载入；明确重试生成使用新的请求 UUID。Host 重启把残留 running 记录改为中断状态，不自动调用模型。生成失败仍保留以前成功的复盘和原文。

## 默认模型与工具范围

遵循已接受的 [ADR 0006](../decisions/0006-propose-inherited-model-selection.md)：从 `ctx.agentDefaultModel.currentSelection()` 读取并保存 provider、model 和可选 reasoningEffort；传给本次 `ctx.agents.create()` 的独立 Agent。作用域 request middleware 在每次请求恢复该快照，移除继承的 reasoningEffort 后应用固定选择，不调用 `selectModel()` 或 `initializeDefaultModel()`，也不复制凭证。

创建期通过 `tools.restrict({ allow: [] })` 隐藏全局工具，并用作用域 `tools.guard()` 拒绝包括保留 transport 在内的工具执行。只允许一个模型步骤，最多输出 3500 tokens；不让拒绝工具后的循环继续产生新步骤。读取实际 assistant/message，而非把 idle 或接收回执当作生成成功。最终专用 handle 必须释放。

120 秒上限、显式停止、Client 卸载及宿主关闭均触发取消并释放 Agent；不保留输入队列继续运行。Provider、权限、凭证或格式失败统一返回可处理状态，不静默换模型。宿主底层网络取消的收敛仍依赖官方 Agent/adapter 契约；停止不冒充撤销已发送给模型的请求。

## 输出与采纳

输出为五组字符串数组：`facts`、`feelings`、`analysis`、`questions`、`actions`。事实与感受只允许逐字引用原文，Host 校验每条都是原文子串；AI 分析和准备建议单独展示，不把分析写成面试官评价或录用概率。模型被要求在信息不足时保持未知。结构和引用校验失败不会发布成功复盘。

采纳只保存本份复盘的行动索引，使用修订号防并发覆盖；不修改原文、平台意向，不创建任务，不发送跟进。模型输出经转义以文本渲染，不作为 HTML 或执行指令。

## Connection 接口

均为本人认证的 `jobWorkbench/` 精确路由：

| endpoint | 请求 |
| --- | --- |
| `reviews/list` | `{}`；只载入，不生成 |
| `reviews/generate` | `{ id, feedbackId, expectedRevision }` |
| `reviews/cancel` | `{ id }`；停止当前请求 |
| `reviews/adopt` | `{ id, expectedRevision, index, adopted }` |

生成和采纳返回已保存记录；失败为标准 `{ ok: false, error }`，不透传原文、Provider 原始错误或凭证。成功的生成请求也可能返回 `status: failed/cancelled`，Client 必须看业务状态，不把 HTTP 200 当作生成成功。

## 验证

```powershell
$env:DSH_PACKAGE_ROOT = 'D:\Development\Nodejs\nodejs\node_modules\@deepseek-ai\dsh'
node --check docs/prototypes/workbench/interview-review.js
node --test tests/reviews.test.mjs
```

测试使用实际 DSH domain/JSON/Connection，覆盖独立原文、依据快照、去重、模型固定、引用拒绝、取消、隔离、采纳冲突、本人访问及缺省模型不可用。专用 Agent 单元验证使用受控服务替身，避免重复付费调用；实际 DSH 专用 Agent 与默认模型成功生成、采纳、刷新和旧版提示的证据另记原工单。两类证据不混称。
