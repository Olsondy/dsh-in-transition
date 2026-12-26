import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { z } from 'zod';
import { bossApplicationPrerequisite } from './boss-account.js';
import { conversationStatus, findDraft, lastIncoming } from './conversation-status.js';
import { resumeAsked, resumeStatus } from './resume-status.js';

/** Conversations that need the owner, in the order Today shows them. A reply still being written counts as a new message. */
const CONVERSATION = { unknown: '消息发送结果未知，先只读核对', prepared: '草稿写好了，等你发送', ask: '回复需要你补充', stale: '对话有变化，请重新起草', failed: '回复草稿生成失败', pending: '新消息', withdrawn: '岗位已下架', blocked: '对话待处理' };
const ORDER = Object.keys(CONVERSATION);

function conversationItems({ records, drafts, deliveries = [] }) {
  const items = [];
  for (const record of records) {
    const resume = resumeStatus(record, deliveries);
    if (resume.state === 'unknown') items.push({
      key: 'resume:' + resume.delivery.id, basis: String(resume.delivery.revision), kind: 'unknown', title: '简历发送结果未知，先到 BOSS 核对', description: resume.delivery.receipt, status: 'unknown',
      source: (record.environment === 'controlled' ? '受控合成 · ' : 'BOSS · ') + record.descriptor.company, tab: 'inbox', anchor: 'conversation-' + record.id, environment: record.environment, conversationId: record.id,
    });
    else if (resumeAsked(record) && !(record.disposition?.skipped && record.disposition.contextDigest === record.contextDigest)) items.push({
      key: 'resume-request:' + record.id, basis: record.contextDigest || record.observedAt, kind: 'decision', title: '对方索要简历', description: '', status: 'ask',
      source: (record.environment === 'controlled' ? '受控合成 · ' : 'BOSS · ') + record.descriptor.company, tab: 'inbox', anchor: 'conversation-' + record.id, environment: record.environment, conversationId: record.id,
    });
    const draft = findDraft(drafts, record), found = conversationStatus(record, draft), status = found === 'generating' ? 'pending' : found;
    // Chats that were already there at the first list read are no news; they wait in the inbox.
    if (!CONVERSATION[status] || status === 'pending' && !record.previewChanged && !record.thread) continue;
    const message = record.previewChanged ? record.preview : lastIncoming(record.thread?.messages)?.text;
    const detail = { unknown: draft?.receipt, ask: draft?.claims?.length ? draft.claims.join(' ') : draft?.required.join(' ') }[status] || message;
    items.push({
      key: 'conversation:' + record.id, basis: [status, draft?.id, draft?.revision, record.previewSince || record.contextDigest].filter(Boolean).join(':'),
      kind: status === 'unknown' ? 'unknown' : status === 'pending' ? 'message' : 'decision', title: status === 'ask' && draft.claims?.length ? '回复草稿有内容待核对' : CONVERSATION[status], description: detail || '', status,
      source: (record.environment === 'controlled' ? '受控合成 · ' : 'BOSS · ') + record.descriptor.company, tab: 'inbox', anchor: 'conversation-' + record.id, environment: record.environment, conversationId: record.id, ...(draft ? { draftId: draft.id } : {}),
    });
  }
  return items.sort((left, right) => ORDER.indexOf(left.status) - ORDER.indexOf(right.status));
}

export function projectPendingItems(tasks, materials, boss, conversations = { records: [], drafts: [] }) {
  const items = conversationItems(conversations);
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
  for (const item of latest.values()) if (item.state === 'unreadable') {
    items.push({ key: 'material:' + item.id, basis: String(item.version), kind: 'material', title: '简历正文未读出，可手工补充', description: item.source.kind === 'attachment' ? item.source.name + ' · 原附件保留' : item.source.label, source: '资料 v' + item.version, tab: 'settings', anchor: 'sec-resumes', materialId: item.id });
  }
  const account = boss.sort((left, right) => (right.observedAt || '').localeCompare(left.observedAt || ''))[0];
  if (account && !bossApplicationPrerequisite(account).ready) items.push({ key: 'boss:' + account.id, basis: String(account.revision), kind: 'prerequisite', title: 'BOSS 身份或求职意向待核对', description: account.error || account.observation?.reason || '完成官方登录后，主动读取当前账号资料。', source: 'BOSS 只读核对 ' + account.id.slice(0, 8), tab: 'settings', anchor: 'sec-accounts' });
  return items;
}

export async function openTodayItems(facility, profile, tasks, materials, boss, conversations) {
  const identity = createHash('sha256').update(resolve(profile.dir)).digest('hex').slice(0, 24);
  const schema = z.object({ basis: z.string(), deferred: z.boolean(), at: z.string().datetime() }).strict();
  const domain = await facility.open({ name: 'job_workbench_today_' + identity, version: 1, tables: { reminders: { valueSchema: schema } } });
  const table = domain.table('reminders');
  const list = () => projectPendingItems(tasks.list(), materials.list(), boss.list(), conversations?.list()).map(item => ({ ...item, deferred: item.kind !== 'unknown' && table.get(item.key)?.basis === item.basis && !!table.get(item.key)?.deferred }));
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
