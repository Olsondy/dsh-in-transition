import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { openControlledTasks, tasksHandler } from '../docs/prototypes/workbench/controlled-tasks.js';

const requireHost=createRequire(join(resolve(process.env.DSH_PACKAGE_ROOT),'package.json'));
const host=name=>import(pathToFileURL(requireHost.resolve('@deepseek-ai/'+name)).href);
const [{Context},{default:Storage},{JsonStorageBackend},{DomainFacility}]=await Promise.all(['cordis','dsh-storage','dsh-storage-json','dsh-storage-domain'].map(host));
const owner={principal:{kind:'owner'}},origin='http://127.0.0.1:43080';
const input=(mode='normal',extra={})=>({id:randomUUID(),mode,...extra});

async function fixture(testContext){
  const root=await mkdtemp(join(tmpdir(),'job-workbench-tasks-'));
  const ctx=new Context(),storage=new Storage(ctx),backend=new JsonStorageBackend(root);
  storage.backend.register('json',backend);const facility=new DomainFacility(ctx,{backend:'json'});
  const profile={name:'verification',dir:join(root,'profile')};
  const rules={id:'global',revision:1,actionScope:'confirm',maxBatch:10,maxFollowUps:2,exclusions:[],replyRules:[]};
  let store,foreground=true,dispatches=0,blocked;
  const observation=url=>{const parsed=new URL(url);return {foreground,observation:store.observation(parsed.searchParams.get('id'),Number(parsed.searchParams.get('index')))};};
  const driver={
    async open(_task,url){return {...observation(url),session:{spaceId:77,page:'p1'}};},
    async observe(_session,url){return observation(url);},
    async dispatch(_session,url,signal){
      dispatches++;
      const parsed=new URL(url),id=parsed.searchParams.get('id'),index=Number(parsed.searchParams.get('index'));
      try{await store.commit(id,index);}catch(error){if(error.code==='tasks/controlled-failure')return {foreground,observation:{...store.observation(id,index),state:'failure'}};throw error;}
      if(blocked)await blocked(signal);
      return observation(url);
    },
    async finish(){},
  };
  const stores=[];
  const open=async()=>{store=await openControlledTasks(facility,profile,{list:()=>({rules:structuredClone(rules),plans:[]})},driver);stores.push(store);return store;};
  testContext.after(async()=>{for(const service of stores)await service.close();await facility.closeAll();await backend.close();assert.ok(resolve(root).startsWith(resolve(tmpdir())+sep)&&root.includes('job-workbench-tasks-'));await rm(root,{recursive:true,force:true});});
  return {open,rules,dispatches:()=>dispatches,foreground:value=>{foreground=value;},block:value=>{blocked=value;}};
}

test('explicit finite execution retains durable basis and before/dispatch/after evidence with no load-time dispatch',async testContext=>{
  const fixtureState=await fixture(testContext),store=await fixtureState.open();const created=await store.create(input());
  fixtureState.rules.maxBatch=1;
  assert.equal(fixtureState.dispatches(),0);assert.equal(created.basis.rules.maxBatch,10);
  const result=await store.run({id:created.id},origin);
  assert.equal(result.status,'success');assert.equal(fixtureState.dispatches(),2);
  assert.deepEqual(result.targets[0].evidence.map(item=>item.phase),['before','dispatch','after']);
  await store.run({id:created.id},origin);assert.equal(fixtureState.dispatches(),2);
  await store.close();const reopened=await fixtureState.open();assert.equal(reopened.list()[0].status,'success');assert.equal(fixtureState.dispatches(),2);
});

test('platform-local waiting or missing prerequisites do not prevent other ready targets',async testContext=>{
  const fixtureState=await fixture(testContext),store=await fixtureState.open();
  for(const mode of ['local-blocker','prerequisite-blocked']){
    const created=await store.create(input(mode));const result=await store.run({id:created.id},origin);
    assert.equal(result.targets[1].status,'success');assert.equal(result.targets[0].status,mode==='local-blocker'?'waiting-for-user':'prerequisite-blocked');
    const count=fixtureState.dispatches();await store.resolve({id:created.id,index:0});assert.equal(fixtureState.dispatches(),count);
    assert.equal((await store.run({id:created.id},origin)).status,'success');assert.equal(fixtureState.dispatches(),count+1);
  }
});

