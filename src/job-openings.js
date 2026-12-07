import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { z } from 'zod';
import { digest } from './boss-applications.js';
import { replyModelSchema, runReplyAgent, validateReplyOutput } from './reply-agent.js';
import { snapshotPrinciples } from './workbench-principles.js';

const id=z.string().uuid(), revision=z.number().int().positive();
const fail=(code,message)=>{const error=Error(message);error.code='openings/'+code;throw error;};
const parse=(schema,input)=>{const result=schema.safeParse(input);if(!result.success)fail('invalid','请核对当前岗位、草稿与修订号。');return result.data;};
const stamp=()=>new Date().toISOString();
const draftSchema=z.object({id,jobId:id,runId:id,revision,state:z.enum(['generating','prepared','decision','failed','cancelled']),text:z.string().max(5000),questions:z.array(z.string()),basis:z.unknown(),citations:z.array(z.unknown()),createdAt:z.string(),updatedAt:z.string(),reason:z.string(),author:z.enum(['AI','user'])}).strict();
const canUse=(fact,job)=>fact.scope.purpose==='reply'&&['all','boss'].includes(fact.scope.platform)&&(fact.scope.context==='job:'+job.id||job.environment==='live'&&fact.scope.context==='*');
const commitmentPattern=/薪资|薪酬|月薪|年薪|到岗(?!位)|入职|离职|周[一二三四五六日天]|明天|后天|下周|本周|\d{1,2}[:：]\d{2}|保证|承诺|接受.{0,8}(?:加班|出差|调动)|可以.{0,6}(?:加班|出差)|愿意.{0,6}(?:加班|出差)|salary|start.date|notice.period/i;
const commitments=text=>commitmentPattern.test(text);

export function validateOpeningOutput(output,basis){
  if(typeof output?.text==='string'&&commitments(output.text)){
    const clause=output.text.split(/[。！？\n]/).find(text=>commitments(text))||output.text;
    return validateReplyOutput({...output,text:'',questions:['请本人核对「'+clause.slice(0,180)+'」涉及的待遇、时间或新增承诺。']},basis);
  }
  const value=validateReplyOutput(output,basis);
  if(value.questions.length)return{...value,text:''};
  if(!basis.job.description.trim()||!basis.facts.length)return{...value,text:'',questions:['请补齐岗位 JD 与相关已确认事实。']};
  if(commitments(value.text))return{...value,text:'',questions:['请本人确认草稿中的待遇、时间或新增承诺。']};
  if(!value.citations.length||value.citations.some(citation=>!value.text.includes(citation.quote)))fail('invalid-output','首句未保留逐字事实依据，请重写或本人编辑。');
  const uncited=value.citations.reduce((text,item)=>text.replaceAll(item.quote,'【已确认事实】'),value.text);
  if(/(?:我|本人)[^，。！？\n]{0,40}(?:熟悉|掌握|精通|擅长|负责|经验|经历|毕业|学历|持有|具备|能够|可以|做过|参与过)/.test(uncited))fail('invalid-output','首句含有引用之外的个人能力或经历，请本人核对。');
  const cited=value.citations.map(item=>item.quote).join('\n');
  if([...value.text.matchAll(/\d+(?:\.\d+)?/g)].some(item=>!cited.includes(item[0])))fail('invalid-output','首句存在引用未支持的个人数值。');
  return value;
}

