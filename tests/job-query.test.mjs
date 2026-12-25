import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { parseHTML } from 'linkedom';
import test from 'node:test';
import { applicationFixture } from './applications.test.mjs';
import { readBossJobQueryDOM } from '../src/boss-job-query.js';
import { createBossLiveBrowser } from '../src/boss-live-browser.js';
import { performBossOperation } from '../src/boss-live-operations.js';

const client = await readFile(new URL('../src/client.js', import.meta.url), 'utf8');
const sourceFor = runInNewContext('(' + client.match(/function jobSourceForScope\([\s\S]*?\n      }/)[0] + ')');
const matches = runInNewContext('(' + client.match(/function jobMatchesScope\([\s\S]*?\n      }/)[0] + ')', {jobSourceForScope:sourceFor});

test('Host fixes distinct intent queries and keeps stable position IDs and separate provenance', async t => {
  const state = await applicationFixture(t), original = state.browser.jobs, queries = [];
  state.browser.jobs = async (session, query, signal) => { queries.push(structuredClone(query)); return original(session, query, signal); };
  const first = (await state.collect()).jobs;
  const proposal = await state.prepare(first);
  await state.store.run({id:proposal.id,expectedRevision:1,confirmed:true});
  const one = structuredClone(state.account.observation.intents[0]);
  state.account.observation.intents.push({key:'two',role:'另一合成职位',city:'另一合成城市',salary:'20K-50K'});
  state.account.selectedIntent = 'two'; state.account.revision++;
  const second = (await state.collect()).jobs;
  assert.notDeepEqual(queries[0].intent, queries[1].intent);
  assert.deepEqual(queries[1].intent, state.account.observation.intents[1]);
  assert.equal(queries[1].accountRecordId, state.account.id);
  assert.equal(queries[1].accountRevision, state.account.revision);
  assert.notEqual(queries[0].id, queries[1].id);
  assert.deepEqual(first.map(x=>x.id).sort(), second.map(x=>x.id).sort());
  for (const job of second) { assert.equal(job.querySources.length,2); assert.equal(matches(job,state.account,one),true); assert.equal(matches(job,state.account,queries[1].intent),true); }
  const repeated = await state.prepare(second);
  await state.store.run({id:repeated.id,expectedRevision:1,confirmed:true});
  assert.equal(state.calls.length,2,'query changes must preserve contact deduplication');
  assert.equal(state.store.list().runs.find(x=>x.id===proposal.id).targets[0].receipts.contact.status,'success');
});

test('unconfirmed or altered query provenance and mid-read account changes never enter storage',async t=>{
  for(const change of [value=>{delete value.querySource;},value=>{value.querySource.city='Wrong city';},value=>{value.querySource.query.intent.role='Wrong role';},value=>{value.querySource.query.id=randomUUID();},value=>{value.jobs[1].url='https://example.invalid/job_detail/evil.html';}]){
    const s=await applicationFixture(t),original=s.browser.jobs;
    s.browser.jobs=async(...args)=>{const value=await original(...args);change(value);return value;};
    await assert.rejects(s.collect());assert.deepEqual(s.store.list().jobs,[]);
  }
  const s=await applicationFixture(t),original=s.browser.jobs;
  s.browser.jobs=async(...args)=>{const value=await original(...args);s.account.selectedIntent=null;s.account.revision++;return value;};
  await assert.rejects(s.collect(),{code:'applications/account-changed'});assert.equal(s.store.list().jobs.length,0);
});

test('current list excludes other account observations, changed intents and legacy unscoped positions',async t=>{
  const s=await applicationFixture(t),job=(await s.collect()).jobs[0],intent=s.account.observation.intents[0];
  assert.equal(matches(job,s.account,intent),true);
  assert.equal(matches(job,{...s.account,id:randomUUID()},intent),false);
  assert.equal(matches(job,{...s.account,accountObservationId:randomUUID()},intent),false);
  for(const key of ['key','role','city','salary']) assert.equal(matches(job,s.account,{...intent,[key]:'Different'}),false);
  const {querySources,...legacy}=job;
  assert.equal(matches(legacy,s.account,intent),false);
  assert.equal(matches(job,null,intent),false);
  assert.equal(matches(job,s.account,null),false);
  s.account.observation.intents.push({key:'two',role:'Different',city:'Other',salary:'面议'});s.account.selectedIntent='two';s.account.revision++;
  await assert.rejects(s.prepare([job]),{code:'applications/query-mismatch'});
  s.account.selectedIntent=null;
  let reads=0;s.browser.jobs=async()=>{reads++;};
  await assert.rejects(s.collect(),{code:'applications/prerequisite'});assert.equal(reads,0);
});

