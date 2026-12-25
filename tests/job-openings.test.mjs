import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { runtime, owner } from './helpers/runtime.mjs';
import { openBossApplications } from '../src/boss-applications.js';
import { openPersonalMaterials } from '../src/personal-materials.js';
import { openPlanStore } from '../src/plan-store.js';
import { composeGreeting, openJobOpenings, openingsHandler, validateOpeningOutput } from '../src/job-openings.js';
import { isObfuscatedSalary, salaryLabel } from '../src/boss-salary.js';
import { runReplyAgent } from '../src/reply-agent.js';
import { snapshotPrinciples } from '../src/workbench-principles.js';

const model={provider:'synthetic',model:'default',reasoningEffort:'low'};
async function fixture(t,generator,choose,live){
  const s=await runtime(t),account={id:randomUUID(),revision:1,state:'observed',session:{spaceId:999,page:'p1'},identityConfirmedAt:new Date().toISOString(),selectedIntent:'one',observation:{login:'observed',displayName:'Synthetic candidate',intentState:'read',intents:[{key:'one',role:'Engineer',city:'Synthetic city',salary:'面议'}]}};
  const items=['alpha','beta'].map(name=>({platformId:'synthetic-'+name,url:'https://www.zhipin.com/job_detail/synthetic-'+name+'.html',title:name,company:'Synthetic company',salary:'\ue031\ue032-\ue033\ue034K',location:'Synthetic city',closed:false}));
  const details=['JavaScript 前端可访问性开发','Node.js API 缓存优化'];
  let effects=0,reads=0,selected={...model},salary='25-35K·14薪';const calls=[];
  const base=()=>({foreground:true,identity:account.observation.displayName});
  const browser={account:()=>structuredClone(account),jobs:async(_session,query)=>({...base(),jobs:structuredClone(items),querySource:{query,source:'controlled',url:'http://localhost/fixture',observedAt:new Date().toISOString(),role:query.intent.role,city:query.intent.city,salary:{status:'not-applied',label:'',reason:'synthetic'}}}),detail:async(_session,job)=>{reads++;return{...base(),detail:{...job,salary,description:details[items.findIndex(item=>item.platformId===job.platformId)]}};},dispatch:async()=>{effects++;throw Error('outbound forbidden');},send:async()=>{effects++;throw Error('outbound forbidden');}};
  const plans=s.keep(await openPlanStore(s.facility,s.profile)),materials=s.keep(await openPersonalMaterials(s.facility,s.profile,{}));
  const applications=s.keep(await openBossApplications(s.facility,s.profile,{list:()=>[account]}, {},plans,browser,browser));
  await applications.collect({accountRecordId:account.id,environment:'controlled'});
  const jobs=applications.list().jobs.sort((a,b)=>a.title.localeCompare(b.title)),facts=[];
  for(const job of jobs){const value=job.title==='alpha'?'使用 JavaScript 开发前端应用':'使用 Node.js 开发缓存服务',material=await materials.save({id:randomUUID(),expectedVersion:0,text:value+'。未确认解析上下文。',sourceLabel:'synthetic manual fixture'});facts.push(await materials.confirm({id:randomUUID(),expectedVersion:0,material:{id:material.id,version:1},label:'技术经历 '+job.title,value,scope:{purpose:'reply',platform:'boss',context:'job:'+job.id},confirmed:true}));}
  const ctx={get:name=>name==='agentDefaultModel'?{currentSelection:()=>selected}:undefined};
  const generate=async(_ctx,basis,selection,signal)=>{calls.push({basis,selection});return generator?generator(basis,signal):{text:'您好，我'+basis.facts[0].value+'，想了解'+basis.job.description+'的具体职责。',questions:[],citations:[{factId:basis.facts[0].id,quote:basis.facts[0].value}]};};
  const open=async()=>s.keep(await openJobOpenings(s.facility,s.profile,applications,{list:()=>[account]},browser,materials,plans,ctx,generate,choose,live)),store=await open();
  return{...s,store,open,jobs,items,details,browser,applications,materials,facts,plans,account,calls,batch:()=>store.generate({id:randomUUID(),jobIds:jobs.map(job=>job.id)}),effects:()=>effects,reads:()=>reads,setSalary:value=>{salary=value;},setModel:value=>{selected=value;}};
}

