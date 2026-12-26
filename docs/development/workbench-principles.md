# 内置工作原则与表达偏好

对应 [#20](https://github.com/Olsondy/dsh-in-transition/issues/20)。内置原则唯一正文是 `src/prompts/workbench-principles.md`，随插件分发；不是编码助手工作区指令。Host 通过 `import.meta.url` 相对读取，缺失文件、空章节、重复章节或未知场景均阻断生成，不静默退回另一段默认原则。

`workbench-principles.js` 按场景提取硬边界、默认表达、当前场景与优先级章节。回复与复盘在保存生成记录时冻结 `basis.principles`，包含完整文件 SHA-256、格式版本、实际章节、语气、首句篇幅、全局及场景补充和规则修订号。旧记录允许缺少该字段，不伪造历史依据；重新生成采用新快照，编辑设置不改写历史。

表达偏好复用 `plan-store.js` 的 `rules` 表和保存接口，与执行规则共享 profile 隔离、Zod 严格校验及乐观并发。现有 `replyRules` 是唯一的全局补充原则；保留旧值与计划覆盖兼容，不另存一份全局文本。新增 `aiPreferences` 为可选字段，旧记录使用自然友好、一至两句及空场景补充。每个场景补充最多 800 字符；设置页只列出会调用模型的场景，在线简历同步不调用模型，已保存的补充保留但不显示；用户偏好仅影响表达，不能修改工具、输出结构、引用、数值与承诺门禁。

思考强度是独立的可选规则字段 `reasoningEffort`，不属于表达偏好，也不进入提示词；缺少时跟随 DSH。可选档位由 `rules/model` 从宿主当前默认模型读取，合适度判断、首句、回复起草和面试复盘都通过 `workbench-model.js` 取得模型快照。边界见 [ADR 0006](../decisions/0006-propose-inherited-model-selection.md)。

原则与固定提示词的分工：怎么判断、怎么写、写多长、问本人什么，只写在原则正文；代码里的固定提示词只说明本次任务、资料字段的含义、输出格式和程序会校验的要求，不重复也不改写原则。开场白篇幅只在开场白场景注入。

设置沿用紧凑表单与中性圆点状态，场景补充及内置正文通过原生 `details` 展开。内置正文只读；用户不需要编辑完整 Prompt 或内部输出契约。生成结果仍通过原有工具禁用、单步限制、逐字引用与数字校验，招聘页面、简历和补充文本均不能授权外部动作。

集成验证见 `tests/principles.test.mjs`，运行方法见[开发说明](feedback-persistence.md)。实际安装仍需同时核对归档内正文、已安装文件、管理器 `application: applied`、Host active 和 live Client；对应证据保留在原工单。
