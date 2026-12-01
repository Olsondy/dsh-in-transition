import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { runtime,owner } from './helpers/runtime.mjs';
import { openPersonalMaterials } from '../docs/prototypes/workbench/personal-materials.js';
import { openBossConversations,conversationsHandler } from '../docs/prototypes/workbench/boss-conversations.js';

async function fixture(t){
  const state=await runtime(t),account={id:randomUUID(),revision:1,state:'observed',session:{spaceId:999,page:'p1'},selectedIntent:'one',identityConfirmedAt:new Date().toISOString(),observation:{login:'observed',displayName:'Synthetic candidate',intentState:'read',intents:[{key:'one',role:'Synthetic role',city:'Synthetic city',salary:'面议'}]}};
  const descriptor={name:'Synthetic HR',company:'Synthetic company',title:'HR',avatar:'https://example.invalid/avatar.png'},messages=[{direction:'incoming',text:'请介绍已确认的技术经历',time:'10:00',failed:false}];
  const rules={actionScope:'confirm',maxFollowUps:1,maxBatch:10,exclusions:[],replyRules:[]};let effects=0,mode='none',ended=false;
  const observed=()=>({foreground:mode!=='focus',identity:mode==='account-change'?'Other candidate':account.observation.displayName,rows:[{descriptor,preview:messages.at(-1).text}],selected:{descriptor,positionTitle:'Synthetic role',ended:false,messages:structuredClone(messages)},jobUrl:'https://www.zhipin.com/job_detail/synthetic.html'});
  const browser={account:()=>structuredClone(account),intent:async()=>({...observed(),intentState:'read',intents:structuredClone(account.observation.intents)}),conversations:async()=>observed(),conversation:async()=>observed(),async send(_session,recipient,expected,text){assert.deepEqual(recipient,descriptor);assert.deepEqual(expected,messages);effects++;messages.push({direction:'outgoing',text,time:'10:'+effects,failed:false});if(mode==='lost-ack')throw Error('lost acknowledgement');return observed();}};
  const materials=state.keep(await openPersonalMaterials(state.facility,state.profile,{}));
  const applications={list:()=>({jobs:[{environment:'controlled',accountRecordId:account.id,url:'https://www.zhipin.com/job_detail/synthetic.html',ended}]})};
  const store=state.keep(await openBossConversations(state.facility,state.profile,{list:()=>[account]},materials,{list:()=>({rules:structuredClone(rules)})},applications,browser,browser));
  await store.collect({accountRecordId:account.id,environment:'controlled'});const thread=await store.read({id:store.list().records[0].id});
  const draft=(extra={})=>store.draft({id:randomUUID(),conversationId:thread.id,expectedRevision:store.list().records[0].revision,factIds:[],text:'本人编辑的合成回复',...extra});
  const send=draft=>store.send({id:draft.id,expectedRevision:draft.revision,confirmed:true});
  return{...state,account,descriptor,messages,rules,materials,browser,store,thread,draft,send,effects:()=>effects,mode:value=>{mode=value;},end:()=>{ended=true;}};
}

