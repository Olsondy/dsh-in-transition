/** Pure rules for the visible chat list: when a row's message was sent and whether it is news. */

const plain = text => (text || '').replace(/\s+/g, '');
const sameText = (left, right) => { const a = plain(left), b = plain(right); return a === b || !!a && !!b && (a.startsWith(b) || b.startsWith(a)); };
/** Lines BOSS itself writes into a chat. The list shows them like a message and does not mark them; unknown wording stays a message. */
const NOTICES = [/^您正在与Boss.{1,40}沟通$/, /^对方已同意，您的附件简历已发送给对方$/, /^您的附件简历.*已发送给Boss(点击查看附件)?$/, /^附件简历请求已发送$/, /^对方已查看了您的附件简历$/, /^我想要一份您的附件简历，您是否同意$/];
export const isNotice = text => NOTICES.some(pattern => pattern.test(plain(text)));
/** The card BOSS puts into the chat when the recruiter asks for the attachment resume. Nobody typed it, but it waits for an answer. */
export const isResumeRequest = text => /^我想要一份您的附件简历，您是否同意$/.test(plain(text));
/** The newest message a person wrote. */
export const lastSpoken = messages => messages?.filter(item => item.direction !== 'system').at(-1);

const hasClock = label => /\d:\d{2}/.test(label || '');
const day = value => new Date(value).toDateString();

/** BOSS shows a clock today, then only a date. @returns epoch milliseconds, or null for an unknown label. */
export function messageTime(label, seenAt) {
  const seen = new Date(seenAt), at = new Date(seen.getFullYear(), seen.getMonth(), seen.getDate()), text = (label || '').trim();
  const clock = text.match(/(\d{1,2}):(\d{2})$/), date = text.match(/^(?:(\d{4})[年/-])?(\d{1,2})[月/-](\d{1,2})日?/), ago = { 昨天: 1, 前天: 2 }[text.slice(0, 2)];
  if (ago) at.setDate(at.getDate() - ago);
  else if (date) {
    at.setFullYear(Number(date[1] || at.getFullYear()), Number(date[2]) - 1, Number(date[3]));
    if (!date[1] && at > seen) at.setFullYear(at.getFullYear() - 1);
  } else if (!/^\d{1,2}:\d{2}$/.test(text)) return null;
  if (clock) at.setHours(Number(clock[1]), Number(clock[2]));
  return at.getTime();
}

/** Whether the row shows a message the saved record has not seen. A clock turning into a date is not news. */
export function rowChanged(previous, row, seenAt) {
  const textChanged = !sameText(previous.rowPreview ?? previous.preview, row.preview);
  // After a notice, even a repeated text is a message of its own.
  if (textChanged) return isNotice(previous.preview) || !sameText(previous.thread?.messages.at(-1)?.text, row.preview);
  const before = previous.messageAt ? Date.parse(previous.messageAt) : messageTime(previous.previewTime, previous.observedAt), now = messageTime(row.time, seenAt);
  if (before === null || now === null) return false;
  return day(before) !== day(now) || hasClock(previous.previewTime) && hasClock(row.time) && Math.floor(before / 60000) !== Math.floor(now / 60000);
}
