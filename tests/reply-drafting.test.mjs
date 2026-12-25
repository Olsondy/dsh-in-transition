import assert from 'node:assert/strict';
import { randomUUID,createHash } from 'node:crypto';
import test from 'node:test';
import { runtime,owner } from './helpers/runtime.mjs';
import { docxFixture } from './helpers/docx.mjs';
import { openResumeStore } from '../src/resume-store.js';
import { openPersonalMaterials } from '../src/personal-materials.js';
import { openBossConversations,conversationsHandler } from '../src/boss-conversations.js';
import { runReplyAgent,validateReplyOutput } from '../src/reply-agent.js';
import { checkReply } from '../src/reply-sources.js';
import { startTrace } from '../src/reply-trace.js';

const model={provider:'synthetic-provider',model:'synthetic-default',reasoningEffort:'low'};
const outputFor=basis=>({text:basis.facts.length?'您好，我'+basis.facts[0].value+'，想进一步了解团队正在解决的问题。':'您好，很高兴交流，方便介绍一下岗位的具体工作内容吗？',questions:[],citations:basis.facts.map(fact=>({factId:fact.id,quote:fact.value}))});
async function fixture(t,generate){
  const state=await runtime(t),account={id:randomUUID(),revision:1,state:'observed',session:{spaceId:999,page:'p1'},identityConfirmedAt:new Date().toISOString(),selectedIntent:'one',observation:{login:'observed',displayName:'Synthetic candidate',intentState:'read',intents:[{key:'one',role:'合成职位',city:'合成城市',salary:'面议'}]}};
  const questions=['请介绍技术经历','请确认薪资、到岗和面试时间','是否持有专业资格证书','你好，可以聊聊吗？'];
  const rows=questions.map((question,index)=>({descriptor:{name:'Synthetic HR '+index,company:'Synthetic company',title:'HR',avatar:'https://example.invalid/'+index+'.png'},messages:[{direction:'incoming',text:question,time:'10:00',failed:false}],jobUrl:'https://www.zhipin.com/job_detail/synthetic-'+index+'.html'}));
  const rules={actionScope:'confirm',maxBatch:4,maxFollowUps:1,exclusions:[],replyRules:[]},calls=[];let selection={...model},effects=0,loseAck=false;
  const base=()=>({foreground:true,identity:account.observation.displayName});
  const observed=row=>({...base(),selected:{descriptor:row.descriptor,positionTitle:'合成职位',messages:structuredClone(row.messages),ended:false},jobUrl:row.jobUrl});
  const browser={account:()=>structuredClone(account),conversations:async()=>({...base(),rows:rows.map(row=>({descriptor:row.descriptor,preview:row.messages.at(-1).text,time:row.messages.at(-1).time}))}),conversation:async(_session,target)=>observed(rows.find(row=>JSON.stringify(row.descriptor)===JSON.stringify(target))),intent:async()=>({...base(),intentState:'read',intents:account.observation.intents}),detail:async(_session,job)=>({...base(),detail:{...job,title:'合成职位',company:'Synthetic company',description:'合成前端岗位上下文',closed:false}}),async send(_session,target,expected,text){const row=rows.find(row=>JSON.stringify(row.descriptor)===JSON.stringify(target));assert.deepEqual(expected,row.messages);effects++;row.messages.push({direction:'outgoing',text,time:'sent-'+effects,failed:false});if(loseAck)throw Error('controlled lost acknowledgement');return observed(row);}};
  const resumes=state.keep(await openResumeStore(state.facility,state.profile,state.attachments)),materials=state.keep(await openPersonalMaterials(state.facility,state.profile,resumes));
  const value='使用 JavaScript 开发前端应用',bytes=await docxFixture(value),resume=await resumes.import({id:randomUUID(),expectedVersion:0,name:'synthetic-reply.docx',mediaType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',data:bytes.toString('base64'),sha256:createHash('sha256').update(bytes).digest('hex')}),parsed=await materials.parse({id:randomUUID(),reference:{id:resume.id,version:1}});
  const ctx={get(name){if(name==='agentDefaultModel')return{currentSelection:()=>selection};if(name==='sessionController')throw Error('global model mutation forbidden');if(name==='llm')return llm;}};
  const llm={listProviders:()=>[{id:'other',name:'Other'},{id:'broken',name:'Broken'}],listModels:async provider=>{if(provider==='broken')throw Error('offline');return[{id:'other-model',name:'Other model'}];},resolveModelInfo:async()=>({reasoning:{efforts:[{id:'high',name:'High'}],defaultEffort:'high'}})};
  const generator=async(_ctx,basis,snapshot,signal,onStream)=>{calls.push({basis:structuredClone(basis),snapshot:{...snapshot}});return generate?generate(basis,snapshot,signal,calls.length,onStream):outputFor(basis);};
  const open=async()=>state.keep(await openBossConversations(state.facility,state.profile,{list:()=>[account]},materials,{list:()=>({rules:structuredClone(rules)})},{list:()=>({jobs:[]})},browser,browser,ctx,generator));const store=await open();
  await store.collect({accountRecordId:account.id,environment:'controlled'});const first=store.list().records.find(record=>record.descriptor.name===rows[0].descriptor.name),fact=await materials.confirm({id:randomUUID(),expectedVersion:0,material:{id:parsed.id,version:1},label:'技术经历',value,scope:{purpose:'reply',platform:'boss',context:'conversation:'+first.id},confirmed:true});
  return{...state,store,open,materials,resumes,fact,rows,account,rules,calls,ctx,browser,effects:()=>effects,model:value=>{selection=value;},loseAck:value=>{loseAck=value;},batch:()=>store.syncDrafts({id:randomUUID(),accountRecordId:account.id,environment:'controlled'}),record:index=>store.list().records.find(record=>record.descriptor.name===rows[index].descriptor.name)};
}

test('batch sync grounds sequential AI drafts in parsed highlights and scoped facts, snapshotting the model once',async t=>{
  let s;s=await fixture(t,async(basis)=>{s.model({provider:'changed',model:'changed'});return outputFor(basis);});const job=await s.batch();assert.equal(job.state,'finished');assert.equal(s.calls.length,4);assert.ok(s.calls.every(call=>JSON.stringify(call.snapshot)===JSON.stringify(model)));assert.equal(s.effects(),0);
  const drafts=s.store.list().drafts;assert.ok(drafts.every(item=>item.state==='prepared'&&item.text));
  const call=s.calls.find(call=>call.basis.facts.length);assert.equal(call.basis.resumeHighlights[0].source.kind,'attachment');assert.ok(call.basis.resumeHighlights[0].text.includes(s.fact.value));assert.match(call.basis.job.description,/合成前端/);assert.equal(call.basis.messages[0].direction,'incoming');
  const rewritten=await s.store.generate({id:randomUUID(),conversationId:s.record(0).id});assert.equal(rewritten.state,'finished');assert.equal(s.calls.at(-1).snapshot.model,'changed');
});
test('sending an edited draft calls no model, and the owner\'s own wording is never bounced',async t=>{
  const s=await fixture(t);await s.batch();const draft=s.store.list().drafts.find(item=>item.conversationId===s.record(0).id),count=s.calls.length;
  const sent=await s.store.send({id:draft.id,expectedRevision:draft.revision,text:'我可以周五面试，期望 30K，谢谢。',confirmed:true});assert.equal(sent.state,'success');assert.equal(sent.text,'我可以周五面试，期望 30K，谢谢。');assert.equal(s.calls.length,count);assert.equal(s.effects(),1);
});
test('stale messages stop direct sends; lost acknowledgement blocks skip/regeneration and reconciles without resend',async t=>{
  const s=await fixture(t);await s.batch();let draft=s.store.list().drafts.find(item=>item.conversationId===s.record(0).id);s.rows[0].messages.push({direction:'incoming',text:'新的技术问题',time:'new',failed:false});assert.equal((await s.store.send({id:draft.id,expectedRevision:draft.revision,confirmed:true})).state,'stale');assert.equal(s.effects(),0);
  await s.store.generate({id:randomUUID(),conversationId:s.record(0).id});draft=s.store.list().drafts.find(item=>item.conversationId===s.record(0).id);s.loseAck(true);const unknown=await s.store.send({id:draft.id,expectedRevision:draft.revision,confirmed:true});assert.equal(unknown.state,'unknown');assert.equal(s.effects(),1);await assert.rejects(s.store.skip({id:s.record(0).id,expectedRevision:s.record(0).revision,skipped:true}),{code:'conversations/unknown'});
  const attempted=await s.store.generate({id:randomUUID(),conversationId:s.record(0).id});assert.equal(attempted.rows[0].state,'failed');assert.equal((await s.store.reconcile({id:draft.id})).state,'success');assert.equal(s.effects(),1);
});
test('skips persist only for their context and reopen never resumes generation',async t=>{
  const s=await fixture(t);await s.batch();const record=s.record(0);await s.store.skip({id:record.id,expectedRevision:record.revision,skipped:true});const count=s.calls.length;await s.batch();assert.equal(s.calls.length,count);await s.store.close();const reopened=await s.open();assert.equal(reopened.list().records.find(item=>item.id===record.id).disposition.skipped,true);assert.equal(s.calls.length,count);
});
test('withdrawn facts during generation invalidate output, and unsupported citations fail closed',async t=>{
  let s;s=await fixture(t,async basis=>{await s.materials.withdraw({id:s.fact.id,expectedVersion:1});return outputFor(basis);});await s.store.collect({accountRecordId:s.account.id,environment:'controlled'});const job=await s.store.generate({id:randomUUID(),conversationId:s.record(0).id});assert.equal(job.rows[0].state,'stale');assert.equal(s.effects(),0);
  assert.throws(()=>validateReplyOutput({text:'编造经历',questions:[],citations:[{factId:randomUUID(),quote:'编造'}]},{facts:[]}),{code:'conversations/invalid-output'});
});
test('explicit cancellation aborts the isolated generation and leaves no resumable background work',async t=>{
  let entered;const started=new Promise(resolve=>{entered=resolve;});const s=await fixture(t,async(_basis,_model,signal)=>{entered();await new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('cancelled')),{once:true}));});
  const id=randomUUID(),pending=s.store.syncDrafts({id,accountRecordId:s.account.id,environment:'controlled'});await started;s.store.cancelDrafting({id});assert.equal((await pending).state,'cancelled');assert.equal(s.store.list().drafts[0].state,'failed');const count=s.calls.length;await s.store.close();const reopened=await s.open();assert.equal(reopened.list().generations[0].state,'cancelled');assert.equal(s.calls.length,count);assert.equal(s.effects(),0);
});
test('missing default, owner guards and model injection are rejected without fallback',async t=>{
  const s=await fixture(t);s.model(null);await assert.rejects(s.batch(),{code:'conversations/model-unavailable'});assert.equal(s.calls.length,0);const handler=conversationsHandler(s.store);assert.equal((await handler('conversations/syncDrafts',{},undefined,{principal:{kind:'api'}})).ok,false);assert.equal((await handler('conversations/list',{},undefined,owner)).ok,true);assert.equal((await handler('conversations/generate',{id:randomUUID(),conversationId:randomUUID(),model},undefined,owner)).error.code,'conversations/invalid');
});
test('reply Agent freezes request routing, has no tools or repeated steps, and always releases its handle',async()=>{
  const fact={id:randomUUID(),value:'使用 JavaScript 开发前端应用'},basis={facts:[fact],messages:[],job:{},resumeHighlights:[]},output=outputFor(basis),listeners=new Map();let disposed=0,prompt='';
  const streamed=[];
  const agents={async create(options){assert.deepEqual(options.agentOptions,{...model,maxTokens:16000});assert.match(options.sessionId,/^job-reply-/);options.setup({tools:{restrict:value=>assert.deepEqual(value,{allow:[]}),guard:guard=>assert.ok(guard({name:'run_code'}))},on:(name,callback)=>listeners.set(name,callback)});assert.deepEqual(await listeners.get('agent/request')({},async()=>({provider:'other',model:'other',reasoningEffort:'high'})),{...model,maxTokens:16000});assert.deepEqual(await listeners.get('agent/pre-step')({step:2},()=>{throw Error('unexpected second step');}),{kind:'reject'});return{agent:{followup(message){prompt=message.content[0].text;},async whenIdle(){const stream=chunk=>listeners.get('agent/assistant-stream')?.({frame:{type:'chunk',chunk}});stream({type:'reasoning-delta',text:'先看'});stream({type:'reasoning-delta',text:'问题'});listeners.get('session/event')({}, {type:'assistant/message',data:{message:{content:[{type:'text',text:JSON.stringify(output)}]}}});},cancel(){}},dispose:async()=>{disposed++;}};}};
  assert.deepEqual(await runReplyAgent({get:name=>name==='agents'?agents:undefined},basis,model,undefined,event=>streamed.push(event.text)),output);assert.deepEqual(streamed,['先看','问题']);assert.equal(disposed,1);assert.match(prompt,/只输出 JSON/);
});

