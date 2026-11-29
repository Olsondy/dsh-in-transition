import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { openFeedbackStore, feedbackHandler } from '../docs/prototypes/workbench/feedback-store.js';
import { apply } from '../docs/prototypes/workbench/index.js';

assert.ok(process.env.DSH_PACKAGE_ROOT, 'Set DSH_PACKAGE_ROOT to the installed @deepseek-ai/dsh directory.');
const requireHost = createRequire(join(resolve(process.env.DSH_PACKAGE_ROOT), 'package.json'));
const host = name => import(pathToFileURL(requireHost.resolve(`@deepseek-ai/${name}`)).href);
const [{ Context }, { default: Storage }, { JsonStorageBackend }, { DomainFacility }] =
  await Promise.all(['cordis','dsh-storage','dsh-storage-json','dsh-storage-domain'].map(host));
const { HostConnectionService } = await host('dsh-client-connection');
const owner = { principal: { kind: 'owner' } };

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'job-workbench-feedback-'));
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
    const store = await openFeedbackStore(facility, identity);
    stores.push(store);
    return store;
  };
  t.after(async () => {
    for (const store of stores) await store.close();
    await facility.closeAll();
    await backend.close();
    const safeRoot = resolve(tmpdir()) + sep;
    assert.ok(resolve(root).startsWith(safeRoot) && root.includes('job-workbench-feedback-'));
    await rm(root, { recursive: true, force: true });
  });
  return { open, ctx, facility, profile, refuseWrites: value => { failWrites = value; } };
}

function request(overrides = {}) {
  return {
    id: randomUUID(), company: 'Verification company', role: 'Engineer', round: 'First interview',
    raw: '  原始回忆\n\n我感觉回答有点散；这不是面试官的评价。\n  ',
    expectedRevision: 0, scopeConfirmed: true, ...overrides,
  };
}

test('saved originals reopen from the real DSH JSON backend without normalization', async t => {
  const { open } = await fixture(t);
  const store = await open();
  const input = request();
  const handler = feedbackHandler(store);
  const result = await handler('feedback/save', input, undefined, owner);
  assert.equal(result.ok, true);
  assert.equal(result.value.raw, input.raw);
  await store.close();
  const reopened = await open();
  const loaded = await feedbackHandler(reopened)('feedback/list', {}, undefined, owner);
  assert.equal(loaded.value.records.length, 1);
  assert.equal(loaded.value.records[0].raw, input.raw);
  assert.equal(loaded.value.records[0].revision, 1);
  loaded.value.records[0].raw = 'Changed response copy';
  assert.equal(reopened.list().records[0].raw, input.raw);
});

test('a failed durable write never replaces the last successful original and can be retried', async t => {
  const { open, refuseWrites } = await fixture(t);
  const store = await open(), handler = feedbackHandler(store);
  const initial = request();
  const first = await handler('feedback/save', initial, undefined, owner);
  refuseWrites(true);
  const second = { ...initial, raw: 'Unsaved correction', expectedRevision: first.value.revision };
  const refused = await handler('feedback/save', second, undefined, owner);
  assert.equal(refused.ok, false);
  assert.equal(refused.error.code, 'feedback/storage-failed');
  assert.equal(store.list().records[0].raw, initial.raw);
  assert.equal(store.list().records[0].revision, 1);
  refuseWrites(false);
  const retry = await handler('feedback/save', second, undefined, owner);
  assert.equal(retry.value.revision, 2);
  await store.close();
  assert.equal((await open()).list().records[0].raw, second.raw);
});

test('concurrent and stale saves cannot silently overwrite another page', async t => {
  const { open } = await fixture(t);
  const store = await open(), handler = feedbackHandler(store), input = request();
  const outcomes = await Promise.all([
    handler('feedback/save', input, undefined, owner),
    handler('feedback/save', { ...input, raw: 'Competing page' }, undefined, owner),
  ]);
  assert.equal(outcomes.filter(value => value.ok).length, 1);
  assert.equal(outcomes.find(value => !value.ok).error.code, 'feedback/conflict');
  assert.equal(store.list().records.length, 1);
  assert.equal(store.list().records[0].revision, 1);
});

test('profile identities are isolated even when they share the host storage backend', async t => {
  const { open, profile } = await fixture(t);
  const first = await open(), other = await open({ ...profile, name: 'other', dir: profile.dir + '-other' });
  await first.save(request());
  assert.equal(other.list().records.length, 0);
  assert.equal(first.list().scope.name, 'verification');
  assert.equal(other.list().scope.name, 'other');
});

test('a save needs explicit scope choice and valid nonempty original content', async t => {
  const { open } = await fixture(t);
  const store = await open(), handler = feedbackHandler(store);
  for (const input of [request({ scopeConfirmed: false }), request({ raw: '  \n' }),
    request({ expectedRevision: -1 }), request({ id: '../outside' })]) {
    const result = await handler('feedback/save', input, undefined, owner);
    assert.equal(result.ok, false);
    assert.equal(result.error.code, 'feedback/invalid');
  }
  assert.equal(store.list().records.length, 0);
});

test('only the authenticated host owner can read or write private feedback', async t => {
  const { open } = await fixture(t);
  const store = await open(), handler = feedbackHandler(store);
  await store.save(request());
  for (const endpoint of ['feedback/list','feedback/save']) {
    const result = await handler(endpoint, request(), undefined, { principal: { kind: 'api' } });
    assert.equal(result.ok, false);
    assert.equal(result.error.code, 'feedback/forbidden');
    assert.equal(JSON.stringify(result).includes('原始回忆'), false);
  }
});

test('already cancelled input writes nothing and unavailable scope has no fallback', async t => {
  const { open } = await fixture(t);
  const store = await open(), abort = new AbortController();
  abort.abort();
  const result = await feedbackHandler(store)('feedback/save', request(), abort.signal, owner);
  assert.equal(result.error.code, 'feedback/cancelled');
  assert.equal(store.list().records.length, 0);
  await assert.rejects(open({ name: 'missing-directory' }), { code: 'feedback/scope-unavailable' });
});

test('the actual Host entry coexists with the core Gateway on the authenticated API carrier', async t => {
  const { ctx, facility, profile } = await fixture(t);
  ctx.provide('storageDomain', facility);
  ctx.provide('profileContext', profile);
  const connection = new HostConnectionService(ctx, [], {});
  connection.rpc.intercept('/api', () => true, async () => ({ ok: true, value: 'core Gateway' }));
  await apply(ctx);
  const carrier = connection.createSharedFetchHandler('/api');
  function wire(endpoint, payload, method = 'jobWorkbench/' + endpoint) {
    return new Request('http://127.0.0.1/api/jobWorkbench/' + endpoint, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'client-request', rpcId: randomUUID(), method, payload }),
    });
  }
  const input = request();
  const saved = await (await carrier.fetch(wire('feedback/save', input), owner)).json();
  assert.equal(saved.result.ok, true);
  const read = await (await carrier.fetch(wire('feedback/list', {}), owner)).json();
  assert.equal(read.result.value.records[0].raw, input.raw);
  const rejected = await carrier.fetch(wire('feedback/list', {}), { principal: { kind: 'api' } });
  assert.equal(rejected.status, 403);
  const mismatched = await carrier.fetch(wire('feedback/list', {}, 'feedback/save'), owner);
  assert.equal(mismatched.status, 400);
  const untouched = await carrier.fetch(wire('other', {}), owner);
  assert.equal((await untouched.json()).result.value, 'core Gateway');
});
