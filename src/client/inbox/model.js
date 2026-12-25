/** Pure conversation rules: which draft applies, what state a row is in and which filter shows it. */

export const findDraft = (drafts, conversationId) =>
  drafts.find(item => item.conversationId === conversationId && ['unknown', 'sending'].includes(item.state)) || drafts.find(item => item.conversationId === conversationId);

export const lastIncoming = messages => messages?.filter(item => item.direction === 'incoming').at(-1);

/** An unknown or running send outranks everything: it must stay visible until it is settled. */
export function conversationStatus(record, draft) {
  const last = record.thread?.messages.at(-1), text = last?.text || '';
  // Records from before the list tracked message times can only compare text.
  const newPreview = record.previewChanged || !record.messageAt && record.preview && text && !text.startsWith(record.preview) && !record.preview.startsWith(text);
  if (['unknown', 'sending'].includes(draft?.state)) return draft.state;
  if (record.ended) return 'ended';
  if (record.disposition?.skipped && record.disposition.contextDigest === record.contextDigest && !newPreview) return 'skipped';
  if (newPreview) return 'pending';
  // The owner may have answered on BOSS itself.
  if (record.previewOutgoing && last?.direction !== 'outgoing') return 'waiting';
  if (last?.direction === 'outgoing' && !['decision', 'success'].includes(draft?.state)) return 'waiting';
  if (draft?.state === 'prepared' && draft.contextDigest !== record.contextDigest) return 'stale';
  if (draft?.state === 'success' && last?.direction === 'incoming' && JSON.stringify(lastIncoming(record.thread.messages)) !== JSON.stringify(lastIncoming(draft.basis.messages))) return 'pending';
  if (record.jobWithdrawn && record.jobWithdrawn === record.contextDigest && draft?.contextDigest !== record.contextDigest) return 'withdrawn';
  return draft?.state || 'pending';
}

export const isDone = status => ['success', 'skipped', 'ended'].includes(status);

export const FILTERS = [['todo', '待处理'], ['ready', '草稿就绪'], ['decision', '需决定'], ['withdrawn', '岗位已下架'], ['done', '已发送 / 跳过'], ['all', '全部']];

export const inFilter = (status, filter) => ({
  all: true, todo: !isDone(status) && !['waiting', 'withdrawn'].includes(status), withdrawn: status === 'withdrawn', ready: status === 'prepared', decision: status === 'decision', done: isDone(status),
}[filter]);

export const statusLabel = status => ({
  pending: '待起草', waiting: '等待对方', generating: '正在起草', prepared: '草稿就绪', decision: '需本人决定', stale: '消息已变化', failed: '起草失败',
  success: '已发送', skipped: '已跳过', ended: '机会已结束', unknown: '结果未知', sending: '发送中', blocked: '待处理', withdrawn: '岗位已下架',
}[status] || status);

export const statusTone = status => status === 'prepared' ? 'info' : status === 'success' ? 'success' : ['decision', 'unknown', 'stale', 'failed', 'blocked'].includes(status) ? 'warning' : 'neutral';
