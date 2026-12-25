import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createInboxController } from '../src/client/inbox/controller.js';
import { createInterviewsController, isDirty, isOutdated } from '../src/client/interviews/controller.js';
import { createPlansController } from '../src/client/plans/controller.js';
import { createMaterialsController } from '../src/client/settings/materials.js';
import { createOnlineController } from '../src/client/settings/online.js';
import { createTodayController } from '../src/client/today/controller.js';

function harness(create, reply = () => ({}), extra = {}) {
  const calls = [];
  const page = create({ render() {}, latestBoss: () => null, async loadToday() {}, async loadMaterials() {}, async loadResumes() {}, ...extra,
    callHost: async (endpoint, payload) => { calls.push([endpoint, structuredClone(payload)]); return reply(endpoint, payload); } });
  return { page, calls, sent: name => calls.filter(([endpoint]) => endpoint === name).map(([, payload]) => payload) };
}
async function component(path, name) {
  const result = await build({ entryPoints: [path], bundle: true, write: false, format: 'cjs', jsx: 'automatic', external: ['react', 'react-dom', 'react/jsx-runtime'] });
  const module = { exports: {} };
  new Function('module', 'exports', 'require', result.outputFiles[0].text)(module, module.exports, createRequire(import.meta.url));
  return workbench => renderToStaticMarkup(createElement(module.exports[name], { workbench }));
}
const message = (direction, text) => ({ direction, text, time: '10:00' });
const record = (id, extra) => ({ id, environment: 'live', revision: 4, contextDigest: 'c', descriptor: { company: '合成公司', name: '合成联系人' }, thread: { messages: [message('incoming', '你好')] }, ...extra });
const draft = (conversationId, state, extra) => ({ id: 'draft-' + conversationId, conversationId, revision: 7, state, contextDigest: 'c', text: '原草稿', required: [], receipt: '回执', basis: { messages: [], asks: [] }, ...extra });

test('sending a reply carries the visible text once and needs a ready draft and account', async () => {
  let account = null;
  const drafts = [draft('a', 'prepared'), draft('b', 'unknown'), draft('c', 'prepared', { contextDigest: 'older' })];
  const { page, sent } = harness(createInboxController, endpoint => endpoint === 'conversations/list' ? { records: ['a', 'b', 'c'].map(id => record(id)), drafts } : { id: 'draft-a' }, { latestBoss: () => account });
  await page.load();
  await page.send('a'); assert.deepEqual(sent('conversations/send'), []);
  account = { id: 'boss', prerequisite: { ready: true } };
  await page.send('b'); await page.send('c'); assert.deepEqual(sent('conversations/send'), []);
  page.editDraft('draft-a', '  '); await page.send('a'); assert.deepEqual(sent('conversations/send'), []);
  page.editDraft('draft-a', '本人改过的全文');
  await Promise.all([page.send('a'), page.send('a')]);
  assert.deepEqual(sent('conversations/send'), [{ id: 'draft-a', expectedRevision: 7, text: '本人改过的全文', confirmed: true }]);
});

test('unsent reply text survives a reload and an unknown send only offers a read-only check', async () => {
  const { page } = harness(createInboxController, () => ({ records: [record('a'), record('b')], drafts: [draft('a', 'prepared'), draft('b', 'unknown')] }), { latestBoss: () => ({ prerequisite: { ready: true } }) });
  await page.load(); page.editDraft('draft-a', '还没发的字'); await page.load();
  const html = await (await component('src/client/inbox/InboxPage.jsx', 'InboxPage'))({ inbox: page });
  assert.match(html, /还没发的字/); assert.match(html, /核对结果/);
  assert.equal(html.match(/>发送<\/button>/g).length, 1); assert.equal(html.match(/>重写<\/button>/g).length, 1);
});

test('an owner decision is saved with its own words before a reply is drafted', async () => {
  const { page, calls } = harness(createInboxController, endpoint => endpoint === 'conversations/list' ? { records: [record('a')], drafts: [draft('a', 'decision', { required: ['期望薪资'] })] } : { id: 'draft-a', conversationId: 'a', state: 'finished' }, { latestBoss: () => ({ id: 'boss' }) });
  await page.load(); page.editNote('a', { answer: '面议' }); await page.decide('a');
  const operations = calls.filter(([endpoint]) => /decide|generate/.test(endpoint));
  assert.deepEqual(operations[0], ['conversations/decide', { id: 'draft-a', expectedRevision: 7, answer: '面议', retain: false, confirmed: true }]);
  assert.equal(operations[1][0], 'conversations/generate'); assert.equal(operations[1][1].conversationId, 'a');
});

