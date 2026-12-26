/** Pure conversation rules of the inbox: which filter shows a row and how it reads. */

import { isNotice, isResumeRequest, lastSpoken } from '../../boss-chat-list.js';

export { conversationStatus, findDraft, lastIncoming } from '../../conversation-status.js';
export { isResumeRequest, lastSpoken };

export const isDone = status => ['success', 'skipped', 'ended'].includes(status);
export const hasDraft = status => ['prepared', 'ask'].includes(status);
export const isTodo = status => !isDone(status) && !['waiting', 'unread'].includes(status);
/** What 「全部起草」 would work on. */
export const needsDraft = status => ['pending', 'failed', 'stale'].includes(status);

const LABELS = {
  pending: ['新消息', 'info'], generating: ['正在起草', 'neutral'], prepared: ['有草稿', 'info'], ask: ['等你回答', 'warning'], stale: ['有新消息', 'warning'], failed: ['起草失败', 'warning'],
  sending: ['正在发送', 'neutral'], unknown: ['结果待核对', 'warning'], blocked: ['待处理', 'warning'], withdrawn: ['岗位已下架', 'neutral'], waiting: ['等待对方', 'neutral'], unread: ['未读取', 'neutral'],
  success: ['已发送', 'success'], skipped: ['不回复', 'neutral'], ended: ['机会已结束', 'neutral'],
};
/** @returns [label, tone] of a list row. */
export const statusTag = (status, draft, asked) => asked && ['pending', 'waiting', 'unread', 'success'].includes(status) ? ['对方索要简历', 'info'] : status === 'failed' && draft?.basis.stopped ? ['未起草', 'neutral'] : LABELS[status] || [status, 'neutral'];

const plain = text => text.replace(/\s+/g, '');
/**
 * What the assistant still wants to know, with where it comes from. Blocking questions were asked by the recruiter.
 * An optional one stays open through every version of this round until the owner answers or declines it: a model
 * that rewrites the draft seldom repeats what it already asked.
 */
export function openAsks(draft, drafts, turns = [], declined = []) {
  const theirs = plain((draft.basis.messages || []).filter(item => item.direction === 'incoming').map(item => item.text).join('\n'));
  const settled = new Set([...declined, ...turns.flatMap(turn => [turn.question, turn.remember?.question])].filter(Boolean).map(plain)), asks = draft.basis.asks || [], optional = [];
  const round = drafts.filter(item => item !== draft && item.conversationId === draft.conversationId && item.contextDigest === draft.contextDigest);
  for (const ask of [...asks, ...round.flatMap(item => item.basis.asks || [])]) if (!ask.blocking && !settled.has(plain(ask.question)) && !optional.some(item => plain(item.quote) === plain(ask.quote))) optional.push(ask);
  return [...asks.filter(ask => ask.blocking), ...optional.slice(0, 3)].map(ask => ({ ...ask, from: !ask.quote ? '' : theirs.includes(plain(ask.quote)) ? '对方提到' : '岗位要求提到' }));
}

/**
 * This round as it went: every replaced version of the draft and what the owner said to change it, oldest first.
 * A version taken back is a copy, so equal texts count once and the one on screen is left out.
 */
export function replyLog(turns, drafts, contextDigest, shown) {
  const versions = [];
  for (const draft of [...drafts].sort((a, b) => a.at.localeCompare(b.at))) if (draft.contextDigest === contextDigest && ['prepared', 'decision'].includes(draft.state) && draft.text && !versions.some(item => item.text === draft.text)) versions.push({ kind: 'version', id: draft.id, at: draft.at, text: draft.text, number: versions.length + 1 });
  return [...versions.filter(item => item.text !== shown), ...turns].sort((a, b) => (a.at || '').localeCompare(b.at || ''));
}

/** One step of a drafting run, as it happens and afterwards. */
export function stepLabel({ kind, unsupported, done }) {
  const [running, finished] = unsupported ? [`有 ${unsupported} 句查不到依据，正在改写`, `改写查不到依据的 ${unsupported} 句`]
    : { read: ['正在读取对话', '读取对话'], job: ['正在查看岗位', '查看岗位'], think: ['正在思考', '思考'], plan: ['正在整理思路', '整理思路'], write: ['正在写草稿', '写草稿'] }[kind];
  return done ? finished : running;
}
export function duration(ms) {
  const seconds = Math.max(1, Math.round(ms / 1000));
  return seconds < 60 ? `${seconds} 秒` : `${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒`;
}

/** Clock for today, otherwise the day. BOSS gives whole days for older messages. */
export function messageLabel(record, now = new Date()) {
  if (!record.messageAt) return record.previewTime || '';
  const at = new Date(record.messageAt), day = value => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime(), days = Math.round((day(now) - day(at)) / 86_400_000);
  if (days <= 0) return at.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  return days === 1 ? '昨天' : `${at.getMonth() + 1}月${at.getDate()}日`;
}

/** The saved thread plus what only the list knows: a newer message, or an answer the owner sent on BOSS. */
export function shownMessages(record, status) {
  const messages = record.thread?.messages || [], preview = direction => [...messages, { direction, text: record.preview, time: record.previewTime || '' }];
  if (!record.preview) return messages;
  if (isNotice(record.preview)) return messages.at(-1)?.text === record.preview ? messages : preview('system');
  if (status === 'waiting' && lastSpoken(messages)?.direction !== 'outgoing') return preview('outgoing');
  if (status === 'unread') return preview('unknown');
  return !messages.length || record.previewChanged ? preview('incoming') : messages;
}
