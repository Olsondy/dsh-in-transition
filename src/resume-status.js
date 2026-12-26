/** Whether a resume can be sent in a conversation and how far an earlier one got. Shared by the Host, the inbox and Today. */

import { isResumeRequest } from './boss-chat-list.js';

const plain = text => (text || '').replace(/\s+/g, '');
const facts = file => (file.description || '').replace(/(更新|上传)于/g, ' ').trim().split(/\s+/).sort().join(' ');

/** Name, size and upload time. BOSS prints the last two in a different order on its two pages. */
export const sameFile = (left, right) => !!left?.name && left.name.trim() === right?.name?.trim() && facts(left) === facts(right);

const DELIVERED = /^(对方已同意，)?您的附件简历.*已发送给(对方|Boss(点击查看附件)?)$/i;

/** BOSS offers it once both sides have written. @returns the reason it is not possible yet, or ''. */
export function resumeHold(record) {
  const said = direction => !!record.thread?.messages.some(item => item.direction === direction);
  if (record.ended) return '机会已结束';
  return record.resume?.available || said('incoming') && said('outgoing') ? '' : '双方都回复过之后才能发简历';
}

/** Whether the recruiter waits for a resume. The list only knows the newest line, so an opened chat, where the card also tells if it was answered, wins. */
export function resumeAsked(record) {
  if (record.ended) return false;
  if (isResumeRequest(record.preview) && !isResumeRequest(record.thread?.messages.at(-1)?.text)) return true;
  return !!record.resume?.asked && !DELIVERED.test(plain(record.preview));
}

/** @returns {{ state: 'none' | 'requested' | 'delivered' | 'sending' | 'unknown', delivery?: object }} An unsettled send outranks what the chat shows. */
export function resumeStatus(record, deliveries = []) {
  const own = deliveries.filter(item => item.conversationId === record.id).sort((a, b) => b.at.localeCompare(a.at));
  const open = own.find(item => ['sending', 'unknown'].includes(item.state));
  if (open) return { state: open.state, delivery: open };
  if (DELIVERED.test(plain(record.preview))) return { state: 'delivered' };
  const last = record.resume?.marks.filter(mark => mark.kind !== 'file').at(-1), settled = own.find(item => ['requested', 'delivered'].includes(item.state));
  // A chat shows only its newest messages; what was seen before still counts.
  return { state: last?.kind || settled?.state || 'none' };
}
