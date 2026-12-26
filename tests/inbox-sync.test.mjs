import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { runtime } from './helpers/runtime.mjs';
import { isNotice, messageTime, rowChanged } from '../src/boss-chat-list.js';
import { acquireBrowser } from '../src/browser-coordinator.js';
import { openBossConversations } from '../src/boss-conversations.js';
import { openPersonalMaterials } from '../src/personal-materials.js';
import { conversationStatus, findDraft } from '../src/conversation-status.js';
import { shownMessages } from '../src/client/inbox/model.js';
import { openResumeStore } from '../src/resume-store.js';
import { projectPendingItems } from '../src/today-items.js';

const at = (...parts) => new Date(...parts).getTime();

test('a clock turning into a date is not a new message, while a later one is', () => {
  const seen = at(2026, 0, 2, 9, 0);
  assert.equal(messageTime('08:30', seen), at(2026, 0, 2, 8, 30)); assert.equal(messageTime('昨天', seen), at(2026, 0, 1));
  assert.equal(messageTime('12月31日', seen), at(2025, 11, 31)); assert.equal(messageTime('刚刚', seen), null);
  const saved = { rowPreview: '你好', previewTime: '17:37', messageAt: new Date(at(2026, 0, 1, 17, 37)).toISOString(), thread: null }, row = (time, preview = '你好') => ({ time, preview });
  assert.equal(rowChanged(saved, row('昨天'), seen), false); assert.equal(rowChanged(saved, row('01月01日'), at(2026, 0, 5)), false);
  assert.equal(rowChanged(saved, row('08:30'), seen), true); assert.equal(rowChanged(saved, row('昨天', '还在吗'), seen), true);
  assert.equal(rowChanged({ ...saved, thread: { messages: [{ text: '还在吗' }] } }, row('昨天', '还在吗'), seen), false);
});

async function fixture(t) {
  const state = await runtime(t), account = { id: randomUUID(), revision: 1, state: 'observed', session: { spaceId: 1, page: 'p1' }, identityConfirmedAt: new Date().toISOString(), selectedIntent: 'one', observation: { login: 'observed', displayName: '合成本人', intentState: 'read', intents: [{ key: 'one', role: '合成职位', city: '合成城市', salary: '面议' }] } };
  const chat = (index, text, time) => ({ descriptor: { name: '合成招聘者' + index, company: '合成公司' + index, title: 'HR', avatar: 'https://example.invalid/' + index + '.png' }, messages: [{ direction: 'incoming', text, time, failed: false }], time, jobUrl: 'https://www.zhipin.com/job_detail/s' + index + '.html' });
  const rows = [chat(0, '你好，方便聊聊吗', '10:00'), chat(1, '在考虑机会吗', '09:00')], base = () => ({ foreground: true, identity: '合成本人' }), bases = [], opened = [], details = [];
  const box = { rows, chat, base, bases, opened, details, plans: [], model: null, account, lists: 0, list: null, detail: async () => { throw Object.assign(Error('x'), { reason: 'job-withdrawn' }); } };
  const browser = {
    async conversations(_session, signal) { box.lists++; await box.list?.(signal); return { ...base(), rows: box.rows.map(row => ({ descriptor: row.descriptor, preview: row.messages.at(-1).text, time: row.time, outgoing: row.messages.at(-1).direction === 'outgoing' })) }; },
    async conversation(_session, target) { opened.push(target.name); const row = box.rows.find(item => item.descriptor.name === target.name); return { ...base(), selected: { descriptor: row.descriptor, positionTitle: '合成职位', messages: structuredClone(row.messages), ended: false }, jobUrl: row.jobUrl }; },
    detail: (...args) => { details.push(args[1].url); return box.detail(...args); },
  };
  const materials = state.keep(await openPersonalMaterials(state.facility, state.profile, state.keep(await openResumeStore(state.facility, state.profile, state.attachments))));
  const ctx = { get: name => name === 'agentDefaultModel' ? { currentSelection: () => ({ provider: 'p', model: 'm' }) } : undefined };
  const store = state.keep(await openBossConversations(state.facility, state.profile, { list: () => [account] }, materials, { list: () => ({ plans: box.plans, rules: { actionScope: 'confirm', maxBatch: 4, maxFollowUps: 1, exclusions: [], replyRules: [], greetings: [] } }) }, { list: () => ({ jobs: [] }) }, browser, { account: () => null }, ctx, async (_ctx, basis, _model, signal) => { bases.push(basis); await box.model?.(signal); return { text: '您好，请问这个岗位还在招吗？', questions: [], citations: [] }; }));
  const target = { accountRecordId: account.id, environment: 'live' }, of = index => store.list().records.find(item => item.descriptor.name === '合成招聘者' + index);
  return Object.assign(box, { store, target, of, sync: () => store.collect(target), batch: () => store.syncDrafts({ id: randomUUID(), ...target }), draft: id => store.generate({ id: randomUUID(), conversationId: id }) });
}

