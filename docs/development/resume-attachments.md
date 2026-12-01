# 简历附件 Host 存储

本模块只负责在 DSH Host 中保存工作台上传的简历附件版本，以及记录平台账号已有附件的可引用来源。它本身不解析 PDF、DOC 或 DOCX，不调用模型，不请求招聘平台，也不执行投递。独立的[正文与事实模块](personal-materials.md)通过 Host-only `readLocalContent()` 读取固定版本并重新校验摘要后解析；原附件不变。平台附件的读取和使用仍发生在用户在线发起的 Ego 前台会话中。

## 存储边界

`openResumeStore(facility, profile, attachmentCapability)` 为一个 DSH 配置建立独立的领域存储。`profile.name` 用于显示范围，`profile.dir` 的摘要用于领域名隔离；缺少配置身份时直接失败，不回退到仓库目录、临时文件或浏览器存储。领域表只保存版本元数据和 runtime 附件引用，原始字节由第三参提供的 DSH attachment capability 保存。

当前使用的官方 DSH 契约是 `@deepseek-ai/dsh-attachment@0.2.1-rc.5` 的 `AttachmentStore.saveFile()` 与 `readFileStream()`。Host 只有在写入后重新读取并验证字节长度、`sha256` 和 runtime 返回的 `attachmentId` 均一致时，才发布一条元数据记录。`@deepseek-ai/dsh-attachment-local` 按 `sha256:<digest>` 内容寻址保存原文件，引用不包含宿主路径；不同显示文件名不会把不同字节合并为同一版本。

工作台上传的版本采用稳定 UUID 加显式整数版本：首次导入为 `version: 1`，使用相同 UUID 导入新字节时追加 `version: 2`、`version: 3`。文件名只用于显示和格式校验，不能决定版本。每条已保存记录都保留 `contentDigest`；旧的 `{ id, version }` 可继续解析到原版本，即使后面导入了新同名文件。

上传接口接受规范 JSON base64，Host 限制原始字节最多 10 MiB，并检查：

- `.pdf` 必须以 `%PDF-` 开头；
- `.doc` 必须以 OLE Compound File 签名 `D0 CF 11 E0 A1 B1 1A E1` 开头；
- `.docx` 必须以 ZIP 本地文件头 `PK\x03\x04` 开头；
- 扩展名、声明的 MIME、实际 magic、实际字节长度和调用方声明的 SHA-256 必须一致。

上述格式检查只做签名准入，不证明 PDF 内部结构、OLE 中的 Word 流或 ZIP 中的 OOXML 正文完整可读；文件损坏、加密和正文解析错误留给独立解析能力报告。即使签名通过，在线同步也始终要求另行取得可用正文和字段映射。

上传没有字节、只有文件名时会被拒绝。字节保存或验证失败时不会写入版本元数据；底层可能留下不可达的内容寻址对象，由 runtime 的保留策略处理。读取已保存版本发现对象缺失或摘要不符时返回明确的 `resumes/bytes-missing` 或 `resumes/integrity-failed`，不会静默换用较新版本、另一份工作台简历或平台附件。

## 主线程契约

`resumesHandler(store, verifyPlatformAttachment?)` 复用现有 Host 认证路由的 `(endpoint, payload, signal, peer)` 签名。第二个参数由 Host 注入当前在线前台会话的账号/附件核对函数，不能由 Client JSON 提供。只有 `peer.principal.kind === 'owner'` 可以访问；未知或非本人身份返回 `resumes/forbidden`，错误内容不包含正文、base64 或宿主路径。

| endpoint | 请求 | 成功结果 |
| --- | --- | --- |
| `resumes/list` | `{}` | 当前 profile 的元数据列表；不含原文、base64、宿主路径或底层 `attachment` 引用 |
| `resumes/import` | `{ id, expectedVersion, name, mediaType, data, sha256 }` | 新版本元数据。`id` 是稳定 UUID，`expectedVersion` 必须是当前最高版本；没有 `data` 的请求不会形成上传 |
| `resumes/check` | `{ reference: { id, version }, purpose, target: { platform, accountId } }` | 附件投递检查回执。`purpose` 为 `attachment-delivery` 时会重新验证工作台附件字节；`online-sync` 和 `reply` 分别返回正文不可用、个人事实不足 |

