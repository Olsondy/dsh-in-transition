import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { z } from 'zod';
import { browserLocks } from './browser-coordinator.js';

const statuses = z.enum(['pending','running','user-paused','waiting-for-user','prerequisite-blocked','unknown','success','failure','cancelled']);
const event = z.object({ phase: z.enum(['before','dispatch','after','reconcile']), at: z.string().datetime(), observation: z.record(z.string(), z.unknown()).optional() });
const recordSchema = z.object({
  id:z.string().uuid(), previousId:z.string().uuid().nullable(), mode:z.enum(['normal','local-blocker','prerequisite-blocked','lost-ack','failure']),
  createdAt:z.string().datetime(), updatedAt:z.string().datetime(), status:statuses, revision:z.number().int().positive(),
  basis:z.object({ account:z.string(), source:z.object({id:z.string(),version:z.string()}), allowedActions:z.array(z.literal('controlled-receipt-write')).default(['controlled-receipt-write']), rules:z.record(z.string(),z.unknown()), plan:z.unknown() }),
  session:z.object({spaceId:z.number().int(),page:z.string()}).nullable(),
  targets:z.array(z.object({ id:z.string(), account:z.string(), status:statuses, resolved:z.boolean(), evidence:z.array(event) })),
  reason:z.string(),
});
const effectsSchema=z.object({id:z.string(),taskId:z.string().uuid(),index:z.number().int(),at:z.string().datetime(),value:z.literal('applied')});
const idRequest=z.object({id:z.string().uuid()}).strict();
const now=()=>new Date().toISOString();
const fail=(code,message)=>{const error=new Error(message);error.code='tasks/'+code;throw error;};
const localOrigin=origin=>{const parsed=new URL(origin);if(!['http:','https:'].includes(parsed.protocol)||!['127.0.0.1','localhost','[::1]'].includes(parsed.hostname))fail('origin','首版受控页面只使用当前本机 DSH 地址。');return parsed.origin;};
const escapeHtml=value=>String(value).replace(/[&<>"']/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));

export async function openControlledTasks(facility,profile,plans,driver) {
  if(!profile?.name||!profile?.dir)fail('scope-unavailable','宿主未提供任务保存范围。');
  const identity=createHash('sha256').update(resolve(profile.dir)).digest('hex').slice(0,24);
  const domain=await facility.open({name:'job_workbench_tasks_'+identity,version:1,tables:{tasks:{valueSchema:recordSchema},effects:{valueSchema:effectsSchema}}});
  const table=domain.table('tasks'),effects=domain.table('effects');
  let writes=Promise.resolve(),closing=false;
  const active=new Map();
  const queue=operation=>{const pending=writes.then(operation);writes=pending.catch(()=>{});return pending;};
  const save=record=>queue(async()=>{record.revision++;record.updatedAt=now();await table.put(record.id,record);});
  const find=id=>{const stored=table.get(id);if(!stored)fail('not-found','任务不存在。');const record=structuredClone(stored);if(record.status==='running'&&!active.has(id)){record.status='user-paused';record.reason='执行会话已中断，请核对未知结果后再继续。';for(const target of record.targets)if(target.status==='running')target.status='unknown';}return record;};
  const validate=payload=>{const parsed=idRequest.safeParse(payload);if(!parsed.success)fail('invalid','任务标识无效。');return parsed.data.id;};
  const urlFor=(origin,record,index)=>origin+'/api/jobWorkbench/controlled?id='+encodeURIComponent(record.id)+'&index='+index;
  const assertObservation=(record,index,result)=>{
    const observed=result?.observation,target=record.targets[index];
    if(!result?.foreground)fail('foreground-lost','受控浏览器页面已离开前台，整批停止派发；请回到在线会话后主动继续。');
    if(observed?.taskId!==record.id||observed?.target!==target.id||observed?.account!==target.account||observed?.actionId!==record.id+':'+index||observed?.source?.id!==record.basis.source.id||observed?.source?.version!==record.basis.source.version)fail('identity-changed','当前页面、账号、目标或来源版本与任务依据不符。');
    return observed;
  };
  const summarize=record=>{
    if(record.targets.some(target=>target.status==='unknown'))return 'unknown';
    if(record.targets.every(target=>target.status==='success'))return 'success';
    for(const status of ['waiting-for-user','prerequisite-blocked','failure','pending'])if(record.targets.some(target=>target.status===status))return status;
    return 'pending';
  };
  for(const [id,stored] of table.entries())if(stored.status==='running'){
    const record=structuredClone(stored);
    record.status='user-paused';record.reason='上次前台会话中断，未自动恢复；先核对未知结果。';
    for(const target of record.targets)if(target.status==='running')target.status='unknown';
    record.updatedAt=now();record.revision++;await table.put(id,record);
  }
  const store={
    list(){return [...table.entries()].map(([id])=>find(id)).sort((left,right)=>right.createdAt.localeCompare(left.createdAt));},
    create(payload){
      const parsed=z.object({id:z.string().uuid(),previousId:z.string().uuid().optional(),planId:z.string().uuid().optional(),mode:z.enum(['normal','local-blocker','prerequisite-blocked','lost-ack','failure'])}).strict().safeParse(payload);
      if(!parsed.success)fail('invalid','请选择有效的受控页面验证情形。');
      return queue(async()=>{
        if(closing)fail('unavailable','任务服务正在关闭。');
        const input=parsed.data;if(table.get(input.id))return find(input.id);
        if(input.previousId){const previous=find(input.previousId);if(active.has(previous.id)||previous.targets.some(target=>target.status==='unknown'))fail('reconcile-required','旧尝试仍在执行或有未知结果，先停止并核对，不能创建重复尝试。');}
        const saved=plans.list(),plan=input.planId?saved.plans.find(item=>item.id===input.planId):null;
        if(input.planId&&!plan)fail('plan-missing','所选计划不存在。');
        const rules={...saved.rules,...plan?.overrides};
        if(input.previousId){const previous=find(input.previousId);if(previous.mode===input.mode&&JSON.stringify(previous.basis.rules)===JSON.stringify(rules)&&JSON.stringify(previous.basis.plan)===JSON.stringify(plan))fail('unchanged-basis','依据未变化，请继续原任务，只处理未完成部分。');}
        const stamp=now();
        const record={id:input.id,previousId:input.previousId||null,mode:input.mode,createdAt:stamp,updatedAt:stamp,status:'pending',revision:1,session:null,reason:'仅受控页面，不调用模型或招聘平台。保存任务不执行。',basis:{account:'controlled-owner',allowedActions:['controlled-receipt-write'],source:{id:'controlled-fixture',version:'1'},rules,plan:plan?structuredClone(plan):null},targets:['A','B'].slice(0,Math.min(2,rules.maxBatch)).map((name,index)=>({id:'controlled-'+name,account:'controlled-account-'+name,status:input.mode==='local-blocker'&&index===0?'waiting-for-user':input.mode==='prerequisite-blocked'&&index===0?'prerequisite-blocked':'pending',resolved:false,evidence:[]}))};
        await table.put(record.id,record);return structuredClone(record);
      });
    },
    async run(payload,origin,signal){
      const id=validate(payload);
      origin=localOrigin(origin);
      if(closing||signal?.aborted)fail('cancelled','本次执行已取消。');
      if(browserLocks.has('default'))fail('browser-busy','共享 Ego 会话仍有在途动作；等待其停止或核对完成后再主动继续。');
      const record=find(id);
      if(record.status==='cancelled')fail('cancelled','任务已取消；已发生的动作并未撤回。');
      if(record.targets.every(target=>target.status==='success'))return record;
      if(record.targets.some(target=>target.status==='unknown'))fail('reconcile-required','存在未知结果，请先核对页面；不得直接重复执行。');
      browserLocks.add('default');
      const controller=new AbortController(),entry={controller,record,stop:null};active.set(id,entry);
      const abort=()=>{entry.stop='user-paused';controller.abort();};
      signal?.addEventListener('abort',abort,{once:true});
      try{
        record.status='running';record.reason='本人在线发起，受控目标串行执行。';await save(record);
        if(record.session&&driver.begin)await driver.begin(record.session,controller.signal);
        for(let index=0;index<record.targets.length;index++){
          const target=record.targets[index];
          if(controller.signal.aborted)break;
          if(target.status!=='pending')continue;
          const url=urlFor(origin,record,index);
          const before=record.session?await driver.observe(record.session,url,controller.signal):await driver.open(record,url,controller.signal);
          if(before.session)record.session=before.session;
          const observed=assertObservation(record,index,before);
          target.evidence.push({phase:'before',at:now(),observation:observed});
          if(observed.applied){target.status='success';await save(record);continue;}
          if(controller.signal.aborted)break;
          target.status='running';target.evidence.push({phase:'dispatch',at:now()});await save(record);
          if(controller.signal.aborted){target.status='pending';break;}
          try{
            const result=await driver.dispatch(record.session,url,controller.signal);
            const after=assertObservation(record,index,result);
            if(!after.applied&&after.state==='failure'){target.evidence.push({phase:'after',at:now(),observation:after});target.status='failure';record.reason='受控页面明确拒绝保存；未记录成功。其他就绪目标仍可继续。';await save(record);continue;}
            if(!after.applied)fail('unconfirmed','未取得受控页面成功回执。');
            if(record.mode==='lost-ack'&&index===0){target.status='unknown';record.reason='受控故障：点击已派发，确认响应丢失；必须先核对，不能重复点击。';await save(record);break;}
            target.evidence.push({phase:'after',at:now(),observation:after});target.status='success';await save(record);
          }catch{target.status='unknown';record.reason='在途动作结果尚未确认；暂停或取消无法撤回已派发动作。';await save(record);break;}
        }
        record.status=entry.stop||summarize(record);
        if(record.status==='success')record.reason='所有受控目标已从页面重读核对，回执已保存；未操作招聘平台。';
        if(record.status==='success'&&record.session){try{await driver.finish(record.session);}catch{}}
      }catch(error){
        record.status=entry.stop||'user-paused';record.reason=entry.stop?(entry.stop==='cancelled'?'已取消剩余动作；派发过的动作不会被撤回，未知结果仍须核对。':'前台会话已暂停或离开；已停止新派发，恢复前先核对未知结果。'):error?.code?.startsWith('tasks/')?error.message:'Ego 连接或前台页面不可用，已停止新派发；请打开官方 Ego 后主动继续。';
      }finally{
        record.status=entry.stop||record.status;
        try{await save(record);}finally{signal?.removeEventListener('abort',abort);active.delete(id);browserLocks.delete('default');}
      }
      return structuredClone(record);
    },
    stop(payload,cancel=false){
      const id=validate(payload),entry=active.get(id);
      if(entry){entry.stop=cancel?'cancelled':'user-paused';entry.controller.abort();}
      return queue(async()=>{const record=entry?.record||find(id);record.status=cancel?'cancelled':'user-paused';record.reason='已停止新派发；已发送的动作不会撤回，未知结果仍需核对。';await table.put(id,{...record,revision:record.revision+1,updatedAt:now()});return structuredClone(record);});
    },
    async reconcile(payload,origin,signal){
      const id=validate(payload);
      origin=localOrigin(origin);
      if(browserLocks.has('default'))fail('browser-busy','共享浏览器仍有在途动作，暂不能核对。');
      const record=find(id);if(!record.session)fail('session-missing','尚未建立受控页面会话，请在线主动继续。');
      browserLocks.add('default');
      try{
        if(driver.begin)await driver.begin(record.session,signal);
        for(let index=0;index<record.targets.length;index++)if(record.targets[index].status==='unknown'){
          const result=await driver.observe(record.session,urlFor(origin,record,index),signal),observed=assertObservation(record,index,result);
          record.targets[index].evidence.push({phase:'reconcile',at:now(),observation:observed});
          record.targets[index].status=observed.applied?'success':'pending';
        }
        if(record.status!=='cancelled')record.status='user-paused';record.reason='已核对实际回执；没有恢复执行。本人主动继续后才处理未完成目标。';await save(record);if(record.status==='cancelled'){try{await driver.finish(record.session);}catch{}}return structuredClone(record);
      }finally{browserLocks.delete('default');}
    },
    resolve(payload){
      const input=z.object({id:z.string().uuid(),index:z.number().int().min(0).max(1)}).strict().parse(payload);
      if(active.has(input.id))fail('busy','请先暂停任务后再处理阻塞。');
      return queue(async()=>{const record=find(input.id),target=record.targets[input.index];if(!target||!['waiting-for-user','prerequisite-blocked','failure'].includes(target.status))fail('invalid','该目标没有可处理的阻塞。');target.status='pending';target.resolved=true;record.status='user-paused';record.reason='阻塞已处理；不会自动执行，请本人在线继续。';await table.put(record.id,{...record,revision:record.revision+1,updatedAt:now()});return record;});
    },
    observation(id,index){const record=find(id),target=record.targets[index];if(!target)fail('not-found','受控目标不存在。');return {taskId:id,actionId:id+':'+index,target:target.id,account:target.account,source:record.basis.source,state:target.status==='unknown'||target.status==='success'||target.status==='running'?'pending':target.status,applied:!!effects.get(id+':'+index)};},
    commit(id,index){return queue(async()=>{const entry=active.get(id),record=find(id),target=record.targets[index];if(!entry||entry.controller.signal.aborted||record.status!=='running'||target?.status!=='running')fail('no-lease','当前没有允许该动作的在线执行会话。');if(record.mode==='failure'&&index===0&&!target.resolved)fail('controlled-failure','受控页面拒绝了本次写入。');const key=id+':'+index;if(!effects.get(key))await effects.put(key,{id:key,taskId:id,index,at:now(),value:'applied'});return store.observation(id,index);});},
    async close(){closing=true;for(const entry of active.values()){entry.stop='user-paused';entry.controller.abort();}while(active.size)await new Promise(resolve=>setTimeout(resolve,10));await writes;await domain.close();},
  };
  return store;
}

export function controlledPage(observation){
  const encoded=JSON.stringify(observation).replaceAll('<','\\u003c');
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>工作台受控页面</title><style>body{font:16px/1.7 system-ui;max-width:680px;margin:8vh auto;padding:24px;color:CanvasText;background:Canvas;color-scheme:light dark}button{font:inherit;padding:10px 18px}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>工作台受控页面</h1><p>只验证本地页面操作与回执，不连接招聘平台，不调用模型。</p><p>目标：${escapeHtml(observation.target)} · 账号：${escapeHtml(observation.account)}</p><button id="commit">写入本次受控回执</button><pre id="observation">${escapeHtml(encoded)}</pre><p id="error" role="status"></p><script>document.querySelector('#commit').onclick=async()=>{const button=document.querySelector('#commit');button.disabled=true;try{const current=JSON.parse(document.querySelector('#observation').textContent);const response=await fetch(location.pathname+location.search,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:current.taskId,index:Number(new URL(location.href).searchParams.get('index'))})});const value=await response.json();if(!response.ok&&value.state!=='failure')throw Error('当前执行前提未满足');document.querySelector('#observation').textContent=JSON.stringify(value);document.querySelector('#error').textContent='已读取真实保存回执';}catch(error){document.querySelector('#error').textContent=error.message;}finally{button.disabled=false;}};</script></html>`;
}

export function tasksHandler(store){return async(endpoint,payload,signal,peer,origin)=>{
  const failure=(code,message)=>({ok:false,error:{code,message,details:{}}});
  if(peer?.principal?.kind!=='owner')return failure('tasks/forbidden','只有本人可以管理前台任务。');
  try{
    if(endpoint==='tasks/list')return {ok:true,value:store.list()};
    if(endpoint==='tasks/create')return {ok:true,value:await store.create(payload)};
    if(endpoint==='tasks/run')return {ok:true,value:await store.run(payload,origin,signal)};
    if(endpoint==='tasks/pause'||endpoint==='tasks/cancel')return {ok:true,value:await store.stop(payload,endpoint==='tasks/cancel')};
    if(endpoint==='tasks/reconcile')return {ok:true,value:await store.reconcile(payload,origin,signal)};
    if(endpoint==='tasks/resolve')return {ok:true,value:await store.resolve(payload)};
    return failure('tasks/not-found','任务操作不存在。');
  }catch(error){return failure(error?.code?.startsWith('tasks/')?error.code:'tasks/failed',error?.code?.startsWith('tasks/')?error.message:'任务操作未完成，请重新载入核对已保存记录。');}
};}