test('PUA salaries are masked, visible official detail promotes plaintext and repeated refreshes retain evidence',async t=>{
  const s=await fixture(t);assert.ok(isObfuscatedSalary('\ue031-\ue039K'));assert.ok(isObfuscatedSalary('\u{F0001}K'));assert.equal(salaryLabel('□□K'),'薪资待核对');assert.equal(isObfuscatedSalary('25-35K'),false);
  assert.equal(s.jobs[0].salary,'薪资待核对');assert.match(s.jobs[0].url,/zhipin.com/);
  const detail=await s.applications.detail({jobId:s.jobs[0].id});assert.equal(detail.salary,'25-35K·14薪');assert.equal(detail.detail.salaryEvidence.url,detail.url);
  await s.applications.collect({accountRecordId:s.account.id,environment:'controlled'});
  assert.equal(s.applications.list().jobs.find(job=>job.id===detail.id).salary,detail.salary);
  s.setSalary('\ue031K');assert.equal((await s.applications.detail({jobId:detail.id})).salary,detail.salary);assert.equal(s.effects(),0);
});

test('per-JD tool-free opening generation freezes model, principles, fact versions and immutable history across edits and rewrite',async t=>{
  const s=await fixture(t);const run=await s.batch();assert.equal(run.state,'finished');assert.equal(s.reads(),2);assert.equal(s.calls.length,2);assert.equal(s.effects(),0);
  assert.notEqual(s.store.list().drafts[0].text,s.store.list().drafts[1].text);
  for(const call of s.calls){assert.equal(call.basis.principles.scenario,'opening');assert.ok(call.basis.principles.sections['首次沟通开场白']);assert.deepEqual(call.selection,model);assert.equal(call.basis.facts.length,1);assert.equal(call.basis.facts[0].version,1);assert.ok(call.basis.resumeHighlights[0].unconfirmedContext);assert.ok(call.basis.jdDigest);}
  const before=s.store.list().drafts[0],edited=await s.store.edit({id:before.id,expectedRevision:before.revision,text:'本人编辑的首句'});assert.equal(edited.author,'user');assert.deepEqual(edited.basis,before.basis);
  await assert.rejects(s.store.edit({id:before.id,expectedRevision:before.revision,text:'过期编辑'}),{code:'openings/conflict'});
  s.setModel({provider:'changed',model:'changed'});await s.store.generate({id:randomUUID(),jobIds:[before.jobId],rewriteId:before.id});assert.equal(s.calls.at(-1).basis.rewriteText,'本人编辑的首句');assert.equal(s.store.list().drafts.length,3);assert.deepEqual(s.store.list().drafts.find(item=>item.id===before.id).basis,before.basis);
  await s.store.close();const reopened=await s.open();assert.equal(reopened.list().drafts.length,3);assert.equal(s.calls.length,3);
});

test('missing JD, insufficient scoped facts and unconfirmed hard requirements produce questions without invented claims',async t=>{
  const s=await fixture(t);s.details[0]='';s.details[1]='必须持有特定资格证书';await s.materials.withdraw({id:s.facts[1].id,expectedVersion:1});
  const run=await s.batch();assert.equal(run.rows.length,2);assert.equal(s.calls.length,0);assert.equal(s.effects(),0);
  const drafts=s.store.list().drafts;assert.ok(drafts.every(item=>item.state==='decision'&&!item.text));assert.ok(drafts.some(item=>item.questions.some(text=>text.includes('JD'))));assert.ok(drafts.some(item=>item.questions.some(text=>text.includes('硬条件'))));
});

