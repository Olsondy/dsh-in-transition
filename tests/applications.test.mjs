import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import test from 'node:test';
import { z } from 'zod';
import { runtime, owner } from './helpers/runtime.mjs';
import { openBossApplications, applicationsHandler, digest } from '../src/boss-applications.js';
import { CONTROLLED_ACCOUNT } from '../src/boss-fixture.js';

export async function applicationFixture(testContext) {
  const state = await runtime(testContext);
  const account = { id: CONTROLLED_ACCOUNT, revision: 1, state: 'observed', session: { spaceId: 999, page: 'p1' }, identityConfirmedAt: new Date().toISOString(), selectedIntent: 'one', observation: { login: 'observed', displayName: 'Controlled candidate', intentState: 'read', intents: [{ key: 'one', role: '合成职位', city: '合成城市', salary: '面议' }] } };
  let mode = 'none';
  const items = ['alpha', 'beta'].map(name => ({ platformId: 'fixture-' + name, url: 'https://www.zhipin.com/job_detail/fixture-' + name + '.html', title: '合成职位 ' + name, company: '同一合成公司', salary: '面议', location: '合成城市', closed: false }));
  const base = () => ({ foreground: mode !== 'foreground-loss', identity: mode === 'account-change' ? 'Other candidate' : account.observation.displayName });
  const browser = {
    account: () => structuredClone(account),
    intent: async () => ({ ...base(), intentState: 'read', intents: structuredClone(account.observation.intents) }),
    jobs: async (_session, query) => ({ ...base(), jobs: structuredClone(items), querySource: { query: structuredClone(query), source: 'controlled', observedAt: new Date().toISOString(), url: 'http://localhost/controlled-jobs', role: query.intent.role, city: query.intent.city, salary: { status: 'not-applied', label: '', reason: 'Synthetic query' } } }),
    detail: async (_session, job) => ({ ...base(), detail: { ...job, closed: false, contactAvailable: true } }),
  };
  const store = state.keep(await openBossApplications(state.facility, state.profile, { list: () => [structuredClone(account)] }, browser, browser));
  const collect = () => store.collect({ accountRecordId: account.id, environment: 'controlled' });
  return { ...state, store, account, browser, collect, mode: value => { mode = value; } };
}

test('same company positions stay distinct and repeated reads keep one record each', async t => {
  const s = await applicationFixture(t); assert.equal((await s.collect()).jobs.length, 2);
  await s.collect(); assert.equal(s.store.list().jobs.length, 2);
});

test('a foreign account or an unofficial position link is never saved', async t => {
  const s = await applicationFixture(t);
  s.mode('account-change'); await assert.rejects(s.collect(), { code: 'applications/identity-or-foreground' }); s.mode('none');
  const original = s.browser.jobs; s.browser.jobs = async (...args) => ({ ...await original(...args), jobs: [{ platformId: 'evil', url: 'https://example.invalid/job_detail/evil.html' }] });
  await assert.rejects(s.collect(), { code: 'applications/invalid-target' }); assert.deepEqual(s.store.list().jobs, []);
});

test('only the owner may read positions and the removed batch operations are gone', async t => {
  const s = await applicationFixture(t), handler = applicationsHandler(s.store);
  assert.equal((await handler('applications/list', {}, undefined, { principal: { kind: 'api' } })).error.code, 'applications/forbidden');
  assert.deepEqual(await handler('applications/list', {}, undefined, owner), { ok: true, value: { jobs: [] } });
  for (const operation of ['attachments', 'prepare', 'run', 'reconcile', 'stop', 'findJob', 'close']) assert.equal((await handler('applications/' + operation, {}, undefined, owner)).error.code, 'applications/not-found');
});

test('positions saved together with the removed batches still open', async t => {
  const s = await applicationFixture(t), saved = (await s.collect()).jobs; await s.store.close();
  const name = 'job_workbench_applications_' + digest(resolve(s.profile.dir)).slice(0, 24), table = { valueSchema: z.unknown() };
  const old = await s.facility.open({ name, version: 1, tables: { jobs: table, runs: table } }); await old.table('runs').put('run', { id: 'run', state: 'prepared' }); await old.close();
  const reopened = s.keep(await openBossApplications(s.facility, s.profile, { list: () => [s.account] }, s.browser, s.browser));
  assert.deepEqual(reopened.list(), { jobs: saved }); const job = await reopened.end({ jobId: saved[0].id, ended: true }); assert.equal(job.ended.origin, 'user');
});
