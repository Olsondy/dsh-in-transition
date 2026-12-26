import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { z } from 'zod';
import { digest } from './boss-applications.js';
import { acquireBrowser } from './browser-coordinator.js';

const id = z.string().uuid();
const scopeSchema = z.object({ accountRecordId: id }).strict();
const fail = (code, message) => { const error = new Error(message); error.code = 'onlineResume/' + code; throw error; };
const parse = value => { const result = scopeSchema.safeParse(value); if (!result.success) fail('invalid', '在线简历读取请求无效，请重新载入。'); return result.data; };

/** Saved readings of the resume published on the BOSS account. Read-only: nothing is ever written back. */
export async function openOnlineResume(facility, profile, boss, browser) {
  const domain = await facility.open({ name: 'job_workbench_online_resume_' + digest(resolve(profile.dir)).slice(0, 24), version: 1, tables: { observations: { valueSchema: z.unknown() } } });
  const observations = domain.table('observations'), active = new Set();
  let closing = false;
  const account = accountRecordId => {
    const current = boss.list().find(item => item.id === accountRecordId);
    if (current?.observation?.login !== 'observed') fail('account', '请先读取并核对当前 BOSS 账号。');
    return current;
  };
  const store = {
    /** Latest reading of this exact account identity. Synthetic readings from earlier versions are ignored. */
    latestResume(identity) {
      return [...observations.entries()].map(([, value]) => structuredClone(value))
        .filter(item => item.environment === 'live' && item.snapshot.readable && item.snapshot.identity === identity)
        .sort((left, right) => right.observedAt.localeCompare(left.observedAt))[0] || null;
    },
    latest(payload) { return { observedAt: store.latestResume(account(parse(payload).accountRecordId).observation.displayName)?.observedAt || null }; },
    /** Reads the page again. An incomplete page is refused, so it never replaces the saved reading. */
    async inspect(payload, signal) {
      const current = account(parse(payload).accountRecordId);
      if (closing || signal?.aborted) fail('cancelled', '读取已停止。');
      const release = acquireBrowser(), controller = new AbortController(), abort = () => controller.abort();
      signal?.addEventListener('abort', abort, { once: true }); active.add(controller);
      try {
        const snapshot = await browser.read(current.session, controller.signal);
        if (!snapshot?.foreground || snapshot.verification || snapshot.identity !== current.observation.displayName) fail('page', 'BOSS 页面需要验证，或登录的账号已变化，请处理后重试。');
        if (!snapshot.readable) fail('unreadable', 'BOSS 在线简历没有完整读出，仍使用上次读取的内容。');
        const observation = { id: randomUUID(), environment: 'live', accountRecordId: current.id, snapshot, observedAt: new Date().toISOString() };
        await observations.put(observation.id, observation);
        return { observedAt: observation.observedAt };
      } finally { active.delete(controller); signal?.removeEventListener('abort', abort); release(); }
    },
    async close() { closing = true; for (const controller of active) controller.abort(); while (active.size) await new Promise(done => setTimeout(done, 10)); await domain.close(); },
  };
  return store;
}

/** Returns only when the resume was read; its text stays in the Host. */
export function onlineResumeHandler(store) {
  return async (endpoint, payload, signal, peer) => {
    const failure = (code, message) => ({ ok: false, error: { code, message, details: {} } });
    if (peer?.principal?.kind !== 'owner') return failure('onlineResume/forbidden', '只有本人可以读取在线简历。');
    const operation = endpoint.split('/')[1];
    if (!['latest', 'inspect'].includes(operation)) return failure('onlineResume/not-found', '操作不存在。');
    try { return { ok: true, value: await store[operation](payload, signal) }; }
    catch (error) {
      const known = /^(onlineResume|boss)\//.test(error.code || '');
      return failure(known ? error.code : 'onlineResume/failed', known ? error.message : 'BOSS 在线简历没有读到，请确认 Ego 已打开并登录 BOSS 后重试。');
    }
  };
}