test('list reads keep a new message marked until it is opened, skipped or answered, newest first', async t => {
  const s = await fixture(t); await s.sync(); assert.deepEqual([0, 1].map(index => s.of(index).previewChanged), [false, false]);
  const revision = s.of(1).revision; s.rows.unshift(s.chat(2, '看了你的简历', '11:00')); await s.sync(); await s.sync();
  assert.deepEqual(s.store.list().records.map(item => item.descriptor.name), ['合成招聘者2', '合成招聘者0', '合成招聘者1']);
  assert.equal(s.of(2).previewChanged, true); assert.equal(s.of(1).revision, revision); assert.deepEqual(s.opened, []); assert.deepEqual(s.bases, []);
  await s.store.skip({ id: s.of(2).id, expectedRevision: s.of(2).revision, skipped: true }); await s.sync(); assert.equal(s.of(2).previewChanged, false);
  s.rows[0].messages.push({ direction: 'incoming', text: '还在吗', time: '12:00', failed: false }); s.rows[0].time = '12:00'; await s.sync(); assert.equal(s.of(2).previewChanged, true);
  s.rows[0].messages.push({ direction: 'outgoing', text: '在的', time: '12:01', failed: false }); s.rows[0].time = '12:01'; await s.sync();
  assert.equal(s.of(2).previewChanged, false); assert.equal(s.of(2).previewOutgoing, true);
});

test('a quiet read honours its maximum age and gives the browser to the owner at once', async t => {
  const s = await fixture(t); await s.sync(); await s.store.collect({ ...s.target, maxAge: 60000 }); assert.equal(s.lists, 1);
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 120000 });
  const busy = acquireBrowser(); await s.store.collect({ ...s.target, maxAge: 60000 }); assert.equal(s.lists, 1); busy();
  s.list = signal => new Promise((_, reject) => signal.addEventListener('abort', () => reject(Error('stopped'))));
  const quiet = s.store.collect({ ...s.target, maxAge: 60000 }); while (s.lists < 2) await new Promise(setImmediate);
  const release = acquireBrowser(); assert.equal((await quiet).records.length, 2); assert.throws(acquireBrowser, { code: 'boss/browser-busy' }); release();
  s.list = async () => { throw Object.assign(Error('x'), { reason: 'verification-required' }); };
  await assert.rejects(s.store.collect({ ...s.target, maxAge: 60000 }), { code: 'conversations/attention' });
});

test('a withdrawn position is left to the owner; an explicit reply or a later message is still drafted', async t => {
  const s = await fixture(t); assert.deepEqual((await s.batch()).rows.map(row => row.state), ['withdrawn', 'withdrawn']); assert.deepEqual(s.bases, []);
  const record = s.of(0); assert.equal(record.jobWithdrawn, record.contextDigest);
  const opened = s.opened.length; assert.deepEqual((await s.batch()).rows, []); assert.equal(s.opened.length, opened);
  assert.equal((await s.draft(record.id)).rows[0].state, 'prepared'); assert.equal(s.bases[0].jobWithdrawn, true); assert.equal(s.bases[0].currentDraft, '');
  s.rows[1].messages.push({ direction: 'incoming', text: '我们还有别的岗位', time: '12:00', failed: false }); s.rows[1].time = '12:00';
  assert.deepEqual((await s.batch()).rows.map(row => row.state), ['prepared']);
});

test('a position page that merely failed to load is not treated as withdrawn', async t => {
  const s = await fixture(t); s.detail = async () => { throw Error('timeout'); };
  assert.deepEqual((await s.batch()).rows.map(row => row.state), ['prepared', 'prepared']); assert.equal(s.of(0).jobWithdrawn, undefined);
  assert.equal(s.store.list().drafts[0].basis.jobUnread, true); assert.equal('jobWithdrawn' in s.bases[0], false);
});