test('an unread skipped row stays skipped until its preview/time changes, including identical new wording',async t=>{
  const s=await fixture(t),record=s.record(0);await s.store.skip({id:record.id,expectedRevision:record.revision,skipped:true});await s.batch();assert.equal(s.calls.filter(call=>call.basis.facts.some(fact=>fact.id===s.fact.id)).length,0);
  s.rows[0].messages.push({...s.rows[0].messages[0],time:'11:00'});await s.batch();assert.equal(s.calls.filter(call=>call.basis.facts.some(fact=>fact.id===s.fact.id)).length,1);
});
test('direct send stores sending before dispatch',async t=>{
  const s=await fixture(t);await s.batch();const draft=s.store.list().drafts.find(item=>item.conversationId===s.record(0).id),original=s.browser.send;let observedSending=false;s.browser.send=async(...args)=>{observedSending=s.store.list().drafts.find(item=>item.id===draft.id).state==='sending';return original(...args);};
  assert.equal((await s.store.send({id:draft.id,expectedRevision:draft.revision,confirmed:true})).state,'success');assert.equal(observedSending,true);
});
test('an in-flight generation id is idempotent and cannot be reused for a different thread',async t=>{
  let entered,release;const started=new Promise(resolve=>{entered=resolve;}),gate=new Promise(resolve=>{release=resolve;});const s=await fixture(t,async basis=>{entered();await gate;return outputFor(basis);}),input={id:randomUUID(),conversationId:s.record(0).id},first=s.store.generate(input);await started;const repeat=s.store.generate(input);await assert.rejects(s.store.generate({...input,conversationId:s.record(1).id}),{code:'conversations/conflict'});release();assert.deepEqual(await first,await repeat);assert.equal(s.calls.length,1);
});
test('finite batches progress past unchanged ready rows without repeatedly consuming the limit',async t=>{
  const s=await fixture(t);s.rules.maxBatch=1;for(let index=0;index<5;index++){const job=await s.batch();assert.ok(job.rows.length<=1);}assert.equal(new Set(s.store.list().drafts.map(draft=>draft.conversationId)).size,4);assert.equal(s.calls.length,4);assert.equal(s.effects(),0);
});
test('a concurrent inline edit during fresh-message verification prevents dispatch and preserves the newer text',async t=>{
  const s=await fixture(t);await s.batch();const draft=s.store.list().drafts.find(item=>item.conversationId===s.record(0).id),original=s.browser.conversation;let entered,release;const started=new Promise(resolve=>{entered=resolve;}),gate=new Promise(resolve=>{release=resolve;});s.browser.conversation=async(...args)=>{entered();await gate;return original(...args);};const sending=s.store.send({id:draft.id,expectedRevision:draft.revision,confirmed:true});await started;await s.store.edit({id:draft.id,expectedRevision:draft.revision,text:'本人在另一个页面修正的回复'});release();await assert.rejects(sending,{code:'conversations/conflict'});assert.equal(s.effects(),0);assert.equal(s.store.list().drafts.find(item=>item.id===draft.id).text,'本人在另一个页面修正的回复');
});
test('job wording that merely resembles a commitment keeps the draft, and an unsupported sentence is rewritten once then shown',async t=>{
  const plain='您好，方便的。看到岗位也负责内部工具，入职后主要负责哪块业务？',claim='我目前已经离职，可以随时沟通。';let output={text:plain,questions:[],citations:[]};
  const s=await fixture(t,async()=>output),id=s.record(1).id,draft=()=>s.store.list().drafts.find(item=>item.conversationId===id),run=()=>s.store.generate({id:randomUUID(),conversationId:id});
  await run();assert.deepEqual([draft().state,draft().text,draft().claims],['prepared',plain,[]]);assert.equal(s.calls.length,1);
  output={text:'您好，还在看机会。'+claim+'方便介绍一下业务吗？',questions:[],citations:[]};await run();
  assert.equal(s.calls.length,3);assert.deepEqual(s.calls[2].basis.unsupported.sentences,[claim]);assert.deepEqual([draft().state,draft().text,draft().claims],['decision',output.text,[claim]]);
  await assert.rejects(s.store.send({id:draft().id,expectedRevision:draft().revision,confirmed:true}),{code:'conversations/consent'});await assert.rejects(s.store.send({id:draft().id,expectedRevision:draft().revision,text:output.text,confirmed:true}),{code:'conversations/claims'});assert.equal(s.effects(),0);
  const latest=draft();const dropped=await s.store.resolve({id:latest.id,expectedRevision:latest.revision,sentence:claim,keep:false});assert.deepEqual([dropped.state,dropped.text],['prepared','您好，还在看机会。方便介绍一下业务吗？']);
  await run();const again=draft(),kept=await s.store.resolve({id:again.id,expectedRevision:again.revision,sentence:claim,keep:true});assert.deepEqual([kept.state,kept.claims],['prepared',[]]);
  const count=s.calls.length;await run();assert.equal(s.calls.length,count+1);assert.equal(draft().state,'prepared');
  assert.equal((await s.store.send({id:draft().id,expectedRevision:draft().revision,confirmed:true})).state,'success');
});
test('opening a conversation drafts only what still waits; a legacy empty decision is drafted again',async t=>{
  const s=await fixture(t),id=s.record(0).id,auto=async()=>(await s.store.generate({id:randomUUID(),conversationId:id,auto:true})).rows[0].state;
  assert.equal(await auto(),'prepared');assert.equal(await auto(),'unchanged');assert.equal(s.calls.length,1);
  const draft=s.store.list().drafts[0];await s.store.send({id:draft.id,expectedRevision:draft.revision,confirmed:true});assert.equal(await auto(),'unchanged');assert.equal(s.calls.length,1);
});
test('sending waits for another conversation being read instead of failing',async t=>{
  const s=await fixture(t);await s.batch();const draft=s.store.list().drafts.find(item=>item.conversationId===s.record(0).id),original=s.browser.conversation;let entered,release;const started=new Promise(resolve=>{entered=resolve;}),gate=new Promise(resolve=>{release=resolve;});
  s.browser.conversation=async(...args)=>{entered();await gate;return original(...args);};
  const drafting=s.store.generate({id:randomUUID(),conversationId:s.record(1).id});await started;const sending=s.store.send({id:draft.id,expectedRevision:draft.revision,confirmed:true});release();assert.equal((await sending).state,'success');assert.equal((await drafting).state,'finished');
});

