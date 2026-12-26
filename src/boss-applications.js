import { createHash, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { z } from 'zod';
import { acquireBrowser } from './browser-coordinator.js';
import { bossApplicationPrerequisite } from './boss-account.js';
import { jobQuerySchema, jobQuerySourceSchema } from './boss-job-query.js';
import { plaintextSalary, salaryLabel } from './boss-salary.js';
import { PLATFORMS, isOfficialJob, platformOf } from './platforms.js';

export const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const stableId = value => { const hex = digest(value); return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-4' + hex.slice(13, 16) + '-8' + hex.slice(17, 20) + '-' + hex.slice(20, 32); };
const id = z.string().uuid(), revision = z.number().int().positive();
const metadataText = z.string().trim().max(160).nullable();
const metadataFields = {
  education: metadataText.optional(), experience: metadataText.optional(), tags: z.array(z.string().trim().min(1).max(160)).max(6).optional(),
  companyMeta: z.object({industry:metadataText.optional(),funding:metadataText.optional(),size:metadataText.optional()}).strict().nullable().optional(),
  recruiter: z.object({name:metadataText.optional(),title:metadataText.optional()}).strict().nullable().optional(), activity: metadataText.optional(),
};
const metadataSchema = z.object(metadataFields);
// All additions are optional: legacy domain records require no rewrite/migration.
const jobSchema = z.object({ id, platform: z.enum(Object.keys(PLATFORMS)).optional(), accountRecordId: id, identityDigest: z.string(), environment: z.enum(['live', 'controlled']), platformId: z.string().min(1).max(160), url: z.string().url(), title: z.string().min(1).max(2000), company: z.string().max(2000), salary: z.string().max(2000), location: z.string().max(2000), ...metadataFields, observedAt: z.string(), revision, querySources: z.array(jobQuerySourceSchema).default([]), ended: z.object({ origin: z.enum(['user', 'platform']), reason: z.string(), at: z.string() }).nullable(), detail: z.record(z.string(), z.unknown()).nullable() }).strict();
const fail = (code, message) => { const error = new Error(message); error.code = 'applications/' + code; throw error; };
const validate = (schema, value) => { const parsed = schema.safeParse(value); if (!parsed.success) fail('invalid', '岗位请求无效，请重新载入后重试。'); return parsed.data; };
const stamp = () => new Date().toISOString();

function mergeJobMetadata(previous = {}, observed = {}) {
  const next = validate(metadataSchema, observed), result = {};
  for (const key of ['education','experience','activity']) if (key in next || key in previous) result[key] = next[key] || previous[key] || null;
  if ('tags' in next || 'tags' in previous) result.tags = [...new Set([...(next.tags || []), ...(previous.tags || [])])].slice(0,6);
  for (const [key, fields] of [['companyMeta',['industry','funding','size']],['recruiter',['name','title']]]) {
    if (!(key in next) && !(key in previous)) continue;
    // A changed recruiter must never inherit the former recruiter's title/activity.
    const changed = key === 'recruiter' && next.recruiter?.name && previous.recruiter?.name && next.recruiter.name !== previous.recruiter.name;
    const values = Object.fromEntries(fields.map(field => [field,next[key]?.[field] || (!changed && previous[key]?.[field]) || null]));
    result[key] = Object.values(values).some(Boolean) ? values : null;
    if (changed) result.activity = next.activity || null;
  }
  return result;
}

/** A full reading replaces the detail; an unreadable salary keeps the last one that was read as text. */
function withDetail(job, detail) {
  const metadata = mergeJobMetadata(job, detail), salary = plaintextSalary(detail.salary), evidence = salary ? { text: salary, url: job.url, observedAt: stamp(), environment: job.environment } : job.detail?.salaryEvidence || null;
  return { ...job, ...metadata, company: detail.company || job.company, salary: evidence?.text || salaryLabel(job.salary), detail: { ...detail, ...metadata, salary: evidence?.text || '薪资待核对', salaryEvidence: evidence }, ended: detail.closed ? { origin: 'platform', reason: '平台页面显示职位已结束。', at: stamp() } : job.ended };
}

/** @param zhaopin - its account check and browser; without it only BOSS positions can be read. */
export async function openBossApplications(facility, profile, boss, browser, controlled, zhaopin = null) {
  const identity = digest(resolve(profile.dir)).slice(0, 24);
  const domain = await facility.open({ name: 'job_workbench_applications_' + identity, version: 1, tables: { jobs: { valueSchema: jobSchema } } });
  const jobs = domain.table('jobs');
  const entries = table => [...table.entries()].map(([, value]) => structuredClone(value));
  const active = new Set(); let writes = Promise.resolve(), closing = false;
  const queue = operation => { const pending = writes.then(operation); writes = pending.catch(() => {}); return pending; };
  const findJob = key => { const value = jobs.get(key); if (!value) fail('job-missing', '岗位记录不存在。'); return structuredClone(value); };
  const account = (key, environment) => { const value = environment === 'controlled' ? controlled.account() : [...boss.list(), ...zhaopin?.accounts.list() || []].find(item => item.id === key); if (!value || value.id !== key || value.state !== 'observed' || value.observation?.login !== 'observed') fail('account-unavailable', '请先读取当前账号的身份与意向。'); return value; };
  const driver = (environment, platform) => environment === 'controlled' ? controlled : platform === 'zhaopin' ? zhaopin.browser : browser;
  const locked = async (operation, signal) => {
    if (closing || signal?.aborted) fail('cancelled', '本次前台操作已停止。');
    const release = acquireBrowser(), controller = new AbortController(); const abort = () => controller.abort(); signal?.addEventListener('abort', abort, { once: true });
    active.add(controller);
    try { return await operation(controller); } finally { signal?.removeEventListener('abort', abort); active.delete(controller); release(); }
  };
  const check = (value, current) => { if (!value?.foreground || value.verification || value.identity !== current.observation.displayName) fail('identity-or-foreground', '当前页面失去前台条件、触发验证或身份发生变化，操作已停止。'); };
  const store = {
    async controlled(payload, origin) { validate(z.object({ mode: z.enum(['none', 'lost-ack', 'failure', 'account-change', 'stale-message', 'fresh-questions', 'one-resume', 'no-resume', 'resume-asked']) }).strict(), payload); const value = controlled.configure(origin); await controlled.fault(payload); return value; },
    list() { return { jobs: entries(jobs).map(job=>({...job,salary:salaryLabel(job.detail?.salaryEvidence?.text||job.salary)})).sort((left, right) => right.observedAt.localeCompare(left.observedAt)) }; },
    collect(payload, signal) {
      const input = validate(z.object({ accountRecordId: id, environment: z.enum(['live', 'controlled']) }).strict(), payload);
      return locked(async controller => {
        const current = account(input.accountRecordId, input.environment), platform = platformOf(current);
        if (!bossApplicationPrerequisite(current).ready) fail('prerequisite', '请先核对当前账号并选择已读取的求职意向，再读取岗位。');
        const query = jobQuerySchema.parse({ id: randomUUID(), accountRecordId: current.id, accountObservationId: current.accountObservationId || null, accountRevision: current.revision, identityDigest: digest(current.observation.displayName), expectedIdentity: current.observation.displayName, intent: structuredClone(current.observation.intents.find(item => item.key === current.selectedIntent)) });
        const observed = await driver(input.environment, platform).jobs(current.session, query, controller.signal); check(observed, current);
        const fresh = account(current.id, input.environment);
        if (fresh.revision !== query.accountRevision || fresh.selectedIntent !== query.intent.key || digest(fresh.observation) !== digest(current.observation) || fresh.accountObservationId !== current.accountObservationId) fail('account-changed', '读取期间账号或所选意向发生变化，未保存岗位。');
        const source = jobQuerySourceSchema.safeParse(observed.querySource);
        if (!source.success || digest(source.data.query) !== digest(query) || source.data.role !== query.intent.role || source.data.city !== query.intent.city || source.data.source !== (input.environment === 'controlled' ? 'controlled' : 'native-expectation') || input.environment === 'live' && source.data.url !== PLATFORMS[platform].jobsUrl) fail('query-unconfirmed', '岗位与城市筛选未回读确认，未保存岗位；不会使用无条件推荐流。');
        if (!observed.jobs?.length) fail('jobs-unreadable', '当前可见页未读出受支持的职位卡片，未用演示岗位填充。');
        await queue(async () => {
          if (account(current.id, input.environment).revision !== query.accountRevision || controller.signal.aborted) fail('account-changed', '读取依据已变化或操作停止，未保存岗位。');
          const records = observed.jobs.slice(0, 20).map(item => {
            if (!isOfficialJob(platform, item)) fail('invalid-target', '岗位链接不是已核对的' + PLATFORMS[platform].name + '官方职位，未保存。');
            const key = stableId([input.environment, input.accountRecordId, digest(current.observation.displayName), item.platformId]), previous = jobs.get(key);
            const { closed, description, descriptionUnavailable, contacted, contactAvailable, ...fields } = item;
            const record = { ...fields, ...(platform === 'boss' ? {} : { platform }), ...mergeJobMetadata(previous,fields), salary:plaintextSalary(previous?.detail?.salaryEvidence?.text)||salaryLabel(fields.salary), id: key, accountRecordId: input.accountRecordId, identityDigest: digest(current.observation.displayName), environment: input.environment, observedAt: stamp(), revision: (previous?.revision || 0) + 1, querySources: [...(previous?.querySources || []), source.data], ended: closed ? { origin: 'platform', reason: '平台页面显示职位结束。', at: stamp() } : previous?.ended || null, detail: previous?.detail || null };
            // Zhaopin shows the whole position beside its list, so no second visit is needed.
            return jobSchema.parse(description === undefined ? record : withDetail(record, { ...item, location: record.location }));
          });
          for (const record of records) await jobs.put(record.id, record);
        }); return store.list();
      }, signal);
    },
    detail(payload, signal) {
      const input = validate(z.object({ jobId: id }).strict(), payload), job = findJob(input.jobId);
      return locked(async controller => {
        const current = account(job.accountRecordId, job.environment), observed = await driver(job.environment, platformOf(job)).detail(current.session, job, controller.signal); check(observed, current);
        if (observed.detail?.platformId !== job.platformId || observed.detail.url !== job.url || !observed.detail.title) fail('target-changed', '当前页面不是所选岗位，不能继续。');
        const fresh=account(job.accountRecordId,job.environment);
        if(fresh.revision!==current.revision||fresh.selectedIntent!==current.selectedIntent)fail('account-changed','读取期间账号或意向已变化。');
        Object.assign(job, withDetail(job, observed.detail));
        job.revision++; job.observedAt = stamp(); await queue(() => {if(jobs.get(job.id)?.revision!==job.revision-1)fail('conflict','岗位已被其他页面更新，请重新读取。');return jobs.put(job.id, job);}); return job;
      }, signal);
    },
    end(payload) {
      const input = validate(z.object({ jobId: id, ended: z.boolean() }).strict(), payload);
      return queue(async () => { const record = findJob(input.jobId); if (!input.ended && record.ended?.origin === 'platform') fail('platform-ended', '平台结束状态不能通过撤销本地标记恢复。'); record.ended = input.ended ? { origin: 'user', reason: '本人结束此机会。', at: stamp() } : null; record.revision++; await jobs.put(record.id, record); return record; });
    },
    findJob,
    async close() { closing = true; for (const controller of active) controller.abort(); while (active.size) await new Promise(resolve => setTimeout(resolve, 10)); await writes; await domain.close(); },
  };
  return store;
}

export function applicationsHandler(store) {
  return async (endpoint, payload, signal, peer, origin) => {
    const failure = (code, message) => ({ ok: false, error: { code, message, details: {} } });
    if (peer?.principal?.kind !== 'owner') return failure('applications/forbidden', '只有本人可以管理岗位。');
    try { const operation = endpoint.split('/')[1]; if (!['list', 'collect', 'detail', 'end', 'controlled'].includes(operation)) return failure('applications/not-found', '操作不存在。'); return { ok: true, value: operation === 'controlled' ? await store.controlled(payload, origin) : await store[operation](payload, signal) }; }
    catch (error) { return failure(error.code?.startsWith('applications/') || error.code === 'boss/browser-busy' ? error.code : 'applications/failed', error.code?.startsWith('applications/') || error.code === 'boss/browser-busy' ? error.message : '本次岗位操作未完成；请载入已保存记录核对，未自动重试。'); }
  };
}
