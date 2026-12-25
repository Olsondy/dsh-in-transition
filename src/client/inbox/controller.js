import { controlledAccountId } from '../jobs/model.js';
import { conversationStatus, findDraft, inFilter } from './model.js';

/**
 * Conversations, reply drafts and sending. Text the owner types lives in `edits`,
 * `notes` and `answers`, so a background reload never replaces it.
 */
export function createInboxController({ callHost, render, latestBoss, browserReady = () => false, loadToday, loadMaterials }) {
  const state = {
    loaded: false, busy: false, error: '', environment: 'live', records: [], drafts: [], generations: [], filter: 'todo',
    open: new Set(), edits: new Map(), notes: new Map(), answers: new Map(), runningId: null, mode: 'none',
    syncedAt: null, syncing: false, paused: '',
  };

  /** Reading on a timer cannot fix these; it waits until the owner has. */
  const NEEDS_OWNER = ['conversations/attention', 'conversations/identity', 'conversations/account'];

  const draftOf = conversationId => findDraft(state.drafts, conversationId);
  const statusOf = record => conversationStatus(record, draftOf(record.id));
  const findRecord = id => state.records.find(item => item.id === id);
  const change = values => { Object.assign(state, values); render(); };
  function noteOf(conversationId) {
    if (!state.notes.has(conversationId)) state.notes.set(conversationId, { answer: '', retain: false, label: '' });
    return state.notes.get(conversationId);
  }

  async function load() {
    try { Object.assign(state, await callHost('conversations/list', {}), { loaded: true }); }
    catch (error) { state.error = error.message; }
    render();
  }

  /** @returns whether the Host confirmed the operation. */
  async function operate(operation, payload = {}) {
    if (state.busy) return false;
    change({ busy: true, error: '' });
    try {
      const environment = payload.environment || findRecord(payload.conversationId)?.environment || state.environment;
      if (['collect', 'syncDrafts', 'generate'].includes(operation)) {
        if (environment === 'controlled') await callHost('applications/controlled', { mode: state.mode });
        const account = latestBoss();
        if (environment === 'live' && !account) throw Error('请先核对 BOSS 账号。');
        const accountRecordId = environment === 'controlled' ? controlledAccountId : account.id;
        if (operation === 'collect') payload = { accountRecordId, environment };
        if (operation === 'syncDrafts') payload = { id: crypto.randomUUID(), accountRecordId, environment, ...(payload.jobId ? { jobId: payload.jobId } : {}) };
        if (operation !== 'collect') change({ runningId: payload.id });
      }
      const value = await callHost('conversations/' + operation, payload);
      if (['generate', 'syncDrafts'].includes(operation)) state.error = (value.rows || []).find(row => row.state === 'failed')?.reason || value.reason || (value.state === 'finished' ? '' : '本次起草未完成。');
      if (environment === 'live' && ['collect', 'syncDrafts', 'generate'].includes(operation) && !state.error) state.paused = '';
      if (['send', 'decide'].includes(operation)) state.edits.delete(value.id);
      if (operation === 'decide') state.notes.delete(value.conversationId);
      if (operation === 'supplement') for (const { index } of payload.answers) state.answers.delete(payload.id + ':' + index);
      await load(); await loadToday();
      if (['decide', 'supplement'].includes(operation)) await loadMaterials();
      return true;
    } catch (error) { state.error = error.message; return false; }
    finally { change({ busy: false, runningId: null }); }
  }

  /** Quiet list read: no drafting, no opened chats, and typing or other operations are never blocked. */
  async function autoSync(maxAge) {
    const account = latestBoss();
    if (state.syncing || state.busy || state.paused || !browserReady() || account?.observation?.login !== 'observed') return;
    change({ syncing: true });
    try { Object.assign(state, await callHost('conversations/collect', { accountRecordId: account.id, environment: 'live', maxAge })); }
    // Anything else is left to the next round.
    catch (error) { if (NEEDS_OWNER.includes(error.code)) state.paused = error.message; }
    change({ syncing: false });
  }

  const accountReady = record => record.environment !== 'live' || !!latestBoss()?.prerequisite?.ready;
  const generate = conversationId => operate('generate', { id: crypto.randomUUID(), conversationId });

  return {
    state, load, autoSync, draftOf, statusOf, noteOf, generate, accountReady,
    visible: () => state.records.filter(record => record.environment === state.environment),
    pendingCount: () => state.records.filter(record => record.environment === 'live' && inFilter(statusOf(record), 'todo')).length,
    /** The conversation of one position, for the position detail. */
    forJob(job) {
      const record = state.records.find(item => item.environment === job.environment && item.jobUrl === job.url);
      return { record, chatted: !!record?.thread?.messages.some(message => message.direction !== 'system') };
    },

    setFilter(filter) { change({ filter }); },
    setEnvironment(environment) { change({ environment, error: '' }); },
    setMode(mode) { change({ mode }); },
    toggleDrawer(id) { if (!state.open.delete(id)) state.open.add(id); render(); },
    /** Make one conversation visible whatever the current filter hides. */
    reveal(id, environment) { Object.assign(state, { environment, filter: 'all' }); state.open.add(id); },

    /** Test data never stays selected behind the owner's back. */
    leave() { if (state.environment !== 'live') change({ environment: 'live', error: '' }); },

    refresh: () => operate('collect'),
    sync: () => operate('syncDrafts'),
    syncJob: job => operate('syncDrafts', { environment: job.environment, jobId: job.id }),
    cancel() { if (state.runningId) callHost('conversations/cancelDrafting', { id: state.runningId }).catch(error => change({ error: error.message })); },
    read: id => operate('read', { id }),
    skip(id, skipped) { const record = findRecord(id); if (record) return operate('skip', { id, expectedRevision: record.revision, skipped }); },

    draftText: draft => state.edits.get(draft.id) ?? draft.text,
    editDraft(draftId, text) { state.edits.set(draftId, text); },
    /** One click sends one visible draft; Host rechecks the recipient and the latest message. */
    send(id) {
      const draft = draftOf(id), record = findRecord(id); if (!draft || !record) return;
      const text = state.edits.get(draft.id) ?? draft.text;
      if (statusOf(record) !== 'prepared' || !text.trim() || !accountReady(record)) return;
      return operate('send', { id: draft.id, expectedRevision: draft.revision, text, confirmed: true });
    },
    reconcile(id) { const draft = draftOf(id); if (draft) return operate('reconcile', { id: draft.id }); },

    editNote(id, values) { Object.assign(noteOf(id), values); render(); },
    async decide(id) {
      const draft = draftOf(id), note = noteOf(id); if (!draft) return;
      const saved = await operate('decide', { id: draft.id, expectedRevision: draft.revision, answer: note.answer, retain: note.retain, ...(note.retain ? { label: note.label } : {}), confirmed: true });
      if (saved) return generate(draft.conversationId);
    },
    answerOf: (draftId, index) => state.answers.get(draftId + ':' + index) || '',
    editAnswer(draftId, index, text) { state.answers.set(draftId + ':' + index, text); },
    async supplement(id) {
      const draft = draftOf(id); if (!draft) return;
      const answers = (draft.basis.asks || []).map((_ask, index) => ({ index, answer: (state.answers.get(draft.id + ':' + index) || '').trim() })).filter(item => item.answer);
      if (!answers.length) return change({ error: '请至少回答一项。' });
      if (await operate('supplement', { id: draft.id, expectedRevision: draft.revision, answers, confirmed: true })) return generate(draft.conversationId);
    },
  };
}
