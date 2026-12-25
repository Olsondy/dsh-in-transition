import assert from 'node:assert/strict';
import test from 'node:test';
import { runtime, owner } from './helpers/runtime.mjs';
import { openPlanStore, plansHandler } from '../src/plan-store.js';
import { describeWorkbenchModel, workbenchModel } from '../src/workbench-model.js';

const selection = Object.freeze({ provider: 'p', model: 'm', reasoningEffort: 'high' });
const context = services => ({ get: name => services[name] });

test('the workbench effort overrides only the snapshot and otherwise follows DSH', () => {
  const ctx = context({ agentDefaultModel: { currentSelection: () => selection } });
  assert.deepEqual(workbenchModel(ctx, {}).data, selection);
  assert.deepEqual(workbenchModel(ctx, { reasoningEffort: 'low' }).data, { ...selection, reasoningEffort: 'low' });
  assert.equal(selection.reasoningEffort, 'high');
  assert.equal(workbenchModel(context({}), { reasoningEffort: 'low' }).success, false);
});

test('the saved effort survives reopen, can return to DSH, and the form lists advertised efforts', async t => {
  const s = await runtime(t);
  const rules = { actionScope: 'confirm', maxBatch: 10, maxFollowUps: 2, exclusions: [], replyRules: [] };
  let plans = await openPlanStore(s.facility, s.profile);
  await plans.saveRules({ rules: { ...rules, reasoningEffort: 'low' }, expectedRevision: 0, scopeConfirmed: true });
  await plans.close();
  plans = s.keep(await openPlanStore(s.facility, s.profile));
  assert.equal(plans.list().rules.reasoningEffort, 'low');
  await plans.saveRules({ rules, expectedRevision: 1, scopeConfirmed: true });
  assert.equal('reasoningEffort' in plans.list().rules, false);
  const ctx = context({ agentDefaultModel: { currentSelection: () => selection }, llm: { resolveModelInfo: async () => ({ name: 'M', reasoning: { efforts: [{ id: 'low', name: 'Low', description: 'x' }] } }) } });
  const handler = plansHandler(plans, signal => describeWorkbenchModel(ctx, signal));
  assert.deepEqual((await handler('rules/model', {}, undefined, owner)).value, { name: 'M', inherited: 'high', efforts: [{ id: 'low', name: 'Low' }] });
});
