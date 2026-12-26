import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { z } from 'zod';
import { digest } from './boss-applications.js';
import { acquireBrowser, freeBrowser } from './browser-coordinator.js';
import { isNotice, lastSpoken, messageTime, rowChanged } from './boss-chat-list.js';
import { bossApplicationPrerequisite } from './boss-account.js';
import { runReplyAgent } from './reply-agent.js';
import { checkReply, ownerOnly, withoutSentence, wordingOnly } from './reply-sources.js';
import { onlineResumeText, redactContact } from './job-fit.js';
import { startTrace } from './reply-trace.js';
import { chosenModel, modelCatalog, modelChoiceSchema, workbenchModel } from './workbench-model.js';
import { FACT_LENGTH, factsFor } from './personal-materials.js';
import { snapshotPrinciples } from './workbench-principles.js';
import { draftFits, senderUnknown } from './conversation-status.js';
import { MAX_DRAFTS, forBoss, scheduleDue } from './plan-schedule.js';
import { resumeHold, resumeStatus, sameFile } from './resume-status.js';

const id=z.string().uuid(),revision=z.number().int().positive();
const fail=(code,message)=>{const error=new Error(message);error.code='conversations/'+code;throw error;};
const validate=(schema,value)=>{const parsed=schema.safeParse(value);if(!parsed.success)fail('invalid','对话请求无效，请核对当前对话、草稿与事实版本。');return parsed.data;};
const stamp=()=>new Date().toISOString();
const stableId=value=>{const hex=digest(value);return hex.slice(0,8)+'-'+hex.slice(8,12)+'-4'+hex.slice(13,16)+'-8'+hex.slice(17,20)+'-'+hex.slice(20,32);};
const plain=text=>text.replace(/\s+/g,'');
const scope=(fact,key)=>['all','boss'].includes(fact.scope.platform)&&['*','conversation:'+key].includes(fact.scope.context);
// `marks` are the lines BOSS itself wrote about a resume in this chat, oldest first.
const markSchema=z.object({mid:z.string(),kind:z.enum(['requested','delivered','file']),file:z.string()}),fileSchema=z.object({name:z.string().min(1).max(500),description:z.string().max(500)}).strict();
const resumeSchema=z.object({available:z.boolean(),asked:z.boolean(),marks:z.array(markSchema)});
/** One confirmed resume. `known` are the marks that were there before it, so older sends never count as its receipt. */
const deliverySchema=z.object({id,revision,conversationId:id,accountRecordId:id,at:z.string(),file:fileSchema,direct:z.boolean(),jobUrl:z.string(),known:z.array(z.string()),state:z.enum(['sending','requested','delivered','unknown','blocked']),requestedAt:z.string().optional(),deliveredAt:z.string().optional(),settledByOwner:z.boolean().optional(),receipt:z.string()}).strict();
const schema=z.object({id,revision,accountRecordId:id,environment:z.enum(['live','controlled']),identityDigest:z.string(),descriptor:z.object({name:z.string().min(1).max(2000),company:z.string().max(2000),title:z.string().max(2000),avatar:z.string().max(1000)}).strict(),preview:z.string(),previewTime:z.string().optional(),previewChanged:z.boolean().optional(),previewSince:z.string().optional(),rowPreview:z.string().optional(),previewOutgoing:z.boolean().optional(),messageAt:z.string().optional(),jobWithdrawn:z.string().optional(),observedAt:z.string(),thread:z.unknown().nullable(),jobUrl:z.string().nullable(),contextDigest:z.string().nullable(),ended:z.boolean(),resume:resumeSchema.optional()}).strict();
// What the owner and the assistant said about one conversation. `edited` and `kept` are the owner's own wording of a draft.
const turnSchema=z.object({id,at:z.string(),contextDigest:z.string(),role:z.enum(['owner','assistant']),kind:z.enum(['said','kept','edited','asked','note']),text:z.string(),question:z.string().optional(),remember:z.object({question:z.string(),value:z.string()}).strict().optional(),remembered:id.optional()}).strict();
const talkSchema=z.object({conversationId:id,turns:z.array(turnSchema)}).strict();
const draftSchema=z.object({id,revision,conversationId:id,conversationRevision:revision,contextDigest:z.string(),text:z.string().max(8000),facts:z.array(z.unknown()),required:z.array(z.string()),answer:z.string(),retention:z.unknown().nullable(),claims:z.array(z.string()).optional(),state:z.enum(['generating','failed','decision','prepared','sending','success','unknown','blocked','stale']),at:z.string(),basis:z.unknown(),receipt:z.string()}).strict();

const unreadable={
  'foreground-lost':'BOSS 页面未显示，请在 Ego 打开「BOSS 工作台」后重试。',
  'verification-required':'BOSS 要求安全验证，请在 Ego 中完成后重试。',
  'origin-changed':'BOSS 页面已跳转，请在「平台与规则」重新登录后重试。',
  'signed-out':'BOSS 登录已失效，请在「平台与规则」重新登录后重试。',
  'recipient-changed':'近期聊天列表中没有唯一找到这位联系人，请先重新同步。',
  'identity-changed':'当前 BOSS 账号与已核对的账号不同。',
};
// These need the owner; retrying on a timer cannot fix them.
const needsOwner=['verification-required','origin-changed','signed-out'];
const unread=(error,signal)=>{if(signal?.aborted)throw error;fail(needsOwner.includes(error.reason)?'attention':'unreadable',unreadable[error.reason]||'BOSS 聊天页没有加载完成，请稍后重试。');};

/** A plan reuses a list read within this time; one message is drafted at most this often without the owner. */
const LIST_AGE=60_000,PLAN_TRIES=3;

