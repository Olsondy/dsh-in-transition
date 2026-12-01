import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { z } from 'zod';
import { digest } from './boss-applications.js';
import { acquireBrowser } from './browser-coordinator.js';
import { bossApplicationPrerequisite } from './boss-account.js';

const id=z.string().uuid(),revision=z.number().int().positive();
const fail=(code,message)=>{const error=new Error(message);error.code='conversations/'+code;throw error;};
const validate=(schema,value)=>{const parsed=schema.safeParse(value);if(!parsed.success)fail('invalid','对话请求无效，请核对当前对话、草稿与事实版本。');return parsed.data;};
const stamp=()=>new Date().toISOString();
const stableId=value=>{const hex=digest(value);return hex.slice(0,8)+'-'+hex.slice(8,12)+'-4'+hex.slice(13,16)+'-8'+hex.slice(17,20)+'-'+hex.slice(20,32);};
const decisions=text=>[...(/薪资|薪酬|工资|月薪|年薪|salary|\d+\s*[kK万]/i.test(text)?['薪资']:[]),...(/到岗|入职|离职|start.date|notice.period/i.test(text)?['到岗']:[]),...(/面试|约.*时间|周[一二三四五六日天]|interview|\d{1,2}[:：]\d{2}/i.test(text)?['面试时间']:[])];
const scope=(fact,key)=>fact.scope.purpose==='reply'&&['all','boss'].includes(fact.scope.platform)&&['*','conversation:'+key].includes(fact.scope.context);
const schema=z.object({id,revision,accountRecordId:id,environment:z.enum(['live','controlled']),identityDigest:z.string(),descriptor:z.object({name:z.string().min(1).max(2000),company:z.string().max(2000),title:z.string().max(2000),avatar:z.string().max(1000)}).strict(),preview:z.string(),observedAt:z.string(),thread:z.unknown().nullable(),jobUrl:z.string().nullable(),contextDigest:z.string().nullable(),ended:z.boolean()}).strict();
const draftSchema=z.object({id,revision,conversationId:id,conversationRevision:revision,contextDigest:z.string(),text:z.string().max(8000),facts:z.array(z.unknown()),required:z.array(z.string()),answer:z.string(),retention:z.unknown().nullable(),state:z.enum(['decision','prepared','sending','success','unknown','blocked','stale']),at:z.string(),basis:z.unknown(),receipt:z.string()}).strict();

