import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { parseHTML } from 'linkedom';
import { readBossJobsDOM } from '../src/boss-jobs-dom.js';
import { openBossApplications } from '../src/boss-applications.js';
import { openBossFixture } from '../src/boss-fixture.js';
import { applicationFixture } from './applications.test.mjs';
import { runtime } from './helpers/runtime.mjs';

const baseUrl='https://www.zhipin.com/job_detail/synthetic.html';
function observe(body,kind='jobs',foreground=true){
  const{document}=parseHTML('<html><body><nav class="nav-figure"><span class="label-text">Synthetic candidate</span></nav>'+body+'</body></html>');
  for(const node of document.querySelectorAll('*')){node.getClientRects=()=>node.closest('[hidden]')?[]:[{}];Object.defineProperty(node,'innerText',{get:()=>node.textContent});}
  document.visibilityState='visible';document.hasFocus=()=>foreground;
  return structuredClone(runInNewContext('('+readBossJobsDOM.toString()+')(kind)',{document,kind,URL,location:{href:baseUrl},getComputedStyle:()=>({visibility:'visible'})}));
}
const card=(labels='',extra='')=>'<li class="job-card-box"><div class="job-info"><a class="job-name" href="'+baseUrl+'">Synthetic position</a><span class="job-salary">\ue031K</span><ul class="tag-list">'+labels+'</ul>'+extra+'</div><div class="job-card-footer"><a class="boss-info" href="/gongsi/synthetic.html"><span class="boss-name">Synthetic company</span><span class="boss-online-icon"></span></a><span class="company-location">Synthetic city</span></div></li>';
const detail='<div class="job-primary"><div class="name"><h1>Synthetic position</h1><span class="salary">25-35K</span></div><span class="text-experiece">3-5年</span><span class="text-degree">本科</span><div class="job-tags"><span>五险一金</span></div></div><aside class="sider-company"><div class="company-info"><a href="/gongsi/synthetic.html">Synthetic company</a></div><p><i class="icon-stage"></i>B轮</p><p><i class="icon-scale"></i>100-499人</p><p><i class="icon-industry"></i><a>软件开发</a></p></aside><div class="job-detail"><div class="job-sec-text">Synthetic JD</div><div class="job-boss-info"><h2 class="name">Synthetic recruiter<i class="icon-vip"></i><span class="boss-active-time">刚刚活跃</span></h2><div class="boss-info-attr">Synthetic company<em class="vdot"></em>HR</div></div></div>';

test('verified visible card thresholds and bounded skill tags exclude missing fields and company identity is not recruiter',()=>{
  const labels=['3-5年','本科','React','React','Node.js','TypeScript','HTML','CSS','SQL','Redis'].map(value=>'<li>'+value+'</li>').join('');
  const job=observe(card(labels+'<li hidden>硕士</li>')).jobs[0];
  assert.equal(job.education,'本科');assert.equal(job.experience,'3-5年');assert.deepEqual(job.tags,['React','Node.js','TypeScript','HTML','CSS','SQL']);
  assert.equal(job.company,'Synthetic company');assert.equal(job.recruiter,null);assert.equal(job.activity,null);assert.equal(job.companyMeta,null);
  const empty=observe(card()).jobs[0];assert.equal(empty.education,null);assert.equal(empty.experience,null);assert.deepEqual(empty.tags,[]);
  assert.equal(observe(card(labels), 'jobs', false).jobs.length,0);
  const partial=observe(card('<li>JavaScript</li><li>学历不限</li><li>经验不限</li>')).jobs[0];assert.equal(partial.education,'学历不限');assert.equal(partial.experience,'经验不限');assert.deepEqual(partial.tags,['JavaScript']);
});

test('verified detail selectors extract company fields, recruiter and activity without treating welfare as skills',()=>{
  const job=observe(detail,'detail').detail;assert.equal(job.title,'Synthetic position');assert.equal(job.education,'本科');assert.equal(job.experience,'3-5年');assert.deepEqual(job.tags,[]);
  assert.deepEqual(job.companyMeta,{industry:'软件开发',funding:'B轮',size:'100-499人'});assert.deepEqual(job.recruiter,{name:'Synthetic recruiter',title:'HR'});assert.equal(job.activity,'刚刚活跃');
  const partial=observe(detail.replace('<p><i class="icon-stage"></i>B轮</p>','').replace('class="boss-active-time"','hidden class="boss-active-time"'),'detail').detail;
  assert.equal(partial.companyMeta.funding,null);assert.equal(partial.activity,null);
  const empty=observe('<div class="job-primary"><div class="name">Synthetic position</div></div>','detail').detail;assert.equal(empty.companyMeta,null);assert.equal(empty.recruiter,null);assert.equal(empty.activity,null);assert.equal(empty.education,null);
  const online=observe(detail.replace('boss-active-time','boss-online-tag').replace('刚刚活跃','在线'),'detail').detail;assert.equal(online.activity,'在线');
});

