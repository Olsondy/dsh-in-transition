import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { z } from 'zod';
import { aiPreferencesSchema, defaultAiPreferences, loadWorkbenchPrinciples } from './workbench-principles.js';

const text = z.string().max(160);
const nonEmptyText = text.refine(value => value.trim().length > 0);
const revision = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER - 1);
const savedRevision = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const timestamp = z.string().datetime();
const actionScope = z.enum(['collect', 'confirm', 'scoped']);
const rulesFields = {
  actionScope,
  maxBatch: z.number().int().min(1).max(100),
  maxFollowUps: z.number().int().min(0).max(10),
  exclusions: z.array(nonEmptyText).max(100),
  replyRules: z.array(nonEmptyText).max(100),
  aiPreferences: aiPreferencesSchema.optional(),
  // The owner's own words, sent as written; `fit` says which positions each one suits.
  greetings: z.array(z.object({ id: z.string().uuid(), fit: z.string().trim().min(1).max(80), text: z.string().trim().min(1).max(500) }).strict()).max(10).optional(),
  // Absent means DSH's own effort; ids are adapter-owned, so they are not enumerated here.
  reasoningEffort: nonEmptyText.max(80).optional(),
};
const rulesValue = z.object(rulesFields).strict();
const savedRules = z.object({
  id: z.literal('global'),
  ...rulesFields,
  revision: savedRevision,
  updatedAt: timestamp,
  scopeConfirmedAt: timestamp,
}).strict();
const rulesSaveRequest = z.object({
  rules: rulesValue,
  expectedRevision: revision,
  scopeConfirmed: z.literal(true),
}).strict();

const platformReference = z.object({
  platform: nonEmptyText,
  accountId: nonEmptyText.optional(),
  intentReference: nonEmptyText.optional(),
}).strict();
const materialReference = z.object({
  id: nonEmptyText.refine(value => !['unknown', 'missing'].includes(value)),
  version: nonEmptyText.refine(value => !['unknown', 'missing'].includes(value)),
}).strict();
const overrides = z.object(rulesFields).partial().strict();
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
// When to read replies and prepare drafts while the workbench is open. It never permits sending.
const schedule = z.object({
  enabled: z.boolean(),
  days: z.array(z.number().int().min(1).max(7)).min(1).max(7).refine(days => new Set(days).size === days.length),
  from: clock,
  to: clock,
  everyMinutes: z.number().int().min(10).max(240),
}).strict().refine(value => value.from < value.to);
const planFields = {
  id: z.string().uuid(),
  name: nonEmptyText,
  platformReferences: z.array(platformReference).max(20),
  materialReferences: z.array(materialReference).max(100),
  overrides: overrides.optional(),
  schedule: schedule.optional(),
};
const savedPlan = z.object({
  ...planFields,
  revision: savedRevision,
  createdAt: timestamp,
  updatedAt: timestamp,
  scopeConfirmedAt: timestamp,
}).strict();
const planSaveRequest = z.object({
  ...planFields,
  expectedRevision: revision,
  scopeConfirmed: z.literal(true),
}).strict();

const DEFAULT_RULES = {
  actionScope: 'confirm',
  maxBatch: 10,
  maxFollowUps: 2,
  exclusions: [],
  replyRules: [],
};

export class PlanError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function planView(record) {
  const plan = structuredClone(record);
  const missingReferences = [];
  if (!plan.platformReferences.length) missingReferences.push('platformReferences');
  plan.platformReferences.forEach((reference, index) => {
    for (const field of ['accountId', 'intentReference']) {
      if (!reference[field] || ['unknown', 'missing'].includes(reference[field])) {
        missingReferences.push(`platformReferences[${index}].${field}`);
      }
    }
  });
  if (!plan.materialReferences.length) missingReferences.push('materialReferences');
  // References are not platform observations or an execution prerequisite check.
  return { ...plan, prerequisiteStatus: 'unknown', missingReferences };
}

function scopeFor(profile) {
  if (!profile?.name || !profile?.dir) {
    throw new PlanError('plans/scope-unavailable', '宿主未提供配置身份，无法确定求职计划的保存范围。');
  }
  const identity = createHash('sha256').update(resolve(profile.dir)).digest('hex').slice(0, 24);
  return {
    identity,
    value: { kind: 'profile', name: profile.name },
  };
}