/** Private profile records. No model/tool execution: drafts quote selected confirmed facts. */
export async function openBossConversations(facility,profile,boss,materials,plans,applications,browser,controlled){
  const domain=await facility.open({name:'job_workbench_conversations_'+digest(resolve(profile.dir)).slice(0,24),version:1,tables:{threads:{valueSchema:schema},drafts:{valueSchema:draftSchema},history:{valueSchema:z.unknown()}}});
  const threads=domain.table('threads'),drafts=domain.table('drafts'),history=domain.table('history');
  const entries=table=>[...table.entries()].map(([,value])=>structuredClone(value));
  let writes=Promise.resolve(),closing=false;const controllers=new Set();
  const queue=operation=>{const pending=writes.then(operation);writes=pending.catch(()=>{});return pending;};
  const driver=environment=>environment==='controlled'?controlled:browser;
  const account=record=>{const current=record.environment==='controlled'?controlled.account():boss.list().find(item=>item.id===record.accountRecordId);if(!current||current.id!==record.accountRecordId||current.observation?.login!=='observed')fail('account','请先读取当前 BOSS 账号。');return current;};
  const check=(observed,current)=>{if(!observed?.foreground||observed.verification||observed.identity!==current.observation.displayName)fail('identity','页面失去前台条件、触发验证或账号变化，未继续发送。');};
  const find=key=>{const record=threads.get(key);if(!record)fail('missing','对话记录不存在，请先读取列表。');return structuredClone(record);};
  const getDraft=key=>{const record=drafts.get(key);if(!record)fail('draft-missing','草稿不存在。');return structuredClone(record);};
  const ended=record=>record.ended||applications.list().jobs.some(item=>item.environment===record.environment&&item.accountRecordId===record.accountRecordId&&item.url===record.jobUrl&&!!item.ended);
  const saveDraft=record=>queue(async()=>{await history.put(record.id+':'+record.revision,structuredClone(record));await drafts.put(record.id,record);return structuredClone(record);});
  const locked=async(signal,operation)=>{if(closing||signal?.aborted)fail('cancelled','本次前台操作已停止。');const release=acquireBrowser(),controller=new AbortController(),abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});controllers.add(controller);try{return await operation(controller.signal);}finally{controllers.delete(controller);signal?.removeEventListener('abort',abort);release();}};
  const read=async(record,signal)=>{
    const current=account(record),observed=await driver(record.environment).conversation(current.session,record.descriptor,signal);check(observed,current);
    if(!observed.selected||digest(observed.selected.descriptor)!==digest(record.descriptor))fail('recipient','没有唯一核对到原对话对象，未采用其他同名联系人。');
    let jobUrl=null;try{const url=new URL(observed.jobUrl);if(url.origin==='https://www.zhipin.com'&&/^\/job_detail\/[A-Za-z0-9_-]+\.html$/.test(url.pathname)&&!url.search&&!url.hash)jobUrl=url.href;}catch{}
    record.thread=observed.selected;record.jobUrl=jobUrl;record.contextDigest=digest({descriptor:record.descriptor,messages:observed.selected.messages,jobUrl});record.ended=!!observed.selected.ended;record.observedAt=stamp();record.revision++;await queue(()=>threads.put(record.id,record));return record;
  };
  for(const value of entries(drafts))if(value.state==='sending'){value.state='unknown';value.revision++;value.receipt='上次发送会话中断，先只读核对，不自动重发。';await drafts.put(value.id,value);}
  const store={
    list(){return {records:entries(threads).map(item=>({...item,ended:ended(item)})).sort((a,b)=>b.observedAt.localeCompare(a.observedAt)),drafts:entries(drafts).sort((a,b)=>b.at.localeCompare(a.at))};},
    collect(payload,signal){const input=validate(z.object({accountRecordId:id,environment:z.enum(['live','controlled'])}).strict(),payload);return locked(signal,async active=>{
      const current=account(input),observed=await driver(input.environment).conversations(current.session,active);check(observed,current);
      if(!observed.rows?.length)fail('unreadable','当前页面没有读出受支持的对话列表，未填充演示联系人。');
      const counts=new Map();for(const row of observed.rows)counts.set(digest(row.descriptor),(counts.get(digest(row.descriptor))||0)+1);
      for(const row of observed.rows.slice(0,30)){if(counts.get(digest(row.descriptor))!==1)continue;const key=stableId([input.environment,current.id,digest(current.observation.displayName),row.descriptor]),previous=threads.get(key);const record=schema.parse({id:key,revision:(previous?.revision||0)+1,accountRecordId:current.id,environment:input.environment,identityDigest:digest(current.observation.displayName),descriptor:row.descriptor,preview:row.preview||'',observedAt:stamp(),thread:previous?.thread||null,jobUrl:previous?.jobUrl||null,contextDigest:previous?.contextDigest||null,ended:previous?.ended||false});await queue(()=>threads.put(key,record));}return store.list();
    });},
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
      return saveDraft(draft);
    },
    send(payload,signal){const input=validate(z.object({id,expectedRevision:revision,confirmed:z.literal(true)}).strict(),payload);return locked(signal,async active=>{
      const draft=getDraft(input.id);if(draft.revision!==input.expectedRevision||draft.state!=='prepared')fail('consent','草稿已变化或不是待确认状态，不能发送。');
      const record=find(draft.conversationId),current=account(record);if(!bossApplicationPrerequisite(current).ready)fail('prerequisite','先由本人核对账号并选择平台求职意向。');
      if(current.revision!==draft.basis.accountRevision||digest(current.observation.displayName)!==draft.basis.identityDigest)fail('account','账号或意向依据已变化，请重新准备。');
      if(JSON.stringify(plans.list().rules)!==JSON.stringify(draft.basis.rules)||draft.basis.rules.actionScope==='collect')fail('rules','当前规则不允许本次发送，或已变化，请重新准备。');
      if(ended(record))fail('ended','机会已结束，停止发送。');
      if(entries(drafts).some(item=>item.id!==draft.id&&item.conversationId===record.id&&['unknown','sending'].includes(item.state)))fail('unknown','该对话仍有未知回执，先核对旧发送，不能新建草稿绕过。');
      const currentFacts=materials.list().reusable;for(const fact of draft.facts)if(!currentFacts.some(item=>item.id===fact.id&&item.version===fact.version&&scope(item,record.id)))fail('facts','引用事实已变化或撤回，请重新准备。');
      const incoming=draft.basis.messages.filter(item=>item.direction==='incoming').at(-1),replyCount=entries(drafts).filter(item=>item.conversationId===record.id&&item.state==='success'&&JSON.stringify(item.basis.messages.filter(message=>message.direction==='incoming').at(-1))===JSON.stringify(incoming)).length;
      if(replyCount>=1+draft.basis.rules.maxFollowUps)fail('limit','本轮对话已达到回复与后续跟进上限。');
      const latestIntent=await driver(record.environment).intent(current.session,active);check(latestIntent,current);
      const selectedIntent=current.observation.intents.find(item=>item.key===current.selectedIntent),freshIntent=latestIntent.intents?.find(item=>item.key===current.selectedIntent);
      if(latestIntent.intentState!=='read'||!freshIntent||['role','city','salary'].some(key=>freshIntent[key]!==selectedIntent?.[key]))fail('intent','平台意向已变化或未完整读取，请重新核对。');
      const fresh=await read(record,active);
      if(fresh.contextDigest!==draft.contextDigest||ended(fresh)){draft.state='stale';draft.revision++;draft.receipt='最新消息或岗位已变化，未发送；请重新起草。';return saveDraft(draft);}
      if(active.aborted)fail('cancelled','本次发送已停止。');
      draft.state='sending';draft.revision++;draft.receipt='派发意图已保存，正在核对页面回执。';await saveDraft(draft);
      try{const after=await driver(record.environment).send(current.session,record.descriptor,draft.basis.messages,draft.text,active,{expectedIdentity:current.observation.displayName,expectedJobUrl:record.jobUrl});check(after,current);const beforeCount=draft.basis.messages.filter(item=>item.direction==='outgoing'&&item.text===draft.text&&!item.failed).length,afterCount=after.selected?.messages.filter(item=>item.direction==='outgoing'&&item.text===draft.text&&!item.failed).length||0;
        draft.state=digest(after.selected?.descriptor)===digest(record.descriptor)&&afterCount>beforeCount?'success':'unknown';draft.receipt=draft.state==='success'?'已从原对话读取新增发出消息回执。':'没有取得唯一新增消息回执，请先只读核对，未自动重发。';
        if(draft.state==='success'){record.thread=after.selected;record.contextDigest=digest({descriptor:record.descriptor,messages:after.selected.messages,jobUrl:record.jobUrl});record.revision++;record.observedAt=stamp();await queue(()=>threads.put(record.id,record));}
      }catch{draft.state='unknown';draft.receipt='发送后的结果未确认，先只读核对，不自动重发。';}draft.revision++;return saveDraft(draft);
    });},
    reconcile(payload,signal){const input=validate(z.object({id}).strict(),payload);return locked(signal,async active=>{const draft=getDraft(input.id);if(draft.state!=='unknown')fail('state','只有未知发送需要核对。');const record=await read(find(draft.conversationId),active);const count=list=>list.filter(item=>item.direction==='outgoing'&&item.text===draft.text&&!item.failed).length;if(record.jobUrl===draft.basis.jobUrl&&count(record.thread.messages)>count(draft.basis.messages)){draft.state='success';draft.receipt='只读核对已找到新增发出消息，未重新发送。';}else draft.receipt='仍未找到可确认的新增回执，保持未知；请在原对话人工核对。';draft.revision++;return saveDraft(draft);});},
    async close(){closing=true;for(const controller of controllers)controller.abort();while(controllers.size)await new Promise(resolve=>setTimeout(resolve,10));await writes;await domain.close();},
  };return store;
}

export function conversationsHandler(store){return async(endpoint,payload,signal,peer)=>{const failure=(code,message)=>({ok:false,error:{code,message,details:{}}});if(peer?.principal?.kind!=='owner')return failure('conversations/forbidden','只有本人可以管理招聘对话。');try{const operation=endpoint.split('/')[1];if(!['list','collect','read','draft','decide','send','reconcile'].includes(operation))return failure('conversations/not-found','对话操作不存在。');return{ok:true,value:await store[operation](payload,signal)};}catch(error){return failure(error.code?.startsWith('conversations/')?error.code:'conversations/failed',error.code?.startsWith('conversations/')?error.message:'本次对话操作未完成，请载入保存记录核对；未自动重试。');}};}
