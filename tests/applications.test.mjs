import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { dirname, basename } from 'node:path';
import test from 'node:test';
import { runtime, owner } from './helpers/runtime.mjs';
import { openResumeStore } from '../src/resume-store.js';
import { openBossApplications, selectionFor, applicationsHandler } from '../src/boss-applications.js';
import { CONTROLLED_ACCOUNT } from '../src/boss-fixture.js';

export async function applicationFixture(testContext) {
  const state = await runtime(testContext), effects = new Map(), calls = [];
  const rules = { actionScope: 'confirm', maxBatch: 10, maxFollowUps: 2, exclusions: [] };
  const account = { id: CONTROLLED_ACCOUNT, revision: 1, state: 'observed', session: { spaceId: 999, page: 'p1' }, identityConfirmedAt: new Date().toISOString(), selectedIntent: 'one', observation: { login: 'observed', displayName: 'Controlled candidate', intentState: 'read', intents: [{ key: 'one', role: '合成职位', city: '合成城市', salary: '面议' }] } };
  let mode = 'none', gate;
  const slots = [{ ordinal: 0, name: 'synthetic.pdf', description: 'version A / 10 KiB' }, { ordinal: 1, name: 'synthetic.pdf', description: 'version B / 20 KiB' }];
  const items = ['alpha', 'beta'].map(name => ({ platformId: 'fixture-' + name, url: 'https://www.zhipin.com/job_detail/fixture-' + name + '.html', title: '合成职位 ' + name, company: '同一合成公司', salary: '面议', location: '合成城市', closed: false }));
  const base = () => ({ foreground: mode !== 'foreground-loss', identity: mode === 'account-change' ? 'Other candidate' : account.observation.displayName });
  const browser = {
    account: () => structuredClone(account),
    intent: async () => ({ ...base(), intentState: 'read', intents: structuredClone(account.observation.intents) }),
    jobs: async (_session, query) => ({ ...base(), jobs: structuredClone(items), querySource: { query: structuredClone(query), source: 'controlled', observedAt: new Date().toISOString(), url: 'http://localhost/controlled-jobs', role: query.intent.role, city: query.intent.city, salary: { status: 'not-applied', label: '', reason: 'Synthetic query' } } }),
    attachments: async () => ({ ...base(), slots: structuredClone(slots) }),
    detail: async (_session, job) => ({ ...base(), detail: { ...job, contacted: effects.has(job.platformId + ':contact'), closed: false, contactAvailable: true } }),
    async dispatch(_session, job, kind, source, signal) {
      calls.push({ job: job.platformId, kind, source });
      if (source?.localPath) assert.ok((await readFile(source.localPath)).subarray(0, 5).equals(Buffer.from('%PDF-')));
      effects.set(job.platformId + ':' + kind, true);
      if (gate) await gate(signal);
      return { ...base(), platformId: job.platformId, receipt: kind, status: mode === 'lost-ack' ? 'unknown' : 'success' };
    },
    reconcile: async (_session, job, kind) => ({ ...base(), platformId: job.platformId, status: effects.has(job.platformId + ':' + kind) ? 'success' : 'absent' }),
  };
  const resumes = state.keep(await openResumeStore(state.facility, state.profile, state.attachments));
  const plans = { list: () => ({ rules: structuredClone(rules) }) };
  const store = state.keep(await openBossApplications(state.facility, state.profile, { list: () => [structuredClone(account)] }, resumes, plans, browser, browser));
  const collect = () => store.collect({ accountRecordId: account.id, environment: 'controlled' });
  const prepare = (jobs, actions = ['contact'], attachment, extra = {}) => store.prepare({ id: randomUUID(), jobIds: jobs.map(item => item.id), actions, ...(attachment ? { attachment: { id: attachment.id, version: attachment.version } } : {}), ...extra });
  return { ...state, store, resumes, account, browser, rules, slots, calls, effects, collect, prepare, mode: value => { mode = value; }, gate: value => { gate = value; } };
}

