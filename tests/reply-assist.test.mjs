import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { runtime } from './helpers/runtime.mjs';
import { openResumeStore } from '../src/resume-store.js';
import { openPersonalMaterials } from '../src/personal-materials.js';
import { openBossConversations } from '../src/boss-conversations.js';
import { validateReplyOutput } from '../src/reply-agent.js';
import { bossPage } from '../src/boss-session.js';

const jd='负责合成业务的智能体落地。加分项：熟悉合成工具甲。欢迎携带作品沟通。',greeting='您好，我做过合成智能体项目。';
const ask={question:'你用过合成工具甲吗？',quote:'熟悉合成工具甲'};
async function fixture(t,generate){
  const state=await runtime(t),account={id:randomUUID(),revision:1,state:'observed',session:{spaceId:1,page:'p1'},identityConfirmedAt:new Date().toISOString(),selectedIntent:'one',observation:{login:'observed',displayName:'合成本人',intentState:'read',intents:[{key:'one',role:'合成职位',city:'合成城市',salary:'面议'}]}};
  const rows=[0,1].map(index=>({descriptor:{name:'合成招聘者'+index,company:'合成公司'+index,title:'HR',avatar:'https://example.invalid/'+index+'.png'},messages:[{direction:'outgoing',text:greeting,time:'10:00',failed:false},{direction:'incoming',text:'方便介绍一下吗？',time:'10:05',failed:false}],jobUrl:'https://www.zhipin.com/job_detail/s'+index+'.html'}));
  const jobs=rows.map(row=>({id:randomUUID(),environment:'live',accountRecordId:account.id,url:row.jobUrl,title:'合成职位',company:row.descriptor.company+'有限公司',recruiter:{name:row.descriptor.name},detail:{description:jd}}));
  const rules={actionScope:'confirm',maxBatch:4,maxFollowUps:1,exclusions:[],replyRules:[],greetings:[{id:randomUUID(),fit:'智能体',text:greeting}]},resume={id:randomUUID(),observedAt:new Date().toISOString(),snapshot:{fields:{advantage:'独立交付合成平台，电话 13800138000'},work:[],projects:[]}};
  const base=()=>({foreground:true,identity:account.observation.displayName}),reads=[],bases=[];
  const find=target=>rows.find(row=>row.descriptor.name===target.name),view=row=>({...base(),selected:{descriptor:row.descriptor,positionTitle:'合成职位',messages:structuredClone(row.messages),ended:false},jobUrl:row.jobUrl});
  const browser={conversations:async()=>({...base(),rows:rows.map(row=>({descriptor:row.descriptor,preview:row.messages.at(-1).text,time:row.messages.at(-1).time}))}),conversation:async(_s,target)=>{reads.push(target.name);return view(find(target));},intent:async()=>({...base(),intentState:'read',intents:account.observation.intents}),send:async(_s,target,_e,text)=>{const row=find(target);row.messages.push({direction:'outgoing',text,time:'now',failed:false});return view(row);}};
  const materials=state.keep(await openPersonalMaterials(state.facility,state.profile,state.keep(await openResumeStore(state.facility,state.profile,state.attachments))));
  const ctx={get:name=>name==='agentDefaultModel'?{currentSelection:()=>({provider:'p',model:'m'})}:undefined};
  const store=state.keep(await openBossConversations(state.facility,state.profile,{list:()=>[account]},materials,{list:()=>({rules:structuredClone(rules)})},{list:()=>({jobs})},browser,{account:()=>null},ctx,async(_c,basis)=>{bases.push(basis);return generate(basis);},()=>resume));
  const check=index=>store.syncDrafts({id:randomUUID(),accountRecordId:account.id,environment:'live',jobId:jobs[index].id}),draft=index=>store.list().drafts.find(item=>store.list().records.find(record=>record.id===item.conversationId).jobUrl===rows[index].jobUrl);
  return{browser,store,rows,jobs,rules,resume,materials,reads,bases,check,draft};
}
const reply=basis=>{const answered=basis.facts.find(fact=>fact.label===ask.question),source=answered||basis.facts.find(fact=>fact.label==='BOSS 在线简历');return{text:'您好，'+(answered?answered.value:'独立交付合成平台')+'。',questions:[],citations:[{factId:source.id,quote:answered?answered.value:'独立交付合成平台'}],asks:[ask,{question:'期望薪资多少？',quote:'方便介绍一下吗'},{question:'做过合成工具乙吗？',quote:'熟悉合成工具乙'}]};};

