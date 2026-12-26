import { createHash } from 'node:crypto';
import { extname, resolve } from 'node:path';
import { z } from 'zod';

export const MAX_RESUME_BYTES = 10 * 1024 * 1024;
export const MAX_RESUME_REQUEST_BYTES = 4 * Math.ceil(MAX_RESUME_BYTES / 3) + 8192;
const uuid = z.string().uuid();
const version = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER - 1);
const label = z.string().min(1).max(240).refine(value => value.trim() === value);
const accountId = label.refine(value => !/^(?:unknown|anonymous|fake|test|demo|sample|placeholder|null|undefined|0+)$/iu.test(value),
  'account identity must come from a real platform observation');
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const mediaTypes = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};
const referenceSchema = z.object({ id: uuid, version: version.refine(value => value > 0) }).strict();
const visibleSelectionSchema = z.object({ kind: z.literal('visible-slot'), ordinal: z.number().int().nonnegative().max(19), description: z.string().min(1).max(500), catalogDigest: digest, selectionKey: digest }).strict();
const fileRefSchema = z.object({
  attachmentId: z.string().regex(/^sha256:[a-f0-9]{64}$/), name: label,
  bytes: z.number().int().positive().max(MAX_RESUME_BYTES),
}).strict();
const baseFields = {
  id: uuid, version: version.refine(value => value > 0), name: label,
  observedAt: z.string().datetime(), createdAt: z.string().datetime(),
};
const recordSchema = z.discriminatedUnion('origin', [
  z.object({
    ...baseFields, origin: z.literal('workbench-upload'),
    mediaType: z.enum(Object.values(mediaTypes)), bytes: z.number().int().positive().max(MAX_RESUME_BYTES),
    contentDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/), attachment: fileRefSchema,
  }).strict(),
  // No longer written. Kept so a domain holding earlier references still opens.
  z.object({
    ...baseFields, origin: z.literal('platform-attachment'), platform: label, accountId,
    platformAttachmentId: label.nullable(), platformVersion: label.nullable(), selection: visibleSelectionSchema.optional(),
    contentDigest: z.null(), bytes: z.null(), mediaType: z.null(),
  }).strict(),
]);
const importSchema = z.object({
  id: uuid, expectedVersion: version, name: label,
  mediaType: z.enum(Object.values(mediaTypes)),
  data: z.string().min(1).max(4 * Math.ceil(MAX_RESUME_BYTES / 3)), sha256: digest,
}).strict();
export class ResumeError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ResumeError';
    this.code = code;
  }
}
const fail = (code, message) => { throw new ResumeError('resumes/' + code, message); };
function parse(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) fail('invalid', '简历请求无效，请检查标识、版本、来源和文件内容。');
  return result.data;
}
function cancelled(signal) {
  if (signal?.aborted) fail('cancelled', '请求已取消，请重新载入核对已保存的简历版本。');
}
function metadata(record) {
  const { attachment, platformAttachmentId, ...visible } = record;
  return structuredClone(visible);
}
function attachmentFailure(error, signal) {
  cancelled(signal);
  if (error instanceof ResumeError) throw error;
  if (error?.code === 'ATTACHMENT_FILES_UNSUPPORTED') fail('attachment-unavailable', '宿主附件服务不支持原文件保存或读取。');
  if (error?.code === 'ATTACHMENT_NOT_FOUND') fail('bytes-missing', '所选版本的附件字节已缺失，请恢复该原件或明确选择其他版本。');
  if (error?.code === 'ATTACHMENT_CORRUPT') fail('integrity-failed', '所选版本的附件完整性校验失败，不能继续使用。');
  fail('attachment-failed', '宿主附件操作失败，未确认可用。请重新载入核对，不能以文件名代替原件。');
}
function validateUpload(input) {
  const data = Buffer.from(input.data, 'base64');
  if (data.toString('base64') !== input.data) fail('invalid-base64', '文件必须使用规范的 base64 编码。');
  if (!data.length || data.length > MAX_RESUME_BYTES) fail('size-invalid', '简历文件不能为空且不能超过 10 MiB。');
  // Reject path-bearing display names on either host OS; never turn them into paths.
  if (/[\\/\u0000-\u001f\u007f<>:"|?*]/.test(input.name)) fail('invalid-name', '请只提供文件名，不要提供本地路径。');
  const extension = extname(input.name).toLowerCase();
  if (mediaTypes[extension] !== input.mediaType) fail('unsupported-format', '仅支持扩展名与类型一致的 PDF、DOC 和 DOCX 文件。');
  const pdf = data.subarray(0, 5).equals(Buffer.from('%PDF-'));
  const doc = data.subarray(0, 8).equals(Buffer.from('d0cf11e0a1b11ae1', 'hex'));
  // ZIP container admission only; no document extraction or decompression here.
  const docx = data.length >= 4 && data.readUInt32LE(0) === 0x04034b50;
  if (!({ '.pdf': pdf, '.doc': doc, '.docx': docx })[extension]) fail('magic-mismatch', '文件签名与所选格式不符，附件未导入。');
  const actual = createHash('sha256').update(data).digest('hex');
  if (actual !== input.sha256) fail('digest-mismatch', '上传字节与声明的 SHA-256 不一致，附件未导入。');
  return { data, contentDigest: 'sha256:' + actual };
}

/** Profile-scoped metadata over the mounted runtime's immutable byte storage. */
export async function openResumeStore(facility, profile, attachmentCapability) {
  if (!profile?.name || !profile?.dir) fail('scope-unavailable', '宿主未提供配置身份，无法确定简历的保存范围。');
  const identity = createHash('sha256').update(resolve(profile.dir)).digest('hex').slice(0, 24);
  const domain = await facility.open({
    name: `job_workbench_resumes_${identity}`, version: 1,
    tables: { resumes: { valueSchema: recordSchema } },
  });
  const table = domain.table('resumes');
  const scope = { kind: 'profile', name: profile.name };
  let writes = Promise.resolve();
  let closing = false;
  let closePromise;
  function available() {
    if (closing) fail('unavailable', '简历服务正在关闭，请重新载入。');
  }
  function capability() {
    if (typeof attachmentCapability?.saveFile !== 'function' || typeof attachmentCapability?.readFileStream !== 'function') {
      fail('attachment-unavailable', '宿主未提供可保存并读取原文件的附件能力。');
    }
    return attachmentCapability;
  }
  function latest(id) {
    return [...table.entries()].map(([, record]) => record).filter(record => record.id === id)
      .sort((a, b) => b.version - a.version)[0];
  }
  function predecessor(input) {
    const previous = latest(input.id);
    if ((previous?.version ?? 0) !== input.expectedVersion) fail('conflict', '简历版本已变化，请载入最新版本后明确导入新版本。');
    if (previous && previous.origin !== 'workbench-upload') fail('source-mismatch', '同一简历标识不能更换来源，请使用新的标识。');
    return previous;
  }
  function enqueue(operation) {
    available();
    const result = writes.then(operation);
    writes = result.catch(() => {});
    return result;
  }
  async function verify(record, signal) {
    cancelled(signal);
    const hash = createHash('sha256');
    let size = 0;
    try {
      for await (const chunk of capability().readFileStream(record.attachment, signal)) {
        cancelled(signal);
        if (!(chunk instanceof Uint8Array)) fail('integrity-failed', '附件服务返回了无效字节。');
        size += chunk.byteLength;
        if (size > MAX_RESUME_BYTES || size > record.bytes) fail('integrity-failed', '附件字节长度与记录不符。');
        hash.update(chunk);
      }
      if (size !== record.bytes || 'sha256:' + hash.digest('hex') !== record.contentDigest) {
        fail('integrity-failed', '附件摘要或字节长度与所选版本不符。');
      }
    } catch (error) { attachmentFailure(error, signal); }
    cancelled(signal);
  }
  function find(reference) {
    const ref = parse(referenceSchema, reference);
    const record = table.get(`${ref.id}:${ref.version}`);
    if (!record) fail('not-found', '所选简历版本不存在，不能自动改用其他版本。');
    return record;
  }

  const store = {
    list() {
      available();
      return { scope: { ...scope }, records: [...table.entries()].map(([, value]) => value).filter(value => value.origin === 'workbench-upload').map(metadata)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.version - a.version) };
    },
    async readLocalContent(reference, signal) {
      available();
      const record = find(reference);
      if (record.origin !== 'workbench-upload') fail('local-required', '只能读取导入工作台的简历原件。');
      const chunks = [];
      let bytes = 0;
      const hash = createHash('sha256');
      try {
        for await (const chunk of capability().readFileStream(record.attachment, signal)) {
          cancelled(signal);
          if (!(chunk instanceof Uint8Array)) fail('integrity-failed', '附件字节无效。');
          bytes += chunk.byteLength;
          if (bytes > record.bytes || bytes > MAX_RESUME_BYTES) fail('integrity-failed', '附件长度不符。');
          hash.update(chunk); chunks.push(Buffer.from(chunk));
        }
        if (bytes !== record.bytes || 'sha256:' + hash.digest('hex') !== record.contentDigest) fail('integrity-failed', '附件完整性校验失败。');
      } catch (error) { attachmentFailure(error, signal); }
      cancelled(signal);
      return { record: metadata(record), data: Buffer.concat(chunks) };
    },
    import(payload, signal) {
      const input = parse(importSchema, payload);
      // Decode only after schema's encoded-length bound has passed.
      const { data, contentDigest } = validateUpload(input);
      return enqueue(async () => {
        cancelled(signal);
        predecessor(input);
        let attachment;
        try { attachment = await capability().saveFile({ data, name: input.name }); }
        catch (error) { attachmentFailure(error, signal); }
        cancelled(signal);
        const parsed = fileRefSchema.safeParse(attachment);
        if (!parsed.success || attachment.attachmentId !== contentDigest || attachment.bytes !== data.length) {
          fail('integrity-failed', '附件服务返回的持久化引用与上传字节不符。');
        }
        const now = new Date().toISOString();
        const record = recordSchema.parse({
          id: input.id, version: input.expectedVersion + 1, name: attachment.name,
          origin: 'workbench-upload', mediaType: input.mediaType, bytes: data.length,
          contentDigest, observedAt: now, createdAt: now, attachment: parsed.data,
        });
        // Verify the runtime can retrieve the durable object before publishing metadata.
        await verify(record, signal);
        cancelled(signal);
        await table.put(`${record.id}:${record.version}`, record);
        return metadata(record);
      });
    },
    close() {
      if (!closePromise) {
        closing = true;
        closePromise = writes.then(() => domain.close());
      }
      return closePromise;
    },
  };
  return store;
}

/** The main Host owns authenticated exact routes, envelope validation and request byte limits. */
export function resumesHandler(store) {
  return async (endpoint, payload, signal, peer) => {
    const failure = (code, message) => ({ ok: false, error: { code, message, details: {} } });
    if (peer?.principal?.kind !== 'owner') return failure('resumes/forbidden', '只有此 DSH 环境的本人可以访问简历附件。');
    try {
      cancelled(signal);
      if (endpoint === 'resumes/list') return { ok: true, value: store.list() };
      if (endpoint === 'resumes/import') return { ok: true, value: await store.import(payload, signal) };
      return failure('resumes/not-found', '简历操作不存在。');
    } catch (error) {
      if (error instanceof ResumeError) return failure(error.code, error.message);
      return failure('resumes/storage-failed', '简历操作结果未确认，请重新载入核对已保存版本后再决定是否重试。');
    }
  };
}

