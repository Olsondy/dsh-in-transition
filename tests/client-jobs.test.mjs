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

function harness(reply = () => ({}), extra = {}) {
  const calls = [];
  const jobs = createJobsController({
    callHost: async (endpoint, payload) => { calls.push([endpoint, structuredClone(payload)]); return reply(endpoint, payload); },
    render() {}, isDisposed: () => false, latestAccounts: () => [], showToast() {},
    plansState: { rules: { maxBatch: 10 } }, resumesState: { records: [], loaded: true }, loadConversations() {}, async loadToday() {}, ...extra,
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

test('changing local filters drops hidden selection without a Host call', () => {
  const { jobs, calls } = harness(), s = jobs.application;
  s.selected = ['a', 'b'];
  jobs.setFilter('education', '本科'); assert.equal(jobs.sync().jobs.length, 1);
  assert.deepEqual(s.selected, ['a']);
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

test('importing a resume reports its result beside the button that started it', () => {
  const { jobs } = harness(); jobs.fit.assessments = [{ jobId: 'a', state: 'ready', result: { direction: 'primary', summary: '', reason: '', matches: [], gaps: [], cautions: [] }, outsourcing: { level: 'none', clues: [] }, basis: {} }];
  jobs.resumes.message = '已导入并读出正文'; assert.match(page(jobs), /导入本地简历<\/button>.*已导入并读出正文/s);
  jobs.resumes.error = '附件导入未确认'; assert.match(page(jobs), /role="alert">附件导入未确认/);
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

const pair = () => [draft({ id: 'da', jobId: 'a', text: '甲的全文' }), draft({ id: 'db', jobId: 'b', text: '乙的全文' })];
const sends = calls => calls.filter(([endpoint]) => endpoint === 'openings/send').map(([, value]) => value);
/** A Host that keeps drafts, so each reload shows what the previous send left behind. */
function sendingHarness(respond, drafts = pair()) {
  const h = harness((endpoint, payload) => {
    if (endpoint === 'openings/send') { const item = drafts.find(row => row.id === payload.id); Object.assign(item, respond(payload), { revision: item.revision + 1 }); return item; }
    if (endpoint === 'openings/list') return { drafts: structuredClone(drafts) };
    if (endpoint === 'applications/list') return { jobs: h.jobs.application.jobs };
    return endpoint === 'fit/list' ? { assessments: [], decisions: [] } : {};
  });
  h.jobs.opening.drafts = structuredClone(drafts); h.jobs.application.selected = ['a', 'b'];
  return h;
}

test('one confirmation sends every reviewed text in list order, once each', async () => {
  const { jobs, calls } = sendingHarness(() => ({ state: 'sent' }));
  await jobs.sendBatch(); assert.deepEqual(sends(calls), [], 'nothing leaves before the review is open');
  jobs.askBatch(); const html = page(jobs);
  assert.match(html, /甲的全文.*乙的全文.*发出后无法撤回.*确认发送 2 条/s);
  jobs.editOpening('db', ' 乙的改稿 ');
  await Promise.all([jobs.sendBatch(), jobs.sendBatch()]);
  assert.deepEqual(sends(calls), [{ id: 'da', expectedRevision: 3, text: '甲的全文', confirmed: true }, { id: 'db', expectedRevision: 3, text: '乙的改稿', confirmed: true }]);
  assert.match(page(jobs), /已发送 2 条招呼语。/); assert.deepEqual(jobs.application.selected, []); assert.equal(jobs.isWorking(), false);
});

test('a batch stops at the first greeting without a receipt and leaves the rest unsent', async () => {
  for (const respond of [() => ({ state: 'unknown', reason: '未见回执' }), () => ({ state: 'prepared', reason: '岗位已关闭。' }), () => { throw Error('浏览器正忙'); }]) {
    const { jobs, calls } = sendingHarness(respond);
    jobs.askBatch(); await jobs.sendBatch();
    assert.equal(sends(calls).length, 1); assert.match(jobs.opening.outcome.text, /已发送 0 条招呼语后停止。合成公司 · Synthetic a：(未见回执|岗位已关闭。|浏览器正忙) 其余 1 条未发送。/);
    assert.equal(jobs.opening.outcome.jobId, 'a'); assert.equal(jobs.isWorking(), false);
  }
});

test('stopping a batch finishes the greeting in flight and sends no other', async () => {
  const { jobs, calls } = sendingHarness(() => { jobs.stopBatch(); jobs.operate('collect'); assert.match(page(jobs), /发完当前这条后停止/); return { state: 'sent' }; });
  jobs.askBatch(); await jobs.sendBatch();
  assert.ok(!calls.some(([endpoint]) => endpoint === 'applications/collect'), 'reading positions must not take the browser from the queue');
  assert.equal(sends(calls).length, 1); assert.equal(jobs.opening.outcome.text, '已发送 1 条招呼语。 其余 1 条未发送。'); assert.deepEqual(jobs.application.selected, ['b']);
});

test('a batch offers only finished greetings of selected positions, within the limit, and checks every text first', async () => {
  const { jobs, calls } = sendingHarness(() => ({ state: 'sent' })), ids = () => jobs.sync().sendable.map(row => row.draft.id);
  assert.deepEqual(ids(), ['da', 'db']);
  jobs.plans.rules.maxBatch = 1; assert.deepEqual(ids(), ['da']); jobs.plans.rules.maxBatch = 10;
  for (const state of ['sent', 'unknown', 'decision', 'generating', 'failed']) { jobs.opening.drafts[0].state = state; assert.deepEqual(ids(), ['db'], state); }
  jobs.opening.drafts[0].state = 'prepared';
  jobs.askBatch(); jobs.editOpening('db', ' '); await jobs.sendBatch();
  assert.deepEqual(sends(calls), []); assert.match(page(jobs), /role="alert">合成公司 · Synthetic b：招呼语需为 1 至 500 字。/);
  jobs.toggleTarget('b', false); assert.deepEqual(ids(), ['da']);
  jobs.toggleTarget('a', false); assert.doesNotMatch(page(jobs), /确认发送/);
});

test('one read covers every checked platform, keeps what arrived and marks where a position is from', async () => {
  const intent = { key: '0', role: '合成职位', city: '合成城市', salary: '面议' };
  const account = (platform, ready = true) => ({ id: platform + '-account', platform, accountObservationId: null, identityConfirmedAt: ready ? '2026-01-01' : null, selectedIntent: '0', prerequisite: { ready }, observation: { intents: [intent] } });
  const found = platform => position(platform, { environment: 'live', accountRecordId: platform + '-account', ...(platform === 'boss' ? {} : { platform, url: 'https://www.zhaopin.com/jobdetail/x.htm' }), querySources: [{ query: { accountRecordId: platform + '-account', accountObservationId: null, intent } }] });
  let accounts = [account('boss'), account('zhaopin')], broken = false;
  const { jobs, calls } = harness((endpoint, payload) => {
    if (endpoint === 'applications/collect' && broken && payload.accountRecordId === 'boss-account') throw Error('页面未加载');
    return endpoint === 'applications/list' ? { jobs: [found('boss'), found('zhaopin')] } : endpoint === 'openings/list' ? { drafts: ['boss', 'zhaopin'].map(jobId => draft({ id: 'draft-' + jobId, jobId })) } : endpoint === 'fit/list' ? { assessments: [], decisions: [] } : {};
  }, { latestAccounts: () => accounts });
  const read = () => calls.splice(0).filter(([endpoint]) => endpoint === 'applications/collect').map(([, payload]) => payload.accountRecordId);
  Object.assign(jobs.application, { environment: 'live', jobs: [] });
  assert.match(page(jobs), />读取岗位</); await jobs.operate('collect'); assert.deepEqual(read(), ['boss-account', 'zhaopin-account']); assert.equal(jobs.application.error, '');
  assert.match(page(jobs), /智联 · 合成公司/); assert.match(page(jobs), /BOSS · 合成公司/);

  broken = true; await jobs.operate('collect'); assert.deepEqual(read(), ['boss-account', 'zhaopin-account']);
  assert.equal(jobs.application.error, 'BOSS：页面未加载'); assert.equal(jobs.application.jobs.length, 2);

  // The filter narrows the list and the next read alike.
  jobs.setFilter('platform', 'zhaopin'); assert.match(page(jobs), />读取智联岗位</); await jobs.operate('collect'); assert.deepEqual(read(), ['zhaopin-account']);
  assert.deepEqual(jobs.sync().jobs.map(job => job.id), ['zhaopin']);
  const detail = page(jobs); assert.match(detail, /复制并前往智联/); assert.doesNotMatch(detail, />发送…</);
  jobs.resetFilters(); jobs.toggleTarget('boss', true); jobs.toggleTarget('zhaopin', true); assert.deepEqual(jobs.sync().sendable.map(item => item.job.id), ['boss']);

  // An account that still needs checking is left out as long as another one is ready.
  accounts = [account('boss'), account('zhaopin', false)]; assert.match(page(jobs), /智联 身份待本人核对/); broken = false; await jobs.operate('collect'); assert.deepEqual(read(), ['boss-account']);
});
