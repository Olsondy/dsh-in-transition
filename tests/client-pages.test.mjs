import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createInboxController } from '../src/client/inbox/controller.js';
import { createInterviewsController, isDirty, isOutdated } from '../src/client/interviews/controller.js';
import { createPlansController, daysLabel } from '../src/client/plans/controller.js';
import { scheduleDue } from '../src/plan-schedule.js';
import { createMaterialsController } from '../src/client/settings/materials.js';
import { createAccountsController } from '../src/client/settings/accounts.js';
import { createTodayController } from '../src/client/today/controller.js';
import { mountWorkbench } from '../src/client/workbench.js';

function harness(create, reply = () => ({}), extra = {}) {
  const calls = [];
  const page = create({ render() {}, latestBoss: () => null, async loadToday() {}, async loadMaterials() {}, async loadResumes() {}, ...extra,
    callHost: async (endpoint, payload) => { calls.push([endpoint, structuredClone(payload)]); return reply(endpoint, payload); } });
  return { page, calls, sent: name => calls.filter(([endpoint]) => endpoint === name).map(([, payload]) => payload) };
}
async function component(path, name) {
  const result = await build({ entryPoints: [path], bundle: true, write: false, format: 'cjs', jsx: 'automatic', external: ['react', 'react-dom', 'react/jsx-runtime'] });
  // Static markup runs no effects; React only warns about layout effects there.
  const module = { exports: {} }, load = createRequire(import.meta.url), requireClient = id => id === 'react' ? { ...load(id), useLayoutEffect() {} } : load(id);
  new Function('module', 'exports', 'require', result.outputFiles[0].text)(module, module.exports, requireClient);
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
  await page.load(); page.editDraft('draft-a', '还没发的字'); await page.load(); const render = await component('src/client/inbox/InboxPage.jsx', 'InboxPage');
  page.select('a'); const ready = render({ inbox: page }); assert.match(ready, /还没发的字/); assert.match(ready, />发送给合成联系人</); assert.match(ready, /告诉助手怎么改/);
  page.select('b'); const unknown = render({ inbox: page }); assert.match(unknown, /去 BOSS 核对/); assert.doesNotMatch(unknown, />发送给|告诉助手怎么改|>不回复<\/button>/);
});

test('opening a waiting conversation drafts it once; others wait and only the last one asked for is kept', async () => {
  const release = [], states = {};
  const { page, sent } = harness(createInboxController, (endpoint, payload) => endpoint === 'conversations/list' ? { records: ['a', 'b', 'c', 'd'].map(id => record(id)), drafts: Object.keys(states).map(id => draft(id, states[id])) }
    : endpoint === 'conversations/generate' ? new Promise(resolve => release.push(() => { states[payload.conversationId] = 'prepared'; resolve({ state: 'finished', rows: [] }); })) : {}, { latestBoss: () => ({ id: 'boss', prerequisite: { ready: true } }) });
  await page.load(); const first = page.select('a'); page.select('b'); page.select('c'); assert.equal(page.statusOf(page.current()), 'generating');
  while (!release.length) await new Promise(setImmediate); release.shift()(); await first; while (!release.length) await new Promise(setImmediate); release.shift()();
  while (page.state.drafting) await new Promise(setImmediate);
  assert.deepEqual(sent('conversations/generate').map(item => [item.conversationId, item.auto]), [['a', true], ['c', true]]);
  page.select('a'); assert.equal(sent('conversations/generate').length, 2);
});

test('words to the assistant go only to the assistant, with the wording on screen, and come back if they were not used', async () => {
  let fails = false;
  const { page, sent, calls } = harness(createInboxController, endpoint => endpoint === 'conversations/list' ? { records: [record('a')], drafts: [draft('a', 'prepared')] } : fails ? { state: 'finished', rows: [{ state: 'failed', reason: '起草超时' }] } : { state: 'finished', rows: [] }, { latestBoss: () => ({ id: 'boss', prerequisite: { ready: true } }) });
  await page.load(); page.select('a'); page.editDraft('draft-a', '我改过的'); page.editSay('a', '周三下午可以'); await page.say('a', '周三下午可以');
  const [{ conversationId, text, draftText }] = sent('conversations/say'); assert.deepEqual([conversationId, text, draftText], ['a', '周三下午可以', '我改过的']); assert.equal(page.sayOf('a'), '');
  fails = true; await page.say('a', '再短一点'); assert.equal(page.sayOf('a'), '再短一点'); assert.equal(page.state.error, '起草超时'); assert.ok(calls.every(([endpoint]) => endpoint !== 'conversations/send'));
});

