import test from 'node:test';
import { arrangeFitJobs } from '../src/client/jobs/model.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { runtime, owner } from './helpers/runtime.mjs';
import { openBossApplications } from '../src/boss-applications.js';
import { openPersonalMaterials } from '../src/personal-materials.js';
import { openPlanStore } from '../src/plan-store.js';
import { assessmentResumeText, fitHandler, degreeRequirement, onlineResumeText, openJobFit, outsourcingSignal, redactContact, runFitAgent, suggestionFor, validateFitOutput } from '../src/job-fit.js';
import { snapshotPrinciples } from '../src/workbench-principles.js';

const answer=(direction='primary',extra={})=>({direction,summary:'开发服务',reason:'职责对口',matches:[],gaps:[],cautions:[],...extra});
async function fixture(t,generate,online){
  const s=await runtime(t),account={id:randomUUID(),revision:1,state:'observed',session:{spaceId:1,page:'p1'},identityConfirmedAt:new Date().toISOString(),selectedIntent:'one',observation:{login:'observed',displayName:'Synthetic candidate',intentState:'read',intents:[{key:'one',role:'Engineer',city:'Synthetic city',salary:'面议'}]}};
  const items=['alpha','beta','gamma'].map(name=>({platformId:name,url:'https://www.zhipin.com/job_detail/'+name+'.html',title:name,company:'Synthetic '+name,salary:'20-30K',location:'Synthetic city',closed:false}));
  let effects=0,reads=0,broken='';const calls=[];
  const browser={jobs:async(_s,query)=>({foreground:true,identity:account.observation.displayName,jobs:structuredClone(items),querySource:{query,source:'native-expectation',url:'https://www.zhipin.com/web/geek/jobs',observedAt:new Date().toISOString(),role:query.intent.role,city:query.intent.city,salary:{status:'not-applied',label:'',reason:'synthetic'}}}),
    detail:async(_s,job)=>{reads++;if(broken===job.title)throw Error('page failed');return{foreground:true,identity:account.observation.displayName,detail:{platformId:job.platformId,url:job.url,title:job.title,company:job.company,salary:job.salary,companyMeta:{industry:'互联网',funding:null,size:'20-99人'},description:'负责 '+job.title+' 服务开发，熟悉 Node.js；'+(online?'本科及以上学历':'')}};},dispatch:async()=>{effects++;}};
  const plans=s.keep(await openPlanStore(s.facility,s.profile)),materials=s.keep(await openPersonalMaterials(s.facility,s.profile,{}));
  await materials.save({id:randomUUID(),expectedVersion:0,text:'使用 Node.js 开发服务\n13800000000 a@example.com',sourceLabel:'synthetic'});
  const boss={list:()=>[account]},applications=s.keep(await openBossApplications(s.facility,s.profile,boss,{},plans,browser,browser));
  await applications.collect({accountRecordId:account.id,environment:'live'});
  const jobs=applications.list().jobs.sort((a,b)=>a.title.localeCompare(b.title)),ctx={get:name=>name==='agentDefaultModel'?{currentSelection:()=>({provider:'synthetic',model:'default'})}:undefined};
  const open=async()=>s.keep(await openJobFit(s.facility,s.profile,applications,boss,browser,materials,plans,ctx,online,async(_ctx,input,_model,signal)=>{calls.push(input);return generate?generate(input,signal):answer();})),store=await open();
  return{...s,store,open,materials,jobs,calls,effects:()=>effects,reads:()=>reads,breakPage:title=>{broken=title;},assess:(list=jobs)=>store.assess({id:randomUUID(),jobIds:list.map(job=>job.id)})};
}

test('company size alone never becomes a strong outsourcing signal',()=>{
  const job=(size,description='')=>({company:'Synthetic',companyMeta:{size,industry:'互联网'},detail:{description}});
  assert.equal(outsourcingSignal(job('1000-9999人')).level,'possible');
  assert.equal(outsourcingSignal(job('1000-9999人','需驻场')).level,'high');
  assert.equal(outsourcingSignal(job('100-499人','非外包岗位')).level,'none');
  assert.equal(outsourcingSignal(job('100-499人','需驻场')).level,'possible');
  assert.equal(outsourcingSignal(job('10000人以上')).level,'none');
  assert.equal(outsourcingSignal({company:'Synthetic'}).level,'unknown');
});