test('a reply is drafted for one position from the JD, published resume and greetings, asking only grounded questions',async t=>{
  const s=await fixture(t,reply),job=await s.check(0);assert.equal(job.rows[0].state,'prepared');assert.deepEqual(s.reads,['合成招聘者0']);
  const basis=s.bases[0],resume=basis.facts.find(fact=>fact.label==='BOSS 在线简历');assert.equal(basis.job.description,jd);assert.ok(basis.facts.some(fact=>fact.value===greeting));assert.ok(!resume.value.includes('13800138000'));
  assert.deepEqual(s.draft(0).basis.asks,[{...ask,blocking:false}]);
});
test('an answer rewrites this reply without reopening BOSS and is reused elsewhere only after 记住',async t=>{
  const s=await fixture(t,basis=>({...reply(basis),...(basis.instruction?{text:'您好，用合成工具甲搭过客服流程。',answered:{question:ask.question,value:basis.instruction}}:{})}));await s.check(0);
  const id=s.draft(0).conversationId,talk=()=>s.store.list().records.find(item=>item.id===id).talk;assert.deepEqual(talk().map(turn=>[turn.role,turn.text]),[['assistant',ask.question]]);
  const reads=s.reads.length;await s.store.say({id:randomUUID(),conversationId:id,text:'用合成工具甲搭过客服流程'});assert.equal(s.reads.length,reads);assert.equal(s.bases.at(-1).currentDraft,'您好，独立交付合成平台。');
  let draft=s.draft(0);assert.match(draft.text,/搭过客服流程/);assert.equal(s.materials.list().reusable.length,0);
  const said=talk().find(turn=>turn.role==='owner');assert.deepEqual(said.remember,{question:ask.question,value:'用合成工具甲搭过客服流程'});
  await s.store.remember({conversationId:id,turnId:said.id});await assert.rejects(s.store.remember({conversationId:id,turnId:said.id}),{code:'conversations/conflict'});
  assert.deepEqual(s.materials.list().reusable.map(fact=>[fact.label,fact.value,fact.scope]),[[ask.question,'用合成工具甲搭过客服流程',{purpose:'reply',platform:'all',context:'*'}]]);
  await s.check(1);assert.match(s.draft(1).text,/搭过客服流程/);assert.deepEqual(s.draft(1).basis.asks,[]);
  assert.equal((await s.store.send({id:draft.id,expectedRevision:draft.revision,confirmed:true})).state,'success');
});
test('a question picked by the owner is answered as such and stays known in later rewrites',async t=>{
  const other={question:'有可以展示的作品吗？',quote:'欢迎携带作品沟通'},s=await fixture(t,basis=>({...reply(basis),text:basis.instruction?'您好，'+basis.instruction+'。':'您好，方便聊。',asks:basis.instruction?[]:[ask,other]}));await s.check(0);
  const id=s.draft(0).conversationId,say=(text,question)=>s.store.say({id:randomUUID(),conversationId:id,text,...(question?{question}:{})});
  await say('搭过客服流程',ask.question);assert.equal(s.bases.at(-1).question,ask.question);
  const said=s.store.list().records.find(item=>item.id===id).talk.findLast(turn=>turn.kind==='said');assert.equal(said.question,ask.question);assert.deepEqual(said.remember,{question:ask.question,value:'搭过客服流程'});
  await say('短一点');assert.ok(s.bases.at(-1).facts.some(fact=>fact.ephemeral&&fact.label.includes(ask.question)&&fact.value==='搭过客服流程'));
});
test('experience the owner does not have is not asked again anywhere, stores no fact, and can be taken back',async t=>{
  const s=await fixture(t,reply);await s.check(0);const conversationId=s.draft(0).conversationId,decline=declined=>s.store.decline({conversationId,question:ask.question,declined});
  await decline(true);assert.deepEqual(s.store.list().declined,{live:[ask.question],controlled:[]});assert.equal(s.materials.list().reusable.length,0);
  await s.check(1);assert.deepEqual(s.bases.at(-1).declined,[ask.question]);assert.deepEqual(s.draft(1).basis.asks,[]);
  await decline(false);assert.deepEqual(s.store.list().declined.live,[]);
});
test('an earlier version comes back with its own open checks, and the replaced one keeps the owner\'s edits',async t=>{
  const claim='我目前已经离职。';let text='您好，方便聊。'+claim;const s=await fixture(t,()=>({text,questions:[],citations:[]}));await s.check(0);
  const first=s.draft(0),id=first.conversationId;assert.deepEqual(first.claims,[claim]);text='您好，可以聊。';await s.store.say({id:randomUUID(),conversationId:id,text:'换个说法'});
  const second=s.draft(0),calls=s.bases.length;await s.store.restore({id:second.id,expectedRevision:second.revision,from:first.id,text:'您好，可以聊聊。'});
  const back=s.draft(0);assert.deepEqual([back.text,back.claims,back.state],[first.text,[claim],'decision']);assert.notEqual(back.id,first.id);assert.equal(s.bases.length,calls);
  assert.equal(s.store.list().drafts.find(item=>item.id===second.id).text,'您好，可以聊聊。');
  await assert.rejects(s.store.send({id:back.id,expectedRevision:back.revision,text:back.text,confirmed:true}),{code:'conversations/claims'});
  await assert.rejects(s.store.restore({id:second.id,expectedRevision:second.revision+1,from:first.id}),{code:'conversations/conflict'});
  s.rows[0].messages.push({direction:'incoming',text:'还在吗？',time:'10:20',failed:false});await s.check(0);const fresh=s.draft(0);await assert.rejects(s.store.restore({id:fresh.id,expectedRevision:fresh.revision,from:first.id}),{code:'conversations/conflict'});
});
test('a question to the owner comes with a draft, and a changed resume blocks sending',async t=>{
  const question='对方想约面试，你哪天方便？';let output={text:'您好，线上面试没问题，我确认时间后回复您。',questions:[question],citations:[]};const s=await fixture(t,basis=>output||reply(basis));await s.check(0);
  assert.deepEqual([s.draft(0).state,s.draft(0).text,s.draft(0).required],['prepared',output.text,[question]]);
  output={text:'',questions:[question],citations:[]};await s.store.generate({id:randomUUID(),conversationId:s.draft(0).conversationId});assert.deepEqual([s.draft(0).state,s.draft(0).text],['decision','']);
  output=null;await s.store.generate({id:randomUUID(),conversationId:s.draft(0).conversationId});const draft=s.draft(0);assert.equal(draft.state,'prepared');
  s.resume.snapshot.fields.advantage='已修改';await assert.rejects(s.store.send({id:draft.id,expectedRevision:draft.revision,confirmed:true}),{code:'conversations/facts'});
});
test('what the owner said holds across rewrites of this conversation only and is never offered as a fact',async t=>{
  const question='对方问你什么时候能到岗？',s=await fixture(t,basis=>{const own=basis.facts.filter(fact=>fact.ephemeral).at(-1);return own?{text:'您好，'+own.value+'。',questions:[],citations:[],answered:{question,value:own.value}}:{text:'您好，到岗时间我确认后回复您。',questions:[question],citations:[]};});
  s.rows[0].messages.at(-1).text='什么时候能到岗？';await s.check(0);const id=s.draft(0).conversationId,say=text=>s.store.say({id:randomUUID(),conversationId:id,text});
  await say('下月可到岗');for(const text of [null,'短一点']){if(text)await say(text);else await s.store.generate({id:randomUUID(),conversationId:id});assert.deepEqual([s.draft(0).state,s.draft(0).text],['prepared','您好，下月可到岗。']);}
  await say('两周后可到岗');assert.equal(s.draft(0).text,'您好，两周后可到岗。');
  assert.ok(s.store.list().records.find(item=>item.id===id).talk.every(turn=>!turn.remember));await s.check(1);assert.ok(s.bases.at(-1).facts.every(fact=>!fact.ephemeral));
});
test('a failed or stopped instruction keeps the draft that was there and records nothing',async t=>{
  let broken=false;const s=await fixture(t,basis=>{if(broken)throw Error('x');return reply(basis);});await s.check(0);const before=s.draft(0),talk=s.store.list().records.map(item=>item.talk);broken=true;
  const job=await s.store.say({id:randomUUID(),conversationId:before.conversationId,text:'短一点'});assert.equal(job.rows[0].state,'failed');assert.deepEqual(s.draft(0),before);assert.deepEqual(s.store.list().records.map(item=>item.talk),talk);
});
test('text the owner typed into the draft may stay when they then ask for new wording',async t=>{
  const s=await fixture(t,basis=>basis.instruction?{text:'周五下午我有空。',questions:[],citations:[]}:reply(basis));await s.check(0);const draft=s.draft(0);
  await s.store.say({id:randomUUID(),conversationId:draft.conversationId,text:'短一点',draftText:draft.text+'我周五下午有空。'});assert.deepEqual([s.draft(0).state,s.draft(0).claims],['prepared',[]]);
});
test('a withdrawn position page does not block the reply; the draft simply has no JD',async t=>{
  const s=await fixture(t,reply);delete s.jobs[0].detail;s.browser.detail=async()=>{throw Error('redirected');};await s.check(0);const draft=s.draft(0);assert.equal(draft.state,'prepared');assert.equal(draft.basis.job.description,'');assert.equal(draft.basis.jobUnread,true);assert.deepEqual(draft.basis.asks,[]);
});
test('no reply yet and no matching chat are reported without drafting',async t=>{
  const s=await fixture(t,reply);s.rows[0].messages.pop();assert.equal((await s.check(0)).rows[0].state,'unchanged');s.jobs[1].recruiter.name='其他人';const missing=await s.check(1);assert.match(missing.reason,/没有找到/);assert.equal(s.bases.length,0);
});
test('a plain courtesy needs no citation, a personal claim still does',()=>{
  const facts=[{id:randomUUID(),value:'事实'}];assert.equal(validateReplyOutput({text:'好的，谢谢您。',questions:[],citations:[]},{facts}).text,'好的，谢谢您。');
  assert.throws(()=>validateReplyOutput({text:'我用过合成工具甲。',questions:[],citations:[]},{facts}),{code:'conversations/invalid-output'});
});
test('a closed account window falls back to one reusable workbench page, never a user-owned space',async()=>{
  const spaces=[{id:0,ownership:'user'}],made=[];const task=(id,labels)=>({pages:async()=>labels.map(label=>({label})),page:label=>id+':'+label,newPage:async()=>{labels.push('p2');return id+':p2';}}),tasks={};
  const helpers={listTaskSpaces:async()=>spaces,takeOverTaskSpace:async id=>tasks[id],taskSpace:async key=>{if(typeof key==='number')return tasks[key];made.push(key);const id=spaces.length+10;spaces.push({id,name:key,ownership:'agent'});return tasks[id]=task(id,['p1']);}};
  const first=await bossPage({spaceId:9,page:'p2'},helpers),again=await bossPage({spaceId:9,page:'p2'},helpers);assert.equal(first.page,again.page);assert.equal(made.length,1);
  spaces.at(-1).ownership='user';await bossPage({spaceId:9,page:'p2'},helpers);assert.equal(made.length,2);assert.notEqual(made[0],made[1]);
});
test('a saved number that Ego gave to another window is not taken over',async()=>{
  const page=id=>({pages:async()=>[{label:'p2'}],page:label=>id+':'+label}),helpers=spaces=>({listTaskSpaces:async()=>spaces,taskSpace:async id=>page(id),takeOverTaskSpace:async id=>page(id)});
  const own={id:1,name:'BOSS 工作台',ownership:'agent'};
  for(const ownership of ['agent','agentDelegatedToUser'])assert.equal((await bossPage({spaceId:6,page:'p2'},helpers([own,{id:6,name:'another task',ownership}]))).page,'1:p2');
  assert.equal((await bossPage({spaceId:6,page:'p2'},helpers([own,{id:6,name:'BOSS 只读核对 '+randomUUID(),ownership:'agent'}]))).page,'6:p2');
});