主线程在 `index.js` 中将 `ctx.attachments` 作为第三参传给 `openResumeStore`，把上述三个精确 endpoint 注册到已有认证 carrier；若要检查平台附件，构造 handler 时注入 Host 自己的前台观察函数。`resumes/import` 在解析 JSON 前需要限制请求体，模块导出 `MAX_RESUME_REQUEST_BYTES`（base64 上限加 8192 字节信封余量）；模块本身再次做规范 base64、格式、大小和 digest 校验。不要把 `@deepseek-ai/dsh-attachment-local` 的文件路径传给 Client，也不要把列表返回值当作正文已解析。

## 平台附件

平台附件不下载、不复制到工作台，也不伪造 runtime `FileAttachmentRef`。Host 内部可调用 `store.recordPlatformAttachment()` 保存一次在线前台观察到的 `{ id, expectedVersion, name, platform, accountId, attachmentId, version, observedAt }`。`accountId`、平台附件 ID 和版本均为必填；空账号和 `unknown`、`fake` 等常见占位身份会被拒绝。字符串校验无法证明真实账号，调用方必须从实际平台前台观察提供身份，不能用一个非空字符串伪造；本模块不会推断账号，也没有 Client 写入平台观察的 endpoint。因为平台附件正文没有进入工作台，`contentDigest`、`bytes` 和 `mediaType` 保持为空，不能凭文件名或“平台已登录”填充。

使用平台来源前，主线程需要在同一次可见 Ego 会话中重新核对平台、账号、附件 ID 和版本，并通过 Host 的解析/检查 seam 返回 `available: true`。核对失败、账号不符或版本变化都会阻塞当前来源；不会改用工作台上传或另一个平台账号。平台附件可用于附件投递前提检查，不能因此满足在线简历同步或辅助回复所需的正文解析、字段映射和已确认个人事实。

Host 方法 `resolveAttachment(reference, target, signal?, verifyPlatformAttachment?)` 仅返回已核对的 runtime 文件引用或精确的平台附件引用；`check(payload, signal?, verifyPlatformAttachment?)` 只返回检查回执。平台核对函数收到记录副本和取消信号，返回 `{ available: true, platform, accountId, attachmentId, version }`，所有值必须与固定版本一致。该回执只是当次前提检查，不构成真实投递授权，也不保证稍后仍可用；实际执行前仍须绑定用户本次前台会话与范围，遵循 [ADR 0008](../decisions/0008-run-foreground-tasks-with-persistent-recovery.md)。

主线程复用一个 store 实例并在插件销毁时等待 `close()`；同一实例内的版本比较、附件保存和元数据写入串行化。DSH DomainFacility 只允许同名领域打开一次，元数据与附件服务分开关闭：本模块只关闭自己打开的领域，不关闭宿主共享的附件 capability。领域隔离是业务寻址边界，不是同一操作系统用户间的加密隔离。

本机核对依据为两个官方包的 `lib/types/index.d.ts`、`dsh-attachment/lib/types/types.d.ts`、`dsh-attachment-local/lib/types/file-store.d.ts` 以及各自的 `lib/index.js`。官方包仓库分别为 `deepseek-ai/deepseek-harness` 的 `packages/attachment/attachment`、`packages/attachment/attachment-local`；升级 DSH 后应重新核对这些契约。

## 验证

真实集成测试位于 `tests/resumes.test.mjs`，使用当前安装的 DSH Cordis、JSON domain storage、`@deepseek-ai/dsh-attachment` 和 `@deepseek-ai/dsh-attachment-local`，在系统临时目录中验证：

- runtime 字节保存、读取、领域元数据落盘和新服务实例重开；
- 同名不同内容的追加版本、旧引用稳定、跨平台复用和 profile 隔离；
- 缺字节、摘要不符、runtime 不支持原文件、后端写入失败和取消；
- magic、MIME、扩展名、大小、规范 base64 和摘要校验；
- 附件投递、在线同步和辅助回复的前提彼此独立；
- 平台账号与平台附件版本的重新观察要求；
- 列表和未认证路由不泄露原文、base64、附件引用或宿主路径。

PowerShell：

```powershell
$env:DSH_PACKAGE_ROOT = 'D:\Development\Nodejs\nodejs\node_modules\@deepseek-ai\dsh'
node --test .\tests\resumes.test.mjs
```

测试只使用合成字节，不启动招聘平台，不发送附件，不调用模型，也不访问公网上传服务。