/** Private profile records; model drafting and browser effects are separate explicit actions. */
export async function openBossConversations(facility,profile,boss,materials,plans,applications,browser,controlled,ctx,generateReply=runReplyAgent,latestResume=()=>null){
  const domain=await facility.open({name:'job_workbench_conversations_'+digest(resolve(profile.dir)).slice(0,24),version:1,tables:{threads:{valueSchema:schema},drafts:{valueSchema:draftSchema},history:{valueSchema:z.unknown()},jobs:{valueSchema:z.unknown()},queue:{valueSchema:z.unknown()},talks:{valueSchema:talkSchema},traces:{valueSchema:z.unknown()},resumes:{valueSchema:deliverySchema},settings:{valueSchema:z.unknown()}}});
  const threads=domain.table('threads'),drafts=domain.table('drafts'),history=domain.table('history');
  const jobs=domain.table('jobs'),dispositions=domain.table('queue'),talks=domain.table('talks'),traces=domain.table('traces'),settings=domain.table('settings'),resumes=domain.table('resumes'),generating=new Set(),activeRuns=new Map();
  const entries=table=>[...table.entries()].map(([,value])=>structuredClone(value));
  let live=null,writes=Promise.resolve(),closing=false,syncedAt=null,attemptedAt=0;const controllers=new Set();
  const queue=operation=>{const pending=writes.then(operation);writes=pending.catch(()=>{});return pending;};
  const driver=environment=>environment==='controlled'?controlled:browser;
  const account=record=>{const current=record.environment==='controlled'?controlled.account():boss.list().find(item=>item.id===record.accountRecordId);if(!current||current.id!==record.accountRecordId||current.observation?.login!=='observed')fail('account','请先读取当前 BOSS 账号。');return current;};
  const check=(observed,current)=>{if(!observed?.foreground||observed.verification||observed.identity!==current.observation.displayName)fail('identity','BOSS 页面未显示、需要验证或账号已变化，操作已停止。');};
  const find=key=>{const record=threads.get(key);if(!record)fail('missing','对话记录不存在，请先读取列表。');return structuredClone(record);};
  const getDraft=key=>{const record=drafts.get(key);if(!record)fail('draft-missing','草稿不存在。');return structuredClone(record);};
  const ended=record=>record.ended||applications.list().jobs.some(item=>item.environment===record.environment&&item.accountRecordId===record.accountRecordId&&item.url===record.jobUrl&&!!item.ended);
  const saveDraft=(record,expectedRevision)=>queue(async()=>{if(expectedRevision!==undefined&&drafts.get(record.id)?.revision!==expectedRevision)fail('conflict','草稿已在其他页面修改，请核对最新版本。');await history.put(record.id+':'+record.revision,structuredClone(record));await drafts.put(record.id,record);return structuredClone(record);});
  // Sending may start while another conversation is being read here; it waits for that read instead of failing.
  const acquire=async(onYield,signal)=>{for(;;){try{return acquireBrowser(onYield);}catch(error){if(error.code!=='boss/browser-busy')throw error;if(onYield||!controllers.size)fail('busy','Ego 正在处理其他操作，请稍后再试。');}await new Promise(resolve=>setTimeout(resolve,50));if(closing||signal?.aborted)fail('cancelled','本次前台操作已停止。');}};
  const locked=async(signal,operation,quiet=false)=>{if(closing||signal?.aborted)fail('cancelled','本次前台操作已停止。');const controller=new AbortController(),abort=()=>controller.abort(),release=await acquire(quiet?abort:null,signal);signal?.addEventListener('abort',abort,{once:true});controllers.add(controller);try{return await operation(controller.signal);}finally{controllers.delete(controller);signal?.removeEventListener('abort',abort);release();}};
  const read=async(record,signal)=>{
    const current=account(record),observed=await driver(record.environment).conversation(current.session,record.descriptor,signal).catch(error=>unread(error,signal));check(observed,current);
    if(!observed.selected||digest(observed.selected.descriptor)!==digest(record.descriptor))fail('recipient','没有唯一核对到原对话对象，未采用其他同名联系人。');
    let jobUrl=null;try{const url=new URL(observed.jobUrl);if(url.origin==='https://www.zhipin.com'&&/^\/job_detail\/[A-Za-z0-9_-]+\.html$/.test(url.pathname)&&!url.search&&!url.hash)jobUrl=url.href;}catch{}
    record.thread=observed.selected;record.preview=observed.selected.messages.at(-1)?.text||record.preview;record.previewChanged=false;record.previewOutgoing=lastSpoken(observed.selected.messages)?.direction==='outgoing';record.jobUrl=jobUrl;record.contextDigest=digest({descriptor:record.descriptor,messages:observed.selected.messages,jobUrl});record.ended=!!observed.selected.ended;record.observedAt=stamp();record.revision++;if(observed.resume)record.resume=resumeSchema.parse(observed.resume);await queue(()=>threads.put(record.id,record));await settleResumes(record);return record;
  };
  const saveDelivery=record=>queue(async()=>{await resumes.put(record.id,record);return structuredClone(record);});
  /** Applies what BOSS wrote after a send. A request and its delivery are separate facts; nothing else ends an unknown result. */
  const applyMarks=(delivery,marks)=>{
    const seen=marks.filter(mark=>!delivery.known.includes(mark.mid)),wrong=seen.find(mark=>mark.kind==='file'&&mark.file!==delivery.file.name);
    if(seen.some(mark=>mark.kind==='requested'))delivery.requestedAt??=stamp();
    if(seen.some(mark=>mark.kind==='delivered'))delivery.deliveredAt??=stamp();
    const state=delivery.deliveredAt?'delivered':delivery.requestedAt?'requested':delivery.state;if(state===delivery.state)return false;
    delivery.state=state;delivery.receipt=(state==='delivered'?'BOSS 显示简历已发送给对方。':'BOSS 显示请求已发出，等待对方同意。')+(wrong?`页面上的文件是「${wrong.file}」，与确认的不同，请核对。`:'');return true;
  };
  const settleResumes=async record=>{for(const delivery of entries(resumes))if(delivery.conversationId===record.id&&['requested','unknown'].includes(delivery.state)&&applyMarks(delivery,record.resume?.marks||[])){delivery.revision++;await saveDelivery(delivery);}};
  /** The attachments first, then the chat, so the page ends up where the resume is sent from. */
  const observeResume=async(record,signal)=>{
    if(resumeHold(record)==='机会已结束'||ended(record))fail('ended','机会已结束，不再发简历。');
    const current=account(record);if(!bossApplicationPrerequisite(current).ready)fail('prerequisite','请先核对 BOSS 账号并选择求职意向。');
    if(plans.list().rules.actionScope==='collect')fail('rules','当前规则只允许收集岗位，不能发简历。');
    const listed=await driver(record.environment).resumeFiles(current.session,signal).catch(error=>unread(error,signal));check(listed,current);
    const files=z.array(fileSchema).parse(listed.files),fresh=await read(record,signal);if(ended(fresh))fail('ended','机会已结束，不再发简历。');
    return{current,files,record:fresh};
  };
  const latestDraft=key=>entries(drafts).filter(item=>item.conversationId===key&&draftFits(item,threads.get(key))).sort((a,b)=>b.at.localeCompare(a.at)||b.revision-a.revision)[0];
  // What the owner already wrote for recruiters: saved greetings and the resume published on this account.
  const published=(record,current)=>{
    if(record.environment!=='live')return[];
    const shared={version:1,scope:{purpose:'reply',platform:'boss',context:'*'}},observed=latestResume(current.observation.displayName);
    const text=observed?redactContact(onlineResumeText(observed.snapshot)).slice(0,12000):'';
    return[...(plans.list().rules.greetings||[]).map(item=>({...shared,id:item.id,label:'本人招呼语 · '+item.fit,value:item.text,source:{kind:'greeting'}})),
      ...(text?[{...shared,id:observed.id,label:'BOSS 在线简历',value:text,source:{kind:'online-resume',observedAt:observed.observedAt}}]:[])];
  };
  // Synthetic conversations never see the owner's real profile.
  const knownFacts=(record,current)=>[...factsFor(materials.list().reusable,{live:record.environment==='live',context:'conversation:'+record.id}).filter(fact=>!ownerOnly(fact.label)),...published(record,current)];
  const turnsOf=key=>structuredClone(talks.get(key)?.turns||[]);
  const saveTurns=(key,turns)=>queue(()=>talks.put(key,{conversationId:key,turns:turns.slice(-200)}));
  const turn=(record,role,kind,text)=>({id:randomUUID(),at:stamp(),contextDigest:record.contextDigest,role,kind,text});
  // Holds for this conversation only; a later statement outranks an earlier one.
  const ownWords=(turns,key)=>turns.filter(item=>item.role==='owner'&&!(item.kind==='said'&&wordingOnly(item.text))).slice(-20).map(item=>({id:item.id,version:1,label:'本人在这段对话里说过'+(item.question?`，回答「${item.question}」`:''),value:item.text,at:item.at,ephemeral:true,source:{kind:'owner-said'},scope:{purpose:'reply',platform:'boss',context:'conversation:'+key}}));
  const ownWordValid=(fact,draft)=>turnsOf(draft.conversationId).some(item=>item.id===fact.id&&item.text===fact.value)||drafts.get(fact.id)?.answer===fact.value;
  const settle=draft=>{draft.state=draft.text.trim()&&!draft.claims.length?'prepared':'decision';draft.receipt=draft.claims.length?'有内容需要本人核对。':draft.text.trim()?draft.required.length?'草稿已就绪，等待本人补充。':'草稿已就绪。':'需要本人回答。';};
  const factValid=(fact,record,current)=>fact.source?.kind==='greeting'||fact.source?.kind==='online-resume'?published(record,current).some(item=>item.source.kind===fact.source.kind&&item.value===fact.value):materials.list().reusable.some(item=>item.id===fact.id&&item.version===fact.version&&scope(item,record.id));
  const sameRules=basis=>JSON.stringify(plans.list().rules)===JSON.stringify(basis.rules);
  const basisValid=(basis,facts,record,current)=>current.revision===basis.accountRevision&&sameRules(basis)&&facts.every(fact=>fact.ephemeral||factValid(fact,record,current));
  // The chat list carries the whole last message, so a known conversation can be answered without opening it. This view is never saved.
  const fromList=record=>({...record,thread:{...record.thread,messages:[...record.thread.messages,{direction:'incoming',text:record.preview,time:record.previewTime||'',failed:false}]},contextDigest:digest({descriptor:record.descriptor,jobUrl:record.jobUrl,preview:record.preview,listedAt:record.previewSince})});
  /** Whether a draft written from the list missed nothing, now that the chat itself was read. A gap would sit right before the last message. */
  const sawAll=(draft,record,current)=>{
    const same=(left,right)=>left?.direction===right?.direction&&plain(left?.text||'')===plain(right?.text||''),known=draft.basis.messages,actual=record.thread.messages;
    return ['prepared','decision'].includes(draft.state)&&!draft.basis.jobUnread&&draft.basis.jobUrl===record.jobUrl&&actual.length>1&&actual.length<=known.length
      &&actual.every((message,index)=>same(message,known[known.length-actual.length+index]))&&basisValid(draft.basis,draft.facts,record,current);
  };
  /** From here on it is an ordinary draft of the chat that was read. */
  const adopt=async(draft,record)=>{
    const expected=draft.revision,before=draft.contextDigest;delete draft.basis.listedAt;draft.basis.messages=structuredClone(record.thread.messages);
    Object.assign(draft,{contextDigest:record.contextDigest,conversationRevision:record.revision,revision:expected+1});
    await saveTurns(record.id,turnsOf(record.id).map(item=>item.contextDigest===before?{...item,contextDigest:record.contextDigest}:item));await saveDraft(draft,expected);
  };
  // What the owner typed is their decision; only a flagged sentence they left untouched still waits.
  const editDraft=async(draft,text)=>{
    const expectedRevision=draft.revision;draft.claims=(draft.claims||[]).filter(claim=>text.includes(claim));draft.text=text;draft.basis.author='本人编辑';settle(draft);draft.revision++;return saveDraft(draft,expectedRevision);
  };
  for(const value of entries(drafts))if(['sending','generating'].includes(value.state)){value.receipt=value.state==='sending'?'上次发送会话中断，先只读核对，不自动重发。':'上次起草已中断；不会自动调用模型。';value.state=value.state==='sending'?'unknown':'failed';value.revision++;await drafts.put(value.id,value);}
  for(const delivery of entries(resumes))if(delivery.state==='sending'){delivery.state='unknown';delivery.receipt='上次发送中断，请到 BOSS 核对。';delivery.revision++;await resumes.put(delivery.id,delivery);}
  for(const job of entries(jobs))if(job.state==='running'){job.state='interrupted';job.reason='上次批次已中断，请主动重新发起。';await jobs.put(job.id,job);}
  const brief=trace=>trace?{draftId:trace.draftId,ms:trace.ms,at:trace.at}:null;
  // Experience the owner said they do not have. Synthetic conversations keep their own list.
  const declined=environment=>(settings.get('declined')||[]).filter(item=>item.environment===environment).map(item=>item.question);
  const modelChoice=()=>modelChoiceSchema.safeParse(settings.get('model')).data||{};
  // Only the latest run of a conversation is kept, next to the draft it produced.
  const saveTrace=(key,draftId,trace)=>{trace.end();const {ms,steps}=trace.view();return queue(()=>traces.put(key,{conversationId:key,draftId,at:stamp(),ms,steps}));};
  /** @param say - the owner's words to the assistant; the previous draft then stays until a new one exists.
   *  @param question - the assistant's question these words answer, when the owner picked one.
   *  @param listed - a plan's run: writes from the saved chat and the list, without the browser, and gives way to the owner. */
  async function generateRow(key,job,signal,{force=false,say=null,question=null,draftText=null,listed=false,replyRules=null}={}){
    const original=find(key),previous=latestDraft(key),withdrawnBefore=original.jobWithdrawn;
    if(generating.has(key))fail('busy','此对话正在起草。');
    if(entries(drafts).some(item=>item.conversationId===key&&['sending','unknown'].includes(item.state)))fail('unknown','先核对该对话的未知发送结果。');
    if(ended(original))return{conversationId:key,state:'ended'};
    const trace=startTrace(key);if(!listed){live=trace;generating.add(key);}let draft,unsaved;const asked=force||!!say,settled=say&&previous?.basis.job&&original.thread&&original.jobUrl&&!original.previewChanged&&previous.contextDigest===original.contextDigest?previous.basis:null;
    try{
      // Changing the wording needs no second look at BOSS; sending reads the conversation again anyway.
      if(!settled&&!listed)trace.step('read');
      const record=listed?fromList(original):settled?original:await locked(signal,active=>read(original,active)),current=account(record),messages=record.thread.messages;
      if(!listed&&previous?.basis.listedAt&&sawAll(previous,record,current)){await adopt(previous,record);if(!asked)return{conversationId:key,draftId:previous.id,state:previous.state};}
      if(!asked&&(lastSpoken(messages)?.direction!=='incoming'||dispositions.get(key)?.contextDigest===record.contextDigest||previous?.state==='prepared'&&previous.contextDigest===record.contextDigest))return{conversationId:key,state:'unchanged'};
      if(!record.jobUrl||ended(record))return{conversationId:key,state:'blocked'};
      if(!asked&&withdrawnBefore===record.contextDigest)return{conversationId:key,state:'withdrawn'};
      const turns=turnsOf(key),edited=draftText?.trim()&&previous&&draftText.trim()!==previous.text||previous?.basis.author==='本人编辑';
      if(say&&edited){const own=(previous.claims||[]).reduce(withoutSentence,(draftText||previous.text).trim());if(own&&!turns.some(item=>item.kind==='edited'&&item.text===own))turns.push(turn(record,'owner','edited',own));}
      if(say)turns.push({...turn(record,'owner','said',say),...(question?{question}:{})});
      const facts=[...knownFacts(record,current),...ownWords(turns,key)].map(item=>structuredClone(item));
      let jobUnread=!!settled?.jobUnread,withdrawn=!!settled?.jobWithdrawn,linkedJob=settled?settled.job:applications.list().jobs.find(item=>item.environment===record.environment&&item.accountRecordId===record.accountRecordId&&item.url===record.jobUrl);
      if(listed){
        if(!linkedJob?.detail?.description&&!linkedJob?.description)linkedJob=entries(drafts).filter(item=>item.conversationId===key&&item.basis.jobUrl===record.jobUrl&&item.basis.job?.description).sort((a,b)=>b.at.localeCompare(a.at))[0]?.basis.job||linkedJob;
        jobUnread=!linkedJob?.detail?.description&&!linkedJob?.description;
      }else if(!settled&&!linkedJob?.detail?.description&&driver(record.environment).detail){
        trace.step('job');
        // The chat stays usable after its position is gone: a slow page drafts without the JD, a withdrawn one is left to the owner.
        const observed=await locked(signal,active=>driver(record.environment).detail(current.session,{url:record.jobUrl,platformId:new URL(record.jobUrl).pathname.split('/').at(-1).slice(0,-5)},active).catch(error=>{if(active.aborted)throw error;withdrawn=error.reason==='job-withdrawn';return null;}));
        if(observed){check(observed,current);if(observed.detail?.url!==record.jobUrl)fail('target','岗位已变化，未起草。');if(observed.detail.closed)withdrawn=true;else linkedJob=observed.detail;}
        jobUnread=!observed&&!withdrawn;
        if(!jobUnread&&(withdrawn||record.jobWithdrawn)){if(withdrawn)record.jobWithdrawn=record.contextDigest;else delete record.jobWithdrawn;record.revision++;await queue(()=>threads.put(record.id,record));}
        // Only a message that arrived after the position was known to be gone is worth a draft nobody asked for.
        if(withdrawn&&!asked&&!withdrawnBefore)return{conversationId:key,state:'withdrawn'};}
      const basis={accountRevision:current.revision,identityDigest:record.identityDigest,messages:structuredClone(messages),jobUrl:record.jobUrl,rules:structuredClone(plans.list().rules),author:'AI 草稿',model:job.model,generationId:job.id,job:{title:linkedJob?.title||record.thread.positionTitle,salary:linkedJob?.salary||record.thread.salary,company:linkedJob?.company||record.descriptor.company,description:(linkedJob?.detail?.description||linkedJob?.description||'').slice(0,6000)},citations:[],asks:[],jobUnread,jobWithdrawn:withdrawn,...(listed?{listedAt:original.previewSince}:{})};
      basis.principles=snapshotPrinciples('reply',basis.rules);
      const next=draftSchema.parse({id:randomUUID(),revision:1,conversationId:key,conversationRevision:record.revision,contextDigest:record.contextDigest,text:'',facts,required:[],answer:'',retention:null,claims:[],state:'generating',at:stamp(),basis,receipt:'正在起草。'});
      if(listed)unsaved=next;else if(!say){draft=next;await saveDraft(draft);}
      const talk=turns.filter(item=>['said','asked','note'].includes(item.kind)).slice(-20).map(item=>({role:item.role,text:item.text,at:item.at,current:item.contextDigest===record.contextDigest,...(item.question?{question:item.question}:{})}));
      const refused=declined(record.environment);
      const currentDraft=withdrawn&&!say?'':previous&&previous.contextDigest===record.contextDigest?(draftText??previous.text):'';
      const modelBasis={principles:basis.principles,today:new Date().toLocaleDateString('sv'),recipient:record.descriptor,job:basis.job,messages:basis.messages,facts,replyRules:replyRules||basis.rules.replyRules,talk,instruction:say,...(question?{question}:{}),declined:refused,currentDraft,...(withdrawn?{jobWithdrawn:true}:{})};
      const compose=async extra=>{trace.step('think',extra?{unsupported:extra.unsupported.sentences.length}:{});const value=checkReply(await generateReply(ctx,structuredClone({...modelBasis,...extra}),Object.freeze({...job.model}),signal,event=>trace.stream(event)),modelBasis);signal.throwIfAborted();return value;};
      let output=await compose();
      // One more try without the unsupported sentences; whatever is still unsupported is shown to the owner.
      if(output.claims.length){const retried=await compose({unsupported:{text:output.text,sentences:output.claims}}).catch(error=>{if(signal.aborted)throw error;return null;});if(retried?.text&&retried.claims.length<output.claims.length)output=retried;}
      const known=new Set([...facts.map(fact=>fact.label),...refused,...(question?[question]:[])].map(plain)),said=plain([basis.job.description,...messages.filter(item=>item.direction==='incoming').map(item=>item.text)].join('\n'));
      // An optional question must point at words the recruiter actually wrote.
      const optional=output.asks.filter(ask=>!ownerOnly(ask.question)&&plain(ask.quote).length>=2&&said.includes(plain(ask.quote))&&!known.has(plain(ask.question))).slice(0,3);
      basis.asks=[...output.questions.map(question=>({question,quote:'',blocking:true})),...optional.map(ask=>({...ask,blocking:false}))];
      const answered=question?{question,value:say}:output.answered,reply=turns.at(-1);
      if(say&&answered&&!ownerOnly(answered.question)&&!ownerOnly(answered.value)&&say.length<=FACT_LENGTH&&(question||turns.some(item=>item.kind==='asked'&&item.text===answered.question)))reply.remember={question:answered.question.slice(0,120),value:say.includes(answered.value)?answered.value:say};
      for(const [kind,text] of [...(output.note?[['note',output.note]]:[]),...basis.asks.map(ask=>['asked',ask.question])])if(!turns.some(item=>item.kind===kind&&item.text===text&&item.contextDigest===record.contextDigest&&kind==='asked'))turns.push(turn(record,'assistant',kind,text));
      next.required=output.questions;next.text=output.text;next.claims=output.claims;basis.citations=output.citations;next.basis=basis;
      const fresh=find(key);
      const stale=(listed?!draftFits(next,fresh):fresh.previewChanged||fresh.contextDigest!==next.contextDigest)||!basisValid(basis,facts,fresh,account(fresh));
      // Nobody asked for this one, so an outdated draft is dropped; the message itself stays on Today.
      if(listed&&stale)return{conversationId:key,state:'unchanged'};
      settle(next);if(stale){next.state='stale';next.receipt='依据已变化，请重新起草。';}
      // The replaced draft is kept the way the owner last saw it.
      if(say&&draftText?.trim()&&draftText.trim()!==previous?.text&&['prepared','decision'].includes(previous?.state)&&drafts.get(previous.id)?.revision===previous.revision)await editDraft(previous,draftText.trim());
      if(draft)next.revision++;await saveTurns(key,turns);await saveTrace(key,next.id,trace);await saveDraft(next);
      return{conversationId:key,draftId:next.id,state:next.state};
    }catch(error){if(unsaved&&!signal.aborted)draft=unsaved;if(draft){draft.state='failed';draft.revision++;draft.basis={...draft.basis,stopped:signal.aborted};draft.receipt=signal.aborted?'已停止起草。':error.code?.startsWith('conversations/')?error.message:'起草未完成，请主动重试。';await saveTrace(key,draft.id,trace);await saveDraft(draft);}throw error;}
    finally{generating.delete(key);if(live===trace)live=null;}
  }
  /** @param plan - a scheduled run: it reads the list quietly, drafts without opening chats and stops for the owner. */
  async function startDrafting(input,signal,batch,plan=null){
    const running=activeRuns.get(input.id);if(running){if(JSON.stringify(running.input)!==JSON.stringify(input)||running.batch!==batch)fail('conflict','本次起草标识已用于其他范围。');return running.promise;}
    for(const entry of plan?[]:[...activeRuns.values()].filter(item=>item.plan)){entry.controller.abort();await entry.promise.catch(()=>{});activeRuns.delete(entry.input.id);}
    if(closing||activeRuns.size)fail('busy','已有起草批次正在处理。');
    const existing=jobs.get(input.id);if(existing){if(JSON.stringify(existing.input)!==JSON.stringify(input)||existing.batch!==batch)fail('conflict','本次起草标识已用于其他范围。');return structuredClone(existing);}
    const choice=modelChoice(),selected=chosenModel(ctx,plans.list().rules,choice);if(!selected.success)fail('model-unavailable','请先在 DSH 配置默认模型。');
    if(choice.model&&!ctx.get('llm')?.listProviders().some(item=>item.id===choice.provider))fail('model-unavailable','所选模型已不可用，请在输入框中重新选择。');
    const controller=new AbortController(),abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)controller.abort();
    const job={id:input.id,input:structuredClone(input),model:structuredClone(selected.data),state:'running',at:stamp(),batch,rows:[],reason:''};
    const rules=plan?{...plans.list().rules,...plan.overrides}:plans.list().rules;
    // A run that drafted nothing leaves no batch record.
    const keep=()=>plan&&!job.rows.length?undefined:queue(()=>jobs.put(job.id,job));
    const operation=(async()=>{await keep();try{
      controller.signal.throwIfAborted();
      if(batch)await store.collect({accountRecordId:input.accountRecordId,environment:input.environment,...(plan?{maxAge:LIST_AGE}:{})},controller.signal);
      // The owner took the browser before the list was read: the plan tries again shortly.
      if(plan&&!(Date.now()-Date.parse(syncedAt)<=LIST_AGE))controller.abort();
      controller.signal.throwIfAborted();
      const target=input.jobId?applications.list().jobs.find(item=>item.id===input.jobId&&item.environment===input.environment):null;
      if(input.jobId&&!target)fail('missing','岗位已不可用。');
      const sameCompany=(left='',right='')=>!!plain(left)&&!!plain(right)&&(plain(left).includes(plain(right))||plain(right).includes(plain(left)));
      const candidates=plan?rules.actionScope==='collect'?[]:store.list().records.filter(record=>answerable(record,input)):target?store.list().records.filter(record=>record.accountRecordId===input.accountRecordId&&record.environment===input.environment&&!['unknown','sending','generating'].includes(latestDraft(record.id)?.state)&&(record.jobUrl?record.jobUrl===target.url:record.descriptor.name===target.recruiter?.name&&sameCompany(record.descriptor.company,target.company))):batch?store.list().records.filter(record=>{
        if(record.accountRecordId!==input.accountRecordId||record.environment!==input.environment||record.ended)return false;
        const previous=latestDraft(record.id),last=record.thread?.messages.at(-1)?.text||'';
        if(['unknown','sending','generating'].includes(previous?.state)||record.previewOutgoing||!record.thread&&(isNotice(record.preview)||senderUnknown(record)))return false;
        if(previous?.basis.listedAt&&['prepared','decision'].includes(previous.state))return false;
        const contextual=previous&&(previous.state==='success'?record.thread?.messages.at(-1)?.direction==='incoming'&&digest(record.thread.messages.filter(item=>item.direction==='incoming').at(-1))!==digest(previous.basis.messages.filter(item=>item.direction==='incoming').at(-1)):previous.contextDigest!==record.contextDigest);
        const changed=record.previewChanged||contextual||!record.messageAt&&!isNotice(record.preview)&&record.preview&&last&&!record.preview.startsWith(last)&&!last.startsWith(record.preview);
        if(!changed&&record.jobWithdrawn&&record.jobWithdrawn===record.contextDigest)return false;
        const skipped=record.disposition?.skipped&&!changed&&record.disposition.contextDigest===record.contextDigest;
        return !skipped&&(changed||!record.thread||!previous||!['prepared','success'].includes(previous.state)&&!(previous.state==='decision'&&previous.claims));
      }):[find(input.conversationId)];
      if(target&&!candidates.length)job.reason='BOSS 近期聊天中没有找到这个岗位的对话。';
      const limit=Math.max(1,Math.min(MAX_DRAFTS,rules.maxBatch));
      for(const record of candidates.slice(0,limit)){controller.signal.throwIfAborted();try{job.rows.push(await generateRow(record.id,job,controller.signal,plan?{listed:true,replyRules:rules.replyRules}:{force:!batch&&!input.auto,say:input.text,question:input.question,draftText:input.draftText}));}catch(error){job.rows.push({conversationId:record.id,state:'failed',reason:error.code?.startsWith('conversations/')?error.message:'该行起草未完成。'});if(controller.signal.aborted||!['conversations/model-failed','conversations/model-timeout','conversations/invalid-output','conversations/unknown'].includes(error.code))throw error;}await keep();}
      job.state='finished';
    }catch(error){job.state=controller.signal.aborted?'cancelled':'failed';job.reason=controller.signal.aborted?'本批起草已停止。':'同步或起草未完成，请核对各行状态。';if(plan&&job.state==='failed'&&error.code?.startsWith('conversations/')){job.reason=error.message;job.code=error.code;}}await keep();return structuredClone(job);})();
    activeRuns.set(job.id,{controller,promise:operation,input:structuredClone(input),batch,plan:!!plan});try{return await operation;}finally{activeRuns.delete(job.id);signal?.removeEventListener('abort',abort);}
  }
  /** What a plan may draft: a new message in a chat the owner opened before. Elsewhere the position is unknown. */
  const answerable=(record,input)=>{
    if(record.accountRecordId!==input.accountRecordId||record.environment!==input.environment||record.ended||record.jobWithdrawn||record.previewOutgoing||!record.previewChanged||!record.previewSince||!record.preview.trim()||!record.thread?.messages.length||!record.jobUrl)return false;
    if(['unknown','sending','generating'].includes(latestDraft(record.id)?.state))return false;
    const tried=entries(drafts).filter(item=>item.conversationId===record.id&&item.basis.listedAt===record.previewSince);
    return tried.length<PLAN_TRIES&&tried.every(item=>item.state==='failed');
  };
  const planRuns=()=>settings.get('plan-runs')||{};
  async function readRows(input,signal){
    const current=account(input),observed=await driver(input.environment).conversations(current.session,signal).catch(error=>unread(error,signal));check(observed,current);
    if(!observed.rows?.length)fail('unreadable','当前页面没有读出受支持的对话列表，未填充演示联系人。');
    const seenAt=stamp(),counts=new Map(),known=entries(threads).some(item=>item.environment===input.environment&&item.accountRecordId===current.id);
    for(const row of observed.rows)counts.set(digest(row.descriptor),(counts.get(digest(row.descriptor))||0)+1);
    for(const [index,row] of observed.rows.slice(0,30).entries()){
      if(counts.get(digest(row.descriptor))!==1)continue;
      const key=stableId([input.environment,current.id,digest(current.observation.displayName),row.descriptor]);
      await queue(async()=>{
        const previous=threads.get(key),time=messageTime(row.time,seenAt),preview=row.preview||'',notice=!row.outgoing&&isNotice(preview);
        // A notice says nothing about whose turn it is, and must not hide a message that still waits.
        if(notice&&previous?.previewChanged&&!isNotice(previous.preview)){await threads.put(key,{...previous,observedAt:seenAt});return;}
        const outgoing=notice?!!previous?.previewOutgoing:!!row.outgoing;
        const news=!notice&&!outgoing&&(previous?rowChanged(previous,{...row,preview},seenAt):known),previewChanged=!notice&&!outgoing&&(news||!!previous?.previewChanged);
        const previewSince=!previewChanged?undefined:news||!previous?.previewSince?seenAt:previous.previewSince;
        const same=previous&&previous.rowPreview===preview&&!!previous.previewChanged===previewChanged&&!!previous.previewOutgoing===outgoing&&(!previewChanged||previous.previewSince===previewSince);
        const record=schema.parse({...(previous||{thread:null,jobUrl:null,contextDigest:null,ended:false}),id:key,revision:same?previous.revision:(previous?.revision||0)+1,accountRecordId:current.id,environment:input.environment,identityDigest:digest(current.observation.displayName),descriptor:row.descriptor,preview,rowPreview:preview,previewTime:row.time||'',previewChanged,...(previewSince?{previewSince}:{}),previewOutgoing:outgoing,observedAt:seenAt});
        // Rows of the same minute or day keep the order BOSS shows them in.
        if(time===null)delete record.messageAt;else record.messageAt=new Date(time+999-index).toISOString();
        await threads.put(key,record);
      });
    }
    if(input.environment==='live')syncedAt=seenAt;
    return store.list();
  }
  const store={
    list(){return {syncedAt,planRuns:structuredClone(planRuns()),declined:{live:declined('live'),controlled:declined('controlled')},model:{chosen:modelChoice(),inherited:workbenchModel(ctx,plans.list().rules).data||null},records:entries(threads).map(item=>({...item,ended:ended(item),disposition:dispositions.get(item.id)||null,talk:turnsOf(item.id).filter(entry=>['said','asked','note'].includes(entry.kind)),trace:brief(traces.get(item.id))})).sort((a,b)=>(b.messageAt||'').localeCompare(a.messageAt||'')||b.observedAt.localeCompare(a.observedAt)),drafts:entries(drafts).sort((a,b)=>b.at.localeCompare(a.at)||b.revision-a.revision),deliveries:entries(resumes).sort((a,b)=>b.at.localeCompare(a.at)),generations:entries(jobs).sort((a,b)=>b.at.localeCompare(a.at))};},
    /** @param payload.auto - opening a conversation drafts only what still waits for a reply. */
    generate(payload,signal){const input=validate(z.object({id,conversationId:id,auto:z.boolean().optional()}).strict(),payload);return startDrafting(input,signal,false);},
    /** The owner talks to the assistant. Nothing said here is ever sent to the recruiter. */
    say(payload,signal){const input=validate(z.object({id,conversationId:id,text:z.string().trim().min(1).max(2000),question:z.string().trim().min(1).max(400).optional(),draftText:z.string().max(5000).optional()}).strict(),payload);return startDrafting(input,signal,false);},
    /** The owner has no such experience: it is not asked again in any conversation, and never becomes a fact. */
    decline(payload){const input=validate(z.object({conversationId:id,question:z.string().trim().min(1).max(400),declined:z.boolean()}).strict(),payload),{environment}=find(input.conversationId);return queue(async()=>{
      const rest=(settings.get('declined')||[]).filter(item=>item.environment!==environment||plain(item.question)!==plain(input.question));
      await settings.put('declined',input.declined?[...rest,{question:input.question,environment,at:stamp()}].slice(-100):rest);return{declined:input.declined};
    });},
    /** Takes an earlier version back as the current draft, with its own sources and open checks. Nothing is generated. */
    async restore(payload){const input=validate(z.object({id,expectedRevision:revision,from:id,text:z.string().trim().max(5000).optional()}).strict(),payload),current=getDraft(input.id),from=getDraft(input.from),key=current.conversationId,record=find(key);
      if(current.revision!==input.expectedRevision||latestDraft(key)?.id!==current.id||generating.has(key)||[current,from].some(item=>item.conversationId!==key||item.contextDigest!==record.contextDigest||!['prepared','decision'].includes(item.state)||!item.text))fail('conflict','草稿已变化，请载入后重试。');
      if(input.text&&input.text!==current.text)await editDraft(current,input.text);
      const next=structuredClone(from);Object.assign(next,{id:randomUUID(),revision:1,at:stamp(),required:current.required});next.basis.asks=current.basis.asks;settle(next);return saveDraft(next);
    },
    /** The run in progress, for following it; nothing is started or changed. */
    progress(){return{run:live?.view()||null};},
    trace(payload){const input=validate(z.object({conversationId:id}).strict(),payload);return{trace:structuredClone(traces.get(input.conversationId))||null};},
    async models(){return{groups:await modelCatalog(ctx)};},
    /** Applies to reply drafting from the next run on. DSH's default and the workbench settings stay as they are. */
    chooseModel(payload){const input=validate(modelChoiceSchema,payload);return queue(async()=>{await settings.put('model',input);return{chosen:input};});},
    syncDrafts(payload,signal){const input=validate(z.object({id,accountRecordId:id,environment:z.enum(['live','controlled']),jobId:id.optional()}).strict(),payload);return startDrafting(input,signal,true);},
    /** One timed run of a plan, asked for by an open workbench. Whether it is due is decided here, so two pages do not run it twice. */
    async runPlan(payload,signal){const input=validate(z.object({id,planId:id,accountRecordId:id}).strict(),payload),plan=plans.list().plans.find(item=>item.id===input.planId),at=stamp();
      if(!plan?.schedule?.enabled||!forBoss(plan))fail('plan','这个计划没有开启定时读取。');
      if(!scheduleDue(plan.schedule,planRuns()[plan.id]?.at))return{state:'waiting'};
      if(closing||activeRuns.size||!freeBrowser())return{state:'busy'};
      const run=await startDrafting({...input,environment:'live'},signal,true,plan).catch(error=>{if(!error.code?.startsWith('conversations/'))throw error;return{state:'failed',rows:[],reason:error.message,code:error.code};});
      if(run.state!=='cancelled')await queue(()=>settings.put('plan-runs',{...planRuns(),[plan.id]:{at,state:run.state,drafted:run.rows.filter(row=>['prepared','decision'].includes(row.state)).length,failed:run.rows.filter(row=>row.state==='failed').length,reason:run.reason}}));
      return{state:run.state,reason:run.reason,...(run.code?{code:run.code}:{})};
    },
    cancelDrafting(payload){const input=validate(z.object({id}).strict(),payload);activeRuns.get(input.id)?.controller.abort();return{stopped:true};},
    skip(payload){const input=validate(z.object({id,expectedRevision:revision,skipped:z.boolean()}).strict(),payload);return queue(async()=>{const record=find(input.id);if(record.revision!==input.expectedRevision||generating.has(record.id))fail('conflict','对话已变化，请载入后重试。');if(entries(drafts).some(item=>item.conversationId===record.id&&['sending','unknown'].includes(item.state)))fail('unknown','未知发送不能通过跳过隐藏，请先核对。');if(input.skipped&&record.previewChanged)await threads.put(record.id,{...record,previewChanged:false,revision:record.revision+1});await dispositions.put(record.id,{skipped:input.skipped,contextDigest:input.skipped?record.contextDigest:null,preview:record.preview,previewTime:record.previewTime,at:stamp()});return store.list();});},
    edit(payload){const input=validate(z.object({id,expectedRevision:revision,text:z.string().trim().min(1).max(5000)}).strict(),payload);const draft=getDraft(input.id);if(draft.revision!==input.expectedRevision||!['prepared','decision'].includes(draft.state)||generating.has(draft.conversationId))fail('conflict','草稿已变化，请载入后重试。');return editDraft(draft,input.text);},
    /** @param payload.maxAge - set by the timer and on opening the inbox: skips a recent list and never interrupts or blocks the owner. */
    async collect(payload,signal){
      const input=validate(z.object({accountRecordId:id,environment:z.enum(['live','controlled']),maxAge:z.number().int().min(60000).max(3600000).optional()}).strict(),payload),quiet=input.maxAge!==undefined,live=input.environment==='live';
      if(quiet&&(Date.now()-attemptedAt<input.maxAge||[...activeRuns.values()].some(item=>!item.plan)||!freeBrowser()))return store.list();
      let active;const attempt=attemptedAt;if(live)attemptedAt=Date.now();
      try{return await locked(signal,async current=>{active=current;return readRows(input,current);},quiet);}
      catch(error){if(quiet&&active?.aborted&&!signal?.aborted&&!closing){attemptedAt=attempt;return store.list();}throw error;}
    },
    read(payload,signal){const input=validate(z.object({id}).strict(),payload);return locked(signal,active=>read(find(input.id),active));},
    draft(payload){const input=validate(z.object({id,conversationId:id,expectedRevision:revision,factIds:z.array(id).max(30),text:z.string().trim().max(8000).optional()}).strict(),payload);return queue(async()=>{
      if(drafts.get(input.id))fail('exists','此草稿标识已经使用，请重新载入。');
      const record=find(input.conversationId),current=account(record);if(!record.thread||!record.jobUrl||record.revision!==input.expectedRevision)fail('context','先读取当前对话与关联岗位，再准备草稿。');if(ended(record))fail('ended','机会已结束，停止草稿与跟进。');
      const reusable=materials.list().reusable;const facts=[...new Set(input.factIds)].map(key=>reusable.find(item=>item.id===key&&scope(item,record.id)));if(facts.some(item=>!item))fail('facts','所选事实未确认、已撤回或不适用于本次 BOSS 回复。');
      const text=input.text|| (facts.length?'您好，关于个人情况，我已确认的信息如下：\n'+facts.map(item=>item.value).join('\n'):'');
      const rules=structuredClone(plans.list().rules),result=draftSchema.parse({id:input.id,revision:1,conversationId:record.id,conversationRevision:record.revision,contextDigest:record.contextDigest,text,facts:facts.map(item=>({id:item.id,version:item.version,label:item.label,value:item.value,source:item.source,scope:item.scope})),required:[],answer:'',retention:null,claims:[],state:text?'prepared':'decision',at:stamp(),basis:{accountRevision:current.revision,identityDigest:record.identityDigest,messages:record.thread.messages,jobUrl:record.jobUrl,rules,author:input.text?'本人编辑':'已确认事实逐字整理'},receipt:'仅准备草稿，尚未发送。'});await history.put(result.id+':1',result);await drafts.put(result.id,result);return result;
    });},
    /** One flagged sentence: the owner vouches for it in this conversation, or it is removed. */
    async resolve(payload){const input=validate(z.object({id,expectedRevision:revision,sentence:z.string().min(1),keep:z.boolean(),text:z.string().trim().max(5000).optional()}).strict(),payload),draft=getDraft(input.id);
      if(draft.revision!==input.expectedRevision||draft.state!=='decision'||generating.has(draft.conversationId)||!draft.claims?.includes(input.sentence))fail('conflict','草稿已变化，请载入后重试。');
      const expected=draft.revision;if(input.text!==undefined&&input.text!==draft.text){draft.text=input.text;draft.basis.author='本人编辑';}
      if(input.keep){const added=turn({contextDigest:draft.contextDigest},'owner','kept',input.sentence);await saveTurns(draft.conversationId,[...turnsOf(draft.conversationId),added]);draft.facts.push(...ownWords([added],draft.conversationId));}else draft.text=withoutSentence(draft.text,input.sentence);
      draft.claims=draft.claims.filter(claim=>claim!==input.sentence&&draft.text.includes(claim));settle(draft);draft.revision++;return saveDraft(draft,expected);
    },
    /** Keeps one answer in the owner's own list; only offered for reusable experience. */
    async remember(payload){const input=validate(z.object({conversationId:id,turnId:id}).strict(),payload),record=find(input.conversationId),turns=turnsOf(record.id),said=turns.find(item=>item.id===input.turnId);
      if(!said?.remember||said.remembered||generating.has(record.id))fail('conflict','这条回答已处理，请载入后重试。');
      const fact=await materials.remember({label:said.remember.question,value:said.remember.value,context:record.environment==='live'?'*':'conversation:'+record.id}).catch(error=>fail('facts',error.code?.startsWith('materials/')?error.message:'没有记住这条回答，请重试。'));
      await saveTurns(record.id,turnsOf(record.id).map(item=>item.id===said.id?{...item,remembered:fact.id}:item));return store.list();
    },
    send(payload,signal){const input=validate(z.object({id,expectedRevision:revision,confirmed:z.literal(true),text:z.string().trim().min(1).max(5000).optional()}).strict(),payload);return locked(signal,async active=>{
      let draft=getDraft(input.id);if(draft.revision!==input.expectedRevision||!(draft.state==='prepared'||draft.state==='decision'&&input.text)||generating.has(draft.conversationId))fail('consent','草稿已变化或不是待确认状态，不能发送。');
      if(draft.basis.listedAt)fail('consent','这份草稿还没有核对完整对话，请先打开这个对话。');
      if(input.text&&(input.text!==draft.text||draft.state==='decision')){draft=await editDraft(draft,input.text);if(draft.state==='decision')fail('claims','草稿里还有需要本人核对的内容，尚未发送。');}
      const record=find(draft.conversationId),current=account(record);if(!bossApplicationPrerequisite(current).ready)fail('prerequisite','先由本人核对账号并选择平台求职意向。');
      if(current.revision!==draft.basis.accountRevision||digest(current.observation.displayName)!==draft.basis.identityDigest)fail('account','账号或意向依据已变化，请重新准备。');
      if(JSON.stringify(plans.list().rules)!==JSON.stringify(draft.basis.rules)||draft.basis.rules.actionScope==='collect')fail('rules','当前规则不允许本次发送，或已变化，请重新准备。');
      if(ended(record))fail('ended','机会已结束，停止发送。');
      if(entries(drafts).some(item=>item.id!==draft.id&&item.conversationId===record.id&&['unknown','sending'].includes(item.state)))fail('unknown','该对话仍有未知回执，先核对旧发送，不能新建草稿绕过。');
      for(const fact of draft.facts){const valid=fact.ephemeral?ownWordValid(fact,draft):factValid(fact,record,current);if(!valid)fail('facts','引用事实已变化或撤回，请重新准备。');}
      const incoming=draft.basis.messages.filter(item=>item.direction==='incoming').at(-1),replyCount=entries(drafts).filter(item=>item.conversationId===record.id&&item.state==='success'&&JSON.stringify(item.basis.messages.filter(message=>message.direction==='incoming').at(-1))===JSON.stringify(incoming)).length;
      if(replyCount>=1+draft.basis.rules.maxFollowUps)fail('limit','本轮对话已达到回复与后续跟进上限。');
      const latestIntent=await driver(record.environment).intent(current.session,active);check(latestIntent,current);
      const selectedIntent=current.observation.intents.find(item=>item.key===current.selectedIntent),freshIntent=latestIntent.intents?.find(item=>item.key===current.selectedIntent);
      if(latestIntent.intentState!=='read'||!freshIntent||['role','city','salary'].some(key=>freshIntent[key]!==selectedIntent?.[key]))fail('intent','平台意向已变化或未完整读取，请重新核对。');
      const fresh=await read(record,active);
      if(fresh.contextDigest!==draft.contextDigest||ended(fresh)){draft.state='stale';draft.revision++;draft.receipt='最新消息或岗位已变化，未发送；请重新起草。';return saveDraft(draft);}
      if(active.aborted)fail('cancelled','本次发送已停止。');
      const sendingRevision=draft.revision;draft.state='sending';draft.revision++;draft.receipt='派发意图已保存，正在核对页面回执。';await saveDraft(draft,sendingRevision);
      try{const after=await driver(record.environment).send(current.session,record.descriptor,draft.basis.messages,draft.text,active,{expectedIdentity:current.observation.displayName,expectedJobUrl:record.jobUrl});check(after,current);const beforeCount=draft.basis.messages.filter(item=>item.direction==='outgoing'&&item.text===draft.text&&!item.failed).length,afterCount=after.selected?.messages.filter(item=>item.direction==='outgoing'&&item.text===draft.text&&!item.failed).length||0;
        draft.state=digest(after.selected?.descriptor)===digest(record.descriptor)&&afterCount>beforeCount?'success':'unknown';draft.receipt=draft.state==='success'?'已从原对话读取新增发出消息回执。':'没有取得唯一新增消息回执，请先只读核对，未自动重发。';
        if(draft.state==='success'){record.thread=after.selected;record.preview=after.selected.messages.at(-1)?.text||record.preview;record.contextDigest=digest({descriptor:record.descriptor,messages:after.selected.messages,jobUrl:record.jobUrl});record.revision++;record.observedAt=stamp();await queue(()=>threads.put(record.id,record));}
      }catch{draft.state='unknown';draft.receipt='发送后的结果未确认，先只读核对，不自动重发。';}draft.revision++;return saveDraft(draft);
    });},
    reconcile(payload,signal){const input=validate(z.object({id}).strict(),payload);return locked(signal,async active=>{const draft=getDraft(input.id);if(draft.state!=='unknown')fail('state','只有未知发送需要核对。');const record=await read(find(draft.conversationId),active);const count=list=>list.filter(item=>item.direction==='outgoing'&&item.text===draft.text&&!item.failed).length;if(record.jobUrl===draft.basis.jobUrl&&count(record.thread.messages)>count(draft.basis.messages)){draft.state='success';draft.receipt='只读核对已找到新增发出消息，未重新发送。';}else draft.receipt='仍未找到可确认的新增回执，保持未知；请在原对话人工核对。';draft.revision++;return saveDraft(draft);});},
    /** Everything the owner has to see before confirming. Nothing is clicked in the chat. */
    checkResume(payload,signal){const input=validate(z.object({id}).strict(),payload);return locked(signal,async active=>{
      const{files,record}=await observeResume(find(input.id),active),hold=resumeHold(record);if(hold||!record.resume?.available)fail('resume-hold',hold||'BOSS 现在不能在这个对话里发简历。');if(!record.jobUrl)fail('context','没有读到这个对话关联的岗位，不能发简历。');
      return{conversationId:record.id,files,direct:record.resume.asked,jobUrl:record.jobUrl,before:resumeStatus(record,entries(resumes)).state};
    });},
    /** Sends exactly what the owner confirmed, once. Any difference from what they saw stops it before the click. */
    sendResume(payload,signal){const input=validate(z.object({id,conversationId:id,file:fileSchema,direct:z.boolean(),jobUrl:z.string().url(),again:z.boolean(),confirmed:z.literal(true)}).strict(),payload);return locked(signal,async active=>{
      if(resumes.get(input.id))return structuredClone(resumes.get(input.id));
      const unsettled=()=>entries(resumes).some(item=>item.conversationId===input.conversationId&&['sending','unknown'].includes(item.state));
      if(unsettled())fail('unknown','上一次发简历的结果还没有核对，不能再发。');
      const{current,files,record}=await observeResume(find(input.conversationId),active),same=files.filter(file=>sameFile(file,input.file));
      if(same.length!==1)fail('resume-file','BOSS 账号里的附件已变化，没有发送，请重新选择。');
      if(record.jobUrl!==input.jobUrl)fail('target','对话关联的岗位已变化，没有发送。');
      if(!record.resume?.available)fail('resume-hold','BOSS 现在不能在这个对话里发简历。');
      if(record.resume.asked!==input.direct)fail('resume-mode',input.direct?'对方的索要已经处理过，没有发送，请重新确认。':'对方刚刚索要了简历，没有发送，请重新确认。');
      if(!input.again&&resumeStatus(record,entries(resumes)).state!=='none')fail('resume-repeat','这段对话里已经发过简历，没有重复发送。');
      if(active.aborted)fail('cancelled','本次发送已停止。');
      const delivery=deliverySchema.parse({id:input.id,revision:1,conversationId:record.id,accountRecordId:record.accountRecordId,at:stamp(),file:input.file,direct:input.direct,jobUrl:record.jobUrl,known:record.resume.marks.map(mark=>mark.mid),state:'sending',receipt:'正在 BOSS 中发送。'});await saveDelivery(delivery);
      let result;try{result=await driver(record.environment).sendResume(current.session,{descriptor:record.descriptor,file:input.file,single:files.length===1,direct:input.direct,expectedIdentity:current.observation.displayName,expectedJobUrl:record.jobUrl},active);}catch{result={status:'unknown',reason:'发送过程中断。',marks:[]};}
      delivery.revision++;
      if(result.status==='blocked'){delivery.state='blocked';delivery.receipt='没有发送：'+(unreadable[result.reason]||result.reason);}
      else if(result.status!=='sent'||!applyMarks(delivery,z.array(markSchema).parse(result.marks))){delivery.state='unknown';delivery.receipt=(result.reason||'没有看到 BOSS 的发送提示。')+'简历可能已经发出。';}
      else{
        const latest=find(record.id),draft=latestDraft(record.id),spoken=thread=>thread.messages.filter(item=>item.direction!=='system').map(item=>[item.direction,item.text]),before=spoken(record.thread);
        latest.resume={available:latest.resume.available,asked:false,marks:result.marks};latest.revision++;
        if(result.selected&&digest(result.selected.descriptor)===digest(record.descriptor)){latest.thread=result.selected;latest.preview=result.selected.messages.at(-1)?.text||latest.preview;latest.contextDigest=digest({descriptor:record.descriptor,messages:result.selected.messages,jobUrl:record.jobUrl});latest.observedAt=stamp();}
        await queue(()=>threads.put(latest.id,latest));
        // BOSS only added its own lines: a reply that was ready still answers the same messages.
        const after=spoken(latest.thread);if(['prepared','decision'].includes(draft?.state)&&draft.contextDigest===record.contextDigest&&after.length>0&&JSON.stringify(after)===JSON.stringify(before.slice(-after.length)))await adopt(draft,latest);
      }
      return saveDelivery(delivery);
    });},
    /** The owner looked at BOSS and says how it ended. */
    settleResume(payload){const input=validate(z.object({id,expectedRevision:revision,sent:z.boolean()}).strict(),payload),delivery=structuredClone(resumes.get(input.id));if(!delivery||delivery.revision!==input.expectedRevision||delivery.state!=='unknown')fail('conflict','发送记录已变化，请载入后重试。');
      Object.assign(delivery,{state:input.sent?delivery.direct?'delivered':'requested':'blocked',settledByOwner:true,receipt:input.sent?'本人核对已发出。':'本人核对没有发出。',revision:delivery.revision+1});return saveDelivery(delivery);},
    async close(){closing=true;for(const entry of activeRuns.values())entry.controller.abort();for(const controller of controllers)controller.abort();await Promise.allSettled([...activeRuns.values()].map(entry=>entry.promise));while(controllers.size)await new Promise(resolve=>setTimeout(resolve,10));await writes;await domain.close();},
  };return store;
}

export function conversationsHandler(store){return async(endpoint,payload,signal,peer)=>{const failure=(code,message)=>({ok:false,error:{code,message,details:{}}});if(peer?.principal?.kind!=='owner')return failure('conversations/forbidden','只有本人可以管理招聘对话。');try{const operation=endpoint.split('/')[1];if(!['list','collect','read','draft','resolve','remember','decline','restore','say','send','reconcile','generate','progress','trace','models','chooseModel','syncDrafts','runPlan','cancelDrafting','edit','skip','checkResume','sendResume','settleResume'].includes(operation))return failure('conversations/not-found','对话操作不存在。');return{ok:true,value:await store[operation](payload,signal)};}catch(error){return failure(error.code?.startsWith('conversations/')?error.code:'conversations/failed',error.code?.startsWith('conversations/')?error.message:'本次对话操作未完成，请载入保存记录核对；未自动重试。');}};}
