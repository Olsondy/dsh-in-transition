import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { runtime, owner } from './helpers/runtime.mjs';
import { digest } from '../src/boss-applications.js';
import { onlineResumeHandler, openOnlineResume } from '../src/online-resume.js';
import { resolve } from 'node:path';
import { z } from 'zod';

const identity = 'Synthetic candidate';
async function fixture(t) {
  const state = await runtime(t), account = { id: randomUUID(), observation: { login: 'observed', displayName: identity }, session: { spaceId: 1, page: 'p1' } };
  const page = { foreground: true, identity, verification: false, readable: true, fields: { advantage: 'v1' }, work: [], projects: [] };
  const open = async () => openOnlineResume(state.facility, state.profile, { list: () => [account] }, { read: async () => structuredClone(page) });
  return { ...state, account, page, open, scope: { accountRecordId: account.id } };
}

test('a reading is kept across restarts, and an incomplete or foreign page never replaces it', async t => {
  const s = await fixture(t); let store = await s.open();
  assert.deepEqual(store.latest(s.scope), { observedAt: null });
  const { observedAt } = await store.inspect(s.scope);
  s.page.fields.advantage = 'v2';
  for (const [change, code] of [[{ readable: false }, 'unreadable'], [{ identity: 'Someone else' }, 'page'], [{ verification: true }, 'page'], [{ foreground: false }, 'page']]) {
    const before = { ...s.page }; Object.assign(s.page, change);
    await assert.rejects(store.inspect(s.scope), { code: 'onlineResume/' + code }); Object.assign(s.page, before);
  }
  await store.close(); store = s.keep(await s.open());
  assert.equal(store.latestResume(identity).snapshot.fields.advantage, 'v1'); assert.deepEqual(store.latest(s.scope), { observedAt });
  await store.inspect(s.scope); assert.equal(store.latestResume(identity).snapshot.fields.advantage, 'v2'); assert.equal(store.latestResume('Someone else'), null);
});

test('readings saved together with the removed sync records still open; synthetic ones are ignored', async t => {
  const s = await fixture(t), tables = Object.fromEntries(['preferences', 'mappings', 'sources', 'tasks', 'observations'].map(name => [name, { valueSchema: z.unknown() }]));
  const old = await s.facility.open({ name: 'job_workbench_online_resume_' + digest(resolve(s.profile.dir)).slice(0, 24), version: 1, tables });
  const reading = (environment, observedAt) => ({ id: randomUUID(), environment, accountRecordId: s.account.id, observedAt, snapshot: { ...s.page, writeSupported: false } });
  await old.table('tasks').put('t', { id: 't' });
  for (const item of [reading('live', '2026-12-02T00:00:00.000Z'), reading('controlled', '2026-12-03T00:00:00.000Z')]) await old.table('observations').put(item.id, item);
  await old.close();
  assert.deepEqual(s.keep(await s.open()).latest(s.scope), { observedAt: '2026-12-02T00:00:00.000Z' });
});

test('only the owner may read, the text stays in the Host and the removed sync operations are gone', async t => {
  const s = await fixture(t), handler = onlineResumeHandler(s.keep(await s.open()));
  assert.equal((await handler('online/inspect', s.scope, undefined, { principal: { kind: 'api' } })).error.code, 'onlineResume/forbidden');
  assert.deepEqual(Object.keys((await handler('online/inspect', s.scope, undefined, owner)).value), ['observedAt']);
  for (const operation of ['run', 'prepare', 'latestResume', 'close']) assert.equal((await handler('online/' + operation, {}, undefined, owner)).error.code, 'onlineResume/not-found');
  s.account.observation.login = 'signed-out'; assert.equal((await handler('online/inspect', s.scope, undefined, owner)).error.code, 'onlineResume/account');
});
