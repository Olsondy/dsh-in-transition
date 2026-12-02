import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { z } from 'zod';
import { parseResumeContent } from './resume-parser.js';

const id = z.string().uuid(), version = z.number().int().nonnegative();
const reference = z.object({ id, version: version.positive() }).strict();
const source = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('manual'), label: z.string().trim().min(1).max(240), observedAt: z.string().datetime() }).strict(),
  z.object({ kind: z.literal('attachment'), reference, name: z.string(), digest: z.string(), observedAt: z.string().datetime() }).strict(),
]);
const scope = z.object({ purpose: z.enum(['reply', 'preparation']), platform: z.enum(['all', 'boss', 'zhaopin']), context: z.string().trim().min(1).max(240) }).strict();
const fact = z.object({ id, version: version.positive(), materialId: id, materialVersion: version.positive(), label: z.string().trim().min(1).max(120), value: z.string().trim().min(1).max(4000), source, scope, confirmedAt: z.string().datetime(), status: z.enum(['confirmed', 'withdrawn']), supersedes: z.array(reference).max(20) }).strict();
const material = z.object({ id, version: version.positive(), source, text: z.string().max(200000), state: z.enum(['draft', 'unreadable']), error: z.string().nullable(), createdAt: z.string().datetime() }).strict();
const fail = (code, message) => { const error = new Error(message); error.code = 'materials/' + code; throw error; };
const parse = (schema, value) => { const result = schema.safeParse(value); if (!result.success) fail('invalid', '资料请求无效，请检查来源、版本、用途和范围。'); return result.data; };