test('same company positions stay distinct, reads send nothing and confirmed receipts are independent', async testContext => {
  const state = await applicationFixture(testContext); const listed = await state.collect(); assert.equal(listed.jobs.length, 2); assert.equal(state.calls.length, 0);
  await state.collect(); assert.equal(state.store.list().jobs.length, 2);
  const proposal = await state.prepare(state.store.list().jobs, ['contact', 'online']); assert.equal(state.calls.length, 0);
  const result = await state.store.run({ id: proposal.id, expectedRevision: proposal.revision, confirmed: true });
  assert.equal(result.targets[0].receipts.contact.status, 'success'); assert.equal(result.targets[0].receipts.online.status, 'success'); assert.equal(result.targets[0].receipts.attachment.status, 'not-requested');
  const repeated = await state.prepare(state.store.list().jobs, ['contact']); await state.store.run({ id: repeated.id, expectedRevision: 1, confirmed: true }); assert.equal(state.calls.filter(item => item.kind === 'contact').length, 2);
});

test('upload and target-account visible-slot sources resolve without parsing, remain versioned and never fallback', async testContext => {
  const state = await applicationFixture(testContext); await state.collect(); const data = Buffer.from('%PDF-1.4 synthetic unparsed file');
  const uploaded = await state.resumes.import({ id: randomUUID(), expectedVersion: 0, name: 'synthetic.pdf', mediaType: 'application/pdf', data: data.toString('base64'), sha256: createHash('sha256').update(data).digest('hex') });
  const proposal = await state.prepare([state.store.list().jobs[0]], ['attachment'], uploaded); const result = await state.store.run({ id: proposal.id, expectedRevision: 1, confirmed: true }); assert.equal(result.targets[0].receipts.attachment.status, 'success');
  const observed = await state.store.attachments({ accountRecordId: state.account.id, environment: 'controlled' }); const sources = observed.records.filter(item => item.origin === 'platform-attachment'); assert.equal(sources.length, 2); assert.notEqual(sources[0].selection.selectionKey, sources[1].selection.selectionKey);
  const platformRun = await state.prepare([state.store.list().jobs[1]], ['attachment'], sources[0]); assert.equal((await state.store.run({ id: platformRun.id, expectedRevision: 1, confirmed: true })).targets[0].receipts.attachment.status, 'success');
  const unavailable = await state.prepare([state.store.list().jobs[0]], ['attachment'], sources[1]); state.slots[1].description = 'changed'; const blocked = await state.store.run({ id: unavailable.id, expectedRevision: 1, confirmed: true }); assert.equal(blocked.state, 'paused'); assert.equal(state.calls.length, 2);
  assert.equal(selectionFor(state.slots, 0).catalogDigest === sources[0].selection.catalogDigest, false);
});

test('unknown outcomes block new attempts, reconcile without dispatch and continue only unfinished work', async testContext => {
  const state = await applicationFixture(testContext); await state.collect(); state.mode('lost-ack'); const proposal = await state.prepare(state.store.list().jobs); const unknown = await state.store.run({ id: proposal.id, expectedRevision: 1, confirmed: true }); assert.equal(unknown.state, 'unknown'); assert.equal(state.calls.length, 1);
  await assert.rejects(state.prepare(state.store.list().jobs), { code: 'applications/reconcile-required' });
  const reconciled = await state.store.reconcile({ id: proposal.id }); assert.equal(state.calls.length, 1); assert.equal(reconciled.targets[0].receipts.contact.status, 'success'); state.mode('none');
  assert.equal((await state.store.run({ id: proposal.id, expectedRevision: reconciled.revision, confirmed: true })).state, 'finished'); assert.equal(state.calls.length, 2);
});

