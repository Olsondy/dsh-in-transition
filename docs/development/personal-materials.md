# 简历正文与个人事实

对应 [#10](https://github.com/Olsondy/dsh-in-transition/issues/10)，遵守 [ADR 0007](../decisions/0007-model-resume-facts-versions-and-platform-mappings.md)。`resume-store.js` 继续保存不可变附件；新增 Host-only `readLocalContent()` 只读取指定版本并重新校验长度与 SHA-256，不暴露路径或原字节 API 给 Client。

页面导入本地简历（「平台与规则」或「岗位与投递」）后自动解析一次正文。解析失败不影响已保存的原件，可点「重新解析正文」重试；解析结果仍是草稿，不会自动成为已确认事实。在「岗位与投递」导入时，同时选中该版本作为本次附件，并清除未执行的确认。

## 本地解析

`resume-parser.js` 在有界 Worker 中运行 `resume-parser-worker.js`，原件不写临时文件、不调用模型。文字型 PDF 使用 Mozilla `pdfjs-dist@6.5.438`；DOCX 使用 `mammoth@1.13.0` 的纯文本入口，禁用外部文件访问。不将转换内容作为 HTML 渲染。实现依据为 [PDF.js](https://github.com/mozilla/pdf.js) 与 [Mammoth](https://github.com/mwilliamson/mammoth.js) 官方接口。

原附件限 10 MiB；解析限 15 秒、50 页 PDF、200000 字符与 128 MiB Worker old-generation heap。超限不静默截断。Worker 限制不是操作系统级不可信文件沙箱或整个进程内存上限。扫描图片、加密、损坏及无可用正文返回可处理失败；旧 DOC 暂不解析，可转换或手工补充。解析失败不影响原附件的独立完整性与投递用途检查。

Windows 实测：PDF 解析加载的原生 canvas 模块可能在 Worker 结束后仍驻留 DSH 进程，导致插件管理器重装依赖时出现目录替换 `EPERM`。先通过管理器取消失败安装、确认当前无在途工作台操作，再重启同一个 DSH web profile 释放原生模块，并重新经管理器安装快照；不手删依赖、手写 profile 元数据或更换 Ego 登录环境。

## 草稿与事实

profile 专属 `job_workbench_materials_<hash>` 分别保存追加式 `materials` 与 `facts`。首次解析保留固定附件 `{id,version}`、digest、名称和观察时间；每次人工修正另存资料版本。原始解析版本、原附件、历史事实引用都不被改写。手工资料需要明确来源说明，不依赖登录或解析成功。

确认一条事实必须提供已保存最新草稿版本、逐字内容、名称、用途（辅助回复或本人准备）、平台、上下文范围和 `confirmed:true`。`*` 代表所选平台及用途内的全部对话，具体对话使用 `conversation:<id>`；UI 要求本人明确填写。未确认草稿不进入可复用事实，准备用途不进入收件箱的回复依据。

同名、重叠范围内出现不同内容时，拒绝自动合并；本人明确指定待替代事实的版本后，追加新的确认记录。替代关系随同一条新记录持久化，不以先删除旧事实再写新事实的多写步骤制造中途丢失。撤回追加新状态，历史版本保留，已替代内容不会因撤回替代事实而自动恢复。重新载入遇到并发版本冲突时保留当前编辑，核对后另行保存。

## 页面与 API

「平台与规则 → 附件库与个人事实」提供解析、手工补充、版本选择、修正、逐条确认、冲突选择与撤回。收件箱右栏只展示符合用途、平台、对话范围的实际可复用事实；招聘对话及发送本身仍未接入。演示答复可带入资料草稿，但不会直接变成已确认事实。

本人认证的精确 `materials/list|parse|save|confirm|withdraw` 路由复用 DSH Connection，不另建服务。解析在显式点击后启动，载入和重开不调用解析器、模型或平台。技术验证使用真实 DSH domain/JSON/附件服务及合成 PDF/DOCX，见 `tests/materials.test.mjs`；实际安装与主题/窄屏证据维护于原工单。
