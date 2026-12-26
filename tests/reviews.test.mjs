import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { openInterviewReviews, runInterviewAgent, reviewsHandler } from '../src/interview-review.js';
import { openFeedbackStore } from '../src/feedback-store.js';
import { apply } from '../src/index.js';

const requireHost = createRequire(join(resolve(process.env.DSH_PACKAGE_ROOT), 'package.json'));
const host = name => import(pathToFileURL(requireHost.resolve('@deepseek-ai/' + name)).href);
const [{ Context }, { default: Storage }, { JsonStorageBackend }, { DomainFacility }] = await Promise.all(['cordis', 'dsh-storage', 'dsh-storage-json', 'dsh-storage-domain'].map(host));
const { HostConnectionService } = await host('dsh-client-connection');
const owner = { principal: { kind: 'owner' } };
const model = { provider: 'verification', model: 'fixed', reasoningEffort: 'high' };
const output = { facts: ['我回答了缓存失效问题。'], feelings: ['我感觉表达有点散。'], analysis: ['建议用一个具体例子组织回答。'], questions: ['你负责的具体部分是什么？'], actions: ['整理缓存失效案例'] };

async function fixture(testContext, generate = async () => structuredClone(output)) {
  const root = await mkdtemp(join(tmpdir(), 'job-workbench-reviews-'));
  const ctx = new Context();
  const storage = new Storage(ctx), backend = new JsonStorageBackend(root);
  storage.backend.register('json', backend);
  const facility = new DomainFacility(ctx, { backend: 'json' });
  const profile = { name: 'verification', dir: join(root, 'profile') };
  const feedback = await openFeedbackStore(facility, profile);
  const note = await feedback.save({ id: randomUUID(), company: '合成公司', role: '工程师', round: '一面', raw: ' 我回答了缓存失效问题。\n我感觉表达有点散。\n', expectedRevision: 0, scopeConfirmed: true });
  let current = structuredClone(model);
  const services = { get: name => name === 'agentDefaultModel' ? { currentSelection: () => structuredClone(current) } : undefined };
  const stores = [];
  const open = async (identity = profile) => { const store = await openInterviewReviews(facility, identity, feedback, services, generate); stores.push(store); return store; };
  testContext.after(async () => {
    for (const store of stores) await store.close();
    await feedback.close(); await facility.closeAll(); await backend.close();
    assert.ok(resolve(root).startsWith(resolve(tmpdir()) + sep) && root.includes('job-workbench-reviews-'));
    await rm(root, { recursive: true, force: true });
  });
  return { open, note, feedback, ctx, facility, profile, setModel: value => { current = value; } };
}

const request = note => ({ id: randomUUID(), feedbackId: note.id, expectedRevision: note.revision });

test('real DSH persistence retains review basis, model and explicit adoption separately from original notes', async testContext => {
  const { open, note, feedback } = await fixture(testContext);
  const store = await open();
  const saved = await store.generate(request(note));
  assert.equal(saved.status, 'success'); assert.deepEqual(saved.model, model);
  assert.deepEqual(saved.content, output); assert.equal(saved.basis.raw, note.raw);
  const adopted = await store.adopt({ id: saved.id, expectedRevision: saved.revision, index: 0, adopted: true });
  assert.deepEqual(adopted.adoptedActions, [0]);
  assert.deepEqual(feedback.list().records[0], note);
  await store.close();
  const reopened = await open();
  assert.equal(reopened.list()[0].basis.raw, note.raw);
  assert.deepEqual(reopened.list()[0].adoptedActions, [0]);
});

test('a review also reads the owner list, which stays apart from the notes', async testContext => {
  const { facility, profile, feedback, note } = await fixture(testContext); let seen;
  const services = { get: name => name === 'agentDefaultModel' ? { currentSelection: () => model } : undefined };
  const entry = (value, context) => ({ value, scope: { purpose: 'reply', platform: 'all', context } });
  const store = await openInterviewReviews(facility, profile, feedback, services, async (_ctx, basis) => { seen = basis; return output; }, undefined, { list: () => ({ reusable: [entry('做过缓存压测', '*'), entry('合成回答', 'conversation:a')] }) });
  const saved = await store.generate(request(note)); await store.close();
  assert.equal(saved.status, 'success'); assert.deepEqual(seen.about, ['做过缓存压测']); assert.equal(seen.raw, note.raw);
});

test('same request is deduplicated, model changes cannot replace a running snapshot, and later edits leave the basis intact', async testContext => {
  let calls = 0, release;
  const waiting = new Promise(resolve => { release = resolve; });
  const { open, note, feedback, setModel } = await fixture(testContext, async (_ctx, _basis, selected) => { calls++; await waiting; assert.deepEqual(selected, model); return output; });
  const store = await open(), input = request(note);
  const first = store.generate(input), repeated = store.generate(input);
  await new Promise(resolve => setImmediate(resolve));
  setModel({ provider: 'other', model: 'changed' });
  await feedback.save({ id: note.id, company: note.company, role: note.role, round: note.round, raw: '后来修改的手记', expectedRevision: 1, scopeConfirmed: true });
  release();
  assert.deepEqual(await first, await repeated); assert.equal(calls, 1);
  assert.equal((await store.generate(input)).basis.raw, note.raw); assert.equal(calls, 1);
});

test('invalid or stale input never invokes generation and non-owner access is rejected', async testContext => {
  let calls = 0;
  const { open, note } = await fixture(testContext, async () => { calls++; return output; });
  const store = await open(), handler = reviewsHandler(store);
  assert.equal((await handler('reviews/generate', { ...request(note), expectedRevision: 99 }, undefined, owner)).error.code, 'reviews/stale');
  assert.equal((await handler('reviews/generate', { ...request(note), model }, undefined, owner)).error.code, 'reviews/invalid');
  assert.equal((await handler('reviews/list', {}, undefined, { principal: { kind: 'api' } })).error.code, 'reviews/forbidden');
  assert.equal(calls, 0);
});