test('Client switches account and intent with clean selection and moves unscoped rows to history',async t=>{
  const s=await applicationFixture(t),job=(await s.collect()).jobs[0];
  const legacy={...structuredClone(job),id:randomUUID(),title:'Legacy position',querySources:[]};
  const other={...structuredClone(job),id:randomUUID(),accountRecordId:randomUUID(),title:'Other account position'};
  const state={environment:'controlled',jobs:[job,legacy,other],runs:[],selected:[],scopeKey:'',view:'current',actions:[],loaded:true};
  const controlled={key:'fixture-intent',role:'合成职位',city:'合成城市',salary:'面议'};
  job.querySources[0].query.intent=controlled;
  job.querySources[0].query.accountObservationId=s.account.id;
  const filterLocalJobs=runInNewContext('('+client.match(/function filterLocalJobs\([\s\S]*?\n      }/)[0]+')');
  const context={applicationState:state,openingState:{running:null},renderOpeningDrafts:()=>'',fitState:{running:null,message:''},arrangeFitJobs:jobs=>jobs,fitTargets:(_jobs,selected)=>selected,fitBadges:()=>'',renderFit:()=>'',renderFitDecision:()=>'',icon:()=>'',renderJobMetadata:()=>'',filterLocalJobs,jobSalary:value=>value,controlledAccountId:s.account.id,latestBoss:()=>s.account,resumesState:{records:[]},jobMatchesScope:matches,jobSourceForScope:sourceFor,esc:value=>String(value??''),platformTag:()=>'',helpInfo:()=>'',actionLabel:value=>value,outcomeLabel:value=>value};
  const start=client.indexOf('function renderJobs(){'),end=client.indexOf('/* -------------------- Tab 3:',start);
  const render=runInNewContext('('+client.slice(start,end).trim()+')',context);
  let html=render();assert.ok(html.includes(job.title));assert.ok(!html.includes(legacy.title));assert.ok(!html.includes(other.title));
  state.view='history';html=render();assert.ok(html.includes(legacy.title));assert.ok(html.includes(other.title));
  state.selected=[job.id];state.confirm=randomUUID();state.approved=true;state.active=job.id;
  state.environment='live';html=render();assert.equal(state.selected.length,0);assert.equal(state.confirm,null);assert.equal(state.approved,false);assert.equal(state.active,null);assert.equal(state.view,'current');
  state.selected=[job.id];state.approved=true;state.confirm=randomUUID();s.account.selectedIntent=null;
  html=render();assert.equal(state.selected.length,0);assert.equal(state.confirm,null);assert.equal(state.approved,false);
});

test('browser adapter carries the full Host query and cancellation signal',async()=>{
  let captured;const signal=new AbortController().signal;
  const browser=createBossLiveBrowser(async(script,actualSignal)=>{captured=script;assert.equal(actualSignal,signal);return {};});
  const query={id:randomUUID(),intent:{key:'two',role:'Synthetic role',city:'Synthetic city',salary:'20K-50K'}};
  await browser.jobs({spaceId:1,page:'p1'},query,signal);
  assert.ok(captured.includes(JSON.stringify(query)));
  const unavailable=createBossLiveBrowser(async()=>{throw Error('tasks/browser-unavailable');});
  await assert.rejects(unavailable.jobs({spaceId:1,page:'p1'},query,signal),error=>error.code==='applications/query-unconfirmed'&&error.message.includes('重新打开 BOSS'));
});