/** Two known chats, one of them opened and answered before, on a Monday at noon with a plan that is switched on. */
async function planned(t, overrides) {
  t.mock.timers.enable({ apis: ['Date'], now: at(2026, 0, 5, 12, 0) });
  const s = await fixture(t), planId = randomUUID(), later = minutes => t.mock.timers.setTime(Date.now() + minutes * 60_000);
  s.detail = async (_session, { url }) => ({ ...s.base(), detail: { url, title: '合成职位', company: '合成公司0', description: '负责合成项目', closed: false } });
  s.plans = [{ id: planId, platformReferences: [{ platform: 'BOSS 直聘' }], ...(overrides ? { overrides } : {}), schedule: { enabled: true, days: [1], from: '09:00', to: '19:00', everyMinutes: 30 } }];
  await s.sync(); await s.draft(s.of(0).id); later(2);
  for (const list of [s.bases, s.opened, s.details]) list.length = 0;
  const says = (index, text, time) => { s.rows[index].messages.push({ direction: 'incoming', text, time, failed: false }); s.rows[index].time = time; };
  return Object.assign(s, { later, says, run: () => s.store.runPlan({ id: randomUUID(), planId, accountRecordId: s.target.accountRecordId }), draftOf: index => findDraft(s.store.list().drafts, s.of(index)), log: () => s.store.list().planRuns[planId], today: () => projectPendingItems([], { materials: [], reusable: [] }, [], s.store.list()) });
}

test('a plan drafts known chats from the list alone; opening one confirms the draft without writing it again', async t => {
  const s = await planned(t); s.says(0, '你做过合成项目吗', '11:50'); s.says(1, '方便发份简历吗', '11:51');
  assert.equal((await s.run()).state, 'finished'); assert.deepEqual([s.opened, s.details, s.bases.length], [[], [], 1]);
  assert.deepEqual(s.bases[0].messages.map(item => item.text), ['你好，方便聊聊吗', '你做过合成项目吗']); assert.equal(s.bases[0].job.description, '负责合成项目');
  assert.deepEqual(s.today().map(item => [item.status, item.description]), [['prepared', '你做过合成项目吗'], ['pending', '方便发份简历吗']]); assert.deepEqual([s.log().drafted, s.log().failed], [1, 0]);
  const listed = s.draftOf(0); assert.equal(conversationStatus(s.of(0), listed), 'prepared');
  await assert.rejects(s.store.send({ id: listed.id, expectedRevision: listed.revision, confirmed: true }), { code: 'conversations/consent' });
  await s.batch(); assert.deepEqual(s.opened, ['合成招聘者1']); s.opened.length = s.bases.length = 0;
  await s.store.generate({ id: randomUUID(), conversationId: s.of(0).id, auto: true });
  const checked = s.draftOf(0); assert.deepEqual([s.opened, s.bases.length, checked.id, checked.basis.listedAt, checked.contextDigest], [['合成招聘者0'], 0, listed.id, undefined, s.of(0).contextDigest]);
});

test('a draft that missed an earlier message is written again when the chat is opened', async t => {
  const s = await planned(t); s.says(0, '我们在找做合成的人', '11:49'); s.says(0, '你做过吗', '11:50'); await s.run();
  const listed = s.draftOf(0); assert.equal(listed.state, 'prepared'); await s.store.generate({ id: randomUUID(), conversationId: s.of(0).id, auto: true });
  assert.notEqual(s.draftOf(0).id, listed.id); assert.deepEqual(s.bases.at(-1).messages.map(item => item.text), ['你好，方便聊聊吗', '我们在找做合成的人', '你做过吗']);
});

test('a newer message or an answer on BOSS retires a draft written from the list', async t => {
  const s = await planned(t); s.says(0, '第一问', '11:50'); await s.run(); const first = s.draftOf(0).id;
  s.later(31); s.says(0, '第二问', '12:20'); await s.run(); assert.notEqual(s.draftOf(0).id, first); assert.equal(s.bases.at(-1).messages.at(-1).text, '第二问');
  s.rows[0].messages.push({ direction: 'outgoing', text: '本人已回', time: '12:40', failed: false }); s.rows[0].time = '12:40'; s.later(31); await s.run();
  assert.equal(conversationStatus(s.of(0), s.draftOf(0)), 'waiting'); assert.deepEqual(s.today().filter(item => item.conversationId === s.of(0).id), []);
});

test('a failed draft stays on Today, is tried three times in all and leaves only when the owner decides', async t => {
  const s = await planned(t); s.says(0, '在吗', '11:50'); s.model = async () => { throw Object.assign(Error('模型超时'), { code: 'conversations/model-timeout' }); };
  for (let round = 0; round < 5; round++) { await s.run(); s.later(31); }
  assert.equal(s.bases.length, 3); assert.deepEqual(s.today().map(item => [item.status, item.description]), [['failed', '在吗']]);
  await s.store.skip({ id: s.of(0).id, expectedRevision: s.of(0).revision, skipped: true }); assert.deepEqual(s.today(), []);
});