test('suggestions follow direction, must-have gaps and outsourcing',()=>{
  const none={level:'none'},gap=level=>({requirement:'x',level});
  assert.equal(suggestionFor(answer('primary'),none),'contact');
  assert.equal(suggestionFor(answer('primary',{gaps:[gap('must'),gap('must')]}),none),'saved');
  assert.equal(suggestionFor(answer('primary',{gaps:[gap('plus'),gap('plus')]}),{level:'possible'}),'contact');
  assert.equal(suggestionFor(answer('primary',{matches:Array(5).fill({}),gaps:Array(4).fill(gap('must'))}),none),'contact');
  assert.equal(suggestionFor(answer('primary',{matches:Array(2).fill({}),gaps:Array(4).fill(gap('must'))}),none),'saved');
  assert.equal(suggestionFor(answer('fallback'),none),'saved');
  assert.equal(suggestionFor(answer('unrelated'),none),'skipped');
  assert.equal(suggestionFor(answer('primary'),{level:'high'}),'skipped');
});

test('a stated degree is flagged with its source but never lowers the suggestion',()=>{
  assert.deepEqual(degreeRequirement('岗位要求\n1、统招本科及以上学历，计算机专业'),{level:'本科',quote:'1、统招本科及以上学历'});
  assert.equal(degreeRequirement('硕士及以上学历').level,'硕士');assert.equal(degreeRequirement('学历要求：本科').level,'本科');
  for(const text of ['本科优先','大专及以上，本科及以上优先','大专/本科学历','学历不限','服务博士伦客户',undefined])assert.equal(degreeRequirement(text),null,text);
  const gap=requirement=>({requirement,level:'must'}),none={level:'none'};
  assert.equal(suggestionFor(answer('primary',{gaps:[gap('本科及以上学历'),gap('熟悉 Rust')]}),none),'contact');
  assert.equal(suggestionFor(answer('primary',{gaps:[gap('本科及以上，5年以上 Java 经验'),gap('熟悉 Rust')]}),none),'saved');
});

test('items without verbatim evidence are omitted and counted',()=>{
  const value=validateFitOutput(answer('primary',{matches:[{requirement:'熟悉Node.js',evidence:'使用 Node.js'},{requirement:'熟悉 Node.js',evidence:'十年架构经验'}],gaps:[{requirement:'精通 Rust',level:'must'}]}),{jd:'熟悉 Node.js',personal:'使用 Node.js 开发'});
  assert.equal(value.matches.length,1);assert.equal(value.gaps.length,0);assert.equal(value.omitted,2);
  assert.equal('extra' in validateFitOutput(answer('primary',{extra:'x'}),{jd:'',personal:''}),false);
  assert.throws(()=>validateFitOutput({score:90},{jd:'',personal:''}),{code:'fit/invalid-output'});
  assert.equal(redactContact('138-0000-0000 / +86 13800000000 / a@example.com 2019-2023'),'[手机] / [手机] / [邮箱] 2019-2023');
});

test('assessment reuses saved JDs, isolates model failure and persists without outbound effects',async t=>{
  const s=await fixture(t,input=>{if(input.job.title==='beta')throw Error('model');return answer();});
  const first=await s.assess();assert.equal(first.ready,2);assert.equal(first.failed,1);assert.equal(first.stopped,'');assert.equal(s.reads(),3);
  assert.match(s.calls[0].resume,/Node\.js/);assert.doesNotMatch(s.calls[0].resume,/13800000000|example\.com/);
  await s.assess([s.jobs[0]]);assert.equal(s.reads(),3);
  const rows=s.store.list().assessments;assert.equal(rows.length,3);assert.equal(rows.find(item=>item.jobId===s.jobs[0].id).suggestion,'contact');assert.equal(JSON.stringify(rows).includes('开发服务\\n'),false);
  await s.store.close();const reopened=await s.open();assert.equal(reopened.list().assessments.length,3);assert.equal(s.effects(),0);
});

test('a page failure stops further visits so a verification challenge is not hammered',async t=>{
  const s=await fixture(t);s.breakPage('alpha');const value=await s.assess();
  assert.match(value.stopped,/中断/);assert.equal(s.reads(),1);assert.equal(s.calls.length,0);
});

