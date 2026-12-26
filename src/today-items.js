import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { z } from 'zod';
import { bossApplicationPrerequisite } from './boss-account.js';

export function projectPendingItems(tasks, materials, boss, applications = { runs: [] }, conversations = { records: [], drafts: [] }, online = {tasks:[]}) {
  const items = [];
  for(const task of online.tasks){const unknown=task.operations.some(op=>op.status==='unknown'||op.status==='sending'&&task.state!=='running');if(!unknown&&['finished','cancelled','running'].includes(task.state))continue;items.push({key:'online:'+task.id,basis:String(task.revision),kind:unknown?'unknown':'decision',title:unknown?'在线简历保存结果待核对':'在线简历同步待处理',description:(task.environment==='controlled'?'受控合成 · ':'BOSS · ')+task.basis.source.name,source:'在线同步 '+task.id.slice(0,8),tab:'settings',anchor:'sec-sync',onlineId:task.id,environment:task.environment});}

  for (const run of applications.runs) {
    const unknown=run.targets.some(target=>Object.values(target.receipts).some(item=>item.status==='unknown'));
    if (!unknown && ['finished','cancelled','running'].includes(run.state)) continue;
    items.push({ key:'application:'+run.id,basis:String(run.revision),kind:unknown?'unknown':'application',title:unknown?'投递结果未知，先核对原页面':'岗位批次等待本人核对与继续',description:(run.environment==='controlled'?'受控合成 · ':'BOSS · ')+run.targets.length+' 个岗位 · '+run.reason,source:'岗位批次 '+run.id.slice(0,8),tab:'jobs',anchor:'application-'+run.id,environment:run.environment,runId:run.id });
  }
  for(const draft of conversations.drafts){
    const waiting=draft.state==='decision'||draft.state==='prepared'&&draft.claims&&draft.required.length>0;if(!waiting&&!['unknown','stale','failed'].includes(draft.state))continue;
    const record=conversations.records.find(item=>item.id===draft.conversationId);if(!record||record.ended||record.disposition?.skipped&&record.disposition.contextDigest===record.contextDigest&&draft.state!=='unknown')continue;
    const newer=conversations.drafts.some(item=>item.conversationId===draft.conversationId&&item.at>draft.at);if(newer&&draft.state!=='unknown')continue;
    items.push({key:'conversation:'+draft.id,basis:String(draft.revision),kind:draft.state==='unknown'?'unknown':'decision',title:draft.state==='unknown'?'消息发送结果未知，先只读核对':draft.state==='stale'?'对话消息已变化，请重新起草':draft.state==='failed'?'回复草稿生成失败':draft.claims?.length?'回复草稿有内容待核对':'回复需要你补充',description:[draft.required.join(' '),draft.receipt].filter(Boolean).join(' · '),source:(record.environment==='controlled'?'受控合成 · ':'BOSS · ')+record.descriptor.company,tab:'inbox',anchor:'conversation-'+record.id,environment:record.environment,conversationId:record.id,draftId:draft.id});
  }
  for (const task of tasks) {
    if (task.status === 'running' || task.status === 'success') continue;
    for (let index = 0; index < task.targets.length; index++) {
      const target = task.targets[index];
      if (target.status === 'success' || target.status === 'cancelled' || task.status === 'cancelled' && target.status !== 'unknown') continue;
      items.push({ key: 'task:' + task.id + ':' + index, basis: String(task.revision), kind: target.status === 'unknown' ? 'unknown' : 'task', title: target.status === 'unknown' ? '受控动作结果未知，先只读核对' : target.status === 'pending' ? '受控任务等待本人在线继续' : '受控目标待处理：' + target.status, description: target.id + ' · ' + task.reason, source: '受控任务 ' + task.id.slice(0, 8) + ' / ' + target.id, tab: 'tasks', anchor: 'task-' + task.id, environment: 'controlled' });
    }
  }
  const latest = new Map();
  for (const item of materials.materials) if (!latest.has(item.id) || latest.get(item.id).version < item.version) latest.set(item.id, item);
  for (const item of latest.values()) if (!materials.reusable.some(fact => fact.materialId === item.id && fact.materialVersion === item.version)) {
    items.push({ key: 'material:' + item.id, basis: String(item.version), kind: 'material', title: item.state === 'unreadable' ? '简历正文未读出，可手工补充' : '资料草稿等待本人核对与确认', description: item.source.kind === 'attachment' ? item.source.name + ' · 原附件保留' : item.source.label, source: '资料 v' + item.version, tab: 'settings', anchor: 'sec-resumes', materialId: item.id });
  }
  const account = boss.sort((left, right) => (right.observedAt || '').localeCompare(left.observedAt || ''))[0];
  if (account && !bossApplicationPrerequisite(account).ready) items.push({ key: 'boss:' + account.id, basis: String(account.revision), kind: 'prerequisite', title: 'BOSS 身份或求职意向待核对', description: account.error || account.observation?.reason || '完成官方登录后，主动读取当前账号资料。', source: 'BOSS 只读核对 ' + account.id.slice(0, 8), tab: 'settings', anchor: 'sec-accounts' });
  return items;
}

export async function openTodayItems(facility, profile, tasks, materials, boss, applications, conversations, online) {
  const identity = createHash('sha256').update(resolve(profile.dir)).digest('hex').slice(0, 24);
  const schema = z.object({ basis: z.string(), deferred: z.boolean(), at: z.string().datetime() }).strict();
  const domain = await facility.open({ name: 'job_workbench_today_' + identity, version: 1, tables: { reminders: { valueSchema: schema } } });
  const table = domain.table('reminders');
  const list = () => projectPendingItems(tasks.list(), materials.list(), boss.list(), applications?.list(), conversations?.list(), online?.list()).map(item => ({ ...item, deferred: item.kind !== 'unknown' && table.get(item.key)?.basis === item.basis && !!table.get(item.key)?.deferred }));
  return {
    list,
    async remind(payload) {
      const input = z.object({ key: z.string().min(1).max(200), basis: z.string(), deferred: z.boolean() }).strict().parse(payload);
      const item = list().find(item => item.key === input.key && item.basis === input.basis);
      if (!item || item.kind === 'unknown') throw new Error('reminder unavailable');
      await table.put(item.key, { basis: item.basis, deferred: input.deferred, at: new Date().toISOString() });
      return list();
    },
    close: () => domain.close(),
  };
}

export function todayHandler(store) {
  return async (endpoint, payload, signal, peer) => {
    const failure = (code, message) => ({ ok: false, error: { code, message, details: {} } });
    if (peer?.principal?.kind !== 'owner') return failure('today/forbidden', '只有本人可以查看待处理事项。');
    if (signal?.aborted) return failure('today/cancelled', '请求已取消。');
    try {
      if (endpoint === 'today/list') return { ok: true, value: store.list() };
      if (endpoint === 'today/remind') return { ok: true, value: await store.remind(payload) };
      return failure('today/not-found', '待处理操作不存在。');
    } catch { return failure('today/stale', '原事项已变化或不能延后，请重新载入；原结果未被修改。'); }
  };
}
