import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { runtime } from './helpers/runtime.mjs';
import { messageTime, rowChanged } from '../src/boss-chat-list.js';
import { acquireBrowser } from '../src/browser-coordinator.js';
import { openBossConversations } from '../src/boss-conversations.js';
import { openPersonalMaterials } from '../src/personal-materials.js';
import { openResumeStore } from '../src/resume-store.js';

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
  const rows = [chat(0, '你好，方便聊聊吗', '10:00'), chat(1, '在考虑机会吗', '09:00')], base = () => ({ foreground: true, identity: '合成本人' }), bases = [], opened = [];
  const box = { rows, chat, base, bases, opened, lists: 0, list: null, detail: async () => { throw Object.assign(Error('x'), { reason: 'job-withdrawn' }); } };
  const browser = {
    async conversations(_session, signal) { box.lists++; await box.list?.(signal); return { ...base(), rows: box.rows.map(row => ({ descriptor: row.descriptor, preview: row.messages.at(-1).text, time: row.time, outgoing: row.messages.at(-1).direction === 'outgoing' })) }; },
    async conversation(_session, target) { opened.push(target.name); const row = box.rows.find(item => item.descriptor.name === target.name); return { ...base(), selected: { descriptor: row.descriptor, positionTitle: '合成职位', messages: structuredClone(row.messages), ended: false }, jobUrl: row.jobUrl }; },
    detail: (...args) => box.detail(...args),
  };
  const materials = state.keep(await openPersonalMaterials(state.facility, state.profile, state.keep(await openResumeStore(state.facility, state.profile, state.attachments))));
  const ctx = { get: name => name === 'agentDefaultModel' ? { currentSelection: () => ({ provider: 'p', model: 'm' }) } : undefined };
  const store = state.keep(await openBossConversations(state.facility, state.profile, { list: () => [account] }, materials, { list: () => ({ rules: { actionScope: 'confirm', maxBatch: 4, maxFollowUps: 1, exclusions: [], replyRules: [], greetings: [] } }) }, { list: () => ({ jobs: [] }) }, browser, { account: () => null }, ctx, async (_ctx, basis) => { bases.push(basis); return { text: '您好，请问这个岗位还在招吗？', questions: [], citations: [] }; }));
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
  assert.equal((await s.draft(record.id)).rows[0].state, 'prepared'); assert.equal(s.bases[0].jobWithdrawn, true); assert.equal(s.bases[0].rewriteText, null);
  s.rows[1].messages.push({ direction: 'incoming', text: '我们还有别的岗位', time: '12:00', failed: false }); s.rows[1].time = '12:00';
  assert.deepEqual((await s.batch()).rows.map(row => row.state), ['prepared']);
});

test('a position page that merely failed to load is not treated as withdrawn', async t => {
  const s = await fixture(t); s.detail = async () => { throw Error('timeout'); };
  assert.deepEqual((await s.batch()).rows.map(row => row.state), ['prepared', 'prepared']); assert.equal(s.of(0).jobWithdrawn, undefined);
  assert.equal(s.store.list().drafts[0].basis.jobUnread, true); assert.equal('jobWithdrawn' in s.bases[0], false);
});
