import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { z } from 'zod';
import { digest } from './boss-applications.js';
import { runEgoScript } from './ego-task-driver.js';
import { importBringForward } from './ego-foreground.js';

export const CONTROLLED_ACCOUNT = 'c0000000-0000-4000-8000-000000000001';
const identity = 'Controlled candidate';
const sampleJobs = ['alpha', 'beta'].map((name, index) => ({ platformId: 'controlled-' + name, url: 'https://www.zhipin.com/job_detail/controlled-' + name + '.html', title: '合成职位 ' + name, company: '合成公司', salary: index ? '20-30K' : '面议', location: '合成城市', education:index?'大专':'本科', experience:index?'经验不限':'3-5年', tags:index?['Node.js','API','缓存']:['JavaScript','前端','可访问性'], companyMeta:null, recruiter:null, activity:null, closed: false }));
const slots = [{ ordinal: 0, name: 'synthetic.pdf', description: '受控版本 A / 10 KiB / 2026-01-01' }, { ordinal: 1, name: 'synthetic.pdf', description: '受控版本 B / 12 KiB / 2026-02-01' }];
const descriptor = { name: '合成招聘者', company: '合成公司', title: 'HR', avatar: 'https://example.invalid/controlled-avatar.png' };
const conversationCases = [
  { job: sampleJobs[0], descriptor, question: '请介绍已经确认的技术经历。' },
  { job: sampleJobs[1], descriptor: { ...descriptor, name: '合成招聘者乙', avatar: 'https://example.invalid/controlled-beta.png' }, question: '请确认期望薪资、到岗日期和面试时间。' },
  { job: { ...sampleJobs[0], platformId: 'controlled-gamma', url: 'https://www.zhipin.com/job_detail/controlled-gamma.html', title: '合成职位 gamma' }, descriptor: { ...descriptor, name: '合成招聘者丙', avatar: 'https://example.invalid/controlled-gamma.png' }, question: '请问是否持有专业资格证书？' },
];
const escape = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));