test('decisions are revisioned, reversible and flag better positions for saved ones',async t=>{
  const s=await fixture(t,input=>answer(input.job.title==='alpha'?'fallback':'primary'));await s.assess();
  const [alpha,beta,gamma]=s.jobs;await s.store.decide({jobId:alpha.id,expectedRevision:0,choice:'saved',note:'备选'});
  const better=()=>s.store.list().assessments.find(item=>item.jobId===alpha.id).better;
  assert.deepEqual(better().sort(),[beta.id,gamma.id].sort());
  await s.store.decide({jobId:beta.id,expectedRevision:0,choice:'skipped'});assert.deepEqual(better(),[gamma.id]);
  await assert.rejects(s.store.decide({jobId:alpha.id,expectedRevision:0,choice:'contact'}),{code:'fit/conflict'});
  await s.store.decide({jobId:alpha.id,expectedRevision:1,choice:null});assert.deepEqual(better(),[]);
  assert.equal((await fitHandler(s.store)('fit/list',{},undefined,{principal:{kind:'api'}})).ok,false);assert.equal((await fitHandler(s.store)('fit/list',{},undefined,owner)).ok,true);
});

test('stopping keeps finished judgements',async t=>{
  let entered;const started=new Promise(resolve=>{entered=resolve;});
  const s=await fixture(t,(input,signal)=>input.job.title==='alpha'?answer():new Promise((_,reject)=>{signal.addEventListener('abort',()=>reject(Error('stop')),{once:true});entered();}));
  const id=randomUUID(),pending=s.store.assess({id,jobIds:s.jobs.map(job=>job.id)});await started;s.store.cancel({id});
  const value=await pending;assert.equal(value.ready,1);assert.match(value.stopped,/已停止/);assert.equal(s.calls.length,2);
});

test('the fit Agent is tool-free, uses its own session and includes the owner screening supplement',async()=>{
  const listeners=new Map();let prompt='';const rules={aiPreferences:{supplements:{screening:'主攻合成方向'}}};
  const ctx={get:()=>({create:async options=>{assert.match(options.sessionId,/^job-fit-/);options.setup({tools:{restrict:value=>assert.deepEqual(value,{allow:[]}),guard(){}},on:(name,fn)=>listeners.set(name,fn)});return{agent:{followup:value=>{prompt=value.content[0].text;},whenIdle:async()=>listeners.get('session/event')({}, {type:'assistant/message',data:{message:{content:[{type:'text',text:JSON.stringify(answer())}]}}}),cancel(){}},dispose:async()=>{}};}})};
  assert.equal((await runFitAgent(ctx,{principles:snapshotPrinciples('screening',rules),job:{},intent:{},resume:'',facts:[]},{provider:'a',model:'b'})).direction,'primary');assert.match(prompt,/主攻合成方向/);
});

test('list arrangement hides only owner-skipped rows and puts suggested contacts first',async()=>{
  const jobs=['a','b','c','d'].map(id=>({id})),suggestion={a:'saved',b:'skipped',c:'contact'};
  const arrange=(list,filter)=>arrangeFitJobs(list,filter,{fitChoice:job=>job.id==='d'?'skipped':suggestion[job.id]||'',fitDecision:job=>job.id==='d'?{choice:'skipped'}:undefined,fitOf:()=>undefined});
  assert.deepEqual([...arrange(jobs,'')].map(job=>job.id),['c','a','b']);assert.deepEqual([...arrange(jobs,'skipped')].map(job=>job.id),['b','d']);
});