test('model failures and fabricated quotations cannot publish a successful review or alter the original', async testContext => {
  const { open, note, feedback } = await fixture(testContext, async () => ({ ...output, facts: ['面试官说肯定录用我。'] }));
  const store = await open();
  const result = await store.generate(request(note));
  assert.equal(result.status, 'failed'); assert.equal(result.content, null);
  assert.equal(feedback.list().records[0].raw, note.raw);
});

test('explicit cancellation interrupts a request and loading records never restarts generation', async testContext => {
  let calls = 0, started;
  const entered = new Promise(resolve => { started = resolve; });
  const { open, note } = await fixture(testContext, async (_ctx, _basis, _model, signal) => { calls++; started(); await new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('cancelled')), { once: true })); });
  const store = await open(), input = request(note);
  const pending = store.generate(input); await entered;
  store.cancel({ id: input.id });
  assert.equal((await pending).status, 'cancelled');
  await store.close(); const reopened = await open();
  assert.equal(reopened.list()[0].status, 'cancelled'); assert.equal(calls, 1);
});

test('profile isolation, absent default and adoption conflicts fail without silent fallback', async testContext => {
  const { open, note, setModel } = await fixture(testContext);
  const store = await open();
  const saved = await store.generate(request(note));
  await assert.rejects(store.adopt({ id: saved.id, index: 0, adopted: true, expectedRevision: 1 }), { code: 'reviews/conflict' });
  const other = await open({ name: 'other', dir: 'other-profile' }); assert.deepEqual(other.list(), []);
  setModel(undefined);
  const result = await store.generate(request(note)); assert.equal(result.status, 'failed'); assert.equal(result.model, null);
});

test('dedicated Agent pins request routing, forbids every tool, extracts actual assistant output and releases ownership', async () => {
  const listeners = new Map(); let disposed = 0, driven = 0;
  const tools = { restrict: filter => assert.deepEqual(filter, { allow: [] }), guard: guard => assert.ok(guard({ name: 'run_code' })) };
  const agents = { async create(options) {
    assert.deepEqual(options.agentOptions, { ...model, maxTokens: 16000 });
    options.setup({ tools, on: (event, callback) => { listeners.set(event, callback); } });
    const routed = await listeners.get('agent/request')({}, async () => ({ provider: 'unrelated', model: 'other', reasoningEffort: 'low' }));
    assert.deepEqual(routed, { ...model, maxTokens: 16000 });
    return { agent: { followup(message) { driven++; assert.equal(message.role, 'user'); }, async whenIdle() { listeners.get('session/event')({}, { type: 'assistant/message', data: { message: { content: [{ type: 'text', text: JSON.stringify(output) }] } } }); }, cancel() {} }, async dispose() { disposed++; } };
  } };
  const content = await runInterviewAgent({ get: name => name === 'agents' ? agents : undefined }, { raw: output.facts[0] + output.feelings[0] }, model);
  assert.deepEqual(content, output); assert.equal(driven, 1); assert.equal(disposed, 1);
});

test('installed Host entry authenticates the new exact routes and reports unavailable models without core dispatch', async testContext => {
  const { ctx, facility, profile, feedback, note } = await fixture(testContext);
  await feedback.close();
  ctx.provide('storageDomain', facility); ctx.provide('profileContext', profile);
  const connection = new HostConnectionService(ctx, [], {});
  let coreDispatches = 0;
  connection.rpc.intercept('/api', () => true, async () => { coreDispatches++; return { ok: true, value: 'core' }; });
  await apply(ctx);
  const carrier = connection.createSharedFetchHandler('/api');
  const wire = (endpoint, payload = {}) => new Request('http://127.0.0.1/api/jobWorkbench/' + endpoint, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://127.0.0.1' }, body: JSON.stringify({ type: 'client-request', rpcId: randomUUID(), method: 'jobWorkbench/' + endpoint, payload }) });
  for (const endpoint of ['reviews/list','reviews/generate','reviews/adopt','reviews/cancel','tasks/list','tasks/create','tasks/run','tasks/reconcile','tasks/resolve','tasks/pause','tasks/cancel','materials/list','materials/parse','materials/save','materials/fact','materials/withdraw','boss/list','boss/open','boss/read','boss/select','today/list','today/remind','conversations/generate','conversations/syncDrafts','conversations/edit','conversations/send','conversations/skip','conversations/cancelDrafting','online/list','online/prepare','online/run','online/source','online/mapping','online/savePreferences','online/configure','online/catalog','online/inspect','online/decide','online/recompare','online/reconcile','online/resolveUnknown','online/stop']) {
    assert.equal((await carrier.fetch(wire(endpoint), { principal: { kind: 'api' } })).status, 403);
  }
  for (const endpoint of ['reviews/list','tasks/list','materials/list','boss/list','today/list']) assert.equal((await (await carrier.fetch(wire(endpoint), owner)).json()).result.ok, true);
  const result = await (await carrier.fetch(wire('reviews/generate', request(note)), owner)).json();
  assert.equal(result.result.value.status, 'failed'); assert.equal(result.result.value.model, null);
  assert.equal(coreDispatches, 0);
  assert.equal((await carrier.fetch(new Request('http://127.0.0.1/api/jobWorkbench/controlled?id=' + randomUUID() + '&index=0'), { principal: { kind: 'api' } })).status, 403);
  assert.equal((await carrier.fetch(new Request('http://127.0.0.1/api/jobWorkbench/online-fixture'), { principal: { kind: 'api' } })).status,403);
});
