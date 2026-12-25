/** Pure rules for the visible chat list: when a row's message was sent and whether it is news. */

const plain = text => (text || '').replace(/\s+/g, '');
const sameText = (left, right) => { const a = plain(left), b = plain(right); return a === b || !!a && !!b && (a.startsWith(b) || b.startsWith(a)); };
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
  if (textChanged) return !sameText(previous.thread?.messages.at(-1)?.text, row.preview);
  const before = previous.messageAt ? Date.parse(previous.messageAt) : messageTime(previous.previewTime, previous.observedAt), now = messageTime(row.time, seenAt);
  if (before === null || now === null) return false;
  return day(before) !== day(now) || hasClock(previous.previewTime) && hasClock(row.time) && Math.floor(before / 60000) !== Math.floor(now / 60000);
}