test('the BOSS online resume is preferred and completed by the owner list, refreshed daily and survives an unavailable page',async t=>{
  const snapshot={education:[],fields:{advantage:'合成优势'},work:[{organization:'合成公司',title:'工程师',start:'2020-01',end:'2022-03',description:'开发合成服务',achievements:'合成业绩'}],projects:[{organization:'',title:'合成项目',role:'负责人',start:'',end:'',description:'项目内容',achievements:''}]};
  assert.match(onlineResumeText(snapshot),/合成优势[\s\S]*合成公司 \| 工程师 \| 2020-01 至 2022-03\n开发合成服务\n合成业绩[\s\S]*合成项目 \| 负责人\n项目内容/);
  let reads=0,broken=true;const saved={id:randomUUID(),observedAt:'2026-01-01T00:00:00.000Z',snapshot};
  const online={latestResume:identity=>identity==='Synthetic candidate'?saved:null,inspect:async()=>{reads++;if(broken)throw Error('page');saved.observedAt=new Date().toISOString();}};
  const s=await fixture(t,undefined,online);await s.materials.fact({id:randomUUID(),expectedVersion:0,value:'做过无障碍适配'});const first=await s.assess([s.jobs[0]]);
  assert.match(first.notice,/2026-01-01/);assert.equal(first.ready,1);assert.match(s.calls[0].resume,/开发合成服务/);assert.doesNotMatch(s.calls[0].resume,/Node\.js/);assert.equal(s.store.list().assessments[0].basis.resume.name,'BOSS 在线简历');assert.deepEqual(s.calls[0].facts,[{label:'关于我',value:'做过无障碍适配'}]);
  broken=false;assert.equal((await s.assess([s.jobs[0]])).notice,'');await s.assess([s.jobs[0]]);assert.equal(reads,2);
});

test('education, skills and certificates reach the assessment, and a met degree is no longer flagged',async t=>{
  const snapshot={fields:{advantage:'合成优势'},work:[],projects:[]};
  assert.equal(assessmentResumeText(snapshot),onlineResumeText(snapshot));
  let refreshed=0;const saved={id:randomUUID(),observedAt:new Date().toISOString(),snapshot};
  const online={latestResume:()=>saved,inspect:async()=>{refreshed++;saved.snapshot={...snapshot,education:[{school:'合成大学',period:'2016-2020',details:['会计学','本科·全日制']}],skills:'合并报表',certificates:['中级会计师']};}};
  let evidence='本科·全日制';const s=await fixture(t,()=>answer('primary',{matches:[{requirement:'本科及以上学历',evidence}]}),online),job=s.jobs[0];
  await s.assess([job]);assert.equal(refreshed,1);
  assert.match(s.calls[0].resume,/合成大学 \| 会计学 \| 本科·全日制 \| 2016-2020[\s\S]*合并报表[\s\S]*中级会计师[\s\S]*合成优势/);assert.doesNotMatch(onlineResumeText(saved.snapshot),/合成大学|中级会计师/);
  const degree=()=>s.store.list().assessments[0].degree;
  assert.equal(degree(),null);evidence='合成优势';await s.assess([job]);assert.equal(degree().level,'本科');assert.equal(refreshed,1);
});

test('a turn that spends its output on reasoning reports the limit instead of an invalid draft',async()=>{
  const listeners=new Map();let limit;
  const ctx={get:()=>({create:async options=>{limit=options.agentOptions.maxTokens;options.setup({tools:{restrict(){},guard(){}},on:(name,fn)=>listeners.set(name,fn)});return{agent:{followup(){},whenIdle:async()=>listeners.get('session/event')({}, {type:'turn/end',data:{reason:{kind:'max-tokens'}}}),cancel(){}},dispose:async()=>{}};}})};
  await assert.rejects(runFitAgent(ctx,{principles:snapshotPrinciples('screening'),job:{},intent:{},resume:'',facts:[]},{provider:'a',model:'b'}),{code:'conversations/output-limit'});assert.ok(limit>=8000);
});

test('verbose answers are trimmed, deduplicated and never contradict themselves',()=>{
  const jd=Array.from({length:12},(_,i)=>'要求'+String.fromCharCode(65+i)).join('；'),item=i=>'要求'+String.fromCharCode(65+i);
  const value=validateFitOutput(answer('primary',{matches:[...Array(8).keys()].map(i=>({requirement:item(i%6),evidence:'经历'})),gaps:[{requirement:item(0),level:'must'},{requirement:item(9),level:'plus'},{requirement:item(10),level:'must'}]}),{jd,personal:'经历'});
  assert.equal(value.matches.length,5);assert.deepEqual(value.matches.map(row=>row.requirement),[0,1,2,3,4].map(item));assert.deepEqual(value.gaps.map(row=>row.requirement),[item(10),item(9)]);assert.equal(value.omitted,0);
});
