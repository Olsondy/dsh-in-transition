import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import { performBossOperation } from '../src/boss-live-operations.js';
import { openBossConversations } from '../src/boss-conversations.js';
import { openPersonalMaterials } from '../src/personal-materials.js';
import { projectPendingItems } from '../src/today-items.js';
import { conversationStatus, findDraft } from '../src/conversation-status.js';
import { resumeAsked, resumeStatus, sameFile } from '../src/resume-status.js';
import { runtime } from './helpers/runtime.mjs';

const requirePlugin = createRequire(new URL('../package.json', import.meta.url)), { parseHTML } = await import(pathToFileURL(requirePlugin.resolve('linkedom')).href);
const descriptor = { name: '合成招聘者', company: '合成公司', title: 'HR', avatar: 'https://example.invalid/a.png' }, jobUrl = 'https://www.zhipin.com/job_detail/synthetic.html';
const first = { name: '合成简历-前端.pdf', description: '120.5KB 更新于 2026.01.02 10:00' }, second = { name: '合成简历-后端.pdf', description: '98KB 更新于 2026.01.03 10:00' };
const picked = file => { const [size, , date, time] = file.description.split(' '); return `<li class="list-item"><div class="item-body"><span class="resume-name">${file.name}</span><div class="item-desc"> 更新于${date} ${time} <span class="resume-size">${size}</span></div></div></li>`; };

/** A synthetic page with the structure BOSS uses, answering clicks the way its page script does. */
function bossPageWith({ files = [first], asked = false, card = 'item-friend', unable = false, identity = '合成本人', linked = jobUrl, silent = false, dead = false, picker = files, onOpen } = {}) {
  const { document } = parseHTML(`<html><body><nav class="nav-figure"><span class="label-text">${identity}</span></nav>
    <div class="friend-content-warp"><div class="figure"><img src="${descriptor.avatar}"></div><div class="name-box"><span class="name-text">${descriptor.name}</span><span>${descriptor.company}</span><span>HR</span></div></div>
    <div class="top-info-content"><div class="base-info"><a class="name-text">${descriptor.name}</a><span>${descriptor.company}</span><span class="base-title">HR</span></div></div>
    <div class="chat-position-content"><div class="right-content"><span>查看职位</span></div></div>
    <ul class="chat-record"><li class="message-item item-myself" data-mid="1"><p class="text">你好</p></li><li class="message-item item-system" data-mid="2"><p class="text">附件简历请求已发送</p></li>
    <li class="message-item ${card}" data-mid="3"><div class="message-dialog-both"><span class="dialog-icon resume"></span><h3 class="message-card-top-title">我想要一份您的附件简历，您是否同意</h3><span class="card-btn${asked ? '' : ' disabled'}">同意</span></div></li></ul>
    <div class="chat-controls"><div class="toolbar-btn-content"><div class="toolbar-btn${unable ? ' unable' : ''}"> 发简历 </div></div></div></body></html>`);
  const prepare = () => { for (const node of document.querySelectorAll('*')) { node.getClientRects = () => [{}]; if (!Object.hasOwn(node, 'innerText')) Object.defineProperty(node, 'innerText', { get: () => node.textContent, configurable: true }); } };
  document.visibilityState = 'visible'; document.hasFocus = () => true; prepare();
  const clicks = [], sent = []; let mid = 10;
  const add = (parent, html) => { const holder = document.createElement('div'); holder.innerHTML = html; while (holder.firstChild) document.querySelector(parent).appendChild(holder.firstChild); prepare(); };
  const deliver = file => { sent.push(file); if (silent) return; add('.chat-record', `<li class="message-item item-system" data-mid="${mid++}"><p class="text">${asked ? `您的附件简历 ${file.slice(0, 4)}... 已发送给Boss(点击查看附件)` : '附件简历请求已发送'}</p></li><li class="message-item item-system" data-mid="${mid++}"><h3 class="message-card-top-title">${file}</h3></li>`); };
  const page = {
    goto: async () => {}, cdp: async () => {},
    evaluate: async (fn, argument) => { const value = runInNewContext('(' + fn.toString() + ')(argument)', { document, argument, URL, crypto: { randomUUID }, location: { origin: 'https://www.zhipin.com', href: 'https://www.zhipin.com/web/geek/chat' }, getComputedStyle: () => ({ visibility: 'visible' }) }); return value && structuredClone(value); },
    waitForEvent: async () => ({ openedBy: 'agent', url: async () => linked, close: async () => {} }),
    async click(selector) {
      const target = selector.replace('loc=css:', ''); if (target.includes('.right-content')) return; clicks.push(target);
      if (target.startsWith('[data-jw-resume')) {
        onOpen?.(document); if (dead) return;
        if (picker.length > 1) add('body', `<div class="choose-resume-dialog"><ul>${picker.map(picked).join('')}</ul><button class="btn-confirm">发送</button></div>`);
        else if (asked) deliver(files[0].name);
        else add('body', '<div class="panel-resume"><p>确定向 Boss 发送简历吗？</p><div class="btns"><span class="btn-outline-v2">取消</span><span class="btn-sure-v2">确定</span></div></div>');
      } else if (target.includes('nth=')) document.querySelectorAll('.choose-resume-dialog li')[Number(target.split('nth=')[1])].classList.add('selected');
      else if (target.includes('.btn-confirm')) deliver(document.querySelector('li.selected .resume-name').textContent);
      else if (target.includes('.btn-sure-v2')) deliver(files[0].name);
    },
  };
  const realNow = Date.now; let clock = realNow();
  const send = async (extra = {}) => {
    // Waiting for BOSS costs no real time here.
    const timer = globalThis.setTimeout; Date.now = () => clock; globalThis.setTimeout = (run, ms) => { clock += ms || 0; return timer(run, 0); };
    try { return await performBossOperation({ operation: 'resume-send', session: { spaceId: 1, page: 'p1' }, descriptor, file: first, single: files.length === 1, direct: asked, expectedIdentity: '合成本人', expectedJobUrl: jobUrl, ...extra }, { listTaskSpaces: async () => [{ id: 1, name: 'BOSS 只读核对 synthetic', ownership: 'agent' }], taskSpace: async () => ({ page: () => page }) }); }
    finally { Date.now = realNow; globalThis.setTimeout = timer; }
  };
  return { send, sent, clicks, document };
}