test('drafts preserve context and confirmed fact versions; preparing never sends',async t=>{
  const s=await fixture(t),material=await s.materials.save({id:randomUUID(),expectedVersion:0,text:'熟悉 JavaScript',sourceLabel:'Synthetic source'}),fact=await s.materials.confirm({id:randomUUID(),expectedVersion:0,material:{id:material.id,version:1},label:'技术经历',value:'熟悉 JavaScript',scope:{purpose:'reply',platform:'boss',context:'*'},confirmed:true});
  const draft=await s.draft({text:undefined,factIds:[fact.id]});assert.match(draft.text,/熟悉 JavaScript/);assert.equal(draft.facts[0].materialVersion,1);assert.equal(s.effects(),0);assert.equal(draft.state,'prepared');
  const result=await s.send(draft);assert.equal(result.state,'success');assert.equal(s.effects(),1);await assert.rejects(s.send(result),{code:'conversations/consent'});
});
test('salary, start and interview answers require human decision and default to this reply only',async t=>{
  const s=await fixture(t);s.messages.push({direction:'incoming',text:'请确认薪资、到岗日期与面试时间',time:'10:01',failed:false});await s.store.read({id:s.thread.id});
  const draft=await s.draft();assert.deepEqual(draft.required,['薪资','到岗','面试时间']);assert.equal(draft.state,'decision');await assert.rejects(s.send(draft),{code:'conversations/consent'});
  const decided=await s.store.decide({id:draft.id,expectedRevision:draft.revision,answer:'本人合成决定：待双方确认具体安排',retain:false,confirmed:true});assert.equal(decided.state,'prepared');assert.equal(s.effects(),0);assert.equal(s.materials.list().reusable.length,0);assert.equal(decided.retention,null);assert.equal((await s.send(decided)).state,'success');
});
test('retention is explicit, sourced and conversation scoped; platform intent never changes',async t=>{
  const s=await fixture(t),draft=await s.draft({text:''}),before=structuredClone(s.account.observation.intents);
  const result=await s.store.decide({id:draft.id,expectedRevision:1,answer:'合成当前回答',retain:true,label:'合成回答',confirmed:true});const fact=s.materials.list().reusable[0];assert.equal(fact.scope.context,'conversation:'+s.thread.id);assert.equal(fact.source.kind,'manual');assert.ok(result.retention);assert.deepEqual(s.account.observation.intents,before);assert.equal(s.effects(),0);
});
test('stale latest messages, account and changed rules prevent sends before dispatch',async t=>{
  const s=await fixture(t),draft=await s.draft();s.messages.push({direction:'incoming',text:'有新问题',time:'10:02',failed:false});assert.equal((await s.send(draft)).state,'stale');assert.equal(s.effects(),0);
  const next=await s.draft();s.account.revision++;await assert.rejects(s.send(next),{code:'conversations/account'});assert.equal(s.effects(),0);
  s.account.revision--;s.rules.actionScope='collect';await assert.rejects(s.send(next),{code:'conversations/rules'});
});
test('unknown results block new sends and reconcile from new outgoing evidence without resend',async t=>{
  const s=await fixture(t),draft=await s.draft();s.mode('lost-ack');const result=await s.send(draft);assert.equal(result.state,'unknown');assert.equal(s.effects(),1);
  const next=await s.draft();await assert.rejects(s.send(next),{code:'conversations/unknown'});const checked=await s.store.reconcile({id:draft.id});assert.equal(checked.state,'success');assert.equal(s.effects(),1);
});
test('scope, withdrawn facts, ended opportunities, finite followups and owner guard fail closed',async t=>{
  const s=await fixture(t),material=await s.materials.save({id:randomUUID(),expectedVersion:0,text:'合成事实',sourceLabel:'Synthetic source'}),fact=await s.materials.confirm({id:randomUUID(),expectedVersion:0,material:{id:material.id,version:1},label:'事实',value:'合成事实',scope:{purpose:'preparation',platform:'all',context:'*'},confirmed:true});
  await assert.rejects(s.draft({factIds:[fact.id]}),{code:'conversations/facts'});const draft=await s.draft();s.end();await assert.rejects(s.send(draft),{code:'conversations/ended'});assert.equal(s.effects(),0);
  const handler=conversationsHandler(s.store);assert.equal((await handler('conversations/list',{},undefined,{principal:{kind:'api'}})).ok,false);assert.equal((await handler('conversations/list',{},undefined,owner)).ok,true);
});

test('finite followups, withdrawn versions and fresh platform intent guard dispatch',async t=>{
  const s=await fixture(t);assert.equal((await s.send(await s.draft())).state,'success');assert.equal((await s.send(await s.draft({text:'合成跟进一次'}))).state,'success');await assert.rejects(s.send(await s.draft({text:'合成跟进两次'})),{code:'conversations/limit'});assert.equal(s.effects(),2);
  const material=await s.materials.save({id:randomUUID(),expectedVersion:0,text:'合成技术事实',sourceLabel:'Synthetic source'}),fact=await s.materials.confirm({id:randomUUID(),expectedVersion:0,material:{id:material.id,version:1},label:'技术',value:'合成技术事实',scope:{purpose:'reply',platform:'boss',context:'*'},confirmed:true});const draft=await s.draft({factIds:[fact.id]});await s.materials.withdraw({id:fact.id,expectedVersion:1});await assert.rejects(s.send(draft),{code:'conversations/facts'});
});

test('changed platform intent blocks a prepared reply without changing saved platform intent',async t=>{
  const s=await fixture(t),draft=await s.draft();s.browser.intent=async()=>({foreground:true,identity:s.account.observation.displayName,intentState:'read',intents:[{...s.account.observation.intents[0],salary:'changed'}]});await assert.rejects(s.send(draft),{code:'conversations/intent'});assert.equal(s.effects(),0);assert.equal(s.account.observation.intents[0].salary,'面议');
});