test('a run is followed above the draft while it writes, then folds into one line that opens on request', async () => {
  let release, prepared = false;
  const steps = [{ kind: 'read', ms: 2000, done: true, text: '' }, { kind: 'plan', ms: 1000, done: true, text: '先回答经历' }, { kind: 'think', ms: 65000, done: false, text: '对方在问**经历**' }];
  const { page, sent } = harness(createInboxController, endpoint => ({
    'conversations/list': () => ({ records: [record('a', prepared ? { trace: { draftId: 'draft-a', ms: 14200, at: '2026-12-26T01:32:00.000Z' } } : {})], drafts: prepared ? [draft('a', 'prepared')] : [] }),
    'conversations/generate': () => new Promise(resolve => { release = () => { prepared = true; resolve({ state: 'finished', rows: [] }); }; }),
    'conversations/progress': () => ({ run: { conversationId: 'a', ms: 67000, steps } }),
    'conversations/trace': () => ({ trace: { conversationId: 'a', draftId: 'draft-a', steps: steps.map(step => ({ ...step, done: true })) } }),
  })[endpoint]?.() ?? {}, { latestBoss: () => ({ id: 'boss', prerequisite: { ready: true } }) });
  const render = await component('src/client/inbox/InboxPage.jsx', 'InboxPage');
  await page.load(); const run = page.select('a'); while (!release || !page.state.live) await new Promise(setImmediate);
  const running = render({ inbox: page }); assert.match(running, /读取对话<\/span><span class="num">2 秒/); assert.match(running, /正在思考<\/span><span class="num">1 分 5 秒/); assert.match(running, /对方在问经历/); assert.match(running, /skeleton/);
  release(); await run; const done = render({ inbox: page }); assert.match(done, /思考过程/); assert.match(done, /用时 14 秒/); assert.doesNotMatch(done, /先回答经历|对方在问经历|skeleton/);
  await page.toggleTrace('a'); assert.match(render({ inbox: page }), /对方在问经历/); await page.toggleTrace('a'); assert.doesNotMatch(render({ inbox: page }), /对方在问经历/); assert.equal(sent('conversations/trace').length, 1);
});