test('one attachment, several attachments and a recruiter who asked each send the confirmed file once', async () => {
  const one = bossPageWith(), requested = await one.send();
  assert.deepEqual([requested.status, one.sent, one.clicks.length], ['sent', [first.name], 2]);
  assert.deepEqual(requested.marks.map(mark => mark.kind), ['requested', 'requested', 'file']); assert.equal(requested.selected.messages.at(-1).text, '附件简历请求已发送');
  const several = bossPageWith({ files: [first, second] }); assert.equal((await several.send({ file: second })).status, 'sent'); assert.deepEqual(several.sent, [second.name]);
  const asked = bossPageWith({ asked: true }), direct = await asked.send(); assert.deepEqual([direct.status, direct.marks.at(-2).kind, asked.clicks.length], ['sent', 'delivered', 1]);
  assert.equal(direct.selected.messages.find(item => item.text.startsWith('我想要一份')).direction, 'system', 'the request is a line of the chat');
  const system = bossPageWith({ asked: true, card: 'item-system' }); assert.deepEqual([(await system.send()).status, system.clicks.length], ['sent', 1]);
  const askedSeveral = bossPageWith({ asked: true, files: [first, second] }); assert.equal((await askedSeveral.send()).status, 'sent'); assert.deepEqual(askedSeveral.sent, [first.name]);
});

test('any difference from what was confirmed stops before BOSS sends', async () => {
  const cases = [
    [{ identity: '其他人' }, {}, /identity-changed/, 0], [{ unable: true }, {}, /不能在这个对话里发简历/, 0], [{ linked: 'https://www.zhipin.com/job_detail/other.html' }, {}, /岗位已变化/, 0],
    [{}, { descriptor: { ...descriptor, name: '同名他人' } }, /聊天对象已变化/, 0], [{ asked: true }, { direct: false }, /刚刚索要/, 0], [{}, { direct: true }, /已经处理过/, 0],
    [{ files: [first, second], picker: [second, { ...second, name: '其他.pdf' }] }, {}, /没有唯一找到/, 1], [{ files: [first, second], picker: [first, first] }, {}, /没有唯一找到/, 1],
    [{ files: [first, second], picker: [{ ...first, description: '1KB 更新于 2020.01.01 10:00' }, second] }, {}, /没有唯一找到/, 1], [{ files: [first, second], picker: [first] }, {}, /没有让选择附件/, 1],
    [{ onOpen: document => { document.querySelector('.base-info .name-text').textContent = '同名他人'; } }, {}, /聊天对象已变化/, 1],
  ];
  for (const [page, input, reason, clicks] of cases) { const boss = bossPageWith(page), result = await boss.send(input); assert.equal(result.status, 'blocked', reason); assert.match(result.reason, reason); assert.deepEqual([boss.sent, boss.clicks.length], [[], clicks], reason); }
});