test('collect-only rules, limits, identity and ended opportunities prevent unapproved dispatch', async testContext => {
  const state = await applicationFixture(testContext); await state.collect(); state.rules.actionScope = 'collect'; const proposal = await state.prepare(state.store.list().jobs); await state.store.run({ id: proposal.id, expectedRevision: 1, confirmed: true }); assert.equal(state.calls.length, 0);
  state.rules.actionScope = 'confirm'; state.rules.maxBatch = 1; await assert.rejects(state.prepare(state.store.list().jobs), { code: 'applications/limit' });
  state.rules.maxBatch = 10; await state.store.end({ jobId: state.store.list().jobs[0].id, ended: true }); await assert.rejects(state.prepare(state.store.list().jobs), { code: 'applications/ended-or-incomplete' });
  state.mode('account-change'); await assert.rejects(state.collect(), { code: 'applications/identity-or-foreground' });
  const handler = applicationsHandler(state.store); assert.equal((await handler('applications/list', {}, undefined, { principal: { kind: 'api' } })).error.code, 'applications/forbidden'); assert.equal((await handler('applications/list', {}, undefined, owner)).ok, true);
});

test('conflicting prepared actions, changed rules and malformed targets cannot reuse approval', async t => {
  const s=await applicationFixture(t);await s.collect();const run=await s.prepare(s.store.list().jobs);
  await assert.rejects(s.store.prepare({id:run.id,jobIds:run.targets.map(item=>item.jobId),actions:['online']}),{code:'applications/conflict'});
  s.rules.actionScope='collect';await assert.rejects(s.store.run({id:run.id,expectedRevision:1,confirmed:true}),{code:'applications/rules-changed'});assert.equal(s.calls.length,0);
  const original=s.browser.jobs;s.browser.jobs=async(...args)=>({...await original(...args),jobs:[{platformId:'evil',url:'https://example.invalid/job_detail/evil.html'}]});await assert.rejects(s.collect(),{code:'applications/invalid-target'});
});

test('cancelling an in-flight batch preserves dispatched receipt and stops new positions', async t => {
  const s=await applicationFixture(t);await s.collect();let reached;const gate=new Promise(resolve=>{reached=resolve;});s.gate(signal=>{reached();return new Promise(resolve=>signal.addEventListener('abort',resolve,{once:true}));});
  const run=await s.prepare(s.store.list().jobs),pending=s.store.run({id:run.id,expectedRevision:1,confirmed:true});await gate;await s.store.stop({id:run.id,cancel:true});const result=await pending;assert.equal(result.state,'cancelled');assert.equal(s.calls.length,1);assert.equal(result.targets[1].receipts.contact.status,'pending');
});

test('fresh platform intent changes stop all application effects before dispatch',async t=>{
  const s=await applicationFixture(t);await s.collect();const run=await s.prepare(s.store.list().jobs);s.browser.intent=async()=>({foreground:true,identity:s.account.observation.displayName,intentState:'missing',intents:[]});assert.equal((await s.store.run({id:run.id,expectedRevision:1,confirmed:true})).state,'paused');assert.equal(s.calls.length,0);
});

test('temporary delivery filenames cannot escape their private directory and are removed after use',async t=>{
  const s=await applicationFixture(t),data=Buffer.from('%PDF-1.4 controlled path safety'),payload={id:randomUUID(),expectedVersion:0,name:'..\\outside.pdf',mediaType:'application/pdf',data:data.toString('base64'),sha256:createHash('sha256').update(data).digest('hex')};assert.throws(()=>s.resumes.import(payload),{code:'resumes/invalid-name'});const record=await s.resumes.import({...payload,name:'controlled-safe.pdf'});let temporary;
  await s.resumes.withLocalFile({id:record.id,version:1},undefined,async path=>{temporary=path;assert.ok(basename(dirname(path)).startsWith('job-workbench-delivery-'));assert.equal((await readFile(path)).toString(),data.toString());});await assert.rejects(stat(temporary),{code:'ENOENT'});
});