export async function openPersonalMaterials(facility, profile, resumes, parser = parseResumeContent) {
  const identity = createHash('sha256').update(resolve(profile.dir)).digest('hex').slice(0, 24);
  const domain = await facility.open({ name: 'job_workbench_materials_' + identity, version: 1, tables: { materials: { valueSchema: material }, facts: { valueSchema: fact } } });
  const materials = domain.table('materials'), facts = domain.table('facts');
  let writes = Promise.resolve(), closing = false;
  const parsing = new Map();
  const queue = operation => { if (closing) fail('closed', '资料服务正在关闭。'); const pending = writes.then(operation); writes = pending.catch(() => {}); return pending; };
  const latest = (table, key) => [...table.entries()].map(([, record]) => record).filter(record => record.id === key).sort((left, right) => right.version - left.version)[0];
  const checkVersion = (table, key, expected) => { const current = latest(table, key); if ((current?.version || 0) !== expected) fail('conflict', '资料已有新版本，草稿保留；请载入最新版本后核对。'); return current; };
  const save = record => materials.put(record.id + ':' + record.version, record);
  const activeFacts = () => {
    const history = [...facts.entries()].map(([, item]) => item);
    const replaced = new Set(history.flatMap(item => item.supersedes.map(ref => ref.id)));
    return [...new Set(history.map(item => item.id))].map(key => latest(facts, key)).filter(item => item.status === 'confirmed' && !replaced.has(item.id));
  };
  const store = {
    list() { return { materials: [...materials.entries()].map(([, item]) => structuredClone(item)), facts: [...facts.entries()].map(([, item]) => structuredClone(item)), reusable: activeFacts().map(item => structuredClone(item)) }; },
    parse(payload, signal) {
      const input = parse(z.object({ id, reference }).strict(), payload);
      if (parsing.has(input.id)) fail('busy', '此资料正在解析，请稍后重新载入。');
      const controller = new AbortController();
      const abort = () => controller.abort(); signal?.addEventListener('abort', abort, { once: true });
      if (signal?.aborted) controller.abort();
      const pending = (async () => {
        if (closing) fail('closed', '资料服务正在关闭。');
        const previous = latest(materials, input.id);
        if (previous) {
          if (previous.source.kind !== 'attachment' || previous.source.reference.id !== input.reference.id || previous.source.reference.version !== input.reference.version) fail('source-mismatch', '不能为已有资料替换来源。');
          return structuredClone(previous);
        }
        const loaded = await resumes.readLocalContent(input.reference, controller.signal);
        let text = '', error = null;
        try { text = await parser(loaded.data, loaded.record.mediaType, controller.signal); }
        catch (cause) { error = cause.message?.startsWith('解析') || cause.message?.startsWith('暂不') || cause.message?.startsWith('无法读取') ? cause.message : '正文解析失败；可手工补充，原附件保留。'; }
        if (controller.signal.aborted) fail('cancelled', '解析已停止，原附件保留。');
        return queue(async () => {
          if (latest(materials, input.id)) fail('conflict', '该资料标识已存在。');
          const record = material.parse({ id: input.id, version: 1, source: { kind: 'attachment', reference: input.reference, name: loaded.record.name, digest: loaded.record.contentDigest, observedAt: loaded.record.observedAt }, text, state: error ? 'unreadable' : 'draft', error, createdAt: new Date().toISOString() });
          await save(record); return structuredClone(record);
        });
      })();
      parsing.set(input.id, { controller, pending });
      return pending.finally(() => { parsing.delete(input.id); signal?.removeEventListener('abort', abort); });
    },
    save(payload) {
      const input = parse(z.object({ id, expectedVersion: version, text: z.string().trim().min(1).max(200000), sourceLabel: z.string().trim().min(1).max(240).optional() }).strict(), payload);
      return queue(async () => {
        const current = checkVersion(materials, input.id, input.expectedVersion);
        if (!current && !input.sourceLabel) fail('source-required', '手工资料需要明确来源说明。');
        const record = material.parse({ id: input.id, version: input.expectedVersion + 1, source: current?.source || { kind: 'manual', label: input.sourceLabel, observedAt: new Date().toISOString() }, text: input.text, state: 'draft', error: null, createdAt: new Date().toISOString() });
        await save(record); return structuredClone(record);
      });
    },
    confirm(payload) {
      const input = parse(z.object({ id, expectedVersion: version, material: reference, label: z.string().trim().min(1).max(120), value: z.string().trim().min(1).max(4000), scope, supersedes: z.array(reference).max(20).default([]), confirmed: z.literal(true) }).strict(), payload);
      return queue(async () => {
        checkVersion(facts, input.id, input.expectedVersion);
        const basis = materials.get(input.material.id + ':' + input.material.version);
        if (!basis || basis.state !== 'draft') fail('basis-missing', '请先保存可读资料草稿或手工修正。');
        if (latest(materials, basis.id).version !== basis.version) fail('stale', '资料草稿已有修正版本，请重新核对后确认。');
        if (!basis.text.includes(input.value)) fail('quote-required', '事实内容须逐字取自所选已保存草稿；请先修正草稿再确认，不自动补造。');
        const others = activeFacts().filter(item => item.id !== input.id && item.label === input.label && item.scope.purpose === input.scope.purpose && (item.scope.platform === 'all' || input.scope.platform === 'all' || item.scope.platform === input.scope.platform) && (item.scope.context === '*' || input.scope.context === '*' || item.scope.context === input.scope.context));
        const conflicts = others.filter(item => item.value !== input.value);
        if (conflicts.some(item => !input.supersedes.some(ref => ref.id === item.id && ref.version === item.version))) fail('fact-conflict', '同一适用范围已有不同内容。请明确选择替代哪些事实，不会自动合并。');
        input.supersedes.forEach(ref => {
          const item = latest(facts, ref.id);
          if (!item || item.version !== ref.version || !conflicts.some(conflict => conflict.id === item.id)) fail('conflict', '待替代事实已变化，请重新核对。');
        });
        const record = fact.parse({ id: input.id, version: input.expectedVersion + 1, materialId: basis.id, materialVersion: basis.version, label: input.label, value: input.value, source: basis.source, scope: input.scope, confirmedAt: new Date().toISOString(), status: 'confirmed', supersedes: input.supersedes });
        await facts.put(record.id + ':' + record.version, record);
        return structuredClone(record);
      });
    },
    withdraw(payload) {
      const input = parse(z.object({ id, expectedVersion: version.positive() }).strict(), payload);
      return queue(async () => { const current = checkVersion(facts, input.id, input.expectedVersion); const next = { ...current, version: current.version + 1, status: 'withdrawn' }; await facts.put(next.id + ':' + next.version, next); return structuredClone(next); });
    },
    async close() { for (const entry of parsing.values()) entry.controller.abort(); await Promise.allSettled([...parsing.values()].map(entry => entry.pending)); closing = true; await writes; await domain.close(); },
  };
  return store;
}

export function materialsHandler(store) {
  return async (endpoint, payload, signal, peer) => {
    const failure = (code, message) => ({ ok: false, error: { code, message, details: {} } });
    if (peer?.principal?.kind !== 'owner') return failure('materials/forbidden', '只有本人可以管理个人资料。');
    if (signal?.aborted) return failure('materials/cancelled', '请求已取消。');
    try {
      const operation = endpoint.split('/')[1];
      if (!['list', 'parse', 'save', 'confirm', 'withdraw'].includes(operation)) return failure('materials/not-found', '资料操作不存在。');
      return { ok: true, value: await store[operation](payload, signal) };
    } catch (error) { return failure(error.code?.startsWith('materials/') || error.code?.startsWith('resumes/') ? error.code : 'materials/failed', error.code?.startsWith('materials/') || error.code?.startsWith('resumes/') ? error.message : '个人资料操作失败，未确认结果；请重新载入核对。'); }
  };
}