/** Owns one profile's reusable plans and execution rules; it never dispatches work. */
export async function openPlanStore(facility, profile) {
  const scope = scopeFor(profile);
  const domain = await facility.open({
    // Keep this domain separate from feedback's domain: DomainFacility permits
    // only one open handle for a domain name, while both stores share a host.
    name: `job_workbench_plans_${scope.identity}`,
    version: 1,
    tables: {
      rules: { valueSchema: savedRules },
      plans: { valueSchema: savedPlan },
    },
  });
  const rulesTable = domain.table('rules');
  const plansTable = domain.table('plans');
  let writes = Promise.resolve();
  let closing = false;

  const list = () => {
    const rules = rulesTable.get('global');
    return {
      scope: structuredClone(scope.value),
      principles: loadWorkbenchPrinciples(),
      rules: rules ? structuredClone(rules) : {
        id: 'global', ...structuredClone(DEFAULT_RULES),
        aiPreferences: defaultAiPreferences(), revision: 0, updatedAt: null, scopeConfirmedAt: null,
      },
      plans: [...plansTable.entries()]
        .map(([, plan]) => planView(plan))
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)),
    };
  };

  const enqueue = (operation, signal) => {
    if (closing) throw new PlanError('plans/unavailable', '求职计划服务正在关闭，请稍后重新载入。');
    const queued = writes.then(async () => {
      if (signal?.aborted) throw new PlanError('plans/cancelled', '保存已取消，请保留当前草稿后重试。');
      return operation();
    });
    writes = queued.catch(() => {});
    return queued;
  };

  const saveRules = (payload, signal) => {
    const parsed = rulesSaveRequest.safeParse(payload);
    if (!parsed.success) {
      throw new PlanError('plans/invalid', '请确认保存范围，并填写有效的工作台执行规则。');
    }
    return enqueue(async () => {
      const request = parsed.data;
      const previous = rulesTable.get('global');
      if ((previous?.revision ?? 0) !== request.expectedRevision) {
        throw new PlanError('plans/conflict', '工作台执行规则已被另一页面修改。请重新载入并核对已保存版本。');
      }
      const now = new Date().toISOString();
      const record = savedRules.parse({
        id: 'global', ...request.rules,
        revision: request.expectedRevision + 1,
        updatedAt: now,
        scopeConfirmedAt: previous?.scopeConfirmedAt ?? now,
      });
      await rulesTable.put('global', record);
      return structuredClone(record);
    }, signal);
  };

  const savePlan = (payload, signal) => {
    const parsed = planSaveRequest.safeParse(payload);
    if (!parsed.success) {
      throw new PlanError('plans/invalid', '请确认保存范围，并填写有效的求职计划。');
    }
    return enqueue(async () => {
      const request = parsed.data;
      const previous = plansTable.get(request.id);
      if ((previous?.revision ?? 0) !== request.expectedRevision) {
        throw new PlanError('plans/conflict', '这份求职计划已被另一页面修改。请重新载入并核对已保存版本。');
      }
      const now = new Date().toISOString();
      const { id, name, platformReferences, materialReferences, overrides, schedule, expectedRevision } = request;
      const record = savedPlan.parse({
        id, name, platformReferences, materialReferences,
        ...(overrides === undefined ? {} : { overrides }),
        ...(schedule === undefined ? {} : { schedule }),
        revision: expectedRevision + 1,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
        scopeConfirmedAt: previous?.scopeConfirmedAt ?? now,
      });
      await plansTable.put(record.id, record);
      return planView(record);
    }, signal);
  };

  return {
    list,
    saveRules,
    savePlan,
    async close() {
      closing = true;
      await writes;
      await domain.close();
    },
  };
}

/** Authenticated DSH Connection RPC seam; saving or loading a plan runs nothing. */
export function plansHandler(store, describeModel) {
  return async (endpoint, payload, signal, peer) => {
    const failure = (code, message) => ({ ok: false, error: { code, message, details: {} } });
    if (peer?.principal?.kind !== 'owner') {
      return failure('plans/forbidden', '只有此 DSH 环境的本人可以访问求职计划。');
    }
    if (signal?.aborted) return failure('plans/cancelled', '请求已取消，请重新载入核对。');
    try {
      if (endpoint === 'plans/list') return { ok: true, value: store.list() };
      if (endpoint === 'plans/save') return { ok: true, value: await store.savePlan(payload, signal) };
      if (endpoint === 'rules/model') return { ok: true, value: await describeModel(signal) };
      if (endpoint === 'rules/save') return { ok: true, value: await store.saveRules(payload, signal) };
      return failure('plans/not-found', '求职计划操作不存在。');
    } catch (error) {
      if (error instanceof PlanError) return failure(error.code, error.message);
      return failure('plans/storage-failed', '保存结果未确认，请重新载入求职计划核对后再决定是否重试。');
    }
  };
}
