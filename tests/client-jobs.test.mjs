import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildClient, output } from '../scripts/build-client.mjs';
import { createJobsController } from '../src/client/jobs/controller.js';
import { controlledAccountId } from '../src/client/jobs/model.js';

const query = { accountRecordId: controlledAccountId, accountObservationId: controlledAccountId, intent: { key: 'fixture-intent', role: '合成职位', city: '合成城市', salary: '面议' } };
const position = (id, extra) => ({ id, environment: 'controlled', accountRecordId: controlledAccountId, title: 'Synthetic ' + id, company: '合成公司', salary: '20-30K', url: 'https://www.zhipin.com/job_detail/' + id + '.html', querySources: [{ query }], ...extra });
const draft = extra => ({ id: 'draft', jobId: 'a', revision: 3, state: 'prepared', text: '原草稿', questions: [], createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', basis: { model: { provider: 'p', model: 'm' }, principles: { digest: 'd' }, jdDigest: 'j', facts: [] }, ...extra });

function harness(reply = () => ({})) {
  const calls = [];
  const jobs = createJobsController({
    callHost: async (endpoint, payload) => { calls.push([endpoint, structuredClone(payload)]); return reply(endpoint, payload); },
    render() {}, isDisposed: () => false, latestBoss: () => null, showToast() {}, revealConfirmation() {},
    plansState: { rules: { maxBatch: 10 } }, resumesState: { records: [], loaded: true }, loadConversations() {}, async loadResumes() {}, async loadToday() {},
  });
  Object.assign(jobs.application, { environment: 'controlled', loaded: true, jobs: [position('a', { education: '本科' }), position('b', { education: '大专' })] });
  jobs.sync();
  return { jobs, calls };
}
const page = await (async () => {
  const result = await build({ entryPoints: ['src/client/jobs/JobsPage.jsx'], bundle: true, write: false, format: 'cjs', jsx: 'automatic', external: ['react', 'react-dom', 'react/jsx-runtime'] });
  const module = { exports: {} };
  new Function('module', 'exports', 'require', result.outputFiles[0].text)(module, module.exports, createRequire(import.meta.url));
  const inbox = { state: {}, forJob: () => ({ chatted: false }) };
  return jobs => renderToStaticMarkup(createElement(module.exports.JobsPage, { workbench: { jobs, inbox } }));
})();

test('the committed bundle matches its source', async () => {
  assert.equal((await readFile(output, 'utf8')).replaceAll('\r\n', '\n'), await buildClient(), 'run npm run build');
});

test('changing local filters drops hidden selection and approval without a Host call', () => {
  const { jobs, calls } = harness(), s = jobs.application;
  Object.assign(s, { selected: ['a', 'b'], confirm: 'pending', approved: true });
  jobs.setFilter('education', '本科'); assert.equal(jobs.sync().jobs.length, 1);
  assert.deepEqual([s.selected, s.confirm, s.approved], [['a'], null, false]);
  jobs.resetFilters(); jobs.sync(); assert.deepEqual(s.selected, ['a']);
  jobs.setFilter('keyword', 'no-match'); assert.match(page(jobs), /没有符合本地筛选的岗位/); assert.deepEqual(s.selected, []);
  assert.equal(s.jobs.length, 2); assert.deepEqual(calls, []);
});

test('a narrow page shows the detail only for the chosen position and returns to the list', () => {
  const { jobs } = harness(), view = () => page(jobs).match(/data-view="(\w+)"/)[1];
  assert.equal(view(), 'list'); jobs.select('b'); assert.equal(view(), 'pane'); jobs.select(null); assert.equal(view(), 'list');
  // A filter that hides the chosen position must not show another one in its place.
  jobs.select('b'); jobs.application.filters.education = '本科'; assert.equal(view(), 'list');
});

test('a late batch preparation cannot restore confirmation after the selection changed', async () => {
  let release; const gate = new Promise(resolve => { release = resolve; });
  const { jobs } = harness(endpoint => endpoint === 'applications/prepare' ? gate : {}), s = jobs.application;
  s.selected = ['a', 'b']; const pending = jobs.prepare();
  jobs.setFilter('education', '本科'); jobs.sync(); release({ id: 'late' }); await pending;
  assert.deepEqual([s.confirm, s.approved], [null, false]);
});

test('sending needs the confirmation for that draft and carries the visible text once', async () => {
  const { jobs, calls } = harness(endpoint => endpoint === 'openings/list' ? { drafts: [draft()] } : {});
  jobs.opening.drafts = [draft()];
  await jobs.send('draft'); assert.deepEqual(calls, []);
  assert.doesNotMatch(page(jobs), /确认发送/);
  jobs.editOpening('draft', ' 本人改过的全文 '); jobs.askSend('draft'); assert.match(page(jobs), /以上全文发出后无法撤回/);
  await Promise.all([jobs.send('draft'), jobs.send('draft')]);
  assert.deepEqual(calls.filter(([endpoint]) => endpoint === 'openings/send'), [['openings/send', { id: 'draft', expectedRevision: 3, text: '本人改过的全文', confirmed: true }]]);
  jobs.editOpening('draft', '字'.repeat(501)); jobs.askSend('draft'); await jobs.send('draft');
  assert.equal(calls.filter(([endpoint]) => endpoint === 'openings/send').length, 1); assert.match(jobs.opening.error, /500/);
});

test('a dispatched greeting offers no way to send again', () => {
  const { jobs } = harness(); jobs.opening.drafts = [draft({ state: 'unknown', reason: '未见回执' }), draft({ id: 'older' })];
  const html = page(jobs); assert.match(html, /发送待核对/); assert.match(html, /没有发出/); assert.doesNotMatch(html, /发送…|重新生成|准备招呼语<\/button>/);
});

test('a batch runs only after approval of the prepared scope', async () => {
  const { jobs, calls } = harness();
  jobs.application.runs = [{ id: 'run', revision: 1, environment: 'controlled', accountRecordId: controlledAccountId, state: 'prepared', createdAt: '2026-01-01T00:00:00Z', targets: [{ jobId: 'a', receipts: {} }], basis: { actions: ['contact'] } }];
  jobs.review('run'); assert.match(page(jobs), /disabled=""[^>]*>确认并执行本次范围/);
  await jobs.run('run'); assert.deepEqual(calls, []);
  jobs.approve(true); assert.doesNotMatch(page(jobs), /disabled=""[^>]*>确认并执行本次范围/);
  await jobs.run('run'); assert.deepEqual(calls[0], ['applications/run', { id: 'run', expectedRevision: 1, confirmed: true }]);
});

test('withdrawing a mark sends an empty choice with the latest revision', async () => {
  const { jobs, calls } = harness(endpoint => endpoint === 'fit/list' ? { assessments: [], decisions: [{ jobId: 'a', choice: 'saved', note: '记', revision: 2 }] } : {});
  await jobs.mark('a', 'saved'); await jobs.mark('a', '');
  assert.deepEqual(calls.filter(([endpoint]) => endpoint === 'fit/decide').map(([, value]) => value), [
    { jobId: 'a', expectedRevision: 0, choice: 'saved', note: '' }, { jobId: 'a', expectedRevision: 2, choice: null, note: '记' }]);
});

test('page text from BOSS is escaped', () => {
  const { jobs } = harness(); jobs.application.jobs[0].title = '<img src=x onerror=alert(1)>';
  assert.doesNotMatch(page(jobs), /<img/);
});

test('a failed batch is reported even when the shown position has no greeting to edit', () => {
  const { jobs } = harness(); jobs.opening.error = '合成失败原因';
  assert.equal(page(jobs).split('合成失败原因').length, 2);
  jobs.opening.drafts = [draft({ state: 'sent' })]; assert.equal(page(jobs).split('合成失败原因').length, 2);
});