test('unsupported claims and new commitments cannot publish an opening draft',async t=>{
  const s=await fixture(t,async basis=>({text:'我有99年经验',questions:[],citations:[{factId:basis.facts[0].id,quote:basis.facts[0].value}]}));
  await s.batch();assert.ok(s.store.list().drafts.every(item=>item.state==='failed'&&!item.text));assert.equal(s.effects(),0);
  const basis=s.calls[0].basis;
  const ordinary=validateOpeningOutput({text:'您好，看到岗位侧重前端开发，我'+basis.facts[0].value,questions:[],citations:[{factId:basis.facts[0].id,quote:basis.facts[0].value}]},basis);assert.equal(ordinary.questions.length,0);
  const decision=validateOpeningOutput({text:'我可以明天入职，月薪50K',questions:[],citations:[]},basis);assert.equal(decision.text,'');assert.ok(decision.questions.length);
  assert.throws(()=>validateOpeningOutput({text:'我有丰富经验',questions:[],citations:[{factId:basis.facts[0].id,quote:'伪造引用'}]},basis));
});

test('own greetings are kept verbatim and only a grounded, impersonal job line is added',()=>{
  const greetings=[{id:randomUUID(),fit:'后端',text:'您好\n合成经历 A'},{id:randomUUID(),fit:'前端',text:'您好，合成经历 B'}],jd='负责 Node.js API 缓存优化，团队 5 人';
  const compose=(line,quote='Node.js API 缓存优化',greeting=0)=>composeGreeting({greeting,line,quote},greetings,jd).text;
  assert.equal(compose('想了解缓存优化这块的具体工作。'),'您好\n想了解缓存优化这块的具体工作。\n合成经历 A');
  assert.equal(compose('想了解缓存优化。',undefined,1),'您好，合成经历 B。想了解缓存优化。');
  for(const line of ['','我做过缓存优化','想了解 9 个系统','可以明天入职','x'.repeat(81)])assert.equal(compose(line),greetings[0].text,line);
  assert.equal(compose('想了解缓存优化','不存在的原文'),greetings[0].text);
  assert.throws(()=>compose('',undefined,7),{code:'openings/invalid-output'});
});

test('saved greetings need no confirmed facts and are not blocked by hard requirements',async t=>{
  const seen=[],s=await fixture(t,undefined,async(_ctx,basis)=>{seen.push(basis);return{greeting:1,line:'想了解缓存优化',quote:'缓存优化'};});
  s.details[1]='必须本科，5年以上经验，负责缓存优化';for(const fact of s.facts)await s.materials.withdraw({id:fact.id,expectedVersion:1});
  const rules=s.plans.list().rules,greetings=['后端','前端'].map(fit=>({id:randomUUID(),fit,text:'您好\n合成招呼 '+fit}));
  await s.plans.saveRules({rules:{actionScope:rules.actionScope,maxBatch:10,maxFollowUps:2,exclusions:[],replyRules:[],greetings},expectedRevision:0,scopeConfirmed:true});
  const run=await s.batch();assert.deepEqual(run.rows.map(row=>row.state),['prepared','prepared']);assert.equal(s.calls.length,0);assert.deepEqual(seen[0].facts,[]);
  const texts=s.store.list().drafts.map(item=>item.text).sort();assert.deepEqual(texts,['您好\n合成招呼 前端','您好\n想了解缓存优化\n合成招呼 前端'].sort());
  assert.ok(s.store.list().drafts.every(item=>item.basis.greetingId===greetings[1].id));
  const reads=s.reads();s.browser.detail=async()=>{throw Error('page closed');};assert.equal((await s.batch()).rows[0].state,'prepared');assert.equal(s.reads(),reads);assert.equal(s.effects(),0);
});