function domFixture({active=false,duplicate=false,salary='20-50K',oldSalary=false}={}) {
  const {document}=parseHTML(`<html><body><nav class="nav-figure"><span class="label-text">Synthetic Candidate</span></nav><section class="resume-item"><h3>期望职位</h3><div class="resume-expectList"><div class="expect-item"><span class="expect-job">Synthetic role</span><span class="expect-city">Synthetic city</span><span class="expect-salary">${salary}</span></div></div></section><div class="c-expect-select"><a class="synthesis ${active?'':'active'}">推荐</a><div class="expect-list"><a class="expect-item ${active?'active':''}"><span class="text-content">Synthetic role(Synthetic city)</span></a>${duplicate?'<a class="expect-item">Synthetic role(Synthetic city)</a>':''}</div></div><div class="condition-filter-select"><div class="current-select">${oldSalary?'10-20K':'薪资待遇'}</div><ul><li ka="sel-job-rec-salary-0">不限</li><li ka="sel-job-rec-salary-406">20-50K</li></ul></div><li class="job-card-box"><a class="job-name" href="https://www.zhipin.com/job_detail/old.html">Old position</a><span class="company-name">Synthetic company</span></li></body></html>`);
  for(const node of document.querySelectorAll('*')){node.getClientRects=()=>[{}];Object.defineProperty(node,'innerText',{get:()=>node.textContent,configurable:true});}
  document.visibilityState='visible';document.hasFocus=()=>true;let pathname='/web/geek/jobs',clicks=[];
  const evaluate=(fn,argument)=>structuredClone(runInNewContext('('+fn.toString()+')(argument)',{document,argument,URL,crypto:{randomUUID},location:{origin:'https://www.zhipin.com',pathname,href:'https://www.zhipin.com'+pathname},getComputedStyle:()=>({visibility:'visible'})}));
  const page={evaluate:async(fn,arg)=>evaluate(fn,arg),goto:async url=>{pathname=new URL(url).pathname;},cdp:async()=>{},hover:async()=>{},waitForFunction:async(fn,arg)=>{if(!evaluate(fn,arg))throw Error('condition not confirmed');},click:async selector=>{
    clicks.push(selector);
    if(selector.includes('data-jw-expect')){document.querySelector('.synthesis').classList.remove('active');document.querySelector('.expect-list .expect-item').classList.add('active');document.querySelector('.job-name').setAttribute('href','https://www.zhipin.com/job_detail/selected.html');}
    else if(selector.includes('sel-job-rec-salary')){const node=document.querySelector(selector.replace('loc=css:',''));document.querySelector('.current-select').textContent=node.innerText==='不限'?'薪资待遇':node.innerText;document.querySelector('.job-name').setAttribute('href','https://www.zhipin.com/job_detail/filtered.html');}
    else throw Error('unexpected click');
  }};
  const query={id:randomUUID(),accountRecordId:randomUUID(),accountObservationId:randomUUID(),accountRevision:1,identityDigest:'synthetic',expectedIdentity:'Synthetic Candidate',intent:{key:'0',role:'Synthetic role',city:'Synthetic city',salary}};
  const helpers={listTaskSpaces:async()=>[{id:1,ownership:'agent'}],taskSpace:async()=>({page:()=>page})};
  return {document,page,query,helpers,clicks,evaluate,run:()=>performBossOperation({operation:'jobs',session:{spaceId:1,page:'p1'},query},helpers)};
}

test('native intent and salary DOM distinguish active exact role/city from the recommendation feed',()=>{
  const s=domFixture();let value=s.evaluate(readBossJobQueryDOM,s.query.intent);
  assert.equal(value.active,false);assert.equal(value.matches,1);
  assert.equal(s.evaluate(readBossJobQueryDOM,{...s.query.intent,city:'Other'}).matches,0);
  assert.equal(domFixture({duplicate:true}).evaluate(readBossJobQueryDOM,s.query.intent).matches,2);
  assert.equal(s.evaluate(readBossJobQueryDOM,{...s.query.intent,salary:'20K – 50K'}).salaryOption.label,'20-50K');
  assert.equal(s.evaluate(readBossJobQueryDOM,{...s.query.intent,salary:'30-40K'}).salaryOption,null);
});

test('production native selection confirms role/city, applies equivalent salary range and reads refreshed cards',async()=>{
  const s=domFixture({salary:'20K-50K'}),value=await s.run();
  assert.equal(value.querySource.source,'native-expectation');assert.equal(value.querySource.salary.status,'applied');
  assert.equal(value.querySource.role,s.query.intent.role);assert.equal(value.querySource.city,s.query.intent.city);
  assert.equal(value.jobs[0].platformId,'filtered');assert.equal(s.clicks.length,2);
});

test('salary enum mismatch stays usable and clears a stale salary filter',async()=>{
  const s=domFixture({salary:'30-40K',oldSalary:true}),value=await s.run();
  assert.equal(value.querySource.salary.status,'not-applied');assert.match(value.querySource.salary.reason,/无精确/);
  assert.equal(value.jobs[0].platformId,'filtered');assert.ok(s.clicks[1].includes('salary-0'));
});

test('missing native entry, ineffective click and stale cards block without reading an unconditional feed',async()=>{
  for(const mode of ['missing','duplicate','ineffective','stale-cards']){
    const s=domFixture({duplicate:mode==='duplicate'});
    if(mode==='missing')s.document.querySelector('.expect-list').remove();
    if(mode==='ineffective')s.page.click=async()=>{};
    if(mode==='stale-cards')s.page.click=async()=>{s.document.querySelector('.synthesis').classList.remove('active');s.document.querySelector('.expect-list .expect-item').classList.add('active');};
    await assert.rejects(s.run(),{code:'applications/query-unconfirmed'});
  }
});