test('an unknown result cannot be put off from Today', async () => {
  const items = [{ key: 'k:1', basis: '1', kind: 'unknown', title: '<b>结果未知</b>', description: '说明', source: '来源', tab: 'inbox', deferred: false }];
  const { page } = harness(createTodayController, () => items); await page.load();
  const html = (await component('src/client/today/TodayPage.jsx', 'TodayPage'))({ today: page, accounts: { boss: { loaded: true, records: [{}] } } });
  assert.match(html, /&lt;b&gt;结果未知/); assert.match(html, /待核对/); assert.match(html, /去处理/); assert.doesNotMatch(html, />稍后<\/button>/);
});

test('notes keep edits made during a save and refuse to overwrite a newer version', async () => {
  const saved = { id: 'n', company: '甲', role: '', round: '', raw: '原文', revision: 1 }; let release, records = [saved];
  const { page, sent } = harness(createInterviewsController, endpoint => endpoint === 'feedback/save' ? new Promise(resolve => { release = resolve; }) : endpoint === 'feedback/list' ? { scope: { name: 's' }, records } : []);
  await page.load(); assert.equal(page.current().id, 'n');
  page.edit('n', { raw: '第二版' }); const saving = page.save(); page.edit('n', { raw: '第二版，又补一句' });
  release({ ...saved, raw: '第二版', revision: 2 }); await saving;
  assert.equal(page.current().raw, '第二版，又补一句'); assert.ok(isDirty(page.current())); assert.equal(page.canReview(page.current()), false);
  records = [{ ...saved, raw: '另一页面', revision: 3 }]; await page.load();
  assert.equal(page.current().raw, '第二版，又补一句'); assert.ok(isOutdated(page.current()));
  await page.save(); assert.equal(sent('feedback/save').length, 1);
  page.revert('n'); assert.equal(page.current().raw, '另一页面'); assert.equal(isDirty(page.current()), false);
});

test('rule lists keep separators while typing and are parsed on save', async () => {
  const rules = { revision: 5, actionScope: 'confirm', maxBatch: 10, maxFollowUps: 2, exclusions: ['外包'], replyRules: [] };
  const { page, sent } = harness(createPlansController, (endpoint, payload) => endpoint === 'plans/list' ? { rules, plans: [] } : endpoint === 'rules/save' ? { ...payload.rules, revision: 6 } : { efforts: [] });
  await page.load(); page.editRules({ exclusions: '外包，' }); await page.load(); assert.equal(page.state.rulesDraft.exclusions, '外包，');
  page.editRules({ exclusions: '外包， 驻场', maxBatch: '8', replyRules: '一\n\n二' }); page.addGreeting(); await page.saveRules(); assert.deepEqual(sent('rules/save'), []);
  page.removeGreeting(page.state.rulesDraft.greetings[0].id); await page.saveRules();
  const [{ rules: value, expectedRevision }] = sent('rules/save');
  assert.equal(expectedRevision, 5); assert.deepEqual([value.exclusions, value.maxBatch, value.replyRules], [['外包', '驻场'], 8, ['一', '二']]);
});

test('a fact is confirmed only against saved text and with an explicit confirmation', async () => {
  const material = { id: 'm', version: 1, text: '正文', createdAt: '', source: { kind: 'manual', label: '' } };
  const { page, sent } = harness(createMaterialsController, endpoint => endpoint === 'materials/list' ? { materials: [material], facts: [], reusable: [] } : {});
  await page.load(); page.select('m', '1'); page.editFact({ label: '名称', value: '正文', context: '*' });
  await page.saveFact(); page.confirmFact(true); page.edit({ text: '改过' }); await page.saveFact();
  page.confirmFact(true); await page.saveFact(); assert.deepEqual(sent('materials/confirm'), []);
  page.edit({ text: '正文' }); page.confirmFact(true); await page.saveFact();
  const [payload] = sent('materials/confirm');
  assert.deepEqual([payload.material, payload.label, payload.scope, payload.confirmed], [{ id: 'm', version: 1 }, '名称', { purpose: 'reply', platform: 'all', context: '*' }, true]);
});

