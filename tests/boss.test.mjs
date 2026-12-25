import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { runtime, owner } from './helpers/runtime.mjs';
import { openBossAccount, bossHandler, bossApplicationPrerequisite } from '../src/boss-account.js';
import { acquireBrowser } from '../src/browser-coordinator.js';
import { createBossBrowser } from '../src/boss-browser.js';

const permittedScope = 'identity-intents-attachment-names-read-only';
const observed = () => ({ foreground: true, url: 'https://www.zhipin.com/web/geek/resume', login: 'observed', displayName: '虚构核对账号', intentState: 'read', intents: [{ key: '0', text: '后端 杭州 20-30K', role: '后端', city: '杭州', salary: '20-30K' }, { key: '1', text: '前端 上海 25-35K', role: '前端', city: '上海', salary: '25-35K' }], attachmentState: 'identified', attachments: [{ name: 'synthetic.pdf', readable: false }], reason: '受控观察' });
async function fixture(testContext) {
  const state = await runtime(testContext); let current = observed(), opens = 0, reads = 0, handoffs = 0;
  const browser = { async open() { opens++; return { spaceId: 96, page: 'p1' }; }, async read() { reads++; if (current instanceof Error) throw current; return structuredClone(current); }, async handoff() { handoffs++; } };
  const store = state.keep(await openBossAccount(state.facility, state.profile, browser));
  const open = () => store.open({ id: randomUUID(), permittedScope });
  const read = record => store.read({ id: record.id, expectedRevision: record.revision, permittedScope });
  return { ...state, store, open, read, set: value => { current = value; }, counts: () => ({ opens, reads, handoffs }) };
}

test('only explicit open/read initiates a foreground browser; identity and multiple intents require explicit selection', async testContext => {
  const state = await fixture(testContext); assert.deepEqual(state.counts(), { opens: 0, reads: 0, handoffs: 0 });
  const session = await state.open(); assert.equal(session.state, 'awaiting-user');
  const record = await state.read(session); assert.equal(record.selectedIntent, null); assert.equal(record.identityConfirmedAt, null); assert.equal(bossApplicationPrerequisite(record).ready, false);
  const selected = await state.store.select({ id: record.id, expectedRevision: record.revision, confirmedIdentity: true, intentKey: '1' });
  assert.equal(bossApplicationPrerequisite(selected).ready, true); assert.equal(selected.observation.attachments[0].readable, false);
  const reread = await state.read(selected); assert.equal(reread.selectedIntent, null); assert.equal(reread.accountObservationId, null);
  assert.deepEqual(state.counts(), { opens: 1, reads: 2, handoffs: 0 });
});

test('missing, unknown, failures and verification remain distinct and cannot pass application prerequisites', async testContext => {
  const state = await fixture(testContext); let record = await state.open();
  for (const intentState of ['missing', 'unknown']) {
    state.set({ ...observed(), intentState, intents: [] }); record = await state.read(record);
    assert.equal(record.observation.intentState, intentState); assert.equal(bossApplicationPrerequisite(record).ready, false);
    await assert.rejects(state.store.select({ id: record.id, expectedRevision: record.revision, confirmedIdentity: true, intentKey: '0' }), { code: 'boss/intent-unknown' });
  }
  state.set({ ...observed(), login: 'verification', displayName: '', intents: [], intentState: 'unknown' });
  record = await state.read(record); assert.equal(record.observation.login, 'verification'); assert.equal(state.counts().handoffs, 1);
  state.set(new Error('private error')); record = await state.read(record);
  assert.equal(record.state, 'failed'); assert.equal(record.observation, null); assert.ok(!record.error.includes('private'));
});

test('host-wide browser lock, owner routes, explicit read scope and changed origins fail closed', async testContext => {
  const state = await fixture(testContext), release = acquireBrowser();
  try { await assert.rejects(state.open(), { code: 'boss/browser-busy' }); } finally { release(); }
  const session = await state.open(); state.set({ ...observed(), url: 'https://other.example/' });
  assert.equal((await state.read(session)).state, 'failed');
  const handler = bossHandler(state.store);
  assert.equal((await handler('boss/list', {}, undefined, { principal: { kind: 'api' } })).error.code, 'boss/forbidden');
  assert.equal((await handler('boss/open', { id: randomUUID() }, undefined, owner)).error.code, 'boss/invalid');
});

test('reopen and isolated profiles do not restart reads or inherit account confirmation', async testContext => {
  const state = await fixture(testContext); await state.read(await state.open());
  const count = state.counts(); await state.store.close();
  const reopened = state.keep(await openBossAccount(state.facility, state.profile, { open() { throw Error('must not run'); } }));
  assert.equal(reopened.list().length, 1); assert.deepEqual(state.counts(), count);
  const other = state.keep(await openBossAccount(state.facility, { name: 'other', dir: state.profile.dir + '-other' }, {})); assert.deepEqual(other.list(), []);
});

test('browser driver emits only fixed official navigation and DOM reads, never network APIs or write clicks', async () => {
  const sources = [], browser = createBossBrowser(async source => { sources.push(source); return {}; });
  await browser.open(randomUUID()); await browser.read({ spaceId: 7, page: 'p1' });
  assert.ok(sources[0].includes('await task.handOff()')); assert.ok(sources[0].includes('bringForward(page)')); assert.ok(sources[1].includes("document.visibilityState==='visible'")); assert.ok(!sources[1].includes('bringForward'));
  assert.ok(sources[1].includes("url.origin!=='https://www.zhipin.com'"));
  assert.ok(!/page\.(click|fill|fetch)|fetch\(|\.cookie|localStorage|selectModel/.test(sources.join('\n')));
});

test('opening BOSS never drives the default tab, which a new-tab extension may own',async()=>{
  let source='';const browser=createBossBrowser(async script=>{source=script;return{spaceId:1,page:'p2'};});
  assert.equal((await browser.open(randomUUID())).page,'p2');assert.match(source,/await task\.newPage\(\)/);assert.doesNotMatch(source,/task\.page\('p1'\)/);
});
