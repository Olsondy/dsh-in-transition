import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { z } from 'zod';
import { digest } from './boss-applications.js';
import { acquireBrowser, freeBrowser } from './browser-coordinator.js';
import { messageTime, rowChanged } from './boss-chat-list.js';
import { bossApplicationPrerequisite } from './boss-account.js';
import { runReplyAgent, validateReplyOutput } from './reply-agent.js';
import { onlineResumeText, redactContact } from './job-fit.js';
import { workbenchModel } from './workbench-model.js';
import { snapshotPrinciples } from './workbench-principles.js';

const id=z.string().uuid(),revision=z.number().int().positive();
const fail=(code,message)=>{const error=new Error(message);error.code='conversations/'+code;throw error;};
const validate=(schema,value)=>{const parsed=schema.safeParse(value);if(!parsed.success)fail('invalid','对话请求无效，请核对当前对话、草稿与事实版本。');return parsed.data;};
const stamp=()=>new Date().toISOString();
const stableId=value=>{const hex=digest(value);return hex.slice(0,8)+'-'+hex.slice(8,12)+'-4'+hex.slice(13,16)+'-8'+hex.slice(17,20)+'-'+hex.slice(20,32);};
const decisions=text=>{
  const time=/时间|日程|安排|预约|哪天|何时|几点|周[一二三四五六日天]|明天|后天|今天|下周|本周|\d{1,2}[:：]\d{2}|schedule|date|time/i.test(text);
  const interviewTime=/面试|interview/i.test(text)&&time||/约.{0,8}时间|(?:周[一二三四五六日天]|明天|后天|\d{1,2}[:：]\d{2}).{0,16}(?:方便|有空|面试|聊|沟通)|(?:可以|方便|有空).{0,12}(?:周[一二三四五六日天]|明天|后天|\d{1,2}[:：]\d{2})/i.test(text);
  return[...(/薪资|薪酬|工资|月薪|年薪|salary|\d+\s*[kK万]/i.test(text)?['薪资']:[]),...(/到岗|入职|离职|start.date|notice.period/i.test(text)?['到岗']:[]),...(interviewTime?['面试时间']:[])];
};
// Only the owner can settle these, once per conversation; answers are never kept as reusable facts.
const ownerOnly=text=>decisions(text).length>0||/微信|手机|电话|邮箱|联系方式|身份证|住址/.test(text);
const plain=text=>text.replace(/\s+/g,'');
const scope=(fact,key)=>fact.scope.purpose==='reply'&&['all','boss'].includes(fact.scope.platform)&&['*','conversation:'+key].includes(fact.scope.context);
const schema=z.object({id,revision,accountRecordId:id,environment:z.enum(['live','controlled']),identityDigest:z.string(),descriptor:z.object({name:z.string().min(1).max(2000),company:z.string().max(2000),title:z.string().max(2000),avatar:z.string().max(1000)}).strict(),preview:z.string(),previewTime:z.string().optional(),previewChanged:z.boolean().optional(),rowPreview:z.string().optional(),previewOutgoing:z.boolean().optional(),messageAt:z.string().optional(),jobWithdrawn:z.string().optional(),observedAt:z.string(),thread:z.unknown().nullable(),jobUrl:z.string().nullable(),contextDigest:z.string().nullable(),ended:z.boolean()}).strict();
const draftSchema=z.object({id,revision,conversationId:id,conversationRevision:revision,contextDigest:z.string(),text:z.string().max(8000),facts:z.array(z.unknown()),required:z.array(z.string()),answer:z.string(),retention:z.unknown().nullable(),state:z.enum(['generating','failed','decision','prepared','sending','success','unknown','blocked','stale']),at:z.string(),basis:z.unknown(),receipt:z.string()}).strict();

const unreadable={
  'foreground-lost':'BOSS 页面未显示，请在 Ego 打开「BOSS 工作台」后重试。',
  'verification-required':'BOSS 要求安全验证，请在 Ego 中完成后重试。',
  'origin-changed':'BOSS 页面已跳转，请在「平台与规则」重新登录后重试。',
  'signed-out':'BOSS 登录已失效，请在「平台与规则」重新登录后重试。',
  'recipient-changed':'近期聊天列表中没有唯一找到这位联系人，请先重新同步。',
};
// These need the owner; retrying on a timer cannot fix them.
const needsOwner=['verification-required','origin-changed','signed-out'];
const unread=(error,signal)=>{if(signal?.aborted)throw error;fail(needsOwner.includes(error.reason)?'attention':'unreadable',unreadable[error.reason]||'BOSS 聊天页没有加载完成，请稍后重试。');};