test('online sync runs only after approval, which any mapping edit withdraws', async () => {
  const preferences = Object.fromEntries(['live', 'controlled'].map(key => [key, { revision: 1, preferWorkbench: true, bossOverride: 'default', workbench: null, platform: null }]));
  const { page, sent } = harness(createOnlineController, endpoint => endpoint === 'online/list' ? { preferences, tasks: [{ id: 't', revision: 9, environment: 'controlled', state: 'prepared', operations: [] }] } : { id: 't' });
  await page.load(); page.setEnvironment('controlled'); page.state.mapping = { reviewed: true, content: { fields: {}, work: [], projects: [] } };
  await page.run('t'); page.confirm(true); page.editField('name', '甲'); assert.equal(page.state.mapping.reviewed, false);
  await page.run('t'); assert.deepEqual(sent('online/run'), []);
  page.confirm(true); await page.run('t'); assert.deepEqual(sent('online/run'), [{ id: 't', expectedRevision: 9, confirmed: true }]);
  assert.equal(page.state.confirmed, false);
});

test('an answered question waits for its rewrite instead of returning as an owner decision', async () => {
  const ask = { question: '合成问题', quote: '', blocking: true };
  const show = async answered => {
    const { page } = harness(createInboxController, () => ({ records: [record('a')], drafts: [draft('a', 'decision', { text: '', required: [ask.question], basis: { messages: [], asks: [{ ...ask, answered }] } })] }));
    await page.load(); return (await component('src/client/inbox/InboxPage.jsx', 'InboxPage'))({ inbox: page, goTab() {} });
  };
  const open = await show(false); assert.match(open, /需要你补充/); assert.doesNotMatch(open, /按此写回复/);
  const answered = await show(true); assert.match(answered, /重写/); assert.doesNotMatch(answered, /按此写回复|需要你补充/);
});

test('a quiet list read never blocks the page, pauses when the owner is needed and resumes after a manual read', async () => {
  let failure = null, account = null;
  const { page, sent } = harness(createInboxController, endpoint => { if (endpoint === 'conversations/collect' && failure) throw failure; return { records: [], drafts: [] }; }, { latestBoss: () => account, browserReady: () => true });
  await page.autoSync(60000); assert.equal(sent('conversations/collect').length, 0);
  account = { id: 'boss', observation: { login: 'observed' } };
  const running = page.autoSync(60000); assert.equal(page.state.busy, false); await running;
  assert.deepEqual(sent('conversations/collect'), [{ accountRecordId: 'boss', environment: 'live', maxAge: 60000 }]);
  failure = new Error('没有加载完成'); await page.autoSync(60000); assert.equal(page.state.paused, ''); assert.equal(page.state.error, '');
  failure = Object.assign(new Error('需要验证'), { code: 'conversations/attention' }); await page.autoSync(60000); await page.autoSync(60000);
  assert.equal(page.state.paused, '需要验证'); assert.equal(sent('conversations/collect').length, 3);
  failure = null; await page.refresh(); assert.equal(page.state.paused, ''); assert.deepEqual(sent('conversations/collect').at(-1), { accountRecordId: 'boss', environment: 'live' });
});

test('the inbox shows new text, answers sent on BOSS and withdrawn positions as what they are, and drops test data on leaving', async () => {
  const thread = { messages: [message('incoming', '旧消息')] };
  const { page } = harness(createInboxController, () => ({ records: [record('new', { thread, messageAt: 'x', preview: '最新的话', previewChanged: true }), record('mine', { thread: null, messageAt: 'x', preview: '我先发的', previewOutgoing: true }), record('gone', { messageAt: 'x', jobWithdrawn: 'c' })], drafts: [] }));
  await page.load(); assert.equal(page.pendingCount(), 1);
  assert.deepEqual(page.state.records.map(page.statusOf), ['pending', 'waiting', 'withdrawn']);
  const render = await component('src/client/inbox/InboxPage.jsx', 'InboxPage'); page.setFilter('all');
  const html = render({ inbox: page, goTab() {} }); assert.match(html, /新消息/); assert.match(html, /最新的话/); assert.doesNotMatch(html, /旧消息/); assert.match(html, /我先发的/); assert.match(html, /仍要回复/);
  page.setEnvironment('controlled'); assert.match(render({ inbox: page, goTab() {} }), /同步测试数据/); page.leave(); assert.equal(page.state.environment, 'live');
});