test('lost acknowledgements require read-only reconciliation and explicit continuation without repeating completed effects',async testContext=>{
  const fixtureState=await fixture(testContext),store=await fixtureState.open(),created=await store.create(input('lost-ack'));
  const interrupted=await store.run({id:created.id},origin);assert.equal(interrupted.status,'unknown');assert.equal(fixtureState.dispatches(),1);
  await assert.rejects(store.run({id:created.id},origin),{code:'tasks/reconcile-required'});
  await store.close();const reopened=await fixtureState.open();assert.equal(reopened.list()[0].targets[0].status,'unknown');
  const reconciled=await reopened.reconcile({id:created.id},origin);assert.equal(reconciled.status,'user-paused');assert.equal(reconciled.targets[0].status,'success');assert.equal(fixtureState.dispatches(),1);
  assert.equal((await reopened.run({id:created.id},origin)).status,'success');assert.equal(fixtureState.dispatches(),2);
});

test('shared browser ownership rejects a second task while an action is in-flight, even after pause requested',async testContext=>{
  const fixtureState=await fixture(testContext),store=await fixtureState.open(),first=await store.create(input()),second=await store.create(input());
  let entered,release;const started=new Promise(resolve=>{entered=resolve;});
  fixtureState.block(()=>new Promise(resolve=>{release=resolve;entered();}));
  const pending=store.run({id:first.id},origin);await started;
  await store.stop({id:first.id});
  await assert.rejects(store.run({id:second.id},origin),{code:'tasks/browser-busy'});
  release();const paused=await pending;assert.equal(paused.status,'user-paused');assert.equal(fixtureState.dispatches(),1);
  fixtureState.block(null);assert.equal((await store.run({id:second.id},origin)).status,'success');
});

test('cancelled in-flight writes remain unknown until reconciliation and are never described as revoked',async testContext=>{
  const fixtureState=await fixture(testContext),store=await fixtureState.open(),created=await store.create(input());let entered;const started=new Promise(resolve=>{entered=resolve;});
  fixtureState.block(signal=>new Promise((_,reject)=>{entered();signal.addEventListener('abort',()=>reject(new Error('ack lost')),{once:true});}));
  const pending=store.run({id:created.id},origin);await started;await store.stop({id:created.id},true);
  const stopped=await pending;assert.equal(stopped.status,'cancelled');assert.equal(stopped.targets[0].status,'unknown');assert.equal(fixtureState.dispatches(),1);
  await assert.rejects(store.run({id:created.id},origin),{code:'tasks/cancelled'});
  const checked=await store.reconcile({id:created.id},origin);assert.equal(checked.status,'cancelled');assert.equal(checked.targets[0].status,'success');
});

test('foreground loss stops all new dispatches and reconnect/load never resumes a task',async testContext=>{
  const fixtureState=await fixture(testContext),store=await fixtureState.open(),created=await store.create(input());
  fixtureState.foreground(false);const stopped=await store.run({id:created.id},origin);assert.equal(stopped.status,'user-paused');assert.equal(fixtureState.dispatches(),0);
  fixtureState.foreground(true);store.list();assert.equal(fixtureState.dispatches(),0);assert.equal((await store.run({id:created.id},origin)).status,'success');
});

test('controlled write failures differ from unknown outcomes and new-basis attempts retain lineage',async testContext=>{
  const fixtureState=await fixture(testContext),store=await fixtureState.open(),created=await store.create(input('failure'));
  const result=await store.run({id:created.id},origin);assert.equal(result.status,'failure');assert.equal(result.targets[0].status,'failure');assert.equal(result.targets[1].status,'success');
  await assert.rejects(store.create(input('failure',{previousId:created.id})),{code:'tasks/unchanged-basis'});
  fixtureState.rules.maxBatch=5;const next=await store.create(input('failure',{previousId:created.id}));assert.equal(next.previousId,created.id);assert.equal(next.basis.rules.maxBatch,5);assert.equal(store.list().find(item=>item.id===created.id).basis.rules.maxBatch,10);
});

test('owner access, finite configuration, no-lease page writes and fixed local origins fail closed',async testContext=>{
  const fixtureState=await fixture(testContext),store=await fixtureState.open(),created=await store.create(input());const handler=tasksHandler(store);
  assert.equal((await handler('tasks/list',{},undefined,{principal:{kind:'api'}},origin)).error.code,'tasks/forbidden');
  await assert.rejects(store.commit(created.id,0),{code:'tasks/no-lease'});
  await assert.rejects(store.run({id:created.id},'https://recruitment.example'),{code:'tasks/origin'});
  await assert.rejects(store.reconcile({id:created.id},'https://recruitment.example'),{code:'tasks/origin'});
  assert.equal((await handler('tasks/create',{...input(),url:'https://arbitrary.example'},undefined,owner,origin)).error.code,'tasks/invalid');assert.equal(fixtureState.dispatches(),0);
});
