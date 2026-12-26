import { createHash, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { z } from 'zod';
import { acquireBrowser } from './browser-coordinator.js';
import { PLATFORMS } from './platforms.js';

const id = z.string().uuid();
const intent = z.object({ key: z.string().max(80), text: z.string().max(1000), role: z.string().max(500), city: z.string().max(500), salary: z.string().max(500) }).strict();
const observationSchema = origins => z.object({ foreground: z.literal(true), url: z.string().url().refine(value => origins.includes(new URL(value).origin)), login: z.enum(['unknown', 'signed-out', 'verification', 'observed']), displayName: z.string().max(240), intentState: z.enum(['unknown', 'missing', 'read', 'failed']), intents: z.array(intent).max(20), attachmentState: z.enum(['unknown', 'missing', 'identified']), attachments: z.array(z.object({ name: z.string().max(240), readable: z.literal(false) }).strict()).max(20), reason: z.string().max(1000) }).strict();
const recordSchemaFor = observation => z.object({ id, revision: z.number().int().positive(), session: z.object({ spaceId: z.number().int(), page: z.string() }), state: z.enum(['awaiting-user', 'observed', 'failed']), observedAt: z.string().datetime().nullable(), observation: observation.nullable(), identityConfirmedAt: z.string().datetime().nullable(), accountObservationId: id.nullable(), selectedIntent: z.string().nullable(), error: z.string().nullable() }).strict();
const fail = (code, message) => { const error = new Error(message); error.code = 'boss/' + code; throw error; };
const parse = (schema, value) => { const result = schema.safeParse(value); if (!result.success) fail('invalid', '账号核对请求无效，请重新载入。'); return result.data; };

export function bossApplicationPrerequisite(record) {
  const value = record?.observation;
  if (!value || record.state !== 'observed' || value.login !== 'observed' || !record.identityConfirmedAt) return { ready: false, reason: '当前账号身份尚未在本次观察中确认。' };
  if (value.intentState !== 'read') return { ready: false, reason: '求职意向未完整读取或已确认缺失，请到平台补齐后主动重读。' };
  if (!value.intents.some(item => item.key === record.selectedIntent && item.role && item.city && item.salary)) return { ready: false, reason: '请明确选择本次账号的求职意向。' };
  return { ready: true, reason: '仅此历史观察的资料条件完整；真实操作前仍须重新核对账号与页面。' };
}

/** The read-only account check of one platform. Each platform keeps its own records. */
export async function openBossAccount(facility, profile, browser, platform = 'boss') {
  const observation = observationSchema(PLATFORMS[platform].origins), recordSchema = recordSchemaFor(observation);
  const identity = createHash('sha256').update(resolve(profile.dir)).digest('hex').slice(0, 24);
  const domain = await facility.open({ name: 'job_workbench_' + platform + '_' + identity, version: 1, tables: { observations: { valueSchema: recordSchema } } });
  const table = domain.table('observations');
  const active = new Set(); let writes = Promise.resolve(), closing = false;
  const queue = operation => { const pending = writes.then(operation); writes = pending.catch(() => {}); return pending; };
  const history = () => [...table.entries()].map(([, item]) => item);
  const currentRecords = () => [...new Set(history().map(item => item.id))].map(key => history().filter(item => item.id === key).sort((left, right) => right.revision - left.revision)[0]);
  const find = key => { const record = currentRecords().find(item => item.id === key); if (!record) fail('not-found', '核对会话不存在，请重新打开官方页面。'); return structuredClone(record); };
  const persist = record => table.put(record.id + ':' + record.revision, record);
  const control = async (operation, signal) => {
    if (closing || signal?.aborted) fail('cancelled', '本次核对已停止。');
    const release = acquireBrowser(), controller = new AbortController();
    const abort = () => controller.abort(); signal?.addEventListener('abort', abort, { once: true }); active.add(controller);
    try { return await operation(controller.signal); } finally { active.delete(controller); signal?.removeEventListener('abort', abort); release(); }
  };
  const store = {
    list() { return currentRecords().map(item => ({ ...structuredClone(item), platform, prerequisite: bossApplicationPrerequisite(item) })); },
    open(payload, signal) {
      const input = parse(z.object({ id, permittedScope: z.literal('identity-intents-attachment-names-read-only') }).strict(), payload);
      return control(async currentSignal => {
        if (currentRecords().some(item => item.id === input.id)) return find(input.id);
        const session = await browser.open(input.id, currentSignal);
        const record = recordSchema.parse({ id: input.id, revision: 1, session, state: 'awaiting-user', observedAt: null, observation: null, identityConfirmedAt: null, accountObservationId: null, selectedIntent: null, error: null });
        await queue(() => persist(record)); return record;
      }, signal);
    },
    read(payload, signal) {
      const input = parse(z.object({ id, expectedRevision: z.number().int().positive(), permittedScope: z.literal('identity-intents-attachment-names-read-only') }).strict(), payload);
      return control(async currentSignal => {
        const record = find(input.id);
        if (record.revision !== input.expectedRevision) fail('conflict', '此核对会话已变化，请重新载入。');
        record.identityConfirmedAt = null; record.accountObservationId = null; record.selectedIntent = null;
        try {
          record.observation = observation.parse(await browser.read(record.session, currentSignal));
          if (currentSignal.aborted) fail('cancelled', '读取已停止。');
          if (record.observation.login !== 'observed') await browser.handoff(record.session);
          record.state = 'observed'; record.error = null;
        } catch {
          record.state = 'failed'; record.observation = null; record.error = '本次读取失败或页面已失去前台条件；未沿用旧身份或意向，请恢复可见 Ego 后主动重读。';
        }
        record.observedAt = new Date().toISOString(); record.revision++;
        await queue(() => persist(record)); return record;
      }, signal);
    },
    select(payload) {
      const input = parse(z.object({ id, expectedRevision: z.number().int().positive(), confirmedIdentity: z.literal(true), intentKey: z.string().nullable() }).strict(), payload);
      return queue(async () => {
        const record = find(input.id), value = record.observation;
        if (record.revision !== input.expectedRevision) fail('conflict', '观察版本已变化，请重新核对身份。');
        if (record.state !== 'observed' || value?.login !== 'observed' || !value.displayName) fail('identity-unknown', '页面身份尚未读取，不能确认或沿用其他账号。');
        if (input.intentKey !== null && (value.intentState !== 'read' || !value.intents.some(item => item.key === input.intentKey))) fail('intent-unknown', '所选意向未被完整读取。');
        record.identityConfirmedAt = new Date().toISOString(); record.accountObservationId ||= randomUUID(); record.selectedIntent = input.intentKey; record.revision++;
        await persist(record); return record;
      });
    },
    async close() { closing = true; for (const controller of active) controller.abort(); while (active.size) await new Promise(resolve => setTimeout(resolve, 10)); await writes; await domain.close(); },
  };
  return store;
}

export function bossHandler(store) {
  return async (endpoint, payload, signal, peer) => {
    const failure = (code, message) => ({ ok: false, error: { code, message, details: {} } });
    if (peer?.principal?.kind !== 'owner') return failure('boss/forbidden', '只有本人可以发起账号核对。');
    try {
      const operation = endpoint.split('/')[1];
      if (!['list', 'open', 'read', 'select'].includes(operation)) return failure('boss/not-found', '操作不存在。');
      return { ok: true, value: await store[operation](payload, signal) };
    } catch (error) { return failure(error.code?.startsWith('boss/') ? error.code : 'boss/failed', error.code?.startsWith('boss/') ? error.message : '页面操作未完成；请检查可见浏览器后主动重试。'); }
  };
}