/** No browser dispatch/send dependency: only the applications read-only detail seam. */
export async function openJobOpenings(facility,profile,applications,boss,controlled,materials,plans,ctx,generate=runReplyAgent){
  const domain=await facility.open({name:'job_workbench_openings_'+digest(resolve(profile.dir)).slice(0,24),version:1,tables:{drafts:{valueSchema:draftSchema},runs:{valueSchema:z.unknown()},history:{valueSchema:draftSchema}}});
  const drafts=domain.table('drafts'),runs=domain.table('runs'),history=domain.table('history');
  const entries=table=>[...table.entries()].map(([,value])=>structuredClone(value));
  let writes=Promise.resolve(),closing=false,active=null;
  const queue=operation=>{const result=writes.then(operation);writes=result.catch(()=>{});return result;};
  const save=record=>queue(async()=>{await history.put(record.id+':'+record.revision,record);await drafts.put(record.id,record);});
  const account=job=>job.environment==='controlled'?controlled.account():boss.list().find(item=>item.id===job.accountRecordId);
  function scoped(job){
    const current=account(job),intent=current?.observation?.intents.find(item=>item.key===current.selectedIntent);
    if(!current||current.id!==job.accountRecordId||current.state!=='observed'||current.observation?.login!=='observed'||!current.identityConfirmedAt||job.ended||!intent||!(job.querySources||[]).some(source=>source.query.accountRecordId===current.id&&source.query.accountObservationId===(current.accountObservationId||null)&&['key','role','city','salary'].every(key=>source.query.intent[key]===intent[key])))fail('scope','请按当前已核对账号与意向重新读取岗位。');
    return current;
  }
  for(const record of entries(drafts))if(record.state==='generating'){record.state='cancelled';record.reason='上次起草中断；保存的草稿保留，不自动恢复。';record.revision++;await save(record);}
  for(const record of entries(runs))if(record.state==='running'){record.state='interrupted';await runs.put(record.id,record);}
  const store={
    list(){return{drafts:entries(drafts).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)),generations:entries(runs).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))};},
    async generate(payload,signal,origin){
      const input=parse(z.object({id,jobIds:z.array(id).min(1).max(20),rewriteId:id.optional()}).strict(),payload);
      if(new Set(input.jobIds).size!==input.jobIds.length)fail('invalid','请勿重复选择岗位。');
      if(active?.input.id===input.id){if(digest(active.input)!==digest(input))fail('conflict','请求标识已绑定其他岗位。');return active.promise;}
      const existing=runs.get(input.id);if(existing){if(digest(existing.input)!==digest(input))fail('conflict','请求标识已绑定其他岗位。');return structuredClone(existing);}
      if(closing||active)fail('busy','已有首句批次正在起草。');
      const rules=structuredClone(plans.list().rules),limit=Math.min(20,rules.maxBatch);
      if(input.jobIds.length>limit)fail('limit','本次选择超过已保存的单次上限。');
      const jobs=input.jobIds.map(key=>applications.list().jobs.find(job=>job.id===key));
      if(jobs.some(job=>!job))fail('missing','岗位已不可用。');
      const current=scoped(jobs[0]);for(const job of jobs){scoped(job);if(job.accountRecordId!==current.id||job.environment!==jobs[0].environment)fail('scope','同一批次只能使用同一账号与环境。');}
      if(jobs[0].environment==='controlled'&&controlled.configure)controlled.configure(origin);
      let previous;
      if(input.rewriteId){previous=drafts.get(input.rewriteId);if(!previous||jobs.length!==1||previous.jobId!==jobs[0].id)fail('invalid','重写必须绑定原草稿岗位。');}
      const model=replyModelSchema.safeParse(ctx?.get('agentDefaultModel')?.currentSelection());
      if(!model.success)fail('model-unavailable','请先在 DSH 配置默认模型。');
      const principles=snapshotPrinciples('opening',rules),controller=new AbortController(),abort=()=>controller.abort();
      signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
      const run={id:input.id,input,model:model.data,state:'running',createdAt:stamp(),rows:[],reason:''};
      const operation=(async()=>{
        await queue(()=>runs.put(run.id,run));
        try{
          for(const selected of jobs){
            controller.signal.throwIfAborted();let draft;
            try{
              const fresh=scoped(selected);if(fresh.revision!==current.revision)fail('scope','账号依据发生变化，已停止本批。');
              // Always re-read official details, serially and bounded by the selected batch.
              const job=await applications.detail({jobId:selected.id},controller.signal);controller.signal.throwIfAborted();scoped(job);
              if(account(job).revision!==current.revision)fail('scope','账号依据发生变化，已停止本批。');
              const source=materials.list(),facts=source.reusable.filter(fact=>canUse(fact,job)&&!commitments(fact.label+' '+fact.value)).slice(0,12);
              const resumeHighlights=facts.map(fact=>{const material=source.materials.find(item=>item.id===fact.materialId&&item.version===fact.materialVersion),index=material?.text.indexOf(fact.value)??-1;return{materialId:fact.materialId,version:fact.materialVersion,source:fact.source,text:index<0?fact.value:material.text.slice(Math.max(0,index-120),index+fact.value.length+120),unconfirmedContext:true};});
              const questions=[];
              if(!job.detail?.description?.trim())questions.push('请先读取并核对完整岗位 JD。');
              if(!facts.length)questions.push('请在资料与事实中确认与该岗位相关的个人事实，范围填写 job:'+job.id+'。');
              const hard=job.detail?.description?.match(/[^。\n]*(?:必须|必备|硬性要求|持有|本科|学历|年以上)[^。\n]*/g)||[];
              const supported=facts.map(fact=>fact.value).join('\n');
              for(const requirement of hard.slice(0,4))if(!supported.includes(requirement.trim()))questions.push('请本人核对岗位硬条件：'+requirement.trim().slice(0,200));
              const basis={job:{id:job.id,title:job.title,company:job.company,url:job.url,salary:job.salary,description:job.detail?.description||''},jobRevision:job.revision,jdDigest:digest(job.detail),accountRevision:current.revision,environment:job.environment,intent:structuredClone(current.observation.intents.find(item=>item.key===current.selectedIntent)),facts:structuredClone(facts),resumeHighlights,principles:structuredClone(principles),model:structuredClone(model.data),rules,messages:[],rewriteText:previous?.text||null};
              draft={id:randomUUID(),jobId:job.id,runId:run.id,revision:1,state:questions.length?'decision':'generating',text:'',questions,basis,citations:[],createdAt:stamp(),updatedAt:stamp(),reason:'',author:'AI'};
              await save(draft);
              if(!questions.length){
                const output=validateOpeningOutput(await generate(ctx,structuredClone(basis),Object.freeze({...model.data}),controller.signal),basis);controller.signal.throwIfAborted();
                const latest=applications.list().jobs.find(item=>item.id===job.id),valid=materials.list().reusable;
                if(!latest||latest.revision!==job.revision||latest.ended||account(job).revision!==current.revision||digest(plans.list().rules)!==digest(rules)||facts.some(fact=>!valid.some(item=>item.id===fact.id&&item.version===fact.version&&canUse(item,job))))fail('stale','起草依据已变化，请重新起草。');
                scoped(latest);draft.text=output.text;draft.questions=output.questions;draft.citations=output.citations;draft.state=output.questions.length?'decision':'prepared';draft.revision++;draft.updatedAt=stamp();await save(draft);
              }
              run.rows.push({jobId:job.id,draftId:draft.id,state:draft.state});
            }catch(error){
              if(draft){draft.state=controller.signal.aborted?'cancelled':'failed';draft.reason=error.code?.startsWith('openings/')?error.message:'本行起草未完成，请主动重试。';draft.revision++;draft.updatedAt=stamp();await save(draft);}
              run.rows.push({jobId:selected.id,draftId:draft?.id,state:controller.signal.aborted?'cancelled':'failed',reason:controller.signal.aborted?'已停止。':'读取或起草未完成。'});
              if(controller.signal.aborted||error.code?.startsWith('applications/')||['openings/scope','openings/stale'].includes(error.code))throw error;
            }
            await queue(()=>runs.put(run.id,run));
          }
          run.state='finished';
        }catch{run.state=controller.signal.aborted?'cancelled':'failed';run.reason=controller.signal.aborted?'本批已停止，已有草稿保留。':'本批已停止，请核对逐行结果。';}
        await queue(()=>runs.put(run.id,run));return structuredClone(run);
      })();
      active={input,promise:operation,controller};
      try{return await operation;}finally{active=null;signal?.removeEventListener('abort',abort);}
    },
    cancel(payload){const input=parse(z.object({id}).strict(),payload);if(active?.input.id===input.id)active.controller.abort();return{stopped:true};},
    edit(payload){const input=parse(z.object({id,expectedRevision:revision,text:z.string().trim().min(1).max(5000)}).strict(),payload);return queue(async()=>{const draft=drafts.get(input.id);if(!draft||draft.revision!==input.expectedRevision||draft.state==='generating'||active)fail('conflict','草稿已变化或仍在起草，请载入后重试。');const next={...draft,text:input.text,state:'prepared',author:'user',revision:draft.revision+1,updatedAt:stamp()};await history.put(next.id+':'+next.revision,next);await drafts.put(next.id,next);return structuredClone(next);});},
    async close(){closing=true;active?.controller.abort();await active?.promise;await writes;await domain.close();},
  };
  return store;
}

export function openingsHandler(store){return async(endpoint,payload,signal,peer,origin)=>{
  const failure=(code,message)=>({ok:false,error:{code,message,details:{}}});
  if(peer?.principal?.kind!=='owner')return failure('openings/forbidden','只有本人可以访问首句草稿。');
  if(signal?.aborted)return failure('openings/cancelled','请求已停止。');
  try{const method=endpoint.split('/')[1];if(!['list','generate','cancel','edit'].includes(method))return failure('openings/not-found','操作不存在。');return{ok:true,value:await store[method](payload,signal,origin)};}catch(error){return failure(error.code?.startsWith('openings/')?error.code:'openings/failed',error.code?.startsWith('openings/')?error.message:'首句操作未完成，请重新载入核对。');}
};}