test('cancellation stops current and remaining work, preserves prior drafts and loading does not restart',async t=>{
  let started,blocking=false;const entered=new Promise(resolve=>{started=resolve;});
  const s=await fixture(t,async(basis,signal)=>{if(blocking){started();await new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('cancelled')),{once:true}));}return{text:'您好，我'+basis.facts[0].value,questions:[],citations:[{factId:basis.facts[0].id,quote:basis.facts[0].value}]};});
  await s.batch();const old=s.store.list().drafts.map(item=>item.id);blocking=true;const id=randomUUID(),pending=s.store.generate({id,jobIds:s.jobs.map(job=>job.id)});await entered;s.store.cancel({id});assert.equal((await pending).state,'cancelled');assert.equal(s.calls.length,3);assert.equal(s.effects(),0);assert.ok(old.every(key=>s.store.list().drafts.some(item=>item.id===key&&item.state==='prepared')));
  await s.store.close();const reopened=await s.open();assert.equal(reopened.list().generations[0].state,'cancelled');assert.equal(s.calls.length,3);
});

test('current intent, finite limits, model availability, request identity and owner isolation are enforced',async t=>{
  const s=await fixture(t),handler=openingsHandler(s.store);assert.equal((await handler('openings/list',{},undefined,{principal:{kind:'api'}})).ok,false);assert.equal((await handler('openings/list',{},undefined,owner)).ok,true);
  s.account.selectedIntent='changed';await assert.rejects(s.batch(),{code:'openings/scope'});s.account.selectedIntent='one';s.setModel(null);await assert.rejects(s.batch(),{code:'openings/model-unavailable'});s.setModel(model);
  const input={id:randomUUID(),jobIds:[s.jobs[0].id]};await s.store.generate(input);const calls=s.calls.length;await s.store.generate(input);assert.equal(s.calls.length,calls);await assert.rejects(s.store.generate({...input,jobIds:[s.jobs[1].id]}),{code:'openings/conflict'});
  assert.equal(s.effects(),0);
});

test('opening Agent uses an independent tool-free session and the opening principles',async()=>{
  const fact={id:randomUUID(),value:'使用 JavaScript 开发应用'},basis={principles:snapshotPrinciples('opening'),job:{description:'前端可访问性'},facts:[fact],resumeHighlights:[]},listeners=new Map();let prompt='',disposed=0;
  const ctx={get:()=>({create:async options=>{assert.match(options.sessionId,/^job-opening-/);options.setup({tools:{restrict:v=>assert.deepEqual(v,{allow:[]}),guard:fn=>assert.ok(fn())},on:(name,fn)=>listeners.set(name,fn)});return{agent:{followup:value=>{prompt=value.content[0].text;},whenIdle:async()=>listeners.get('session/event')({}, {type:'assistant/message',data:{message:{content:[{type:'text',text:JSON.stringify({text:'我'+fact.value,questions:[],citations:[{factId:fact.id,quote:fact.value}]})}]}}}),cancel(){}},dispose:async()=>{disposed++;}};}})};
  const output=await runReplyAgent(ctx,basis,model);assert.equal(validateOpeningOutput(output,basis).questions.length,0);assert.match(prompt,/首次沟通开场白/);assert.match(prompt,/当前岗位/);assert.equal(disposed,1);
});

test('changed rules or withdrawn facts during generation invalidate results, with no outgoing effects',async t=>{
  let s;s=await fixture(t,async basis=>{await s.materials.withdraw({id:basis.facts[0].id,expectedVersion:1});return{text:'我'+basis.facts[0].value,questions:[],citations:[{factId:basis.facts[0].id,quote:basis.facts[0].value}]};});
  const run=await s.batch();assert.equal(run.state,'failed');assert.equal(s.calls.length,1);assert.equal(s.store.list().drafts[0].state,'failed');assert.equal(s.effects(),0);
});

