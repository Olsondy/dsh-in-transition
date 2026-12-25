import { createHash, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { z } from 'zod';
import { acquireBrowser } from './browser-coordinator.js';
import { bossApplicationPrerequisite } from './boss-account.js';
import { jobQuerySchema, jobQuerySourceSchema } from './boss-job-query.js';
import { plaintextSalary, salaryLabel } from './boss-salary.js';

export const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const selectionFor = (slots, ordinal) => { const item = slots.find(item => item.ordinal === ordinal); if (!item?.name || !item.description) return null; const catalogDigest = digest(slots); return { kind: 'visible-slot', ordinal, description: item.description, catalogDigest, selectionKey: digest({ ...item, catalogDigest }) }; };
const stableId = value => { const hex = digest(value); return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-4' + hex.slice(13, 16) + '-8' + hex.slice(17, 20) + '-' + hex.slice(20, 32); };
const id = z.string().uuid(), revision = z.number().int().positive(), ref = z.object({ id, version: revision }).strict();
const action = z.enum(['contact', 'online', 'attachment']);
const receipt = z.object({ status: z.enum(['not-requested', 'pending', 'existing', 'success', 'unknown', 'blocked']), at: z.string().nullable(), reason: z.string(), evidence: z.array(z.record(z.string(), z.unknown())).max(100) });
const metadataText = z.string().trim().max(160).nullable();
const metadataFields = {
  education: metadataText.optional(), experience: metadataText.optional(), tags: z.array(z.string().trim().min(1).max(160)).max(6).optional(),
  companyMeta: z.object({industry:metadataText.optional(),funding:metadataText.optional(),size:metadataText.optional()}).strict().nullable().optional(),
  recruiter: z.object({name:metadataText.optional(),title:metadataText.optional()}).strict().nullable().optional(), activity: metadataText.optional(),
};
const metadataSchema = z.object(metadataFields);
// All additions are optional: legacy domain records require no rewrite/migration.
const jobSchema = z.object({ id, accountRecordId: id, identityDigest: z.string(), environment: z.enum(['live', 'controlled']), platformId: z.string().min(1).max(160), url: z.string().url(), title: z.string().min(1).max(2000), company: z.string().max(2000), salary: z.string().max(2000), location: z.string().max(2000), ...metadataFields, observedAt: z.string(), revision, querySources: z.array(jobQuerySourceSchema).default([]), ended: z.object({ origin: z.enum(['user', 'platform']), reason: z.string(), at: z.string() }).nullable(), detail: z.record(z.string(), z.unknown()).nullable() }).strict();
const runSchema = z.object({ id, revision, accountRecordId: id, environment: z.enum(['live', 'controlled']), state: z.enum(['prepared', 'running', 'paused', 'unknown', 'finished', 'cancelled']), createdAt: z.string(), expiresAt: z.number(), basis: z.record(z.string(), z.unknown()), targets: z.array(z.object({ jobId: id, receipts: z.object({ contact: receipt, online: receipt, attachment: receipt }) })), reason: z.string() }).strict();
const fail = (code, message) => { const error = new Error(message); error.code = 'applications/' + code; throw error; };
const validate = (schema, value) => { const parsed = schema.safeParse(value); if (!parsed.success) fail('invalid', '岗位请求无效，请核对账号、目标、附件和本次动作。'); return parsed.data; };
const stamp = () => new Date().toISOString();
const newReceipt = requested => ({ status: requested ? 'pending' : 'not-requested', at: null, reason: '', evidence: [] });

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

export async function openBossApplications(facility, profile, boss, resumes, plans, browser, controlled) {
  const identity = digest(resolve(profile.dir)).slice(0, 24);
  const domain = await facility.open({ name: 'job_workbench_applications_' + identity, version: 1, tables: { jobs: { valueSchema: jobSchema }, runs: { valueSchema: runSchema } } });
  const jobs = domain.table('jobs'), runs = domain.table('runs');
  const entries = table => [...table.entries()].map(([, value]) => structuredClone(value));
  const active = new Map(); let writes = Promise.resolve(), closing = false;
  const queue = operation => { const pending = writes.then(operation); writes = pending.catch(() => {}); return pending; };
  const putRun = record => queue(async () => { record.revision++; await runs.put(record.id, record); });
  const findJob = key => { const value = jobs.get(key); if (!value) fail('job-missing', '岗位记录不存在。'); return structuredClone(value); };
  const account = (key, environment) => { const value = environment === 'controlled' ? controlled.account() : boss.list().find(item => item.id === key); if (!value || value.id !== key || value.state !== 'observed' || value.observation?.login !== 'observed') fail('account-unavailable', '请先读取当前 BOSS 身份与意向。'); return value; };
  const driver = environment => environment === 'controlled' ? controlled : browser;
  const locked = async (operation, signal) => {
    if (closing || signal?.aborted) fail('cancelled', '本次前台操作已停止。');
    const release = acquireBrowser(), controller = new AbortController(); const abort = () => controller.abort(); signal?.addEventListener('abort', abort, { once: true });
    active.set(controller, null);
    try { return await operation(controller); } finally { signal?.removeEventListener('abort', abort); active.delete(controller); release(); }
  };
  const check = (value, current) => { if (!value?.foreground || value.verification || value.identity !== current.observation.displayName) fail('identity-or-foreground', '当前页面失去前台条件、触发验证或身份发生变化，已停止新派发。'); };
  const sourceCheck = async (reference, current, environment, signal) => resumes.resolveAttachment(reference, { platform: 'boss', accountId: current.id }, signal, async stored => {
    const observation = await driver(environment).attachments(current.session, signal); check(observation, current);
    const selection = selectionFor(observation.slots, stored.selection?.ordinal);
    return { available: !!selection, platform: 'boss', accountId: current.id, ...selection };
  });
  for (const value of entries(runs)) if (value.state === 'running') { value.state = 'paused'; value.reason = '上次前台会话中断；先核对未知回执，不自动恢复。'; for (const target of value.targets) for (const result of Object.values(target.receipts)) if (result.status === 'pending' && result.evidence.some(item => item.phase === 'dispatch')) result.status = 'unknown'; await runs.put(value.id, value); }
  const store = {
    async controlled(payload, origin) { validate(z.object({ mode: z.enum(['none', 'lost-ack', 'failure', 'account-change', 'stale-message', 'fresh-questions']) }).strict(), payload); const value = controlled.configure(origin); await controlled.fault(payload); return value; },
    list() { return { jobs: entries(jobs).map(job=>({...job,salary:salaryLabel(job.detail?.salaryEvidence?.text||job.salary)})).sort((left, right) => right.observedAt.localeCompare(left.observedAt)), runs: entries(runs).sort((left, right) => right.createdAt.localeCompare(left.createdAt)) }; },
    collect(payload, signal) {
      const input = validate(z.object({ accountRecordId: id, environment: z.enum(['live', 'controlled']) }).strict(), payload);
      return locked(async controller => {
        const current = account(input.accountRecordId, input.environment);
        if (!bossApplicationPrerequisite(current).ready) fail('prerequisite', '请先核对当前账号并选择已读取的求职意向，再读取岗位。');
        const query = jobQuerySchema.parse({ id: randomUUID(), accountRecordId: current.id, accountObservationId: current.accountObservationId || null, accountRevision: current.revision, identityDigest: digest(current.observation.displayName), expectedIdentity: current.observation.displayName, intent: structuredClone(current.observation.intents.find(item => item.key === current.selectedIntent)) });
        const observed = await driver(input.environment).jobs(current.session, query, controller.signal); check(observed, current);
        const fresh = account(current.id, input.environment);
        if (fresh.revision !== query.accountRevision || fresh.selectedIntent !== query.intent.key || digest(fresh.observation) !== digest(current.observation) || fresh.accountObservationId !== current.accountObservationId) fail('account-changed', '读取期间账号或所选意向发生变化，未保存岗位。');
        const source = jobQuerySourceSchema.safeParse(observed.querySource);
        if (!source.success || digest(source.data.query) !== digest(query) || source.data.role !== query.intent.role || source.data.city !== query.intent.city || source.data.source !== (input.environment === 'controlled' ? 'controlled' : 'native-expectation') || input.environment === 'live' && source.data.url !== 'https://www.zhipin.com/web/geek/jobs') fail('query-unconfirmed', '岗位与城市筛选未回读确认，未保存岗位；不会使用无条件推荐流。');
        if (!observed.jobs?.length) fail('jobs-unreadable', '当前可见页未读出受支持的职位卡片，未用演示岗位填充。');
        await queue(async () => {
          if (account(current.id, input.environment).revision !== query.accountRevision || controller.signal.aborted) fail('account-changed', '读取依据已变化或操作停止，未保存岗位。');
          const records = observed.jobs.slice(0, 20).map(item => {
            const address = new URL(item.url);
            if (address.origin !== 'https://www.zhipin.com' || !/^[A-Za-z0-9_-]+$/.test(item.platformId) || address.pathname !== '/job_detail/' + item.platformId + '.html' || address.search || address.hash) fail('invalid-target', '岗位链接不是已核对的 BOSS 官方职位，未保存。');
            const key = stableId([input.environment, input.accountRecordId, digest(current.observation.displayName), item.platformId]), previous = jobs.get(key);
            const { closed, ...fields } = item;
            return jobSchema.parse({ ...fields, ...mergeJobMetadata(previous,fields), salary:plaintextSalary(previous?.detail?.salaryEvidence?.text)||salaryLabel(fields.salary), id: key, accountRecordId: input.accountRecordId, identityDigest: digest(current.observation.displayName), environment: input.environment, observedAt: stamp(), revision: (previous?.revision || 0) + 1, querySources: [...(previous?.querySources || []), source.data], ended: closed ? { origin: 'platform', reason: '平台页面显示职位结束。', at: stamp() } : previous?.ended || null, detail: previous?.detail || null });
          });
          for (const record of records) await jobs.put(record.id, record);
        }); return store.list();
      }, signal);
    },
    attachments(payload, signal) {
      const input = validate(z.object({ accountRecordId: id, environment: z.enum(['live', 'controlled']) }).strict(), payload);
      return locked(async controller => {
        const current = account(input.accountRecordId, input.environment), observed = await driver(input.environment).attachments(current.session, controller.signal); check(observed, current);
        for (const slot of observed.slots || []) {
          const selection = selectionFor(observed.slots, slot.ordinal); if (!selection) continue;
          const key = stableId(['boss-visible-attachment', current.id, slot.ordinal]); const previous = resumes.list().records.filter(item => item.id === key).sort((left, right) => right.version - left.version)[0];
          await resumes.recordPlatformSelection({ id: key, expectedVersion: previous?.version || 0, name: slot.name, platform: 'boss', accountId: current.id, observedAt: stamp(), selection }, controller.signal);
        }
        return resumes.list();
      }, signal);
    },
    detail(payload, signal) {
      const input = validate(z.object({ jobId: id }).strict(), payload), job = findJob(input.jobId);
      return locked(async controller => {
        const current = account(job.accountRecordId, job.environment), observed = await driver(job.environment).detail(current.session, job, controller.signal); check(observed, current);
        if (observed.detail?.platformId !== job.platformId || observed.detail.url !== job.url || !observed.detail.title) fail('target-changed', '当前页面不是所选岗位，不能继续。');
        const fresh=account(job.accountRecordId,job.environment);
        if(fresh.revision!==current.revision||fresh.selectedIntent!==current.selectedIntent)fail('account-changed','读取期间账号或意向已变化。');
        const salary=plaintextSalary(observed.detail.salary),previousEvidence=job.detail?.salaryEvidence;
        const metadata = mergeJobMetadata(job,observed.detail);
        Object.assign(job,metadata);
        job.detail = {...observed.detail,...metadata,salary:salary||previousEvidence?.text||'薪资待核对',salaryEvidence:salary?{text:salary,url:job.url,observedAt:stamp(),environment:job.environment}:previousEvidence||null}; job.company = observed.detail.company || job.company;
        job.salary=salary||previousEvidence?.text||salaryLabel(job.salary);
        if (observed.detail.closed) job.ended = { origin: 'platform', reason: '平台页面显示职位已结束。', at: stamp() };
        job.revision++; job.observedAt = stamp(); await queue(() => {if(jobs.get(job.id)?.revision!==job.revision-1)fail('conflict','岗位已被其他页面更新，请重新读取。');return jobs.put(job.id, job);}); return job;
      }, signal);
    },
    prepare(payload) {
      const input = validate(z.object({ id, jobIds: z.array(id).min(1).max(20), actions: z.array(action).min(1).max(3), attachment: ref.optional(), collectOnly: z.boolean().default(false) }).strict(), payload);
      return queue(async () => {
        if (runs.get(input.id)) {
          const previous = runs.get(input.id);
          if (JSON.stringify(previous.targets.map(item => item.jobId)) !== JSON.stringify([...new Set(input.jobIds)]) || JSON.stringify(previous.basis.attachment) !== JSON.stringify(input.attachment || null) || JSON.stringify(previous.basis.requestedActions) !== JSON.stringify([...new Set(input.actions)]) || previous.basis.collectOnly !== input.collectOnly) fail('conflict', '该确认标识已用于其他范围，不能替换本次目标、动作或附件。');
          return structuredClone(previous);
        }
        const targets = [...new Set(input.jobIds)].map(findJob), first = targets[0], current = account(first.accountRecordId, first.environment);
        if (targets.some(item => item.accountRecordId !== current.id || item.environment !== first.environment || item.identityDigest !== digest(current.observation.displayName))) fail('scope-mismatch', '一个批次只允许同一已核对账号与环境。');
        const rules = plans.list().rules;
        const collectOnly = input.collectOnly || rules.actionScope === 'collect';
        if (!collectOnly && !bossApplicationPrerequisite(current).ready) fail('prerequisite', '先在平台与规则确认本次身份并明确选择已读取意向；读取岗位本身不要求执行授权。');
        const selectedIntent = current.observation.intents.find(item => item.key === current.selectedIntent);
        if (!collectOnly && targets.some(job => !(job.querySources || []).some(source => source.query.accountRecordId === current.id && source.query.accountObservationId === (current.accountObservationId || null) && ['key', 'role', 'city', 'salary'].every(key => source.query.intent[key] === selectedIntent?.[key])))) fail('query-mismatch', '所选岗位不属于当前账号与意向的已核对结果，请按当前意向重新读取。');
        if (targets.length > rules.maxBatch) fail('limit', '本次岗位数量超过已保存的单次上限。');
        if (!collectOnly && input.actions.includes('attachment') && !input.attachment) fail('source-required', '请明确选择一个附件版本，不能自动回退到其他来源。');
        if (targets.some(item => (rules.exclusions || []).some(value => (item.title + ' ' + item.company).includes(value)))) fail('excluded', '所选岗位命中已保存排除规则，未准备对外动作。');
        if (targets.some(item => item.ended || !item.company)) fail('ended-or-incomplete', '岗位已结束或公司尚未读出，请核对详情；未准备对外动作。');
        if (entries(runs).some(previous => previous.accountRecordId === current.id && previous.targets.some(target => targets.some(job => job.id === target.jobId) && Object.values(target.receipts).some(result => result.status === 'unknown')))) fail('reconcile-required', '原岗位仍有未知结果，请先核对旧任务，不能用新批次重复发送。');
        const record = runSchema.parse({ id: input.id, revision: 1, accountRecordId: current.id, environment: first.environment, state: 'prepared', createdAt: stamp(), expiresAt: Date.now() + 300000, basis: { accountRevision: current.revision, identityDigest: digest(current.observation.displayName), intent: current.observation.intents.find(item => item.key === current.selectedIntent) || null, accountConfirmation: current.identityConfirmedAt, actions: collectOnly ? [] : [...new Set(input.actions)], attachment: input.attachment || null, rules: structuredClone(rules), jobs: targets.map(item => ({ id: item.id, revision: item.revision, platformId: item.platformId, url: item.url })) }, targets: targets.map(item => ({ jobId: item.id, receipts: { contact: newReceipt(!collectOnly && input.actions.includes('contact')), online: newReceipt(!collectOnly && input.actions.includes('online')), attachment: newReceipt(!collectOnly && input.actions.includes('attachment')) } })), reason: '仅准备本次具体目标和动作；需再次点击确认执行，保存不发送。' });
        record.basis.requestedActions = [...new Set(input.actions)]; record.basis.collectOnly = input.collectOnly;
        await runs.put(record.id, record); return record;
      });
    },
    run(payload, signal) {
      const input = validate(z.object({ id, expectedRevision: revision, confirmed: z.literal(true) }).strict(), payload);
      return locked(async controller => {
        const record = structuredClone(runs.get(input.id)); if (!record || record.revision !== input.expectedRevision) fail('conflict', '执行记录已变化，请重新载入。');
        if (record.state === 'cancelled' || record.state === 'running') fail('state', '当前任务不能执行。');
        if (record.targets.some(target => Object.values(target.receipts).some(item => item.status === 'unknown'))) fail('reconcile-required', '先只读核对未知结果，不能直接重发。');
        if (record.state === 'prepared' && Date.now() > record.expiresAt) fail('expired', '本次确认已过期，请重新核对具体目标后准备。');
        const current = account(record.accountRecordId, record.environment);
        if (JSON.stringify(plans.list().rules) !== JSON.stringify(record.basis.rules)) fail('rules-changed', '工作台规则已变化，请重新核对并准备本次范围。');
        if (digest(current.observation.displayName) !== record.basis.identityDigest || current.revision !== record.basis.accountRevision) fail('account-changed', '账号或意向依据已变化，请建立新的明确批次。');
        record.state = 'running'; active.set(controller, record); await putRun(record);
        try {
          for (const target of record.targets) {
            if (controller.signal.aborted) break;
            const job = findJob(target.jobId); if (job.ended) { for (const result of Object.values(target.receipts)) if (result.status === 'pending') { result.status = 'blocked'; result.reason = '机会已结束。'; } continue; }
            if (record.basis.actions.length) {
              const fresh = await driver(record.environment).intent(current.session, controller.signal); check(fresh, current);
              const intent = fresh.intents?.find(item => item.key === current.selectedIntent);
              if (fresh.intentState !== 'read' || !intent || ['role','city','salary'].some(key => intent[key] !== record.basis.intent?.[key])) fail('intent-changed', '平台已有求职意向发生变化或未完整读出，请重新核对后准备。');
            }
            if (record.basis.jobs.find(item => item.id === job.id)?.revision !== job.revision) fail('job-changed', '岗位依据已变化，请重新核对并准备明确批次。');
            let source;
            if (record.basis.actions.includes('attachment')) source = await sourceCheck(record.basis.attachment, current, record.environment, controller.signal);
            for (const kind of record.basis.actions) {
              const result = target.receipts[kind]; if (['success', 'existing', 'not-requested'].includes(result.status)) continue;
              if (controller.signal.aborted) break;
              const before = await driver(record.environment).detail(current.session, job, controller.signal); check(before, current);
              if (before.detail?.platformId !== job.platformId || before.detail.closed) fail('target-changed', '当前岗位身份或开放状态已变化，停止派发。');
              result.evidence.push({ phase: 'before', at: stamp(), platformId: job.platformId });
              const duplicate = entries(runs).some(previous => previous.id !== record.id && previous.accountRecordId === record.accountRecordId && previous.targets.some(item => item.jobId === job.id && ['success', 'existing'].includes(item.receipts[kind].status)) && (kind !== 'attachment' || JSON.stringify(previous.basis.attachment) === JSON.stringify(record.basis.attachment)));
              if (duplicate || kind === 'contact' && before.detail.contacted) { result.status = 'existing'; result.reason = '平台或工作台已有对应历史，未重复派发。'; await putRun(record); continue; }
              if (kind !== 'contact' && driver(record.environment).observeAction) {
                const context = await driver(record.environment).observeAction(current.session, { ...job, expectedIdentity: current.observation.displayName }, kind, controller.signal); check(context, current);
                if (context.platformId !== job.platformId) fail('target-changed', '对话与原岗位不一致，未派发。');
                result.evidence.at(-1).messageTokens = context.messageTokens;
              }
              result.evidence.push({ phase: 'dispatch', at: stamp() }); await putRun(record);
              if (controller.signal.aborted) break;
              try {
                const beforeTokens = result.evidence.filter(item => item.phase === 'before').at(-1)?.messageTokens;
                const dispatch = path => driver(record.environment).dispatch(current.session, { ...job, expectedIdentity: current.observation.displayName, beforeTokens }, kind, path ? { ...source, localPath: path } : source, controller.signal);
                const after = kind === 'attachment' && source?.origin === 'workbench-upload' ? await resumes.withLocalFile(record.basis.attachment, controller.signal, dispatch) : await dispatch(); check(after, current);
                if (after.platformId !== job.platformId || after.receipt !== kind || !['success', 'blocked', 'unknown'].includes(after.status)) fail('unconfirmed', '没有取得对应动作回执。');
                result.status = after.status; result.reason = after.reason || ''; result.at = stamp(); result.evidence.push({ phase: 'after', at: result.at, status: after.status });
              } catch { result.status = 'unknown'; result.reason = '动作派发后的结果未确认，必须先核对；取消不撤回已发生的动作。'; }
              await putRun(record); if (result.status === 'unknown') break;
            }
            if (target.receipts && Object.values(target.receipts).some(item => item.status === 'unknown')) break;
          }
          record.state = record.state === 'cancelled' ? 'cancelled' : controller.signal.aborted ? 'paused' : record.targets.some(target => Object.values(target.receipts).some(item => item.status === 'unknown')) ? 'unknown' : record.targets.some(target => Object.values(target.receipts).some(item => ['pending','blocked'].includes(item.status))) ? 'paused' : 'finished';
          record.reason = record.state === 'finished' ? '本次范围已逐项核对；详见各项独立回执。' : record.state === 'unknown' ? '有结果未知，先只读核对原页面；未自动重试。' : record.state === 'cancelled' ? '已取消后续派发；已发生的动作不会撤回。' : '仍有未完成动作，已停止新派发；详见各项回执。';
        } catch (error) { if (record.state !== 'cancelled') record.state = 'paused'; record.reason = error.code?.startsWith('applications/') ? error.message : '前台页面、账号或所选来源不可用，已停止新派发。'; }
        await putRun(record); return record;
      }, signal);
    },
    reconcile(payload, signal) {
      const input = validate(z.object({ id }).strict(), payload);
      return locked(async controller => {
        const record = structuredClone(runs.get(input.id)); if (!record) fail('missing', '执行记录不存在。'); const current = account(record.accountRecordId, record.environment);
        for (const target of record.targets) for (const kind of ['contact', 'online', 'attachment']) if (target.receipts[kind].status === 'unknown') {
          const source = resumes.list().records.find(item => item.id === record.basis.attachment?.id && item.version === record.basis.attachment?.version);
          const beforeTokens = target.receipts[kind].evidence.filter(item => item.phase === 'before').at(-1)?.messageTokens;
          const result = await driver(record.environment).reconcile(current.session, { ...findJob(target.jobId), expectedIdentity: current.observation.displayName, beforeTokens }, kind, source, controller.signal); check(result, current);
          if (result.platformId !== findJob(target.jobId).platformId) fail('target-changed', '核对页面不是原岗位。');
          if (result.status === 'success' || result.status === 'absent') { target.receipts[kind].status = result.status === 'success' ? 'success' : 'pending'; target.receipts[kind].evidence.push({ phase: 'reconcile', at: stamp(), status: result.status }); }
        }
        if (record.state !== 'cancelled') record.state = record.targets.some(target => Object.values(target.receipts).some(item => item.status === 'unknown')) ? 'unknown' : 'paused'; record.reason = '已只读核对；未继续执行。'; await putRun(record); return record;
      }, signal);
    },
    stop(payload) {
      const input = validate(z.object({ id, cancel: z.boolean() }).strict(), payload);
      let running;
      for (const [controller, record] of active) if (record?.id === input.id) { running = record; record.state = input.cancel ? 'cancelled' : 'paused'; controller.abort(); }
      return queue(async () => { const record = running || structuredClone(runs.get(input.id)); if (!record) fail('missing', '任务不存在。'); record.state = input.cancel ? 'cancelled' : 'paused'; record.revision++; record.reason = '已停止后续派发，已派发动作不会撤回。'; await runs.put(record.id, record); return structuredClone(record); });
    },
    end(payload) {
      const input = validate(z.object({ jobId: id, ended: z.boolean() }).strict(), payload);
      return queue(async () => { const record = findJob(input.jobId); if (!input.ended && record.ended?.origin === 'platform') fail('platform-ended', '平台结束状态不能通过撤销本地标记恢复。'); record.ended = input.ended ? { origin: 'user', reason: '本人结束此机会。', at: stamp() } : null; record.revision++; await jobs.put(record.id, record); return record; });
    },
    findJob,
    async close() { closing = true; for (const controller of active.keys()) controller.abort(); while (active.size) await new Promise(resolve => setTimeout(resolve, 10)); await writes; await domain.close(); },
  };
  return store;
}

export function applicationsHandler(store) {
  return async (endpoint, payload, signal, peer, origin) => {
    const failure = (code, message) => ({ ok: false, error: { code, message, details: {} } });
    if (peer?.principal?.kind !== 'owner') return failure('applications/forbidden', '只有本人可以管理 BOSS 岗位与本次操作。');
    try { const operation = endpoint.split('/')[1]; if (!['list', 'collect', 'attachments', 'detail', 'prepare', 'run', 'reconcile', 'stop', 'end', 'controlled'].includes(operation)) return failure('applications/not-found', '操作不存在。'); return { ok: true, value: operation === 'controlled' ? await store.controlled(payload, origin) : await store[operation](payload, signal) }; }
    catch (error) { return failure(error.code?.startsWith('applications/') || error.code?.startsWith('resumes/') || error.code === 'boss/browser-busy' ? error.code : 'applications/failed', error.code?.startsWith('applications/') || error.code?.startsWith('resumes/') || error.code === 'boss/browser-busy' ? error.message : '本次岗位操作未完成；请载入已保存记录核对，未自动重试。'); }
  };
}