export async function openBossFixture(facility, profile, run = runEgoScript) {
  const domain = await facility.open({ name: 'job_workbench_boss_fixture_' + digest(resolve(profile.dir)).slice(0, 24), version: 1, tables: { state: { valueSchema: z.unknown() } } });
  const state = domain.table('state'); let origin, lease, writes = Promise.resolve();
  const queue = operation => { const pending = writes.then(operation); writes = pending.catch(() => {}); return pending; };
  const account = () => ({ id: CONTROLLED_ACCOUNT, revision: 1, state: 'observed', session: state.get('session') || { spaceId: 0, page: 'p1' }, identityConfirmedAt: '2026-01-01T00:00:00.000Z', accountObservationId: CONTROLLED_ACCOUNT, selectedIntent: 'fixture-intent', observation: { login: 'observed', displayName: identity, intentState: 'read', intents: [{ key: 'fixture-intent', role: '合成职位', city: '合成城市', salary: '面议' }] } });
  const address = (job, kind = 'detail') => { if (!origin) throw Error('fixture not configured'); return origin + '/api/jobWorkbench/boss-fixture?job=' + encodeURIComponent(job?.platformId || 'controlled-alpha') + '&kind=' + kind; };
  const print = expression => `console.log('JOB_TASK_RESULT:'+JSON.stringify(${expression}));`;
  async function pageSource(url, signal) {
    let session = state.get('session');
    // An explicitly requested controlled run may reopen a previously closed
    // space. An existing blocked/user-controlled page is never replaced.
    if (session) {
      const status=await run(`const entry=(await listTaskSpaces()).find(item=>item.id===${session.spaceId}&&item.name==='BOSS 受控业务验收');${print('{exists:!!entry}')}`,signal);
      if(!status.exists)session=null;
    }
    if (!session) {
      const opened = await run(`const task=await taskSpace('BOSS 受控业务验收');const page=await task.newPage();await page.goto(${JSON.stringify(url)});${importBringForward}await bringForward(page);${print('{spaceId:task.spaceId,page:page.label}')}`, signal);
      await state.put('session', opened); session = opened;
    }
    return `const entry=(await listTaskSpaces()).find(item=>item.id===${session.spaceId}&&item.name==='BOSS 受控业务验收');if(!entry)throw Error('controlled-session-missing');const task=entry.ownership==='agentDelegatedToUser'?await takeOverTaskSpace(entry.id):await taskSpace(entry.id);const page=task.page(${JSON.stringify(session.page)});await page.goto(${JSON.stringify(url)});${importBringForward}await bringForward(page);if(!await page.evaluate(()=>document.visibilityState==='visible'&&document.hasFocus()))throw Error('foreground-lost');`;
  }
  async function observe(job, kind, signal) { return run(await pageSource(address(job, kind), signal) + `const value=await page.evaluate(()=>JSON.parse(document.querySelector('#business-evidence').textContent));${print('value')}`, signal); }
  const store = {
    account,
    configure(value) { const url = new URL(value); if (!['http:', 'https:'].includes(url.protocol) || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) throw Error('invalid fixture origin'); origin = url.origin; return { account: account(), environment: 'controlled' }; },
    async jobs(_session, query, signal) {
      if (JSON.stringify(query.intent) !== JSON.stringify(account().observation.intents[0])) throw Error('controlled-query-mismatch');
      const value = await observe(null, 'jobs', signal);
      return { ...value, querySource: { query, source: 'controlled', observedAt: new Date().toISOString(), url: address(null, 'jobs'), role: query.intent.role, city: query.intent.city, salary: { status: 'not-applied', label: '', reason: '受控合成页面。' } } };
    },
    async intent(_session, signal) { return observe(null, 'intent', signal); },
    async attachments(_session, signal) { return observe(null, 'attachments', signal); },
    async detail(_session, job, signal) { return observe(job, 'detail', signal); },
    async conversations(_session, signal) { return observe(null, 'conversations', signal); },
    async conversation(_session, target, signal) { const entry=conversationCases.find(item=>digest(item.descriptor)===digest(target));if(!entry)throw Error('recipient mismatch');return observe(entry.job,'conversation',signal); },
    // Synthetic receipt only; no page and no recruiter is involved.
    async greet() { return { status: 'success', reason: '', recipient: '合成招聘者' }; },
    async send(_session, target, expectedMessages, text, signal, context) {
      const entry=conversationCases.find(item=>digest(item.descriptor)===digest(target));if(!entry||context.expectedIdentity!==identity||context.expectedJobUrl!==entry.job.url)throw Error('scope mismatch');
      const token=randomUUID(); lease={token,job:entry.job.platformId,kind:'send',signal,text,expectedMessages};
      try {
        const value=await run(await pageSource(address(entry.job,'send')+'&lease='+token,signal)+`await page.fill('loc=css:#reply-text',${JSON.stringify(text)});await page.click('loc=css:#perform');await page.waitForFunction(()=>document.querySelector('#business-evidence').dataset.done==='true');${print("await page.evaluate(()=>JSON.parse(document.querySelector('#business-evidence').textContent))")}`,signal);
        if(state.get('fault')==='lost-ack'&&!state.get('fault-used')){await state.put('fault-used',true);throw Error('controlled lost acknowledgement');}return value;
      } finally {lease=null;}
    },
    async dispatch(_session, job, kind, source, signal) {
      const token = randomUUID(); lease = { token, job: job.platformId, kind, signal, source };
      try {
        const select = kind !== 'attachment' ? '' : source?.origin === 'workbench-upload' ? `await page.setInputFiles('loc=css:#resume-file',[${JSON.stringify(source.localPath)}]);` : `await page.selectOption('loc=css:#resume-slot',${JSON.stringify(String(source.selection.ordinal))});`;
        const result = await run(await pageSource(address(job, kind) + '&lease=' + token, signal) + select + `await page.click('loc=css:#perform');await page.waitForFunction(()=>document.querySelector('#business-evidence').dataset.done==='true');${print("await page.evaluate(()=>JSON.parse(document.querySelector('#business-evidence').textContent))")}`, signal);
        if (state.get('fault') === 'lost-ack' && !state.get('fault-used')) { await state.put('fault-used', true); return { ...result, status: 'unknown' }; }
        return result;
      } finally { lease = null; }
    },
    async reconcile(_session, job, kind, source, signal) { const value = await observe(job, kind, signal), applied = state.get(job.platformId + ':' + kind); const matches = kind !== 'attachment' || applied?.reference?.id === source?.id && applied?.reference?.version === source?.version; return { foreground: value.foreground, identity: value.identity, platformId: job.platformId, status: value.applied && matches ? 'success' : 'absent' }; },
    async fault(payload) { if (!['none', 'lost-ack', 'failure', 'account-change', 'stale-message', 'fresh-questions'].includes(payload.mode)) throw Error('invalid fault'); if(payload.mode==='fresh-questions'){for(const entry of conversationCases){const key='messages:'+entry.job.platformId;await state.put(key,[...(state.get(key)||(entry.job.platformId==='controlled-alpha'?state.get('messages'):[])||[]),{direction:'incoming',text:entry.question,time:new Date().toISOString(),failed:false}]);}}await state.put('fault', payload.mode==='fresh-questions'?'none':payload.mode); await state.put('fault-used', false); return { mode: payload.mode }; },
    snapshot(jobId, kind) {
      const entry=conversationCases.find(item=>item.job.platformId===jobId)||conversationCases[0],job=entry.job; const applied = !!state.get(job.platformId + ':' + kind);
      const messagesFor=item=>[{direction:'incoming',text:item.question,time:'10:00',failed:false},...(state.get('messages:'+item.job.platformId)||(item.job.platformId==='controlled-alpha'?state.get('messages'):[])||[]),...(state.get('fault')==='stale-message'?[{direction:'incoming',text:'最新补充：请确认期望薪资与面试时间。',time:'10:01',failed:false}]:[])];
      const messages=messagesFor(entry);
      const metadata={companyMeta:{industry:'软件开发',funding:job.platformId==='controlled-beta'?null:'B轮',size:job.platformId==='controlled-beta'?'20-99人':'100-499人'},recruiter:{name:entry.descriptor.name,title:'HR'},activity:job.platformId==='controlled-beta'?'本日活跃':'刚刚活跃'};
      return { foreground: true, identity: state.get('fault') === 'account-change' ? 'Different controlled account' : identity, verification: false, intentState: 'read', intents: account().observation.intents, jobs: sampleJobs.map(item=>({...item,salary:item.platformId==='controlled-beta'?'\ue031\ue032-\ue033\ue034K':item.salary})), slots, detail: { ...job, ...metadata, contacted: !!state.get(job.platformId + ':contact'), contactAvailable: true, description: job.platformId==='controlled-beta'?'明确标注的受控职位：Node.js API 服务与缓存优化。':'明确标注的受控职位：JavaScript 前端应用开发与可访问性。' }, platformId: job.platformId, receipt: kind, status: applied ? 'success' : 'pending', applied, rows:conversationCases.map(item=>({descriptor:item.descriptor,preview:messagesFor(item).at(-1).text,time:messagesFor(item).at(-1).time})),selected:{descriptor:entry.descriptor,positionTitle:job.title,salary:job.salary,city:'合成城市',ended:false,messages},jobUrl:job.url };
    },
    commit(payload) {
      return queue(async () => {
        if (!lease || lease.signal?.aborted || payload.lease !== lease.token || payload.job !== lease.job || payload.kind !== lease.kind) throw Error('no active scope');
        if (payload.kind === 'send') {
          if(payload.text!==lease.text||digest(store.snapshot(payload.job,payload.kind).selected.messages)!==digest(lease.expectedMessages)) throw Error('stale reply');
          if(state.get('fault')==='failure')return store.snapshot(payload.job,payload.kind);
          await state.put('messages:'+payload.job,[...(state.get('messages:'+payload.job)||(payload.job==='controlled-alpha'?state.get('messages'):[])||[]),{direction:'outgoing',text:payload.text,time:new Date().toISOString(),failed:false}]);return store.snapshot(payload.job,payload.kind);
        }
        if (payload.kind === 'attachment') {
          const expected = lease.source;
          if (expected?.origin === 'workbench-upload') { if ('sha256:' + payload.source?.digest !== expected.attachment?.attachmentId || payload.source?.bytes !== expected.attachment?.bytes) throw Error('file proof mismatch'); }
          else if (payload.source?.ordinal !== expected?.selection?.ordinal || payload.source?.description !== expected?.selection?.description) throw Error('slot proof mismatch');
        }
        if (state.get('fault') === 'failure') return { ...store.snapshot(payload.job, payload.kind), status: 'blocked', reason: '受控故障：页面拒绝此动作。' };
        await state.put(payload.job + ':' + payload.kind, { at: new Date().toISOString(), source: payload.source || null, reference: lease.source?.reference || null });
        return store.snapshot(payload.job, payload.kind);
      });
    },
    page(jobId, kind, token) {
      const value = store.snapshot(jobId, kind), encoded = JSON.stringify(value).replaceAll('<', '\\u003c');
      const metadataPage=kind==='jobs'?'<ul>'+value.jobs.map(job=>'<li class="job-card-box"><div class="job-info"><div class="job-title"><a class="job-name" href="'+escape(job.url)+'">'+escape(job.title)+'</a><span class="job-salary">'+escape(job.salary)+'</span></div><ul class="tag-list">'+[job.experience,job.education,...job.tags].map(tag=>'<li>'+escape(tag)+'</li>').join('')+'</ul></div><div class="job-card-footer"><a class="boss-info" href="https://www.zhipin.com/gongsi/synthetic.html"><span class="boss-name">'+escape(job.company)+'</span></a><span class="company-location">'+escape(job.location)+'</span></div></li>').join('')+'</ul>':kind==='detail'?'<div class="job-primary"><div class="name"><h1>'+escape(value.detail.title)+'</h1><span class="salary">'+escape(value.detail.salary)+'</span></div><span class="text-experiece">'+escape(value.detail.experience)+'</span><span class="text-degree">'+escape(value.detail.education)+'</span></div><aside class="sider-company"><div class="company-info"><a href="https://www.zhipin.com/gongsi/synthetic.html">'+escape(value.detail.company)+'</a></div>'+[['industry','icon-industry'],['funding','icon-stage'],['size','icon-scale']].filter(([key])=>value.detail.companyMeta?.[key]).map(([key,icon])=>'<p><i class="'+icon+'"></i>'+escape(value.detail.companyMeta[key])+'</p>').join('')+'</aside><div class="job-detail"><div class="job-sec-text">'+escape(value.detail.description)+'</div><div class="job-boss-info"><h2 class="name">'+escape(value.detail.recruiter.name)+'<span class="boss-active-time">'+escape(value.detail.activity)+'</span></h2><div class="boss-info-attr">'+escape(value.detail.company)+'<em class="vdot"></em>'+escape(value.detail.recruiter.title)+'</div></div></div>':'';
      return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>BOSS 受控业务验收</title><style>body{font:16px/1.7 system-ui;max-width:760px;margin:40px auto;padding:20px;color:CanvasText;background:Canvas;color-scheme:light dark}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>BOSS 受控业务验收</h1><p>合成账号与目标；只写本机 DSH 回执，不接触招聘平台。</p>${metadataPage}<h2>${escape(value.detail.title)}</h2><label>受控工作台附件<input id="resume-file" type="file"></label><label>受控平台附件<select id="resume-slot"><option value="">请选择</option>${slots.map(item => `<option value="${item.ordinal}">${escape(item.name + ' · ' + item.description)}</option>`).join('')}</select></label><label>受控回复<textarea id="reply-text"></textarea></label><button id="perform">执行本次受控 ${escape(kind)}</button><pre id="business-evidence">${escape(encoded)}</pre><p id="error" role="status"></p><script>document.querySelector('#perform').onclick=async()=>{try{let source=null;const file=document.querySelector('#resume-file').files[0],ordinal=document.querySelector('#resume-slot').value;if(file){const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');source={digest,bytes:file.size};}else if(ordinal!==''){const slots=${JSON.stringify(slots)};source=slots.find(item=>item.ordinal===Number(ordinal));}const response=await fetch(location.pathname+location.search,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({job:${JSON.stringify(value.platformId)},kind:${JSON.stringify(kind)},lease:${JSON.stringify(token)},source,text:document.querySelector('#reply-text').value})});if(!response.ok)throw Error('当前没有有效执行范围');const value=await response.json();const node=document.querySelector('#business-evidence');node.textContent=JSON.stringify(value);node.dataset.done='true';}catch{document.querySelector('#error').textContent='本次动作未确认，请只读核对';}};</script></html>`;
    },
    async close() { lease = null; await writes; await domain.close(); },
  };
  return store;
}