test('legacy persisted rows reopen without metadata and detail enrichment preserves query provenance, salaries and receipts',async t=>{
  const s=await applicationFixture(t);const old=(await s.collect()).jobs[0],proposal=await s.prepare([old]);
  assert.equal('education' in old,false);assert.equal('tags' in old,false);
  await s.store.close();
  const store=s.keep(await openBossApplications(s.facility,s.profile,{list:()=>[s.account]},s.resumes,{list:()=>({rules:s.rules})},s.browser,s.browser));
  assert.deepEqual(store.list().jobs.find(job=>job.id===old.id),old);
  const original=s.browser.detail;
  s.browser.detail=async(...args)=>{const observed=await original(...args);return{...observed,detail:{...observed.detail,salary:'25-35K',education:'本科',experience:'3-5年',tags:['React'],companyMeta:{industry:'软件开发',funding:'B轮',size:null},recruiter:{name:'Synthetic recruiter',title:'HR'},activity:'刚刚活跃'}};};
  const enriched=await store.detail({jobId:old.id});assert.equal(enriched.education,'本科');assert.equal(enriched.salary,'25-35K');assert.deepEqual(enriched.querySources,old.querySources);
  const readJobs=s.browser.jobs;s.browser.jobs=async(...args)=>{const value=await readJobs(...args);return{...value,jobs:value.jobs.map(job=>({...job,salary:'\ue031K',education:null,experience:null,tags:[],companyMeta:null,recruiter:null,activity:null}))};};
  const refreshed=await store.collect({accountRecordId:s.account.id,environment:'controlled'}),retained=refreshed.jobs.find(job=>job.id===old.id);
  assert.equal(retained.salary,'25-35K');assert.equal(retained.education,'本科');assert.deepEqual(retained.tags,['React']);assert.equal(retained.companyMeta.funding,'B轮');assert.equal(retained.querySources.length,2);
  assert.deepEqual(refreshed.runs.find(run=>run.id===proposal.id),proposal);assert.equal(s.calls.length,0);
  s.browser.detail=async(...args)=>{const observed=await original(...args);return{...observed,detail:{...observed.detail,salary:'\ue031K',education:null,tags:[],companyMeta:{industry:null,funding:null,size:'100-499人'},recruiter:{name:'New synthetic recruiter',title:null},activity:null}};};
  const merged=await store.detail({jobId:old.id});assert.equal(merged.salary,'25-35K');assert.equal(merged.companyMeta.industry,'软件开发');assert.equal(merged.companyMeta.size,'100-499人');assert.equal(merged.recruiter.title,null);assert.equal(merged.activity,null);
  await store.close();const reopened=s.keep(await openBossApplications(s.facility,s.profile,{list:()=>[s.account]},s.resumes,{list:()=>({rules:s.rules})},s.browser,s.browser));assert.deepEqual(reopened.list().jobs.find(job=>job.id===old.id),merged);
});

test('malformed or unbounded observed metadata never mutates a persisted job',async t=>{
  const s=await applicationFixture(t),job=(await s.collect()).jobs[0],original=s.browser.detail;
  for(const extra of [{education:42},{tags:Array(7).fill('tag')},{recruiter:{name:'x',title:'HR',secret:'unexpected'}},{companyMeta:{industry:'x'.repeat(161)}}]){
    s.browser.detail=async(...args)=>{const value=await original(...args);return{...value,detail:{...value.detail,...extra}};};
    await assert.rejects(s.store.detail({jobId:job.id}),{code:'applications/invalid'});assert.deepEqual(s.store.list().jobs.find(item=>item.id===job.id),job);
  }
});

test('controlled fixture visibly renders card and detail metadata using the verified DOM structures',async t=>{
  const s=await runtime(t),fixture=s.keep(await openBossFixture(s.facility,s.profile,async()=>{throw Error('no browser effect in unit test');}));
  const cards=observe(fixture.page('controlled-alpha','jobs',null));assert.equal(cards.jobs.length,2);assert.equal(cards.jobs[0].education,'本科');assert.equal(cards.jobs[1].experience,'经验不限');
  const job=observe(fixture.page('controlled-beta','detail',null),'detail').detail;assert.equal(job.companyMeta.funding,null);assert.equal(job.companyMeta.size,'20-99人');assert.equal(job.activity,'本日活跃');assert.deepEqual(job.recruiter,{name:'合成招聘者乙',title:'HR'});
});