test('a plan runs only when it is due and gives way to the owner without losing the message', async t => {
  const s = await planned(t); s.says(0, '在吗', '11:50'); s.model = signal => new Promise((_, reject) => signal.addEventListener('abort', () => reject(Error('stopped'))));
  const running = s.run(); while (!s.bases.length) await new Promise(setImmediate); assert.equal((await s.run()).state, 'busy');
  s.model = null; await s.draft(s.of(1).id); assert.equal((await running).state, 'cancelled'); assert.equal(s.log(), undefined); assert.equal(s.today()[0].status, 'prepared');
  assert.ok(s.today().some(item => item.status === 'pending' && item.description === '在吗'));
  await s.run(); assert.equal(s.log().drafted, 1); assert.equal((await s.run()).state, 'waiting');
  s.later(31); s.list = async () => { throw Object.assign(Error('x'), { reason: 'signed-out' }); }; assert.equal((await s.run()).code, 'conversations/attention');
  s.later(600); assert.equal((await s.run()).state, 'waiting'); s.plans[0].schedule.enabled = false; await assert.rejects(s.run(), { code: 'conversations/plan' });
});

test('a plan limited to collecting reads the list and writes nothing', async t => {
  const s = await planned(t, { actionScope: 'collect' }); s.says(0, '在吗', '11:50'); assert.equal((await s.run()).state, 'finished'); assert.deepEqual([s.bases.length, s.today()[0].status], [0, 'pending']);
});

test('lines BOSS writes itself are never taken for a message, and never hide one', async t => {
  for (const text of ['您正在与Boss合成女士沟通', '对方已同意，您的附件简历已发送给对方', '您的附件简历 合成.pdf 已发送给Boss点击查看附件', '附件简历请求已发送', '对方已查看了您的附件简历', '我想要一份您的附件简历，您是否同意']) assert.equal(isNotice(text), true, text);
  for (const text of ['您正在与Boss沟通吗？我是HR', '您的附件简历我看了，方便聊聊吗', '对方已同意', '']) assert.equal(isNotice(text), false, text);
  const s = await planned(t), notice = '对方已同意，您的附件简历已发送给对方', status = index => conversationStatus(s.of(index), s.draftOf(index));
  const system = (index, text, time) => { s.rows[index].messages.push({ direction: 'system', text, time, failed: false }); s.rows[index].time = time; };

  // A new chat that only holds a notice, and a known chat that ends with one.
  s.rows.push({ ...s.chat(2, '您正在与Boss合成女士沟通', '11:40') }); s.rows[2].messages[0].direction = 'system'; system(0, notice, '11:41');
  await s.run(); assert.deepEqual([s.bases, s.of(0).previewChanged, s.of(2).previewChanged, status(2)], [[], false, false, 'waiting']);
  assert.deepEqual(s.today().map(item => item.conversationId), [s.of(0).id]); assert.equal(status(0), 'prepared');
  assert.deepEqual(shownMessages(s.of(2), 'waiting').map(item => item.direction), ['system']); assert.deepEqual(shownMessages(s.of(0), 'prepared').map(item => item.direction), ['incoming', 'system']);

  // The first real message is news, even with a text seen before; a notice after it leaves it waiting.
  s.says(2, '你好', '12:10'); s.says(0, '你好，方便聊聊吗', '12:11'); s.later(31); await s.run();
  assert.deepEqual([s.of(2).preview, status(2), s.bases.length], ['你好', 'pending', 1]);
  const listed = s.draftOf(0).id; system(2, notice, '12:40'); system(0, notice, '12:41'); s.later(31); await s.run();
  assert.deepEqual([s.of(2).preview, status(2), s.draftOf(0).id, status(0), s.bases.length], ['你好', 'pending', listed, 'prepared', 1]);
});

test('a chat the owner answered keeps waiting when it ends with a notice', async t => {
  const s = await fixture(t); s.rows[0].messages.push({ direction: 'outgoing', text: '在的', time: '10:01', failed: false }, { direction: 'system', text: '附件简历请求已发送', time: '10:01', failed: false });
  await s.sync(); await s.store.read({ id: s.of(0).id }); await s.sync();
  assert.equal(conversationStatus(s.of(0)), 'waiting'); assert.deepEqual(shownMessages(s.of(0), 'waiting').map(item => item.direction), ['incoming', 'outgoing', 'system']);
  s.bases.length = 0; s.detail = async () => { throw Error('timeout'); }; await s.batch(); assert.equal(s.bases.some(basis => basis.messages.some(item => item.text === '在的')), false);
});
