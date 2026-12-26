import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { openPlanStore, plansHandler } from '../src/plan-store.js';
import { apply } from '../src/index.js';

assert.ok(process.env.DSH_PACKAGE_ROOT, 'Set DSH_PACKAGE_ROOT to the installed @deepseek-ai/dsh directory.');
const requireHost = createRequire(join(resolve(process.env.DSH_PACKAGE_ROOT), 'package.json'));
const host = name => import(pathToFileURL(requireHost.resolve(`@deepseek-ai/${name}`)).href);
const [{ Context }, { default: Storage }, { JsonStorageBackend }, { DomainFacility }] =
  await Promise.all(['cordis', 'dsh-storage', 'dsh-storage-json', 'dsh-storage-domain'].map(host));
const { HostConnectionService } = await host('dsh-client-connection');
const owner = { principal: { kind: 'owner' } };

const defaultRules = {
  actionScope: 'confirm', maxBatch: 10, maxFollowUps: 2, exclusions: [], replyRules: [],
};

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'job-workbench-plans-'));
  const ctx = new Context();
  const storage = new Storage(ctx);
  const backend = new JsonStorageBackend(root);
  storage.backend.register('json', backend);
  const facility = new DomainFacility(ctx, { backend: 'json' });
  const profile = { name: 'verification', dir: join(root, 'profiles', 'verification') };
  let failWrites = false;
  const actualOpen = backend.kv.open.bind(backend.kv);
  backend.kv.open = async descriptor => {
    const unit = await actualOpen(descriptor);
    return new Proxy(unit, {
      get(target, key) {
        if (key === 'putRecord') return async (...args) => {
          if (failWrites) throw new Error('Injected backend write refusal');
          return target.putRecord(...args);
        };
        const value = Reflect.get(target, key);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
  };
  const stores = [];
  const open = async (identity = profile) => {
    const store = await openPlanStore(facility, identity);
    stores.push(store);
    return store;
  };
  t.after(async () => {
    for (const store of stores) await store.close();
    await facility.closeAll();
    await backend.close();
    const safeRoot = resolve(tmpdir()) + sep;
    assert.ok(resolve(root).startsWith(safeRoot) && root.includes('job-workbench-plans-'));
    await rm(root, { recursive: true, force: true });
  });
  return { open, ctx, facility, profile, refuseWrites: value => { failWrites = value; } };
}

function request(overrides = {}) {
  return {
    id: randomUUID(),
    name: 'AI 全栈岗位',
    platformReferences: [{ platform: 'boss', accountId: 'unknown', intentReference: 'missing' }],
    materialReferences: [{ id: 'resume-main', version: '2026-11-29' }],
    expectedRevision: 0,
    scopeConfirmed: true,
    ...overrides,
  };
}

function rules(overrides = {}) {
  return {
    rules: { ...defaultRules, ...overrides },
    expectedRevision: 0,
    scopeConfirmed: true,
  };
}

test('real DSH storage reopens global rules and incomplete plans', async t => {
  const { open } = await fixture(t);
  const store = await open();
  const handler = plansHandler(store);
  const before = await handler('plans/list', {}, undefined, owner);
  assert.deepEqual(before.value.rules, {
    id: 'global', ...defaultRules, aiPreferences: {tone:'natural',openingLength:'short',supplements:{screening:'',opening:'',reply:'',review:'',resume:''}}, revision: 0, updatedAt: null, scopeConfirmedAt: null,
  });
  const savedRules = await handler('rules/save', rules({ exclusions: ['已联系岗位'], replyRules: ['只回复明确问题'] }), undefined, owner);
  assert.equal(savedRules.ok, true);
  const input = request();
  const savedPlan = await handler('plans/save', input, undefined, owner);
  assert.equal(savedPlan.ok, true);
  assert.equal(savedPlan.value.revision, 1);
  assert.equal(savedPlan.value.prerequisiteStatus, 'unknown');
  assert.deepEqual(savedPlan.value.missingReferences, [
    'platformReferences[0].accountId', 'platformReferences[0].intentReference',
  ]);
  await store.close();
  const reopened = await open();
  const loaded = await plansHandler(reopened)('plans/list', {}, undefined, owner);
  assert.equal(loaded.value.rules.revision, 1);
  assert.equal(loaded.value.plans[0].name, input.name);
  assert.equal(loaded.value.plans[0].platformReferences[0].accountId, 'unknown');
  assert.equal(loaded.value.plans[0].prerequisiteStatus, 'unknown');
});

test('failed durable writes keep the last successful version and can be retried', async t => {
  const { open, refuseWrites } = await fixture(t);
  const store = await open();
  const handler = plansHandler(store);
  const initial = request();
  const first = await handler('plans/save', initial, undefined, owner);
  refuseWrites(true);
  const second = { ...initial, name: 'Unsaved correction', expectedRevision: first.value.revision };
  const refused = await handler('plans/save', second, undefined, owner);
  assert.equal(refused.ok, false);
  assert.equal(refused.error.code, 'plans/storage-failed');
  assert.equal(store.list().plans[0].name, initial.name);
  assert.equal(store.list().plans[0].revision, 1);
  refuseWrites(false);
  const retry = await handler('plans/save', second, undefined, owner);
  assert.equal(retry.value.revision, 2);
  assert.equal(retry.value.name, second.name);
  await store.close();
  assert.equal((await open()).list().plans[0].name, second.name);
});

test('failed global-rule writes preserve previous rules, revisions, and plans through reopen', async t => {
  const { open, refuseWrites } = await fixture(t);
  const store = await open();
  const handler = plansHandler(store);
  const before = await store.saveRules(rules({ exclusions: ['Excluded company'] }));
  const plan = await store.savePlan(request());
  refuseWrites(true);
  const correction = { ...rules({ maxBatch: 3 }), expectedRevision: before.revision };
  const refused = await handler('rules/save', correction, undefined, owner);
  assert.equal(refused.error.code, 'plans/storage-failed');
  assert.deepEqual(store.list().rules, before);
  assert.deepEqual(store.list().plans, [plan]);
  await store.close();
  const reopened = await open();
  assert.deepEqual(reopened.list().rules, before);
  refuseWrites(false);
  assert.equal((await reopened.saveRules(correction)).revision, 2);
});

test('CAS isolates concurrent plan and global-rule saves', async t => {
  const { open } = await fixture(t);
  const store = await open();
  const handler = plansHandler(store);
  const input = request();
  const outcomes = await Promise.all([
    handler('plans/save', input, undefined, owner),
    handler('plans/save', { ...input, name: 'Competing page' }, undefined, owner),
  ]);
  assert.equal(outcomes.filter(value => value.ok).length, 1);
  assert.equal(outcomes.find(value => !value.ok).error.code, 'plans/conflict');
  const ruleOutcomes = await Promise.all([
    handler('rules/save', rules(), undefined, owner),
    handler('rules/save', rules({ maxBatch: 9 }), undefined, owner),
  ]);
  assert.equal(ruleOutcomes.filter(value => value.ok).length, 1);
  assert.equal(ruleOutcomes.find(value => !value.ok).error.code, 'plans/conflict');
  for (const [endpoint, payload] of [['plans/save', input], ['rules/save', rules()]]) {
    assert.equal((await handler(endpoint, payload, undefined, owner)).error.code, 'plans/conflict');
  }
});

test('global rules, per-plan overrides, and platform references remain independent', async t => {
  const { open } = await fixture(t);
  const store = await open();
  const input = request({ overrides: { maxBatch: 3, exclusions: ['Plan exclusion'] } });
  const first = await store.savePlan(input);
  const second = await store.savePlan(request());
  const global = await store.saveRules(rules({ maxBatch: 15, replyRules: ['Ask about missing facts'] }));
  assert.deepEqual(store.list().plans.find(plan => plan.id === first.id), first);
  assert.deepEqual(store.list().plans.find(plan => plan.id === second.id), second);
  await store.savePlan({ ...input, overrides: { maxFollowUps: 0 }, expectedRevision: 1 });
  assert.deepEqual(store.list().rules, global);
  assert.deepEqual(store.list().plans.find(plan => plan.id === second.id), second);
  const updated = store.list().plans.find(plan => plan.id === first.id);
  assert.deepEqual(updated.overrides, { maxFollowUps: 0 });
  assert.deepEqual(updated.platformReferences, input.platformReferences);
  assert.deepEqual(updated.materialReferences, input.materialReferences);
  assert.equal(updated.createdAt, first.createdAt);
  assert.equal(updated.scopeConfirmedAt, first.scopeConfirmedAt);
});

test('plans save without inventing account or material identities; references alone never mean ready', async t => {
  const { open } = await fixture(t);
  const store = await open();
  const selected = await store.savePlan(request({
    platformReferences: [{ platform: 'boss' }], materialReferences: [],
  }));
  assert.deepEqual(selected.platformReferences, [{ platform: 'boss' }]);
  assert.deepEqual(selected.materialReferences, []);
  assert.deepEqual(selected.missingReferences, [
    'platformReferences[0].accountId', 'platformReferences[0].intentReference', 'materialReferences',
  ]);
  const empty = await store.savePlan(request({ platformReferences: [], materialReferences: [] }));
  assert.deepEqual(empty.missingReferences, ['platformReferences', 'materialReferences']);
  const referenced = await store.savePlan(request({
    platformReferences: [{ platform: 'boss', accountId: 'account-a', intentReference: 'intent-a' }],
  }));
  assert.deepEqual(referenced.missingReferences, []);
  assert.equal(referenced.prerequisiteStatus, 'unknown');
  await store.close();
  assert.deepEqual((await open()).list().plans.find(plan => plan.id === selected.id), selected);
});

test('returned copies and caller mutations cannot modify stored rules or references', async t => {
  const { open } = await fixture(t);
  const store = await open();
  const defaultView = store.list();
  defaultView.rules.exclusions.push('Changed default response');
  assert.deepEqual(store.list().rules.exclusions, []);
  const input = request();
  const pending = store.savePlan(input);
  input.platformReferences[0].platform = 'Changed caller input';
  input.materialReferences[0].version = 'Changed caller version';
  const saved = await pending;
  saved.materialReferences[0].id = 'Changed result';
  const loaded = store.list();
  assert.equal(loaded.plans[0].platformReferences[0].platform, 'boss');
  assert.equal(loaded.plans[0].materialReferences[0].version, '2026-11-29');
  loaded.plans[0].platformReferences.length = 0;
  assert.equal(store.list().plans[0].platformReferences.length, 1);
});

const schedule = { enabled: true, days: [1, 5], from: '09:00', to: '19:00', everyMinutes: 30 };

test('a schedule is kept with its plan and removed by saving the plan without it', async t => {
  const { open } = await fixture(t), store = await open(), saved = await store.savePlan(request({ schedule }));
  assert.deepEqual(store.list().plans[0].schedule, schedule);
  await store.savePlan(request({ id: saved.id, expectedRevision: saved.revision })); assert.equal('schedule' in store.list().plans[0], false);
});

test('invalid limits, reserved scheduling fields, and private access are rejected', async t => {
  const { open } = await fixture(t);
  const store = await open();
  const handler = plansHandler(store);
  for (const payload of [
    rules({ maxBatch: 0 }),
    rules({ maxFollowUps: -1 }),
    rules({ maxBatch: 1.5 }),
    rules({ maxBatch: 101 }),
    rules({ maxFollowUps: 11 }),
    rules({ maxFollowUps: 0.5 }),
    rules({ maxBatch: Infinity }),
    rules({ maxFollowUps: NaN }),
    rules({ actionScope: 'automatic' }),
    rules({ exclusions: ['  '] }),
    rules({ replyRules: 'Implicit replies' }),
    rules({ frequency: 'daily' }),
    { ...rules(), scopeConfirmed: false },
    { ...rules(), expectedRevision: -1 },
    { ...rules(), frequency: 'daily' },
    { ...rules(), enabled: true },
    request({ frequency: 'daily' }),
    request({ enabled: true }),
    request({ temporaryFilters: { salary: 25000 } }),
    request({ scopeConfirmed: false }),
    request({ scopeConfirmed: undefined }),
    request({ expectedRevision: -1 }),
    request({ expectedRevision: Number.MAX_SAFE_INTEGER }),
    request({ id: '../outside' }),
    request({ name: '  ' }),
    request({ name: 'x'.repeat(161) }),
    request({ overrides: { maxBatch: 0 } }),
    request({ overrides: { maxFollowUps: -1 } }),
    request({ overrides: { enabled: true } }),
    request({ schedule: { ...schedule, days: [] } }),
    request({ schedule: { ...schedule, days: [1, 1] } }),
    request({ schedule: { ...schedule, from: '19:00', to: '09:00' } }),
    request({ schedule: { ...schedule, to: '24:00' } }),
    request({ schedule: { ...schedule, everyMinutes: 5 } }),
    request({ schedule: { ...schedule, autoSend: true } }),
    request({ platformReferences: [{ platform: 'boss', city: 'Invented intent' }] }),
    request({ materialReferences: [{ id: 'resume-main' }] }),
    request({ materialReferences: [{ id: 'resume-main', version: 'unknown' }] }),
    request({ materialReferences: [{ id: 'resume-main', version: 'v1', raw: 'Original attachment text' }] }),
  ]) {
    const endpoint = payload.rules ? 'rules/save' : 'plans/save';
    const result = await handler(endpoint, payload, undefined, owner);
    assert.equal(result.ok, false);
    assert.equal(result.error.code, 'plans/invalid');
  }
  const privateResult = await handler('plans/list', {}, undefined, { principal: { kind: 'api' } });
  assert.equal(privateResult.error.code, 'plans/forbidden');
  assert.equal(JSON.stringify(privateResult).includes('AI 全栈岗位'), false);
  assert.equal(store.list().rules.revision, 0);
  assert.equal(store.list().plans.length, 0);
  const boundary = await store.saveRules(rules({ maxBatch: 100, maxFollowUps: 0 }));
  assert.equal(boundary.maxBatch, 100);
  assert.equal(boundary.maxFollowUps, 0);
});

test('cancellation, explicit profile scope, and shutdown cannot fall back to another store', async t => {
  const { open } = await fixture(t);
  const store = await open();
  const handler = plansHandler(store);
  const abort = new AbortController();
  abort.abort();
  for (const [endpoint, payload] of [['plans/save', request()], ['rules/save', rules()], ['plans/list', {}]]) {
    const result = await handler(endpoint, payload, abort.signal, owner);
    assert.equal(result.error.code, 'plans/cancelled');
  }
  assert.equal(store.list().rules.revision, 0);
  assert.equal(store.list().plans.length, 0);
  await assert.rejects(open({ name: 'missing-directory' }), { code: 'plans/scope-unavailable' });
  await assert.rejects(open({ dir: 'missing-name' }), { code: 'plans/scope-unavailable' });
  await store.close();
  assert.equal((await handler('plans/save', request(), undefined, owner)).error.code, 'plans/unavailable');
});

test('profile identities are isolated and exact routes do not reach the core dispatcher', async t => {
  const { open, ctx, facility, profile } = await fixture(t);
  const first = await open();
  const other = await open({ ...profile, name: 'other', dir: profile.dir + '-other' });
  await first.savePlan(request());
  await first.saveRules(rules({ maxBatch: 9 }));
  assert.equal(other.list().plans.length, 0);
  assert.equal(other.list().rules.maxBatch, 10);
  assert.equal(other.list().scope.name, 'other');
  await first.close();
  await other.close();

  let dispatches = 0;
  ctx.provide('storageDomain', facility);
  ctx.provide('profileContext', profile);
  const connection = new HostConnectionService(ctx, [], {});
  connection.rpc.intercept('/api', () => true, async () => {
    dispatches += 1;
    return { ok: true, value: 'core dispatcher' };
  });
  await apply(ctx);
  const carrier = connection.createSharedFetchHandler('/api');
  const wire = (endpoint, payload, method = `jobWorkbench/${endpoint}`) => new Request(`http://127.0.0.1/api/jobWorkbench/${endpoint}`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'client-request', rpcId: randomUUID(), method, payload }),
  });
  const input = request();
  const saved = await (await carrier.fetch(wire('plans/save', input), owner)).json();
  assert.equal(saved.result.ok, true);
  const conflicting = await (await carrier.fetch(wire('plans/save', input), owner)).json();
  assert.equal(conflicting.result.error.code, 'plans/conflict');
  const savedRules = await (await carrier.fetch(wire('rules/save', {
    ...rules({ maxBatch: 4 }), expectedRevision: 1,
  }), owner)).json();
  assert.equal(savedRules.result.ok, true);
  const listed = await (await carrier.fetch(wire('plans/list', {}), owner)).json();
  assert.equal(listed.result.value.plans.length, 2);
  assert.equal(listed.result.value.rules.maxBatch, 4);
  for (const [endpoint, payload] of [
    ['plans/list', {}], ['plans/save', request()], ['rules/save', rules()],
  ]) {
    for (const peer of [{ principal: { kind: 'api' } }, { principal: { kind: 'anonymous' } }]) {
      assert.equal((await carrier.fetch(wire(endpoint, payload), peer)).status, 403);
    }
    assert.equal((await carrier.fetch(wire(endpoint, payload, 'jobWorkbench/other'), owner)).status, 400);
  }
  assert.equal(dispatches, 0);
  const untouched = await (await carrier.fetch(wire('other', {}), owner)).json();
  assert.equal(untouched.result.value, 'core dispatcher');
  assert.equal(dispatches, 1);
});

test('a failed plan-domain open releases the feedback domain so Host activation can retry', async t => {
  const { ctx, facility, profile, open } = await fixture(t);
  ctx.provide('storageDomain', facility);
  ctx.provide('profileContext', profile);
  new HostConnectionService(ctx, [], {});
  const occupied = await open();
  await assert.rejects(apply(ctx), { code: 'already-open' });
  await occupied.close();
  // Includes feedback domain reopening, which would fail if activation leaked it.
  await apply(ctx);
});