/** Private profile records; model drafting and browser effects are separate explicit actions. */
export async function openBossConversations(facility,profile,boss,materials,plans,applications,browser,controlled,ctx,generateReply=runReplyAgent,latestResume=()=>null){
  const domain=await facility.open({name:'job_workbench_conversations_'+digest(resolve(profile.dir)).slice(0,24),version:1,tables:{threads:{valueSchema:schema},drafts:{valueSchema:draftSchema},history:{valueSchema:z.unknown()},jobs:{valueSchema:z.unknown()},queue:{valueSchema:z.unknown()}}});
  const threads=domain.table('threads'),drafts=domain.table('drafts'),history=domain.table('history');
  const jobs=domain.table('jobs'),dispositions=domain.table('queue'),generating=new Set(),activeRuns=new Map();
  const entries=table=>[...table.entries()].map(([,value])=>structuredClone(value));
  let writes=Promise.resolve(),closing=false,syncedAt=null,attemptedAt=0;const controllers=new Set();
  const queue=operation=>{const pending=writes.then(operation);writes=pending.catch(()=>{});return pending;};
  const driver=environment=>environment==='controlled'?controlled:browser;
  const account=record=>{const current=record.environment==='controlled'?controlled.account():boss.list().find(item=>item.id===record.accountRecordId);if(!current||current.id!==record.accountRecordId||current.observation?.login!=='observed')fail('account','请先读取当前 BOSS 账号。');return current;};
  const check=(observed,current)=>{if(!observed?.foreground||observed.verification||observed.identity!==current.observation.displayName)fail('identity','BOSS 页面未显示、需要验证或账号已变化，操作已停止。');};
  const find=key=>{const record=threads.get(key);if(!record)fail('missing','对话记录不存在，请先读取列表。');return structuredClone(record);};
  const getDraft=key=>{const record=drafts.get(key);if(!record)fail('draft-missing','草稿不存在。');return structuredClone(record);};
  const ended=record=>record.ended||applications.list().jobs.some(item=>item.environment===record.environment&&item.accountRecordId===record.accountRecordId&&item.url===record.jobUrl&&!!item.ended);
  const saveDraft=(record,expectedRevision)=>queue(async()=>{if(expectedRevision!==undefined&&drafts.get(record.id)?.revision!==expectedRevision)fail('conflict','草稿已在其他页面修改，请核对最新版本。');await history.put(record.id+':'+record.revision,structuredClone(record));await drafts.put(record.id,record);return structuredClone(record);});
  const locked=async(signal,operation,quiet=false)=>{if(closing||signal?.aborted)fail('cancelled','本次前台操作已停止。');const controller=new AbortController(),abort=()=>controller.abort(),release=acquireBrowser(quiet?abort:null);signal?.addEventListener('abort',abort,{once:true});controllers.add(controller);try{return await operation(controller.signal);}finally{controllers.delete(controller);signal?.removeEventListener('abort',abort);release();}};
  const read=async(record,signal)=>{
    const current=account(record),observed=await driver(record.environment).conversation(current.session,record.descriptor,signal).catch(error=>unread(error,signal));check(observed,current);
    if(!observed.selected||digest(observed.selected.descriptor)!==digest(record.descriptor))fail('recipient','没有唯一核对到原对话对象，未采用其他同名联系人。');
    let jobUrl=null;try{const url=new URL(observed.jobUrl);if(url.origin==='https://www.zhipin.com'&&/^\/job_detail\/[A-Za-z0-9_-]+\.html$/.test(url.pathname)&&!url.search&&!url.hash)jobUrl=url.href;}catch{}
    record.thread=observed.selected;record.preview=observed.selected.messages.at(-1)?.text||record.preview;record.previewChanged=false;record.previewOutgoing=observed.selected.messages.at(-1)?.direction==='outgoing';record.jobUrl=jobUrl;record.contextDigest=digest({descriptor:record.descriptor,messages:observed.selected.messages,jobUrl});record.ended=!!observed.selected.ended;record.observedAt=stamp();record.revision++;await queue(()=>threads.put(record.id,record));return record;
  };
  const latestDraft=key=>entries(drafts).filter(item=>item.conversationId===key).sort((a,b)=>b.at.localeCompare(a.at)||b.revision-a.revision)[0];
  const canUseFact=(fact,key)=>scope(fact,key)&&!decisions(fact.label).length;
  // What the owner already wrote for recruiters: saved greetings and the resume published on this account.
  const published=(record,current)=>{
    if(record.environment!=='live')return[];
    const shared={version:1,scope:{purpose:'reply',platform:'boss',context:'*'}},observed=latestResume(current.observation.displayName);
    const text=observed?redactContact(onlineResumeText(observed.snapshot)).slice(0,12000):'';
    return[...(plans.list().rules.greetings||[]).map(item=>({...shared,id:item.id,label:'本人招呼语 · '+item.fit,value:item.text,source:{kind:'greeting'}})),
      ...(text?[{...shared,id:observed.id,label:'BOSS 在线简历',value:text,source:{kind:'online-resume',observedAt:observed.observedAt}}]:[])];
  };
  // Synthetic conversations never see the owner's real profile.
  const knownFacts=(record,current)=>[...materials.list().reusable.filter(fact=>canUseFact(fact,record.id)&&(record.environment!=='controlled'||fact.scope.context==='conversation:'+record.id)).slice(0,40),...published(record,current)];
  const factValid=(fact,record,current)=>fact.source?.kind==='greeting'||fact.source?.kind==='online-resume'?published(record,current).some(item=>item.source.kind===fact.source.kind&&item.value===fact.value):materials.list().reusable.some(item=>item.id===fact.id&&item.version===fact.version&&scope(item,record.id));
  const editDraft=async(draft,text)=>{
    const expectedRevision=draft.revision;
    const required=decisions(text);
    if(required.some(topic=>!draft.required.includes(topic))||required.length&&!draft.answer){draft.required=[...new Set([...draft.required,...required])];draft.state='decision';draft.answer='';}
    draft.text=text;draft.basis.author='本人编辑';draft.revision++;return saveDraft(draft,expectedRevision);
  };
  for(const value of entries(drafts))if(['sending','generating'].includes(value.state)){value.receipt=value.state==='sending'?'上次发送会话中断，先只读核对，不自动重发。':'上次起草已中断；不会自动调用模型。';value.state=value.state==='sending'?'unknown':'failed';value.revision++;await drafts.put(value.id,value);}
  for(const job of entries(jobs))if(job.state==='running'){job.state='interrupted';job.reason='上次批次已中断，请主动重新发起。';await jobs.put(job.id,job);}
  async function generateRow(key,job,signal,rewrite){
    const original=find(key),previous=latestDraft(key),withdrawnBefore=original.jobWithdrawn;
    if(generating.has(key))fail('busy','此对话正在起草。');
    if(entries(drafts).some(item=>item.conversationId===key&&['sending','unknown'].includes(item.state)))fail('unknown','先核对该对话的未知发送结果。');
    if(ended(original))return{conversationId:key,state:'ended'};
    generating.add(key);let draft;
    try{
      const record=await locked(signal,active=>read(original,active)),current=account(record);
      const messages=record.thread.messages,incoming=messages.filter(item=>item.direction==='incoming').at(-1)?.text||'';
      if(!rewrite&&(messages.at(-1)?.direction!=='incoming'||dispositions.get(key)?.contextDigest===record.contextDigest||previous?.state==='prepared'&&previous.contextDigest===record.contextDigest))return{conversationId:key,state:'unchanged'};
      if(!record.jobUrl||ended(record))return{conversationId:key,state:'blocked'};
      if(!rewrite&&withdrawnBefore===record.contextDigest)return{conversationId:key,state:'withdrawn'};
      const approved=previous?.answer&&previous.contextDigest===record.contextDigest&&['prepared','failed'].includes(previous.state)?previous:null,approvedTopics=approved?[...new Set([...approved.required,...(approved.basis.approvedTopics||[])])]:[];
      const facts=knownFacts(record,current).map(item=>structuredClone(item));
      if(approved)facts.push({id:approved.id,version:approved.revision,label:'本人本次决定',value:approved.answer,ephemeral:true,source:{kind:'decision',draftId:approved.id},scope:{purpose:'reply',platform:'boss',context:'conversation:'+key}});
      const resumeHighlights=facts.filter(fact=>fact.materialId).map(fact=>{const material=materials.list().materials.find(item=>item.id===fact.materialId&&item.version===fact.materialVersion),index=material?.text.indexOf(fact.value)??-1;return{materialId:fact.materialId,version:fact.materialVersion,source:fact.source,text:index<0?fact.value:material.text.slice(Math.max(0,index-120),index+fact.value.length+120),unconfirmedContext:true};});
      const required=decisions(incoming).filter(topic=>!approvedTopics.includes(topic));
      const factual=[];
      if(!facts.length&&/经验|经历|项目|技术|熟悉|掌握|学历|毕业|证书|资格|认证|几年|年限|React|Java|Python|Node|TypeScript/i.test(incoming)){factual.push({question:'对方问：'+incoming.trim().slice(0,110),quote:'',blocking:true});required.push(factual[0].question);}
      let jobUnread=false,withdrawn=false,linkedJob=applications.list().jobs.find(item=>item.environment===record.environment&&item.accountRecordId===record.accountRecordId&&item.url===record.jobUrl);
      if(!linkedJob?.detail?.description&&driver(record.environment).detail){
        // The chat stays usable after its position is gone: a slow page drafts without the JD, a withdrawn one is left to the owner.
        const observed=await locked(signal,active=>driver(record.environment).detail(current.session,{url:record.jobUrl,platformId:new URL(record.jobUrl).pathname.split('/').at(-1).slice(0,-5)},active).catch(error=>{if(active.aborted)throw error;withdrawn=error.reason==='job-withdrawn';return null;}));
        if(observed){check(observed,current);if(observed.detail?.url!==record.jobUrl)fail('target','岗位已变化，未起草。');if(observed.detail.closed)withdrawn=true;else linkedJob=observed.detail;}
        jobUnread=!observed&&!withdrawn;
        if(!jobUnread&&(withdrawn||record.jobWithdrawn)){if(withdrawn)record.jobWithdrawn=record.contextDigest;else delete record.jobWithdrawn;record.revision++;await queue(()=>threads.put(record.id,record));}
        // Only a message that arrived after the position was known to be gone is worth a draft nobody asked for.
        if(withdrawn&&!rewrite&&!withdrawnBefore)return{conversationId:key,state:'withdrawn'};}
      const basis={accountRevision:current.revision,identityDigest:record.identityDigest,messages:structuredClone(messages),jobUrl:record.jobUrl,rules:structuredClone(plans.list().rules),author:'AI 草稿',model:job.model,generationId:job.id,job:{title:linkedJob?.title||record.thread.positionTitle,salary:linkedJob?.salary||record.thread.salary,company:linkedJob?.company||record.descriptor.company,description:(linkedJob?.detail?.description||linkedJob?.description||'').slice(0,6000)},resumeHighlights,citations:[],asks:factual,approvedTopics,jobUnread,jobWithdrawn:withdrawn};
      basis.principles=snapshotPrinciples('reply',basis.rules);
      draft=draftSchema.parse({id:randomUUID(),revision:1,conversationId:key,conversationRevision:record.revision,contextDigest:record.contextDigest,text:'',facts,required,answer:approved?.answer||'',retention:null,state:required.length?'decision':'generating',at:stamp(),basis,receipt:required.length?'需要本人决定。':'正在起草。'});await saveDraft(draft);
      if(required.length)return{conversationId:key,draftId:draft.id,state:draft.state};
      const modelBasis={principles:basis.principles,recipient:record.descriptor,job:basis.job,messages:basis.messages,resumeHighlights,facts,replyRules:basis.rules.replyRules,humanAnswer:approved?.answer||null,rewriteText:rewrite&&!withdrawn?previous?.text||'':null,...(withdrawn?{jobWithdrawn:true}:{})};
      const output=validateReplyOutput(await generateReply(ctx,structuredClone(modelBasis),Object.freeze({...job.model}),signal),modelBasis);
      signal.throwIfAborted();
      const unsupported=decisions(output.text).filter(topic=>!approvedTopics.includes(topic)),pending=[...new Set([...output.questions,...unsupported])];
      const known=new Set(facts.map(fact=>plain(fact.label))),said=plain([basis.job.description,...messages.filter(item=>item.direction==='incoming').map(item=>item.text)].join('\n'));
      // Blocking questions first; an optional one must point at words the recruiter actually wrote.
      const optional=(output.asks||[]).filter(ask=>!ownerOnly(ask.question)&&plain(ask.quote).length>=2&&said.includes(plain(ask.quote))&&!known.has(plain(ask.question))).slice(0,3);
      basis.asks=[...output.questions.filter(question=>!ownerOnly(question)).map(question=>({question:question.slice(0,120),quote:'',blocking:true})),...optional.map(ask=>({...ask,blocking:false}))];
      draft.required=pending.length?pending:approvedTopics;draft.text=pending.length?'':output.text;basis.citations=output.citations;draft.basis=basis;
      const fresh=find(key);
      const stale=fresh.previewChanged||fresh.contextDigest!==draft.contextDigest||account(fresh).revision!==basis.accountRevision||JSON.stringify(plans.list().rules)!==JSON.stringify(basis.rules)||facts.some(fact=>!fact.ephemeral&&!factValid(fact,fresh,account(fresh)));
      draft.state=stale?'stale':pending.length?'decision':'prepared';draft.revision++;draft.receipt=stale?'依据已变化，请重新起草。':pending.length?'需要本人决定。':'草稿已就绪。';await saveDraft(draft);
      return{conversationId:key,draftId:draft.id,state:draft.state};
    }catch(error){if(draft){draft.state='failed';draft.revision++;draft.receipt=error.code?.startsWith('conversations/')?error.message:'起草未完成，请主动重试。';await saveDraft(draft);}throw error;}
    finally{generating.delete(key);}
  }
  async function startDrafting(input,signal,batch){
    const running=activeRuns.get(input.id);if(running){if(JSON.stringify(running.input)!==JSON.stringify(input)||running.batch!==batch)fail('conflict','本次起草标识已用于其他范围。');return running.promise;}
    if(closing||activeRuns.size)fail('busy','已有起草批次正在处理。');
    const existing=jobs.get(input.id);if(existing){if(JSON.stringify(existing.input)!==JSON.stringify(input)||existing.batch!==batch)fail('conflict','本次起草标识已用于其他范围。');return structuredClone(existing);}
    const selected=workbenchModel(ctx,plans.list().rules);if(!selected.success)fail('model-unavailable','请先在 DSH 配置默认模型。');
    const controller=new AbortController(),abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)controller.abort();
    const job={id:input.id,input:structuredClone(input),model:structuredClone(selected.data),state:'running',at:stamp(),batch,rows:[],reason:''};
    const operation=(async()=>{await queue(()=>jobs.put(job.id,job));try{
      controller.signal.throwIfAborted();
      if(batch)await store.collect({accountRecordId:input.accountRecordId,environment:input.environment},controller.signal);
      const target=input.jobId?applications.list().jobs.find(item=>item.id===input.jobId&&item.environment===input.environment):null;
      if(input.jobId&&!target)fail('missing','岗位已不可用。');
      const sameCompany=(left='',right='')=>!!plain(left)&&!!plain(right)&&(plain(left).includes(plain(right))||plain(right).includes(plain(left)));
      const candidates=target?store.list().records.filter(record=>record.accountRecordId===input.accountRecordId&&record.environment===input.environment&&!['unknown','sending','generating'].includes(latestDraft(record.id)?.state)&&(record.jobUrl?record.jobUrl===target.url:record.descriptor.name===target.recruiter?.name&&sameCompany(record.descriptor.company,target.company))):batch?store.list().records.filter(record=>{
        if(record.accountRecordId!==input.accountRecordId||record.environment!==input.environment||record.ended)return false;
        const previous=latestDraft(record.id),last=record.thread?.messages.at(-1)?.text||'';
        if(['unknown','sending','generating'].includes(previous?.state)||record.previewOutgoing)return false;
        const contextual=previous&&(previous.state==='success'?record.thread?.messages.at(-1)?.direction==='incoming'&&digest(record.thread.messages.filter(item=>item.direction==='incoming').at(-1))!==digest(previous.basis.messages.filter(item=>item.direction==='incoming').at(-1)):previous.contextDigest!==record.contextDigest);
        const changed=record.previewChanged||contextual||!record.messageAt&&record.preview&&last&&!record.preview.startsWith(last)&&!last.startsWith(record.preview);
        if(!changed&&record.jobWithdrawn&&record.jobWithdrawn===record.contextDigest)return false;
        const skipped=record.disposition?.skipped&&!changed&&record.disposition.contextDigest===record.contextDigest;
        return !skipped&&(changed||!record.thread||!previous||!['prepared','success','decision'].includes(previous.state));
      }):[find(input.conversationId)];
      if(target&&!candidates.length)job.reason='BOSS 近期聊天中没有找到这个岗位的对话。';
      const limit=Math.max(1,Math.min(20,plans.list().rules.maxBatch));
      for(const record of candidates.slice(0,limit)){controller.signal.throwIfAborted();try{job.rows.push(await generateRow(record.id,job,controller.signal,!batch));}catch(error){job.rows.push({conversationId:record.id,state:'failed',reason:error.code?.startsWith('conversations/')?error.message:'该行起草未完成。'});if(controller.signal.aborted||!['conversations/model-failed','conversations/model-timeout','conversations/invalid-output','conversations/unknown'].includes(error.code))throw error;}await queue(()=>jobs.put(job.id,job));}
      job.state='finished';
    }catch{job.state=controller.signal.aborted?'cancelled':'failed';job.reason=controller.signal.aborted?'本批起草已停止。':'同步或起草未完成，请核对各行状态。';}await queue(()=>jobs.put(job.id,job));return structuredClone(job);})();
    activeRuns.set(job.id,{controller,promise:operation,input:structuredClone(input),batch});try{return await operation;}finally{activeRuns.delete(job.id);signal?.removeEventListener('abort',abort);}
  }
  async function readRows(input,signal){
    const current=account(input),observed=await driver(input.environment).conversations(current.session,signal).catch(error=>unread(error,signal));check(observed,current);
    if(!observed.rows?.length)fail('unreadable','当前页面没有读出受支持的对话列表，未填充演示联系人。');
    const seenAt=stamp(),counts=new Map(),known=entries(threads).some(item=>item.environment===input.environment&&item.accountRecordId===current.id);
    for(const row of observed.rows)counts.set(digest(row.descriptor),(counts.get(digest(row.descriptor))||0)+1);
    for(const [index,row] of observed.rows.slice(0,30).entries()){
      if(counts.get(digest(row.descriptor))!==1)continue;
      const key=stableId([input.environment,current.id,digest(current.observation.displayName),row.descriptor]);
      await queue(async()=>{
        const previous=threads.get(key),time=messageTime(row.time,seenAt),outgoing=!!row.outgoing,preview=row.preview||'';
        const previewChanged=!outgoing&&(previous?!!previous.previewChanged||rowChanged(previous,{...row,preview},seenAt):known);
        const same=previous&&previous.rowPreview===preview&&!!previous.previewChanged===previewChanged&&!!previous.previewOutgoing===outgoing;
        const record=schema.parse({...(previous||{thread:null,jobUrl:null,contextDigest:null,ended:false}),id:key,revision:same?previous.revision:(previous?.revision||0)+1,accountRecordId:current.id,environment:input.environment,identityDigest:digest(current.observation.displayName),descriptor:row.descriptor,preview,rowPreview:preview,previewTime:row.time||'',previewChanged,previewOutgoing:outgoing,observedAt:seenAt});
        // Rows of the same minute or day keep the order BOSS shows them in.
        if(time===null)delete record.messageAt;else record.messageAt=new Date(time+999-index).toISOString();
        await threads.put(key,record);
      });
    }
    if(input.environment==='live')syncedAt=seenAt;
    return store.list();
  }
  const store={
    list(){return {syncedAt,records:entries(threads).map(item=>({...item,ended:ended(item),disposition:dispositions.get(item.id)||null})).sort((a,b)=>(b.messageAt||'').localeCompare(a.messageAt||'')||b.observedAt.localeCompare(a.observedAt)),drafts:entries(drafts).sort((a,b)=>b.at.localeCompare(a.at)||b.revision-a.revision),generations:entries(jobs).sort((a,b)=>b.at.localeCompare(a.at))};},
    generate(payload,signal){const input=validate(z.object({id,conversationId:id}).strict(),payload);return startDrafting(input,signal,false);},
    syncDrafts(payload,signal){const input=validate(z.object({id,accountRecordId:id,environment:z.enum(['live','controlled']),jobId:id.optional()}).strict(),payload);return startDrafting(input,signal,true);},
    cancelDrafting(payload){const input=validate(z.object({id}).strict(),payload);activeRuns.get(input.id)?.controller.abort();return{stopped:true};},
    skip(payload){const input=validate(z.object({id,expectedRevision:revision,skipped:z.boolean()}).strict(),payload);return queue(async()=>{const record=find(input.id);if(record.revision!==input.expectedRevision||generating.has(record.id))fail('conflict','对话已变化，请载入后重试。');if(entries(drafts).some(item=>item.conversationId===record.id&&['sending','unknown'].includes(item.state)))fail('unknown','未知发送不能通过跳过隐藏，请先核对。');if(input.skipped&&record.previewChanged)await threads.put(record.id,{...record,previewChanged:false,revision:record.revision+1});await dispositions.put(record.id,{skipped:input.skipped,contextDigest:input.skipped?record.contextDigest:null,preview:record.preview,previewTime:record.previewTime,at:stamp()});return store.list();});},
    edit(payload){const input=validate(z.object({id,expectedRevision:revision,text:z.string().trim().min(1).max(5000)}).strict(),payload);const draft=getDraft(input.id);if(draft.revision!==input.expectedRevision||draft.state!=='prepared'||generating.has(draft.conversationId))fail('conflict','草稿已变化，请载入后重试。');return editDraft(draft,input.text);},
    /** @param payload.maxAge - set by the timer and on opening the inbox: skips a recent list and never interrupts or blocks the owner. */
    async collect(payload,signal){
      const input=validate(z.object({accountRecordId:id,environment:z.enum(['live','controlled']),maxAge:z.number().int().min(60000).max(3600000).optional()}).strict(),payload),quiet=input.maxAge!==undefined,live=input.environment==='live';
      if(quiet&&(Date.now()-attemptedAt<input.maxAge||activeRuns.size||!freeBrowser()))return store.list();
      let active;const attempt=attemptedAt;if(live)attemptedAt=Date.now();
      try{return await locked(signal,async current=>{active=current;return readRows(input,current);},quiet);}
      catch(error){if(quiet&&active?.aborted&&!signal?.aborted&&!closing){attemptedAt=attempt;return store.list();}throw error;}
    },
    read(payload,signal){const input=validate(z.object({id}).strict(),payload);return locked(signal,active=>read(find(input.id),active));},
    draft(payload){const input=validate(z.object({id,conversationId:id,expectedRevision:revision,factIds:z.array(id).max(30),text:z.string().trim().max(8000).optional()}).strict(),payload);return queue(async()=>{
      if(drafts.get(input.id))fail('exists','此草稿标识已经使用，请重新载入。');
      const record=find(input.conversationId),current=account(record);if(!record.thread||!record.jobUrl||record.revision!==input.expectedRevision)fail('context','先读取当前对话与关联岗位，再准备草稿。');if(ended(record))fail('ended','机会已结束，停止草稿与跟进。');
      const reusable=materials.list().reusable;const facts=[...new Set(input.factIds)].map(key=>reusable.find(item=>item.id===key&&scope(item,record.id)));if(facts.some(item=>!item))fail('facts','所选事实未确认、已撤回或不适用于本次 BOSS 回复。');
      const incoming=record.thread.messages.filter(item=>item.direction==='incoming').at(-1)?.text||'';
      const text=input.text|| (facts.length?'您好，关于个人情况，我已确认的信息如下：\n'+facts.map(item=>item.label+'：'+item.value).join('\n'):'');
      const required=[...new Set([...decisions(incoming+'\n'+text),...(!text?['缺失事实或本次回复内容']:[])])];
      const rules=structuredClone(plans.list().rules),result=draftSchema.parse({id:input.id,revision:1,conversationId:record.id,conversationRevision:record.revision,contextDigest:record.contextDigest,text,facts:facts.map(item=>({id:item.id,version:item.version,materialId:item.materialId,materialVersion:item.materialVersion,label:item.label,value:item.value,source:item.source,scope:item.scope})),required,answer:'',retention:null,state:required.length?'decision':'prepared',at:stamp(),basis:{accountRevision:current.revision,identityDigest:record.identityDigest,messages:record.thread.messages,jobUrl:record.jobUrl,rules,author:input.text?'本人编辑':'已确认事实逐字整理'},receipt:'仅准备草稿，尚未发送。'});await history.put(result.id+':1',result);await drafts.put(result.id,result);return result;
    });},
    async decide(payload){const input=validate(z.object({id,expectedRevision:revision,answer:z.string().trim().min(1).max(4000),retain:z.boolean(),label:z.string().trim().min(1).max(120).optional(),confirmed:z.literal(true)}).strict(),payload);const draft=getDraft(input.id);if(draft.revision!==input.expectedRevision||draft.state!=='decision')fail('conflict','决策草稿已变化。');
      if(input.retain&&!input.label)fail('label','沉淀事实需要本人填写事实名称。');
      const record=find(draft.conversationId);if(record.contextDigest!==draft.contextDigest||ended(record))fail('stale','对话依据已变化，请读取后重新准备。');
      draft.answer=input.answer;draft.text=[draft.text,input.answer].filter(Boolean).join('\n');draft.state='prepared';draft.revision++;draft.receipt='本人的本次回答已保存；等待再次在线核对并确认发送。';
      if(input.retain){const material=await materials.save({id:randomUUID(),expectedVersion:0,text:input.answer,sourceLabel:'BOSS 对话决策 '+record.id});const fact=await materials.confirm({id:randomUUID(),expectedVersion:0,material:{id:material.id,version:material.version},label:input.label,value:input.answer,scope:{purpose:'reply',platform:'boss',context:'conversation:'+record.id},confirmed:true,supersedes:[]});draft.retention={id:fact.id,version:fact.version,scope:fact.scope};}
      return saveDraft(draft,input.expectedRevision);
    },
    /** The owner answers what the draft asked for; each answer becomes a fact other positions can use too. */
    async supplement(payload){const input=validate(z.object({id,expectedRevision:revision,answers:z.array(z.object({index:z.number().int().nonnegative(),answer:z.string().trim().min(1).max(2000)}).strict()).min(1).max(12),confirmed:z.literal(true)}).strict(),payload);
      const draft=getDraft(input.id),asks=draft.basis.asks||[];
      if(draft.revision!==input.expectedRevision||!['prepared','decision'].includes(draft.state)||generating.has(draft.conversationId)||latestDraft(draft.conversationId).id!==draft.id||input.answers.some(item=>!asks[item.index]))fail('conflict','草稿已变化，请载入后重试。');
      const record=find(draft.conversationId),facts={purpose:'reply',platform:record.environment==='live'?'all':'boss',context:record.environment==='live'?'*':'conversation:'+record.id};
      for(const {index,answer} of input.answers){
        const label=asks[index].question,same=materials.list().reusable.filter(item=>item.label===label&&scope(item,record.id));
        if(!same.some(item=>item.value===answer)){
          const material=await materials.save({id:randomUUID(),expectedVersion:0,text:answer,sourceLabel:'回复招聘方时补充'});
          await materials.confirm({id:randomUUID(),expectedVersion:0,material:{id:material.id,version:material.version},label,value:answer,scope:facts,confirmed:true,supersedes:same.map(item=>({id:item.id,version:item.version}))});
        }
        asks[index].answered=true;
      }
      draft.revision++;return saveDraft(draft,input.expectedRevision);
    },
    send(payload,signal){const input=validate(z.object({id,expectedRevision:revision,confirmed:z.literal(true),text:z.string().trim().min(1).max(5000).optional()}).strict(),payload);return locked(signal,async active=>{
      let draft=getDraft(input.id);if(draft.revision!==input.expectedRevision||draft.state!=='prepared'||generating.has(draft.conversationId))fail('consent','草稿已变化或不是待确认状态，不能发送。');
      if(input.text&&input.text!==draft.text){draft=await editDraft(draft,input.text);if(draft.state==='decision')return draft;}
      const record=find(draft.conversationId),current=account(record);if(!bossApplicationPrerequisite(current).ready)fail('prerequisite','先由本人核对账号并选择平台求职意向。');
      if(current.revision!==draft.basis.accountRevision||digest(current.observation.displayName)!==draft.basis.identityDigest)fail('account','账号或意向依据已变化，请重新准备。');
      if(JSON.stringify(plans.list().rules)!==JSON.stringify(draft.basis.rules)||draft.basis.rules.actionScope==='collect')fail('rules','当前规则不允许本次发送，或已变化，请重新准备。');
      if(ended(record))fail('ended','机会已结束，停止发送。');
      if(entries(drafts).some(item=>item.id!==draft.id&&item.conversationId===record.id&&['unknown','sending'].includes(item.state)))fail('unknown','该对话仍有未知回执，先核对旧发送，不能新建草稿绕过。');
      for(const fact of draft.facts){const valid=fact.ephemeral?drafts.get(fact.id)?.answer===fact.value&&drafts.get(fact.id)?.contextDigest===draft.contextDigest:factValid(fact,record,current);if(!valid)fail('facts','引用事实已变化或撤回，请重新准备。');}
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
    async close(){closing=true;for(const entry of activeRuns.values())entry.controller.abort();for(const controller of controllers)controller.abort();await Promise.allSettled([...activeRuns.values()].map(entry=>entry.promise));while(controllers.size)await new Promise(resolve=>setTimeout(resolve,10));await writes;await domain.close();},
  };return store;
}

export function conversationsHandler(store){return async(endpoint,payload,signal,peer)=>{const failure=(code,message)=>({ok:false,error:{code,message,details:{}}});if(peer?.principal?.kind!=='owner')return failure('conversations/forbidden','只有本人可以管理招聘对话。');try{const operation=endpoint.split('/')[1];if(!['list','collect','read','draft','decide','send','reconcile','generate','syncDrafts','cancelDrafting','edit','skip','supplement'].includes(operation))return failure('conversations/not-found','对话操作不存在。');return{ok:true,value:await store[operation](payload,signal)};}catch(error){return failure(error.code?.startsWith('conversations/')?error.code:'conversations/failed',error.code?.startsWith('conversations/')?error.message:'本次对话操作未完成，请载入保存记录核对；未自动重试。');}};}
