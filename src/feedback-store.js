import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { z } from 'zod';

const text = z.string().max(160);
const id = z.string().uuid();
const raw = z.string().max(200000).refine(value => value.trim().length > 0);
const revision = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER - 1);
const fields = { id, company: text, role: text, round: text, raw };
const savedRecord = z.object({
  ...fields,
  revision: revision.refine(value => value > 0),
  updatedAt: z.string().datetime(),
  scopeConfirmedAt: z.string().datetime(),
}).strict();
const saveRequest = z.object({
  ...fields,
  expectedRevision: revision,
  scopeConfirmed: z.literal(true),
}).strict();

export class FeedbackError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** Owns one profile's feedback domain; no Agent or browser dependencies. */
export async function openFeedbackStore(facility, profile) {
  if (!profile?.name || !profile?.dir) {
    throw new FeedbackError('feedback/scope-unavailable', '宿主未提供配置身份，无法确定面试手记的保存范围。');
  }
  const identity = createHash('sha256').update(resolve(profile.dir)).digest('hex').slice(0, 24);
  const domain = await facility.open({
    name: `job_workbench_${identity}`,
    version: 1,
    tables: { feedback: { valueSchema: savedRecord } },
  });
  const table = domain.table('feedback');
  const scope = { kind: 'profile', name: profile.name };
  let writes = Promise.resolve();
  let closing = false;

  return {
    list() {
      return {
        scope,
        records: [...table.entries()].map(([, record]) => structuredClone(record))
          .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)),
      };
    },
    save(payload, signal) {
      const parsed = saveRequest.safeParse(payload);
      if (!parsed.success) {
        throw new FeedbackError('feedback/invalid', '请确认保存范围，并填写有效的面试手记（正文最多 200000 字符）。');
      }
      if (closing) throw new FeedbackError('feedback/unavailable', '面试手记服务正在关闭，请稍后重新载入。');
      // The comparison belongs inside this chain, before the durable write.
      const operation = writes.then(async () => {
        if (signal?.aborted) throw new FeedbackError('feedback/cancelled', '保存已取消，草稿仍保留在当前页面。');
        const request = parsed.data;
        const previous = table.get(request.id);
        if ((previous?.revision ?? 0) !== request.expectedRevision) {
          throw new FeedbackError('feedback/conflict', '这份手记已被另一页面修改。请重新载入并核对已保存版本；当前草稿已保留。');
        }
        const now = new Date().toISOString();
        const record = savedRecord.parse({
          id: request.id, company: request.company, role: request.role,
          round: request.round, raw: request.raw,
          revision: request.expectedRevision + 1,
          updatedAt: now,
          scopeConfirmedAt: previous?.scopeConfirmedAt ?? now,
        });
        // Domain.put publishes memory and change events only after durability.
        await table.put(record.id, record);
        return structuredClone(record);
      });
      writes = operation.catch(() => {});
      return operation;
    },
    async close() {
      closing = true;
      await writes;
      await domain.close();
    },
  };
}

/** Authenticated DSH Connection RPC seam; all failures keep private text out of errors. */
export function feedbackHandler(store) {
  return async (endpoint, payload, signal, peer) => {
    const failure = (code, message) => ({ ok: false, error: { code, message, details: {} } });
    if (peer?.principal?.kind !== 'owner') {
      return failure('feedback/forbidden', '只有此 DSH 环境的本人可以访问面试手记。');
    }
    if (signal?.aborted) return failure('feedback/cancelled', '请求已取消，请重新载入核对。');
    try {
      if (endpoint === 'feedback/list') return { ok: true, value: store.list() };
      if (endpoint === 'feedback/save') return { ok: true, value: await store.save(payload, signal) };
      return failure('feedback/not-found', '面试手记操作不存在。');
    } catch (error) {
      if (error instanceof FeedbackError) return failure(error.code, error.message);
      return failure('feedback/storage-failed', '保存结果未确认，草稿已保留。请重新载入手记核对后再决定是否重试。');
    }
  };
}
