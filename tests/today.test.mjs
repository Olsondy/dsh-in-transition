import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { runtime } from './helpers/runtime.mjs';
import { openControlledTasks } from '../src/controlled-tasks.js';
import { openTodayItems, projectPendingItems } from '../src/today-items.js';

test('Today retains online-resume unknowns and links the exact source workflow without changing receipts',()=>{
  const id=randomUUID(),task={id,revision:3,state:'cancelled',environment:'controlled',basis:{source:{name:'synthetic.docx'}},operations:[{status:'unknown'}]},items=projectPendingItems([],{materials:[],reusable:[]},[],{runs:[]},{records:[],drafts:[]},{tasks:[task]});assert.equal(items[0].kind,'unknown');assert.equal(items[0].onlineId,id);assert.equal(items[0].anchor,'sec-sync');assert.equal(task.operations[0].status,'unknown');
});

test('Today projects real persisted blocked/unknown tasks, links originals and never resolves them through reminders', async testContext => {
  const state = await runtime(testContext);
  let tasks;
  const observe = url => { const params = new URL(url).searchParams; return { foreground: true, observation: tasks.observation(params.get('id'), Number(params.get('index'))) }; };
  const driver = { async open(_record, url) { return { ...observe(url), session: { spaceId: 999, page: 'p1' } }; }, async observe(_session, url) { return observe(url); }, async dispatch(_session, url) { const params = new URL(url).searchParams; await tasks.commit(params.get('id'), Number(params.get('index'))); return observe(url); }, async finish() {} };
  tasks = state.keep(await openControlledTasks(state.facility, state.profile, { list: () => ({ rules: { maxBatch: 2 }, plans: [] }) }, driver));
  const blocked = await tasks.create({ id: randomUUID(), mode: 'local-blocker' });
  const unknown = await tasks.create({ id: randomUUID(), mode: 'lost-ack' });
  await tasks.run({ id: unknown.id }, 'http://127.0.0.1');
  const materials = { list: () => ({ materials: [], reusable: [] }) }, boss = { list: () => [] };
  const today = state.keep(await openTodayItems(state.facility, state.profile, tasks, materials, boss));
  const item = today.list().find(item => item.key === 'task:' + blocked.id + ':0');
  assert.equal(item.anchor, 'task-' + blocked.id);
  await today.remind({ key: item.key, basis: item.basis, deferred: true });
  assert.equal(today.list().find(value => value.key === item.key).deferred, true);
  assert.equal(tasks.list().find(value => value.id === blocked.id).targets[0].status, 'waiting-for-user');
  const unknownItem = today.list().find(item => item.kind === 'unknown');
  await assert.rejects(today.remind({ key: unknownItem.key, basis: unknownItem.basis, deferred: true }));
  await tasks.resolve({ id: blocked.id, index: 0 });
  assert.equal(tasks.list().find(value => value.id === blocked.id).status, 'user-paused');
  assert.equal(today.list().find(value => value.key === item.key).deferred, false);
  await today.close();
  const reopened = state.keep(await openTodayItems(state.facility, state.profile, tasks, materials, boss));
  assert.ok(reopened.list().some(item => item.kind === 'unknown'));
});

test('Today links application unknowns and conversation decisions without inventing an execution result',()=>{
  const applicationId=randomUUID(),conversationId=randomUUID(),draftId=randomUUID(),jobs={runs:[{id:applicationId,revision:2,state:'cancelled',environment:'controlled',reason:'Synthetic unknown',targets:[{receipts:{contact:{status:'unknown'}}}]}]},conversations={records:[{id:conversationId,environment:'controlled',ended:false,descriptor:{company:'Synthetic company'}}],drafts:[{id:draftId,revision:1,conversationId,state:'decision',at:'2026-01-01',required:['薪资'],receipt:'Synthetic pending'}]};
  const items=projectPendingItems([],{materials:[],reusable:[]},[],jobs,conversations);assert.equal(items.length,2);assert.equal(items[0].kind,'unknown');assert.equal(items[0].runId,applicationId);assert.equal(items[0].environment,'controlled');assert.equal(items[1].draftId,draftId);assert.equal(items[1].tab,'inbox');assert.equal(conversations.drafts[0].state,'decision');conversations.records[0].ended=true;assert.equal(projectPendingItems([],{materials:[],reusable:[]},[],jobs,conversations).length,1);
});