test('the owner can follow a run step by step, and its reasoning stays with the draft it produced',async t=>{
  let s,seen;s=await fixture(t,async(basis,_model,_signal,count,onStream)=>{
    onStream({type:'start'});onStream({type:'reasoning-delta',text:'第'+count+'次思考'});seen=s.store.progress().run;onStream({type:'text-delta',text:'{"plan":"思路'+count+'",'});
    return count===1?{...outputFor(basis),text:'您好，我期望 30K。'}:outputFor(basis);
  });
  const conversationId=s.record(0).id;assert.equal(s.store.progress().run,null);assert.deepEqual(s.store.trace({conversationId}),{trace:null});
  await s.store.generate({id:randomUUID(),conversationId});
  assert.equal(seen.conversationId,conversationId);assert.equal(seen.steps.at(-1).text,'第2次思考');assert.equal(seen.steps.at(-1).done,false);assert.equal(s.store.progress().run,null);
  const {trace}=s.store.trace({conversationId}),draft=s.store.list().drafts.find(item=>item.conversationId===conversationId);
  assert.deepEqual(trace.steps.map(step=>[step.kind,step.text,step.unsupported,step.done]),[['read','',undefined,true],['job','',undefined,true],['think','第1次思考',undefined,true],['plan','思路1',undefined,true],['write','',undefined,true],['think','第2次思考',1,true],['plan','思路2',undefined,true],['write','',undefined,true]]);
  assert.equal(trace.draftId,draft.id);assert.deepEqual(Object.keys(s.record(0).trace).sort(),['at','draftId','ms','plan']);assert.equal(s.record(0).trace.plan,'思路2');
  await s.store.say({id:randomUUID(),conversationId,text:'短一点'});const after=s.store.trace({conversationId}).trace;
  assert.deepEqual(after.steps.map(step=>step.kind),['think','plan','write']);assert.notEqual(after.draftId,draft.id);
});
test('a failed run keeps its steps; a failed change keeps the ones of the draft still shown',async t=>{
  let fails=true;const s=await fixture(t,async basis=>{if(fails)throw Error('down');return outputFor(basis);}),conversationId=s.record(0).id;
  await s.store.generate({id:randomUUID(),conversationId});let trace=s.store.trace({conversationId}).trace;assert.equal(trace.draftId,s.store.list().drafts[0].id);assert.equal(trace.steps.at(-1).kind,'think');
  fails=false;await s.store.generate({id:randomUUID(),conversationId});trace=s.store.trace({conversationId}).trace;
  fails=true;await s.store.say({id:randomUUID(),conversationId,text:'短一点'});assert.deepEqual(s.store.trace({conversationId}).trace,trace);
});
test('the model picked for replies applies from the next run, survives a reopen and changes nothing in DSH',async t=>{
  const s=await fixture(t),conversationId=s.record(0).id,run=()=>s.store.generate({id:randomUUID(),conversationId});
  assert.deepEqual(s.store.list().model,{chosen:{},inherited:model});
  assert.deepEqual((await s.store.models()).groups,[{id:'other',name:'Other',models:[{id:'other-model',name:'Other model',efforts:[{id:'high',name:'High'}],defaultEffort:'high'}]}]);
  await s.store.chooseModel({reasoningEffort:'high'});await run();assert.deepEqual(s.calls.at(-1).snapshot,{...model,reasoningEffort:'high'});
  await s.store.chooseModel({provider:'other',model:'other-model'});await run();assert.deepEqual(s.calls.at(-1).snapshot,{provider:'other',model:'other-model'});
  assert.throws(()=>s.store.chooseModel({provider:'other'}),{code:'conversations/invalid'});
  await s.store.close();const reopened=await s.open();assert.deepEqual(reopened.list().model,{chosen:{provider:'other',model:'other-model'},inherited:model});
  await reopened.chooseModel({provider:'gone',model:'gone'});await assert.rejects(reopened.generate({id:randomUUID(),conversationId}),{code:'conversations/model-unavailable'});
  await reopened.chooseModel({});await reopened.generate({id:randomUUID(),conversationId});assert.deepEqual(s.calls.at(-1).snapshot,model);
});
test('a model that hides its reasoning is followed through the plan it writes first',()=>{
  const trace=startTrace('c'),write=text=>trace.stream({type:'text-delta',text}),shown=()=>trace.view().steps.map(step=>[step.kind,step.text]);
  trace.step('think');trace.stream({type:'start'});write('{"pl');assert.deepEqual(shown(),[['think','']]);
  write('an":"对方在问经历，\\');assert.deepEqual(shown(),[['think',''],['plan','对方在问经历，']]);
  write('n先回答');assert.equal(shown()[1][1],'对方在问经历，\n先回答');write('。","text":"您好');write('。"}');assert.deepEqual(shown().map(([kind])=>kind),['think','plan','write']);
  trace.stream({type:'start'});trace.stream({type:'reasoning-delta',text:'重来'});write('{"plan":"x');assert.deepEqual(shown().slice(3),[['think','重来'],['plan','x']]);
  const {plan,...output}=checkReply({plan:'只给本人看',text:'您好。',questions:[],citations:[]},{facts:[],messages:[],job:{}});assert.equal(plan,undefined);assert.equal(output.text,'您好。');
});
