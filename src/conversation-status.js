/** Which draft applies to a conversation and what still needs the owner. Shared by the inbox and Today, so both always agree. */

import { isNotice, lastSpoken } from './boss-chat-list.js';

/** A draft written from the chat list stands only while that very list message is the newest one and the chat has not been opened. */
export const draftFits = (draft, record) => !draft.basis?.listedAt || !!record.previewChanged && draft.basis.listedAt === record.previewSince;

/** @param drafts - newest first. */
export function findDraft(drafts, record) {
  const own = drafts.filter(item => item.conversationId === record.id && draftFits(item, record));
  return own.find(item => ['unknown', 'sending'].includes(item.state)) || own[0];
}

export const lastIncoming = messages => messages?.filter(item => item.direction === 'incoming').at(-1);

/** Saved before the list told who wrote its last line, and neither listed nor opened since: it may well be the owner's own. */
export const senderUnknown = record => !record.thread && record.previewOutgoing === undefined && !record.previewChanged;

/** An unknown or running send outranks everything: it must stay visible until it is settled. */
export function conversationStatus(record, draft) {
  const last = lastSpoken(record.thread?.messages), text = record.thread?.messages.at(-1)?.text || '', notice = isNotice(record.preview), listed = !!draft?.basis?.listedAt;
  // Records from before the list tracked message times can only compare text.
  const newPreview = record.previewChanged || !record.messageAt && !notice && record.preview && text && !text.startsWith(record.preview) && !record.preview.startsWith(text);
  if (['unknown', 'sending'].includes(draft?.state)) return draft.state;
  if (record.ended) return 'ended';
  if (record.disposition?.skipped && record.disposition.contextDigest === record.contextDigest && !newPreview) return 'skipped';
  // A draft written from the list already answers the message the saved thread does not have yet.
  if (!listed) {
    if (newPreview) return 'pending';
    if (notice && !last && !draft) return 'waiting';
    if (senderUnknown(record) && !draft) return 'unread';
    // The owner may have answered on BOSS itself.
    if (record.previewOutgoing && last?.direction !== 'outgoing') return 'waiting';
    if (last?.direction === 'outgoing' && !['decision', 'success'].includes(draft?.state)) return 'waiting';
    if (['prepared', 'decision'].includes(draft?.state) && draft.contextDigest !== record.contextDigest) return 'stale';
    if (draft?.state === 'success' && last?.direction === 'incoming' && JSON.stringify(lastIncoming(record.thread.messages)) !== JSON.stringify(lastIncoming(draft.basis.messages))) return 'pending';
    if (record.jobWithdrawn && record.jobWithdrawn === record.contextDigest && draft?.contextDigest !== record.contextDigest) return 'withdrawn';
  }
  // Drafts from before the assistant kept its text next to a question have nothing to show.
  if (draft?.state === 'decision') return draft.claims || draft.text ? 'ask' : 'pending';
  if (draft?.state === 'prepared' && draft.claims && draft.required.length) return 'ask';
  return draft?.state || 'pending';
}