test('the draft is a card between what the owner told the assistant and what the assistant asks', async () => {
  const ask = (question, quote, blocking = false) => ({ question, quote, blocking }), at = minute => `2026-12-26T01:0${minute}:00.000Z`, basis = asks => ({ messages: [message('incoming', '你好，会合成工具甲吗')], asks });
  const talk = [{ id: 't1', role: 'assistant', kind: 'asked', text: '做过车载吗？', at: at(2) }, { id: 't2', role: 'owner', kind: 'said', text: '换个说法', at: at(3) }].map(turn => ({ ...turn, contextDigest: 'c' }));
  const drafts = [draft('a', 'prepared', { id: 'v2', text: '第二稿', at: at(4), basis: basis([ask('用过工具甲吗？', '合成工具甲'), ask('哪天方便？', '', true)]) }), draft('a', 'prepared', { id: 'v1', text: '第一稿', at: at(1), basis: basis([ask('会不会工具甲？', '合成工具甲'), ask('做过车载吗？', '车载优先'), ask('有证书吗？', '持证优先'), ask('几点方便？', '', true)]) })];
  const { page, sent } = harness(createInboxController, endpoint => endpoint === 'conversations/list' ? { records: [record('a', { talk })], drafts, declined: { live: ['有证书吗？'], controlled: [] } } : { id: 'x', state: 'finished', rows: [] }, { latestBoss: () => ({ id: 'boss', prerequisite: { ready: true } }) });
  const render = await component('src/client/inbox/InboxPage.jsx', 'InboxPage'); await page.load(); page.select('a'); let html = render({ inbox: page });
  const order = ['第 1 版草稿', '换个说法</p>', '第二稿', '发送给合成联系人', '对方在问，需要你回答', '哪天方便？', '>回答<', '你做过这些吗？我可以帮你写进回复', '用过工具甲吗？', '对方提到「合成工具甲」', '>没做过<', '>做过，补充<', '做过车载吗？', '岗位要求提到「车载优先」'].map(text => html.indexOf(text));
  assert.ok(order.every((index, position) => index > (order[position - 1] ?? -1)), order.join()); assert.doesNotMatch(html, /第一稿|有证书吗|会不会工具甲|几点方便|第 2 版/);
  page.toggleVersion('v1'); assert.match(render({ inbox: page }), /第一稿/); await page.restore('a', 'v1'); assert.deepEqual(sent('conversations/restore'), [{ id: 'v2', expectedRevision: 7, from: 'v1', text: '第二稿' }]);
  page.answer('a', '做过车载吗？'); html = render({ inbox: page }); assert.match(html, /写下你的回答/); assert.doesNotMatch(html, /车载优先/);
  await page.say('a', '做过一年', '做过车载吗？'); assert.deepEqual([sent('conversations/say')[0].text, sent('conversations/say')[0].question, page.answerOf('a')], ['做过一年', '做过车载吗？', '']);
  await page.decline('a', '用过工具甲吗？'); assert.deepEqual(sent('conversations/decline'), [{ conversationId: 'a', question: '用过工具甲吗？', declined: true }]);
});

test('the composer names the model in use and keeps an effort only where the new model has it', async () => {
  const efforts = ids => ids.map(id => ({ id, name: id })), groups = [{ id: 'p', name: 'P', models: [{ id: 'one', name: 'One', efforts: efforts(['low', 'high']), defaultEffort: 'high' }, { id: 'two', name: 'Two', efforts: efforts(['high']), defaultEffort: 'high' }, { id: 'plain', name: 'Plain', efforts: [], defaultEffort: null }] }];
  const { page, sent } = harness(createInboxController, endpoint => endpoint === 'conversations/models' ? { groups } : { records: [], drafts: [], model: { chosen: {}, inherited: { provider: 'p', model: 'one', reasoningEffort: 'low' } } });
  await page.load(); await page.loadModels();
  let menu = page.modelMenu(); assert.deepEqual([menu.name, menu.effortName, menu.value, menu.effort], ['One', '低', '', '']); assert.equal(menu.options[0][1], '跟随工作台设置（One）');
  await page.chooseEffort('high'); await page.chooseModel(menu.options[2][0]); menu = page.modelMenu(); assert.deepEqual([menu.name, menu.effort], ['Two', 'high']);
  await page.chooseEffort('low'); await page.chooseModel(menu.options[3][0]); menu = page.modelMenu(); assert.deepEqual([menu.name, menu.effort, menu.efforts], ['Plain', '', []]);
  await page.chooseModel(''); assert.deepEqual(sent('conversations/chooseModel').at(-1), {});
});

test('a sentence without a source blocks sending until it is kept, removed or edited away', async () => {
  const flagged = draft('a', 'decision', { text: '还在看机会。我已离职。', claims: ['我已离职。'] });
  const { page, sent } = harness(createInboxController, endpoint => endpoint === 'conversations/list' ? { records: [record('a')], drafts: [flagged] } : { id: 'draft-a', state: 'success' }, { latestBoss: () => ({ id: 'boss', prerequisite: { ready: true } }) });
  await page.load(); page.select('a'); const html = (await component('src/client/inbox/InboxPage.jsx', 'InboxPage'))({ inbox: page });
  assert.match(html, /等你回答/); assert.match(html, /「我已离职。」资料里没有写/); await page.send('a'); assert.deepEqual(sent('conversations/send'), []);
  await page.resolve('a', '我已离职。', false); assert.deepEqual(sent('conversations/resolve'), [{ id: 'draft-a', expectedRevision: 7, sentence: '我已离职。', keep: false, text: flagged.text }]);
  page.editDraft('draft-a', '还在看机会。'); await page.send('a'); assert.equal(sent('conversations/send')[0].text, '还在看机会。');
});