test('bounded batches and other profiles cannot silently draft saved positions',async t=>{
  const s=await fixture(t),rules=s.plans.list().rules;
  await s.plans.saveRules({rules:{actionScope:rules.actionScope,maxBatch:1,maxFollowUps:2,exclusions:[],replyRules:['自然表达']},expectedRevision:0,scopeConfirmed:true});
  await assert.rejects(s.batch(),{code:'openings/limit'});
  const other=s.keep(await openJobOpenings(s.facility,{...s.profile,dir:s.profile.dir+'-other'},s.applications,{list:()=>[s.account]},s.browser,s.materials,s.plans,{}));assert.deepEqual(other.list(),{drafts:[],generations:[]});assert.equal(s.calls.length,0);
});

test('wrong official detail URL and foreground loss cannot promote salary or start model work',async t=>{
  const s=await fixture(t),original=s.browser.detail;s.browser.detail=async(...args)=>{const value=await original(...args);value.detail.url='https://www.zhipin.com/job_detail/wrong.html';return value;};
  await assert.rejects(s.applications.detail({jobId:s.jobs[0].id}),{code:'applications/target-changed'});assert.equal(s.applications.list().jobs[0].salary,'薪资待核对');
  s.browser.detail=async(...args)=>({...await original(...args),foreground:false});const run=await s.batch();assert.equal(run.state,'failed');assert.equal(s.calls.length,0);assert.equal(s.effects(),0);
});

test('explicit controlled drafting after reload rebinds the authenticated local fixture origin',async t=>{
  const s=await fixture(t);let configured;
  s.browser.configure=origin=>{configured=origin;};
  const result=await openingsHandler(s.store)('openings/generate',{id:randomUUID(),jobIds:[s.jobs[0].id]},undefined,owner,'http://127.0.0.1:43080');
  assert.equal(result.ok,true);assert.equal(result.value.rows[0].state,'prepared');assert.equal(configured,'http://127.0.0.1:43080');assert.equal(s.effects(),0);
});

test('a greeting is sent once, only with confirmation, and an uncertain result locks the position until the owner settles it',async t=>{
  let next={status:'success'},sent=[];const s=await fixture(t);s.browser.greet=async input=>{sent.push(input);if(next instanceof Error)throw next;return next;};
  await s.batch();const [a,b]=s.store.list().drafts,call=(draft,text=draft.text)=>s.store.send({id:draft.id,expectedRevision:draft.revision,text,confirmed:true}),get=id=>s.store.list().drafts.find(item=>item.id===id);
  await assert.rejects(s.store.send({id:a.id,expectedRevision:a.revision,text:a.text}),{code:'openings/invalid'});await assert.rejects(call({...a,revision:a.revision+5}),{code:'openings/conflict'});assert.equal(sent.length,0);
  next={status:'blocked',reason:'合成拦截'};assert.equal((await call(a)).state,'prepared');assert.equal(get(a.id).reason,'合成拦截');
  next={status:'success'};const done=await call(get(a.id),'本人改过的内容');assert.equal(done.state,'sent');assert.equal(done.author,'user');assert.equal(sent.at(-1).text,'本人改过的内容');assert.equal(sent.at(-1).expectedIdentity,'Synthetic candidate');
  const count=sent.length;await assert.rejects(call(get(a.id)),{code:'openings/conflict'});
  await s.store.generate({id:randomUUID(),jobIds:[a.jobId]});await assert.rejects(call(s.store.list().drafts.find(item=>item.jobId===a.jobId&&item.state==='prepared')),{code:'openings/sent'});assert.equal(sent.length,count);
  next=Error('browser died');assert.equal((await call(b)).state,'unknown');await assert.rejects(call(get(b.id)),{code:'openings/conflict'});await assert.rejects(s.store.edit({id:b.id,expectedRevision:get(b.id).revision,text:'x'}),{code:'openings/conflict'});
  assert.equal((await s.store.resolve({id:b.id,expectedRevision:get(b.id).revision,sent:false})).state,'prepared');
});
