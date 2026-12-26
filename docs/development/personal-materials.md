# 简历正文与「关于我」

对应 [#10](https://github.com/Olsondy/dsh-in-transition/issues/10)，遵守 [ADR 0007](../decisions/0007-model-resume-facts-versions-and-platform-mappings.md) 与 [ADR 0011](../decisions/0011-keep-one-owner-list-for-every-agent.md)。`resume-store.js` 继续保存不可变附件；新增 Host-only `readLocalContent()` 只读取指定版本并重新校验长度与 SHA-256，不暴露路径或原字节 API 给 Client。

页面导入本地简历（「平台与规则」或「岗位与投递」）后自动解析一次正文。解析失败不影响已保存的原件，可点「重新解析正文」重试；解析结果不会自动写入「关于我」。在「岗位与投递」导入时，同时选中该版本作为本次附件，并清除未执行的确认。

## 本地解析

`resume-parser.js` 在有界 Worker 中运行 `resume-parser-worker.js`，原件不写临时文件、不调用模型。文字型 PDF 使用 Mozilla `pdfjs-dist@6.5.438`；DOCX 使用 `mammoth@1.13.0` 的纯文本入口，禁用外部文件访问。不将转换内容作为 HTML 渲染。实现依据为 [PDF.js](https://github.com/mozilla/pdf.js) 与 [Mammoth](https://github.com/mwilliamson/mammoth.js) 官方接口。

原附件限 10 MiB；解析限 15 秒、50 页 PDF、200000 字符与 128 MiB Worker old-generation heap。超限不静默截断。Worker 限制不是操作系统级不可信文件沙箱或整个进程内存上限。扫描图片、加密、损坏及无可用正文返回可处理失败；旧 DOC 暂不解析，可转换或手工补充。解析失败不影响原附件的独立完整性与投递用途检查。

Windows 实测：PDF 解析加载的原生 canvas 模块可能在 Worker 结束后仍驻留 DSH 进程，导致插件管理器重装依赖时出现目录替换 `EPERM`。先通过管理器取消失败安装、确认当前无在途工作台操作，再重启同一个 DSH web profile 释放原生模块，并重新经管理器安装快照；不手删依赖、手写 profile 元数据或更换 Ego 登录环境。

## 存储

profile 专属 `job_workbench_materials_<hash>` 分别保存追加式 `materials`（正文）与 `facts`（「关于我」的每一条）。首次解析保留固定附件 `{id,version}`、digest、名称和观察时间；每次人工修正另存正文版本，原附件和原始解析版本不被改写。

## 关于我

一条内容就是一段文字，最长 1000 字符，最多 40 条。修改与移除都追加新版本，草稿和复盘保留生成时的内容；版本冲突时拒绝保存。写入时拒绝薪资、到岗时间和联系方式，只提到薪酬或入职业务的经历不受影响。

`factsFor()` 决定一次 AI 调用能看到哪些条目：真实环境看到通用条目，以及限定在当前对话或岗位的条目；合成环境只看到后者。

| 功能 | 用法 |
| --- | --- |
| 收件箱起草 | 作为可引用的依据，见[起草与发送](inbox-ai-queue.md) |
| 岗位合适度 | 与在线简历一起比较，见[合适度判断](job-fit.md) |
| 招呼语 | 有招呼语时只帮助选择；没有时作为首句依据，见[首句草稿](job-openings.md) |
| 面试复盘 | 指出手记没讲到的相关经历，见[复盘实现](interview-reviews.md) |

早期记录可能带有来源正文、单个对话或岗位的范围，仍按原范围生效；用途为「面试准备」的旧记录可以读取，但不提供给任何功能。

## 页面与 API

「平台与规则 → 关于我」依次为清单、简历附件和资料正文；没有正文时不显示最后一块。没有简历附件时，提示 AI 参考的是 BOSS 在线简历；平台附件只用于投递与在线同步，AI 不读取其内容。移除需要再次确认。

本人认证的精确 `materials/list|parse|save|fact|withdraw` 路由复用 DSH Connection，不另建服务。解析在导入或显式点击后启动，载入和重开不调用解析器、模型或平台。验证见 `tests/materials.test.mjs`。