test('without a visible line from BOSS the result stays unknown', async () => {
  for (const page of [{ silent: true }, { silent: true, asked: true }, { silent: true, files: [first, second] }]) { const boss = bossPageWith(page); assert.equal((await boss.send()).status, 'unknown'); assert.equal(boss.sent.length, 1); }
  assert.equal((await bossPageWith({ dead: true }).send()).status, 'unknown');
});

async function hostWith(t) {
  const state = await runtime(t), account = { id: randomUUID(), revision: 1, state: 'observed', session: { spaceId: 9, page: 'p1' }, selectedIntent: 'one', identityConfirmedAt: new Date().toISOString(), observation: { login: 'observed', displayName: '合成本人', intentState: 'read', intents: [{ key: 'one', role: '合成职位', city: '合成城市', salary: '面议' }] } };
  const box = { files: [first, second], asked: false, available: true, marks: [], jobUrl, result: 'requested', sends: [], messages: [{ direction: 'outgoing', text: '你好', time: '', failed: false }, { direction: 'incoming', text: '方便聊聊吗', time: '', failed: false }] };
  const seen = () => ({ foreground: true, identity: account.observation.displayName });
  const selected = () => ({ descriptor, positionTitle: '合成职位', ended: false, messages: structuredClone(box.messages) });
  const write = (kind, text) => { box.marks.push({ mid: 'm' + box.marks.length, kind, file: '' }); box.messages.push({ direction: 'system', text, time: '', failed: false }); };
  const browser = {
    account: () => structuredClone(account), conversations: async () => ({ ...seen(), rows: [{ descriptor, preview: box.messages.at(-1).text }] }),
    conversation: async () => ({ ...seen(), selected: selected(), jobUrl: box.jobUrl, resume: { available: box.available, asked: box.asked, marks: structuredClone(box.marks), tip: '', panel: false, picker: null } }),
    resumeFiles: async () => ({ ...seen(), files: structuredClone(box.files) }),
    async sendResume(_session, input) {
      box.sends.push(input); if (box.result === 'lost') throw Error('lost'); if (box.result !== 'requested' && box.result !== 'delivered') return { status: box.result, reason: '合成原因。', marks: [] };
      write(box.result, box.result === 'requested' ? '附件简历请求已发送' : '您的附件简历已发送给对方'); return { status: 'sent', reason: '', marks: structuredClone(box.marks), selected: selected() };
    },
  };
  const materials = state.keep(await openPersonalMaterials(state.facility, state.profile, {})), rules = { actionScope: 'confirm', maxFollowUps: 1, maxBatch: 10, exclusions: [], replyRules: [] };
  const open = () => openBossConversations(state.facility, state.profile, { list: () => [account] }, materials, { list: () => ({ rules: structuredClone(rules) }) }, { list: () => ({ jobs: [] }) }, browser, browser);
  const store = state.keep(await open()); await store.collect({ accountRecordId: account.id, environment: 'controlled' }); const { id } = store.list().records[0];
  const confirm = async (extra = {}) => { const { files, direct, jobUrl: url, before } = await store.checkResume({ id }); return { id: randomUUID(), conversationId: id, file: files[0], direct, jobUrl: url, again: before !== 'none', confirmed: true, ...extra }; };
  return { state, account, box, rules, store, open, id, confirm, write, status: () => resumeStatus(store.list().records[0], store.list().deliveries).state };
}

test('a request and its delivery are recorded separately, and another send needs the owner to ask again', async t => {
  const s = await hostWith(t), confirmed = await s.confirm(); assert.deepEqual(s.box.sends, []);
  const draft = await s.store.draft({ id: randomUUID(), conversationId: s.id, expectedRevision: s.store.list().records[0].revision, factIds: [], text: '合成回复' });
  const [sent, repeated] = [await s.store.sendResume(confirmed), await s.store.sendResume(confirmed)];
  assert.deepEqual([sent.state, !!sent.requestedAt, sent.deliveredAt, repeated.id, s.box.sends.length, s.box.sends[0].single], ['requested', true, undefined, sent.id, 1, false]);
  const { records: [record], drafts } = s.store.list(); assert.equal(drafts.find(item => item.id === draft.id).contextDigest, record.contextDigest, 'a ready reply survives the lines BOSS added');
  await assert.rejects(s.store.sendResume(await s.confirm({ again: false })), { code: 'conversations/resume-repeat' });
  s.write('delivered', '对方已同意，您的附件简历已发送给对方'); await s.store.read({ id: s.id }); const [done] = s.store.list().deliveries; assert.deepEqual([done.state, !!done.deliveredAt, s.status()], ['delivered', true, 'delivered']);
  assert.equal(s.box.sends.length, 1); await s.store.sendResume(await s.confirm()); assert.equal(s.box.sends.length, 2);
});