test('an unknown result cannot be put off from Today', async () => {
  const items = [{ key: 'k:1', basis: '1', kind: 'unknown', title: '<b>结果未知</b>', description: '说明', source: '来源', tab: 'inbox', deferred: false }];
  const { page } = harness(createTodayController, () => items); await page.load();
  const html = (await component('src/client/today/TodayPage.jsx', 'TodayPage'))({ today: page, accounts: { boss: { loaded: true, records: [{}] } }, inbox: { state: {} }, planHold: () => null });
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

test('the owner list is written directly and an entry is removed only after a second click', async () => {
  const kept = { id: 'k', version: 3, value: '做过缓存项目', label: '关于我', scope: { context: '*' } };
  const { page, sent } = harness(createMaterialsController, endpoint => endpoint === 'materials/list' ? { materials: [], facts: [], reusable: [kept] } : {});
  const render = await component('src/client/settings/Materials.jsx', 'Materials'); await page.load();
  page.editAbout(); await page.saveAbout(); assert.deepEqual(sent('materials/fact'), []);
  page.writeAbout(' 做过无障碍适配 '); await page.saveAbout(); assert.deepEqual(sent('materials/fact').map(item => [item.expectedVersion, item.value]), [[0, '做过无障碍适配']]); assert.equal(page.state.about, null);
  await page.remove(kept); assert.deepEqual(sent('materials/withdraw'), []);
  page.askRemove(kept); assert.match(render({ materials: page }), /无法恢复[\s\S]*确认移除/);
  await page.remove(kept); assert.deepEqual(sent('materials/withdraw'), [{ id: 'k', expectedVersion: 3 }]);
});

test('the owner can read the online resume again and sees when it was last read', async () => {
  let account = { id: 'boss', revision: 1, observedAt: '2026-01-01', observation: { login: 'observed', displayName: '合成', intentState: 'read', intents: [], attachmentState: 'missing', attachments: [] } }, broken = false;
  const { page, sent } = harness(createAccountsController, endpoint => { if (endpoint === 'boss/list') return [account]; if (endpoint === 'zhaopin/list') return []; if (broken) throw new Error('没有完整读出'); return { observedAt: endpoint === 'online/latest' ? null : '2026-01-02T00:00:00.000Z' }; });
  const render = await component('src/client/settings/Accounts.jsx', 'Accounts');
  await page.load(); assert.match(render({ accounts: page }), /尚未读取[\s\S]*>读取在线简历</);
  await Promise.all([page.readResume(), page.readResume()]); assert.deepEqual(sent('online/inspect'), [{ accountRecordId: 'boss' }]); assert.match(render({ accounts: page }), />重新读取在线简历</);
  broken = true; await page.readResume(); assert.equal(page.boss.resumeAt, '2026-01-02T00:00:00.000Z'); assert.match(render({ accounts: page }), /没有完整读出/);
  broken = false; account = { ...account, observation: { login: 'signed-out' } }; await page.load(); assert.equal(page.boss.resumeAt, null); assert.doesNotMatch(render({ accounts: page }), /取在线简历</);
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

test('the inbox shows new text, answers sent on BOSS and withdrawn positions as what they are', async () => {
  const thread = { messages: [message('incoming', '旧消息')] };
  const { page } = harness(createInboxController, () => ({ records: [record('new', { thread, messageAt: 'x', preview: '最新的话', previewChanged: true }), record('mine', { thread: null, messageAt: 'x', preview: '我先发的', previewOutgoing: true }), record('gone', { messageAt: 'x', jobWithdrawn: 'c' })], drafts: [draft('gone', 'decision', { text: '', contextDigest: 'older' })] }));
  await page.load(); assert.equal(page.pendingCount(), 2);
  assert.deepEqual(page.state.records.map(page.statusOf), ['pending', 'waiting', 'stale']);
  const render = await component('src/client/inbox/InboxPage.jsx', 'InboxPage'); page.setFilter('all'); page.state.selected = 'new';
  const html = render({ inbox: page, goTab() {} }); assert.match(html, /新消息/); assert.equal(html.match(/最新的话/g).length, 2); assert.match(html, /我先发的/); assert.match(html, /等待对方/);
});

test('a chat saved before senders were known is not waiting for a reply until it is opened', async () => {
  const { page, sent } = harness(createInboxController, () => ({ records: [record('old', { thread: null, preview: '您好，想聊聊这个岗位' }), record('listed', { thread: null, messageAt: 'x', preview: '在吗', previewOutgoing: false })], drafts: [] }), { latestBoss: () => ({ id: 'boss' }) });
  await page.load(); assert.deepEqual(page.state.records.map(page.statusOf), ['unread', 'pending']); assert.deepEqual([page.pendingCount(), page.draftable()], [1, 1]);
  page.setFilter('all'); page.state.selected = 'old'; const html = (await component('src/client/inbox/InboxPage.jsx', 'InboxPage'))({ inbox: page, goTab() {} }); assert.match(html, /未读取/); assert.doesNotMatch(html, /系统/);
  await page.select('old'); assert.deepEqual(sent('conversations/generate').map(item => [item.conversationId, item.auto]), [['old', true]]);
});

test('a withdrawn position offers a reply, and an empty decision from before is drafted again', async () => {
  const { page } = harness(createInboxController, () => ({ records: [record('gone', { jobWithdrawn: 'c' }), record('old')], drafts: [draft('old', 'decision', { text: '', required: ['到岗'] })] }));
  await page.load(); assert.deepEqual(page.state.records.map(page.statusOf), ['withdrawn', 'pending']);
  page.select('gone'); assert.match((await component('src/client/inbox/InboxPage.jsx', 'InboxPage'))({ inbox: page }), /仍要回复/);
});

test('one hidden switch moves every page between the real account and test data', async t => {
  const item = (key, extra) => ({ key, basis: '1', kind: 'decision', title: key, description: '', source: '', tab: 'inbox', anchor: key, deferred: false, ...extra });
  const replies = {
    'conversations/list': { records: [record('real'), record('test', { environment: 'controlled' })], drafts: [] },
    'today/list': [item('real', { environment: 'live' }), item('test', { environment: 'controlled' }), item('shared')],
    'applications/list': { jobs: [] }, 'tasks/list': [], 'plans/list': { rules: { exclusions: [], replyRules: [], greetings: [] }, plans: [] }, 'feedback/list': { records: [] }, 'materials/list': { materials: [], facts: [], reusable: [] }, 'resumes/list': { records: [] },
  };
  const calls = [], root = { querySelector: () => null }, call = async (_api, endpoint) => { calls.push(endpoint); const value = replies[endpoint.replace('jobWorkbench/', '')]; return value ? { ok: true, value } : { ok: false, error: { message: '无', code: 'none' } }; };
  const workbench = mountWorkbench(root, { connection: { rpc: { call } }, on: () => () => {} }, () => {}); t.after(() => workbench.dispose());
  for (let round = 0; round < 20; round++) await new Promise(setImmediate);
  const { today, jobs, inbox, plans } = workbench, plansPage = await component('src/client/plans/PlansPage.jsx', 'PlansPage'), shell = await component('src/client/Shell.jsx', 'Shell');
  const shown = () => [jobs.application.environment, inbox.visible().map(row => row.id).join(), today.pending().map(row => row.key).join(), /前台任务/.test(plansPage(workbench)), /测试环境/.test(shell(workbench))];
  const real = ['live', 'real', 'real,shared', false, false]; assert.deepEqual(shown(), real);
  inbox.state.busy = true; workbench.setTesting(true); assert.deepEqual(shown(), real); assert.match(workbench.view.toast.text, /完成后再切换/); inbox.state.busy = false;
  workbench.setTesting(true); assert.deepEqual(shown(), ['controlled', 'test', 'test,shared', true, true]);
  workbench.goTab('inbox'); workbench.goTab('jobs'); assert.equal(inbox.state.environment, 'controlled'); assert.ok(!calls.includes('jobWorkbench/conversations/collect'));
  workbench.setTesting(false); assert.deepEqual(shown(), real); assert.ok(plans.state.loaded);
});

const schedule = { enabled: false, days: [1, 2, 3, 4, 5], from: '09:00', to: '19:00', everyMinutes: 30 };
const plan = extra => ({ id: 'p', name: '看回复', revision: 2, platformReferences: [{ platform: 'BOSS 直聘' }], materialReferences: [], schedule, prerequisiteStatus: 'unknown', missingReferences: [], ...extra });

test('a plan is ready to start as opened, needs days and a valid window, and starts only when asked to', async () => {
  const { page, sent } = harness(createPlansController, (endpoint, payload) => endpoint === 'plans/list' ? { rules: { exclusions: [], replyRules: [] }, plans: [] } : endpoint === 'plans/save' ? { ...payload, revision: payload.expectedRevision + 1 } : {});
  await page.load(); page.openForm(); page.editSchedule({ days: [] }); await page.savePlan(); assert.match(page.state.planNotice.text, /一天/); page.editSchedule({ days: [1, 2, 3, 4, 5] });
  page.editSchedule({ from: '19:00', to: '09:00' }); await page.savePlan(); assert.match(page.state.planNotice.text, /晚于/); assert.deepEqual(sent('plans/save'), []);
  page.editSchedule({ from: '09:00', to: '19:00' }); await page.savePlan(); assert.deepEqual([sent('plans/save')[0].schedule, sent('plans/save')[0].platformReferences.map(item => item.platform)], [schedule, ['BOSS 直聘']]); assert.deepEqual(page.enabled(), []);
  const { id } = page.state.records[0]; await page.toggle(id); assert.deepEqual([sent('plans/save')[1].schedule.enabled, sent('plans/save')[1].expectedRevision], [true, 1]); assert.equal(page.enabled().length, 1);
  page.openForm(id); await page.savePlan(); assert.equal(sent('plans/save')[2].schedule.enabled, true);
  page.openForm(); await page.savePlan(true); assert.equal(sent('plans/save')[3].schedule.enabled, true); assert.ok(sent('plans/save')[3].name);
});

test('the plan form offers only what a timed run uses and keeps what it no longer shows', async () => {
  const saved = plan({ platformReferences: [{ platform: '智联招聘' }, { platform: 'boss', accountId: 'a' }], materialReferences: [{ id: 'r', version: '1' }], overrides: { actionScope: 'confirm', maxBatch: 50, maxFollowUps: 1, exclusions: ['外包'], replyRules: [] } });
  const { page, sent } = harness(createPlansController, (endpoint, payload) => endpoint === 'plans/list' ? { rules: { actionScope: 'confirm', maxBatch: 10, maxFollowUps: 2, exclusions: [], replyRules: [] }, plans: [saved] } : { ...payload, revision: 3 });
  await page.load(); page.openForm('p'); const view = await component('src/client/plans/PlansPage.jsx', 'PlansPage'), html = view({ view: {}, plans: page, inbox: { state: { planRuns: {} } }, planHold: () => null });
  assert.match(html, /保存并开启[\s\S]*只保存/); assert.doesNotMatch(html, /智联|新建计划|跟进上限|排除条件/); assert.equal(html.match(/aria-pressed="true"/g).length, 5);
  page.editForm({ replyRules: '先问薪资\n' }); await page.savePlan(); const [request] = sent('plans/save');
  assert.deepEqual([request.platformReferences, request.materialReferences, request.overrides], [[{ platform: 'boss', accountId: 'a' }], [{ id: 'r', version: '1' }], { actionScope: 'confirm', maxBatch: 20, maxFollowUps: 1, exclusions: ['外包'], replyRules: ['先问薪资'] }]);
});

test('a plan is due inside its window once per interval, and missed runs are not caught up', () => {
  const on = { ...schedule, enabled: true }, monday = (hour, minute = 0) => new Date(2026, 0, 5, hour, minute), last = (hour, minute = 0) => monday(hour, minute).toISOString();
  assert.deepEqual([[on, null, monday(9)], [schedule, null, monday(9)], [on, null, monday(8, 59)], [on, null, monday(19)], [on, null, new Date(2026, 0, 4, 12)], [on, last(9), monday(9, 29)], [on, last(9), monday(9, 30)], [on, last(9), monday(15)]].map(args => scheduleDue(...args)), [true, false, false, false, false, false, true, true]);
  assert.deepEqual([[1, 2, 3, 4, 5], [6, 7], [1, 3, 5], [7, 1, 2, 3, 4, 5, 6]].map(daysLabel), ['周一至周五', '周六、周日', '周一、周三、周五', '每天']);
});

test('a timed run leaves the page free, pauses when the owner is needed and says so on Today and the plan', async () => {
  let reply = { state: 'finished' };
  const { page, sent } = harness(createInboxController, endpoint => endpoint === 'conversations/runPlan' ? reply : { records: [], drafts: [], planRuns: { p: { at: '2026-01-05T04:00:00.000Z', drafted: 2, failed: 0, reason: '' } } }, { latestBoss: () => ({ id: 'boss', observation: { login: 'observed' } }), browserReady: () => true });
  const running = page.runPlan('p'); assert.deepEqual([page.state.busy, page.state.drafting, page.state.planning], [false, null, true]); await page.autoSync(60000); await running;
  assert.equal(sent('conversations/collect').length, 0); assert.deepEqual([sent('conversations/runPlan')[0].planId, sent('conversations/runPlan')[0].accountRecordId], ['p', 'boss']);
  reply = { state: 'failed', code: 'conversations/attention', reason: '登录已失效' }; await page.runPlan('p'); await page.runPlan('p'); assert.equal(page.state.paused, '登录已失效'); assert.equal(sent('conversations/runPlan').length, 2);
  const { page: plans } = harness(createPlansController, endpoint => endpoint === 'plans/list' ? { rules: { exclusions: [], replyRules: [] }, plans: [plan({ schedule: { ...schedule, enabled: true } })] } : {}); await plans.load();
  const plansPage = await component('src/client/plans/PlansPage.jsx', 'PlansPage'), view = hold => plansPage({ view: {}, plans, materials: { uploads: () => [] }, inbox: page, planHold: () => hold });
  assert.match(view(null), /已开启[\s\S]*周一至周五 09:00–19:00 · 每 30 分钟[\s\S]*写好 2 条草稿[\s\S]*>停用</); assert.match(view({ reason: '登录已失效' }), /暂停中：[\s\S]*登录已失效/);
  const { page: today } = harness(createTodayController, () => [{ key: 'm', basis: '1', kind: 'message', title: '新消息', description: '方便聊聊吗', source: 'BOSS · 合成公司', tab: 'inbox', conversationId: 'a', deferred: false }]); await today.load();
  const html = (await component('src/client/today/TodayPage.jsx', 'TodayPage'))({ today, accounts: { boss: { loaded: true, records: [{}] } }, inbox: page, planHold: () => ({ reason: '登录已失效', reread: true }) });
  assert.match(html, /计划已暂停读取回复：[\s\S]*重新读取/); assert.match(html, /方便聊聊吗[\s\S]*>不回复<[\s\S]*>去处理</); assert.doesNotMatch(html, />稍后</);
});

test('a draft written from the list cannot be sent until opening the chat has checked it', async () => {
  const listed = draft('a', 'prepared', { contextDigest: 'list', basis: { messages: [], asks: [], listedAt: 't' } }), row = record('a', { previewChanged: true, previewSince: 't', preview: '新问题', messageAt: 'x' });
  const { page, sent } = harness(createInboxController, endpoint => endpoint === 'conversations/list' ? { records: [row], drafts: [listed] } : { state: 'failed', reason: 'BOSS 没有加载完成', rows: [] }, { latestBoss: () => ({ id: 'boss', prerequisite: { ready: true } }) });
  await page.load(); assert.equal(page.statusOf(row), 'prepared'); assert.equal(page.draftable(), 0); await page.send('a'); assert.deepEqual(sent('conversations/send'), []);
  await page.select('a'); assert.equal(sent('conversations/generate')[0].auto, true); assert.equal(page.state.error, 'BOSS 没有加载完成');
  const html = (await component('src/client/inbox/InboxPage.jsx', 'InboxPage'))({ inbox: page }); assert.match(html, /新问题/); assert.match(html, /原草稿/); assert.match(html, />核对完整对话</); assert.doesNotMatch(html, />发送给/);
});

test('a resume is sent only from its confirmation, which names recipient, position, attachment and effect', async () => {
  const files = [{ name: '甲.pdf', description: '1KB' }, { name: '乙.pdf', description: '2KB' }]; let check = { files, direct: false, jobUrl: 'https://www.zhipin.com/job_detail/a.html', before: 'none' }, deliveries = [];
  const talked = { thread: { positionTitle: '合成职位', messages: [message('outgoing', '你好'), message('incoming', '你好')] } }, only = { thread: { messages: [message('incoming', '你好')] } };
  const { page, sent } = harness(createInboxController, endpoint => ({ 'conversations/list': () => ({ records: [record('a', talked), record('b', only)], drafts: [draft('a', 'prepared'), draft('b', 'prepared')], deliveries }), 'conversations/checkResume': () => check, 'conversations/sendResume': () => ({ id: 's', state: 'requested' }) })[endpoint]?.() ?? {}, { latestBoss: () => ({ id: 'boss', prerequisite: { ready: true } }) });
  const render = await component('src/client/inbox/InboxPage.jsx', 'InboxPage'), html = () => render({ inbox: page }); await page.load();
  page.select('b'); assert.match(html(), /disabled=""[^>]*>发简历</); assert.match(html(), /双方都回复过之后才能发简历/); await page.askResume('b'); assert.deepEqual(sent('conversations/checkResume'), []);
  page.select('a'); await page.askResume('a'); for (const text of ['发简历给合成联系人', '合成公司', '合成职位', '甲.pdf', '乙.pdf', '要等对方同意才会收到', '简历可能立即发出，无法撤回']) assert.ok(html().includes(text), text);
  await page.sendResume(); assert.deepEqual(sent('conversations/sendResume'), []); page.closeResume(); assert.doesNotMatch(html(), /<dialog/); await page.sendResume(); assert.deepEqual(sent('conversations/sendResume'), []);
  await page.askResume('a'); page.chooseResume(files[1]); await Promise.all([page.sendResume(), page.sendResume()]); const [{ id, ...payload }, ...more] = sent('conversations/sendResume'); assert.ok(id); assert.deepEqual([more, payload], [[], { conversationId: 'a', file: files[1], direct: false, jobUrl: check.jobUrl, again: false, confirmed: true }]);
  check = { ...check, files: files.slice(0, 1), direct: true, before: 'delivered' }; await page.askResume('a'); assert.match(html(), /再次发送简历/); assert.match(html(), /已经发过简历.*对方正在索要，确认后简历立即发出/); page.closeResume();
  check = { ...check, files: [] }; await page.askResume('a'); assert.match(html(), /没有附件简历/); assert.match(html(), /zhipin\.com\/web\/geek\/resume/); page.closeResume();
  const request = message('system', '我想要一份您的附件简历，您是否同意'); Object.assign(page.state.records[0], { preview: request.text, thread: { ...talked.thread, messages: [...talked.thread.messages, request] }, resume: { available: true, asked: true, marks: [{ mid: '1', kind: 'delivered', file: '' }] } });
  const asking = html(); assert.match(asking, /对方索要简历/); assert.doesNotMatch(asking, /简历已发送/); assert.equal(asking.match(/>发简历</g).length, 1); assert.match(asking, /您是否同意<\/p><div[^>]*><button[^>]*>发简历/);
  deliveries = [{ id: 's', revision: 2, conversationId: 'a', at: '2026-01-01', state: 'unknown', file: files[0], receipt: '没有看到提示。' }]; await page.load(); const unknown = html(); assert.match(unknown, /简历结果待核对/); assert.match(unknown, /去 BOSS 核对/); assert.doesNotMatch(unknown, />(再)?发简历</);
});