const client=await readFile(new URL('../src/client.js',import.meta.url),'utf8');
const filter=runInNewContext('('+client.match(/function filterLocalJobs\([\s\S]*?\n      }/)[0]+')');
test('local filters combine exact thresholds with case-insensitive keyword tokens across only job/company/tags/location, including legacy rows',()=>{
  const jobs=[{id:'a',education:'本科',experience:'3-5年',title:'Frontend engineer',company:'Synthetic A',tags:['React'],location:'上海'},{id:'b',education:'大专',experience:'经验不限',title:'Backend engineer',company:'Synthetic B',tags:['Node.js'],location:'杭州'},{id:'legacy',title:'Legacy'}];
  const original=structuredClone(jobs);
  assert.deepEqual(filter(jobs,{education:'本科',experience:'3-5年',keyword:' REACT 上海 '}).map(job=>job.id),['a']);
  assert.deepEqual(filter(jobs,{keyword:'synthetic b'}).map(job=>job.id),['b']);assert.equal(filter(jobs,{keyword:'no-match'}).length,0);
  assert.equal(filter(jobs,{}).length,3);assert.equal(filter(jobs,{education:'本科',experience:'经验不限'}).length,0);assert.deepEqual(jobs,original);
});

test('changing local filters drops hidden selection and unexecuted confirmation without RPC or auto-restoring selection on reset',()=>{
  const jobA={id:'a',environment:'controlled',education:'本科',title:'Synthetic A',salary:'面议',querySources:[]},jobB={...jobA,id:'b',education:'大专',title:'Synthetic B'};
  const state={environment:'controlled',scopeKey:'',jobs:[jobA,jobB],runs:[],selected:[],view:'current',actions:[],loaded:true,filters:{}};
  const context={applicationState:state,openingState:{running:null},renderOpeningDrafts:()=>'',fitState:{running:null,message:''},arrangeFitJobs:jobs=>jobs,fitTargets:(_jobs,selected)=>selected,fitBadges:()=>'',renderFit:()=>'',renderFitDecision:()=>'',icon:()=>'',renderJobMetadata:()=>'',jobSalary:value=>value,controlledAccountId:'synthetic',latestBoss:()=>null,resumesState:{records:[]},jobMatchesScope:()=>true,jobSourceForScope:()=>null,esc:value=>String(value??''),platformTag:()=>'',helpInfo:()=>'',actionLabel:value=>value,outcomeLabel:value=>value,filterLocalJobs:filter,callHost:()=>{throw Error('local filters must not call Host');}};
  const start=client.indexOf('function renderJobs(){'),end=client.indexOf('/* -------------------- Tab 3:',start),render=runInNewContext('('+client.slice(start,end).trim()+')',context);context.render=render;
  const update=runInNewContext('('+client.match(/function updateLocalJobFilters\([\s\S]*?\n      }/)[0]+')',context);
  render();state.selected=['a','b'];state.confirm='pending';state.approved=true;update('education','本科');assert.deepEqual([...state.selected],['a']);assert.equal(state.confirm,null);assert.equal(state.approved,false);assert.match(render(),/1 \/ 2/);
  update('reset');assert.deepEqual([...state.selected],['a']);update('keyword','no-match');assert.equal(state.selected.length,0);assert.match(render(),/没有符合本地筛选的岗位/);assert.equal(state.jobs.length,2);
});

test('a late batch preparation response cannot restore confirmation after local filters changed',async()=>{
  let release;const gate=new Promise(resolve=>{release=resolve;});
  const state={scopeKey:'one',view:'current',filters:{},selected:['a','b'],approved:true,confirm:null};
  const context={applicationState:state,openingState:{running:null},latestBoss:()=>null,disposed:false,render:()=>{},callHost:()=>gate,loadApplications:async()=>{},loadConversations:()=>{},loadToday:async()=>{}};
  const operation=runInNewContext('('+client.match(/async function applicationOperation\([\s\S]*?\n      }/)[0]+')',context);
  const pending=operation('prepare',{jobIds:['a','b']});state.filters={education:'本科'};state.selected=['a'];release({id:'late-hidden-batch'});await pending;assert.equal(state.confirm,null);assert.equal(state.approved,false);
});