test('the Host sends nothing when account, position, attachment or the kind of send differ', async t => {
  const s = await hostWith(t), confirmed = await s.confirm(), refuse = async (code, change, undo) => { change(); await assert.rejects(s.store.sendResume({ ...confirmed, id: randomUUID() }), { code: 'conversations/' + code }); undo(); };
  await refuse('resume-file', () => { s.box.files = [second]; }, () => { s.box.files = [first, second]; });
  await refuse('resume-file', () => { s.box.files = [first, first]; }, () => { s.box.files = [first, second]; });
  await refuse('target', () => { s.box.jobUrl = 'https://www.zhipin.com/job_detail/other.html'; }, () => { s.box.jobUrl = jobUrl; });
  await refuse('resume-mode', () => { s.box.asked = true; }, () => { s.box.asked = false; });
  await refuse('resume-hold', () => { s.box.available = false; }, () => { s.box.available = true; });
  await refuse('rules', () => { s.rules.actionScope = 'collect'; }, () => { s.rules.actionScope = 'confirm'; });
  await refuse('prerequisite', () => { s.account.selectedIntent = null; }, () => { s.account.selectedIntent = 'one'; });
  assert.deepEqual([s.box.sends, s.store.list().deliveries], [[], []]);
  s.box.result = 'blocked'; assert.equal((await s.store.sendResume(confirmed)).state, 'blocked'); assert.equal(s.status(), 'none');
});

test('an unknown result blocks the next send until new evidence or the owner settles it', async t => {
  const s = await hostWith(t); s.write('delivered', '您的附件简历已发送给对方'); s.box.result = 'lost';
  const lost = await s.store.sendResume(await s.confirm()); assert.equal(lost.state, 'unknown'); await assert.rejects(s.store.sendResume({ ...await s.confirm(), again: true }), { code: 'conversations/unknown' });
  const [item] = projectPendingItems([], { materials: [], reusable: [] }, [], s.store.list()).filter(entry => entry.key.startsWith('resume:')); assert.deepEqual([item.kind, item.conversationId], ['unknown', s.id]);
  await s.store.read({ id: s.id }); assert.equal(s.status(), 'unknown', 'an older delivery is no receipt');
  const settled = await s.store.settleResume({ id: lost.id, expectedRevision: lost.revision, sent: false }); assert.deepEqual([settled.state, settled.settledByOwner], ['blocked', true]);
  const again = await s.store.sendResume(await s.confirm()); s.write('requested', '附件简历请求已发送'); await s.store.read({ id: s.id }); assert.equal(s.store.list().deliveries.find(entry => entry.id === again.id).state, 'requested');
  assert.ok(sameFile(first, { name: first.name, description: '更新于2026.01.02 10:00 120.5KB' })); assert.ok(!sameFile(first, { ...first, description: '更新于2026.01.09 10:00 120.5KB' }));
});

test('a recruiter asking for the resume waits for the owner until it is answered', async t => {
  const s = await hostWith(t), request = '我想要一份您的附件简历，您是否同意', say = (direction, text) => s.box.messages.push({ direction, text, time: '', failed: false });
  const now = () => s.store.list().records[0], today = () => projectPendingItems([], { materials: [], reusable: [] }, [], s.store.list()).map(item => item.key.split(':')[0]);
  say('outgoing', '合成回复'); await s.store.read({ id: s.id }); assert.deepEqual([resumeAsked(now()), today()], [false, []]);
  say('system', request); s.box.asked = true; await s.store.collect({ accountRecordId: s.account.id, environment: 'controlled' });
  assert.deepEqual([resumeAsked(now()), today()], [true, ['resume-request']], 'the list alone is enough'); assert.equal(conversationStatus(now(), findDraft([], now())), 'waiting', 'nobody wrote a message to answer');
  await s.store.read({ id: s.id }); assert.equal(resumeAsked(now()), true);
  s.box.asked = false; await s.store.read({ id: s.id }); assert.equal(resumeAsked(now()), false, 'refused on BOSS, the card stays the newest line');
  s.box.asked = true; await s.store.read({ id: s.id }); s.box.result = 'delivered'; await s.store.sendResume(await s.confirm()); assert.deepEqual([resumeAsked(now()), s.status(), today()], [false, 'delivered', []]);
});
