import { controlledAccountId } from '../jobs/model.js';
import { effortLabel } from '../plans/controller.js';
import { resumeAsked, resumeHold, resumeStatus } from '../../resume-status.js';
import { conversationStatus, findDraft, hasDraft, isTodo, needsDraft, openAsks } from './model.js';

const POLL = 1500, FOLLOW = 500, WATCH = 5000, NOTICE = 5000, ADVANCE = 900;

/**
 * Conversations, talking to the drafting assistant, and sending. One conversation is drafted at a time;
 * the last one asked for meanwhile waits in `queued`. Text the owner types lives in `edits` and `says`, the question it answers in `answers`,
 * so a background reload never replaces it.
 */
export function createInboxController({ callHost, render, latestBoss, browserReady = () => false, loadToday, loadMaterials }) {
  const state = {
    loaded: false, busy: false, error: '', environment: 'live', records: [], drafts: [], generations: [], filter: 'todo', selected: null,
    edits: new Map(), says: new Map(), answers: new Map(), versions: new Set(), declined: {}, basis: new Set(), drafting: null, queued: null, live: null, trace: null, model: null, models: null, notice: null, mode: 'none',
    deliveries: [], resume: null, syncedAt: null, syncing: false, planning: false, planRuns: {}, paused: '',
  };
  let noticeTimer, reloading = null;

  /** Reading on a timer cannot fix these; it waits until the owner has. */
  const NEEDS_OWNER = ['conversations/attention', 'conversations/identity', 'conversations/account'];

  const findRecord = id => state.records.find(item => item.id === id);
  const draftOf = id => { const record = findRecord(id); return record && findDraft(state.drafts, record); };
  const working = id => state.drafting?.id === id ? state.drafting : state.queued?.id === id ? state.queued : state.drafting && state.live?.conversationId === id ? state.drafting : null;
  const statusOf = record => working(record.id) ? 'generating' : conversationStatus(record, draftOf(record.id));
  /** Opening it reads the chat: to write the first draft, or to check one a plan wrote from the list. */
  const todo = record => isTodo(statusOf(record)) || resumeAsked(record) && !['skipped', 'ended'].includes(statusOf(record));
  const needsRead = record => ['pending', 'unread'].includes(statusOf(record)) || !!draftOf(record.id)?.basis?.listedAt;
  const change = values => { Object.assign(state, values); render(); };
  const draftText = draft => state.edits.get(draft.id) ?? draft.text;
  const accountReady = record => record.environment !== 'live' || !!latestBoss()?.prerequisite?.ready;
  const visible = () => state.records.filter(record => record.environment === state.environment);
  const openClaims = draft => (draft.claims || []).filter(claim => draftText(draft).includes(claim));

  /** Words that led to no draft go back into the composer, unless the owner typed something new meanwhile. */
  function giveBack({ id, said, payload }) {
    if (!said || state.says.get(id)?.trim()) return;
    state.says.set(id, said); if (payload.question) state.answers.set(id, payload.question);
  }

  /** A result that needs no answer. It leaves on its own and never moves the page. */
  function notify(text, label, action) {
    clearTimeout(noticeTimer); change({ notice: { text, label, action } });
    noticeTimer = setTimeout(() => change({ notice: null }), NOTICE); noticeTimer.unref?.();
  }

  function load() {
    return reloading ||= (async () => {
      try { Object.assign(state, await callHost('conversations/list', {}), { loaded: true }); }
      catch (error) { state.error = error.message; }
      reloading = null; render();
    })();
  }

  async function accountFor(environment) {
    if (environment === 'controlled') { await callHost('applications/controlled', { mode: state.mode }); return controlledAccountId; }
    const account = latestBoss(); if (!account) throw Error('请先核对 BOSS 账号。');
    return account.id;
  }

  /** Shows what the assistant is doing. Losing a round only delays the picture, so it is not reported. */
  async function follow(run) {
    while (state.drafting === run) {
      try {
        const { run: live = null } = await callHost('conversations/progress', {});
        if (state.drafting !== run) return;
        if (state.live && live?.conversationId !== state.live.conversationId) load();
        change({ live });
      } catch { /* the next round asks again */ }
      await new Promise(resolve => { setTimeout(resolve, FOLLOW).unref?.(); });
    }
  }

  async function loadModels() {
    try { change({ models: (await callHost('conversations/models', {})).groups || [] }); }
    catch { change({ models: [] }); }
  }
  const modelKey = item => item?.model ? JSON.stringify([item.provider, item.model]) : '';
  const listed = () => (state.models || []).flatMap(group => group.models.map(item => ({ ...item, provider: group.id, group: group.name, key: modelKey({ provider: group.id, model: item.id }) })));
  /** Applies from the next run on; a run in progress keeps its model. */
  async function saveModel(chosen) {
    const before = state.model; change({ model: { ...before, chosen }, error: '' });
    try { await callHost('conversations/chooseModel', chosen); } catch (error) { change({ model: before, error: error.message }); }
  }

  /** @returns the Host's value, or null when it did not confirm the operation. */
  async function operate(operation, payload = {}) {
    if (state.busy) return null;
    change({ busy: true, error: '' });
    try {
      if (operation === 'collect') payload = { accountRecordId: await accountFor(state.environment), environment: state.environment };
      const value = await callHost('conversations/' + operation, payload);
      if (operation === 'collect' && state.environment === 'live') state.paused = '';
      if (['send', 'resolve'].includes(operation)) state.edits.delete(value.id);
      if (operation === 'restore') { state.edits.delete(payload.id); state.versions.clear(); }
      await load(); await loadToday();
      return value;
    } catch (error) { state.error = error.message; return null; }
    finally { change({ busy: false }); }
  }

  /** @param task - { operation, id, payload, said } where `id` is the conversation, or null for a batch. */
  async function draft(task) {
    if (state.drafting) {
      if (state.queued && state.queued.id !== task.id) giveBack(state.queued);
      return change({ queued: task });
    }
    const runId = crypto.randomUUID(), environment = task.payload?.environment || findRecord(task.id)?.environment || state.environment;
    change({ drafting: { ...task, runId }, error: '' });
    const poll = setInterval(load, POLL); follow(state.drafting);
    let done = false, reason = '';
    try {
      const accountRecordId = await accountFor(environment);
      const value = await callHost('conversations/' + task.operation, { id: runId, ...(task.id ? { conversationId: task.id } : { accountRecordId, environment }), ...task.payload });
      done = value.state !== 'cancelled' && !(value.rows || []).some(row => row.state === 'failed');
      if (value.state !== 'cancelled') reason = (value.rows || []).find(row => row.state === 'failed')?.reason || value.reason || (value.state === 'finished' ? '' : '本次起草未完成。');
      if (environment === 'live' && !reason) state.paused = '';
    } catch (error) { reason = error.message; }
    clearInterval(poll); await reloading; await load(); await loadToday();
    const queued = state.queued;
    Object.assign(state, { drafting: null, queued: null, live: null });
    if (!done) giveBack(task);
    // A failed draft explains itself in its conversation.
    const record = task.id && findRecord(task.id);
    change({ error: record && !task.said && statusOf(record) === 'failed' ? '' : reason });
    const waiting = queued && findRecord(queued.id);
    if (waiting && (queued.said || !queued.payload?.auto || needsRead(waiting))) draft(queued);
    return done;
  }

  const generate = (id, auto = false) => draft({ operation: 'generate', id, payload: auto ? { auto } : {} });

  /** Opening a conversation that waits for a reply starts its draft; anything else is only shown. */
  function select(id) {
    change({ selected: id, resume: null, error: '' });
    const record = id && findRecord(id); if (!record) return;
    const status = statusOf(record);
    if (needsRead(record)) return generate(id, true);
    if (!record.thread && status === 'waiting' && !state.drafting) return operate('read', { id });
  }

  /** Quiet list read: no drafting, no opened chats, and typing or other operations are never blocked. */
  const idle = () => state.environment === 'live' && !state.syncing && !state.planning && !state.busy && !state.drafting && !state.paused && browserReady() && latestBoss()?.observation?.login === 'observed';
  async function autoSync(maxAge) {
    if (!idle()) return;
    const account = latestBoss(); change({ syncing: true });
    try { Object.assign(state, await callHost('conversations/collect', { accountRecordId: account.id, environment: 'live', maxAge })); }
    // Anything else is left to the next round.
    catch (error) { if (NEEDS_OWNER.includes(error.code)) state.paused = error.message; }
    change({ syncing: false }); loadToday();
  }

  /** A plan's timed run. The Host decides whether it is due and gives way as soon as the owner starts anything. */
  async function runPlan(planId) {
    if (!idle()) return;
    change({ planning: true });
    // New messages reach Today before their drafts are written.
    const watch = setInterval(() => { load(); loadToday(); }, WATCH); watch.unref?.();
    try {
      const run = await callHost('conversations/runPlan', { id: crypto.randomUUID(), planId, accountRecordId: latestBoss().id });
      if (NEEDS_OWNER.includes(run.code)) state.paused = run.reason;
    } catch (error) { state.error = error.message; }
    clearInterval(watch); change({ planning: false });
    await load(); await loadToday();
  }

  async function skip(id, skipped) {
    const record = findRecord(id); if (!record) return;
    if (await operate('skip', { id, expectedRevision: record.revision, skipped }) && skipped) notify(record.descriptor.name + '已设为不回复', '撤销', () => { clearTimeout(noticeTimer); change({ notice: null }); skip(id, false); });
  }

  return {
    state, load, autoSync, runPlan, draftOf, statusOf, working, generate, accountReady, select, draftText, openClaims, visible, skip,
    todo, pendingCount: () => visible().filter(todo).length,
    draftable: () => visible().filter(record => needsDraft(statusOf(record))).length,
    /** Rows of the current filter. An unsettled send comes first; the open conversation never disappears under the owner. */
    rows() {
      const list = visible().filter(record => state.filter === 'all' || record.id === state.selected || todo(record));
      return [...list.filter(record => statusOf(record) === 'unknown'), ...list.filter(record => statusOf(record) !== 'unknown')];
    },
    current: () => visible().find(record => record.id === state.selected) || null,
    /** The conversation of one position, for the position detail. */
    forJob(job) {
      const record = state.records.find(item => item.environment === job.environment && item.jobUrl === job.url);
      return { record, chatted: !!record?.thread?.messages.some(message => message.direction !== 'system') };
    },

    setFilter(filter) { change({ filter }); },
    setEnvironment(environment) { change({ environment, selected: null, resume: null, error: '' }); },
    setMode(mode) { change({ mode }); },
    /** The finished run behind a draft, read when the owner opens it. */
    async toggleTrace(id) {
      if (state.trace?.conversationId === id && state.trace.draftId === draftOf(id)?.id) return change({ trace: null });
      try { change({ trace: (await callHost('conversations/trace', { conversationId: id })).trace }); } catch (error) { change({ error: error.message }); }
    },
    /** What drafting will use next, with the choices for the composer. */
    modelMenu() {
      const { chosen = {}, inherited = null } = state.model || {}, models = listed(), used = chosen.model ? chosen : inherited;
      const entry = models.find(item => item.key === modelKey(used)), usual = models.find(item => item.key === modelKey(inherited)), many = new Set(models.map(item => item.group)).size > 1;
      const effort = id => id ? effortLabel(entry?.efforts.find(item => item.id === id) || { id }) : '', standard = (chosen.model ? null : inherited?.reasoningEffort) || entry?.defaultEffort;
      const options = [['', '跟随工作台设置' + (inherited ? `（${usual?.name || inherited.model}）` : '')], ...models.map(item => [item.key, item.name, many ? item.group : undefined])];
      if (chosen.model && !entry) options.push([modelKey(chosen), chosen.model + '（不可用）']);
      return {
        value: modelKey(chosen), name: used ? entry?.name || used.model : '选择模型', options,
        effort: chosen.reasoningEffort || '', effortName: effort(chosen.reasoningEffort || standard) || '默认',
        efforts: entry?.efforts.length ? [['', '默认' + (standard ? `（${effort(standard)}）` : '')], ...entry.efforts.map(item => [item.id, effortLabel(item)])] : [],
      };
    },
    chooseModel(key) {
      const item = listed().find(model => model.key === key), effort = state.model?.chosen?.reasoningEffort, target = item || listed().find(model => model.key === modelKey(state.model?.inherited));
      return saveModel({ ...(item ? { provider: item.provider, model: item.id } : {}), ...(target?.efforts.some(option => option.id === effort) ? { reasoningEffort: effort } : {}) });
    },
    chooseEffort(reasoningEffort) { const { provider, model } = state.model?.chosen || {}; return saveModel({ ...(model ? { provider, model } : {}), ...(reasoningEffort ? { reasoningEffort } : {}) }); },
    loadModels,
    toggleBasis(id) { if (!state.basis.delete(id)) state.basis.add(id); render(); },

    refresh: () => operate('collect'),
    draftAll: () => state.drafting ? undefined : draft({ operation: 'syncDrafts', id: null }),
    syncJob: job => state.drafting ? undefined : draft({ operation: 'syncDrafts', id: null, payload: { environment: job.environment, jobId: job.id } }),
    /** Stops the run shown for this conversation; one that only waits is taken back. */
    cancel(id = null) {
      if (id && state.queued?.id === id) { giveBack(state.queued); return change({ queued: null }); }
      if (state.drafting) callHost('conversations/cancelDrafting', { id: state.drafting.runId }).catch(error => change({ error: error.message }));
    },

    sayOf: id => state.says.get(id) || '',
    editSay(id, text) { state.says.set(id, text); },
    /** Talk to the assistant about one draft. It never reaches the recruiter. */
    say(id, text, question = null) {
      const said = text.trim(), previous = draftOf(id); if (!said || !previous || working(id)) return;
      if (state.says.get(id)?.trim() === said) state.says.delete(id);
      if (question) state.answers.delete(id);
      const shown = draftText(previous);
      return draft({ operation: 'say', id, said, payload: { text: said, ...(question ? { question } : {}), ...(shown !== previous.text ? { draftText: shown } : {}) } });
    },
    remember: (conversationId, turnId) => operate('remember', { conversationId, turnId }).then(value => value && loadMaterials()),

    asksOf: record => openAsks(draftOf(record.id), state.drafts, record.talk, state.declined?.[record.environment]).filter(ask => ask.question !== state.answers.get(record.id)),
    answerOf: id => state.answers.get(id) || '',
    /** The next words to the assistant answer this question; null takes that back. */
    answer(id, question) { if (question) state.answers.set(id, question); else state.answers.delete(id); render(); },
    /** Not asked again anywhere; it is not saved to the owner's list. */
    async decline(conversationId, question) {
      if (await operate('decline', { conversationId, question, declined: true })) notify('以后不再问这个', '撤销', () => { clearTimeout(noticeTimer); change({ notice: null }); operate('decline', { conversationId, question, declined: false }); });
    },
    toggleVersion(id) { if (!state.versions.delete(id)) state.versions.add(id); render(); },
    restore(id, from) { const draft = draftOf(id); if (draft && !working(id)) return operate('restore', { id: draft.id, expectedRevision: draft.revision, from, text: draftText(draft) }); },

    editDraft(draftId, text) { state.edits.set(draftId, text); },
    /** The owner vouches for one flagged sentence, or takes it out. */
    resolve(id, sentence, keep) { const draft = draftOf(id); if (draft) return operate('resolve', { id: draft.id, expectedRevision: draft.revision, sentence, keep, text: draftText(draft) }); },
    canSend(record) { const draft = draftOf(record.id); return hasDraft(statusOf(record)) && !draft.basis?.listedAt && !!draftText(draft).trim() && !openClaims(draft).length && accountReady(record); },
    /** One click sends one visible draft; Host rechecks the recipient and the latest message. */
    async send(id) {
      const draft = draftOf(id), record = findRecord(id); if (!draft || !record || !this.canSend(record)) return;
      const value = await operate('send', { id: draft.id, expectedRevision: draft.revision, text: draftText(draft), confirmed: true });
      if (value?.state !== 'success') return;
      notify('已发送给' + record.descriptor.name, '查看', () => select(id));
      // The sent message is seen in place before the next prepared draft opens.
      setTimeout(() => { const next = state.selected === id && !state.busy && this.rows().find(item => item.id !== id && hasDraft(statusOf(item))); if (next) select(next.id); }, ADVANCE);
    },
    /** How far a resume got here, whether the recruiter asks for one, and why none can be sent (`hold`). */
    resumeOf: record => ({ ...resumeStatus(record, state.deliveries), asked: resumeAsked(record), hold: resumeHold(record) || (accountReady(record) ? '' : '请先核对 BOSS 账号并选择求职意向') }),
    /** Reads the attachments and the chat, then opens the confirmation. Nothing is sent. */
    async askResume(id) {
      const record = findRecord(id); if (!record || state.busy || resumeHold(record)) return;
      change({ resume: { id, reading: true } });
      try { if (record.environment === 'controlled') await accountFor('controlled'); } catch (error) { return change({ resume: null, error: error.message }); }
      const value = await operate('checkResume', { id });
      // The owner went on to another conversation meanwhile.
      if (state.resume?.id !== id) return;
      change({ resume: value && { id, ...value, chosen: value.files.length === 1 ? value.files[0] : null } });
    },
    chooseResume(file) { change({ resume: { ...state.resume, chosen: file } }); },
    closeResume() { if (!state.busy) change({ resume: null }); },
    /** One confirmation, one attachment, one conversation. */
    async sendResume() {
      const { resume } = state, record = resume && findRecord(resume.id); if (!record || !resume.chosen || state.busy) return;
      const value = await operate('sendResume', { id: crypto.randomUUID(), conversationId: record.id, file: resume.chosen, direct: resume.direct, jobUrl: resume.jobUrl, again: resume.before !== 'none', confirmed: true });
      change({ resume: null, ...(value?.state === 'blocked' && { error: value.receipt }) });
      if (value?.state === 'delivered') notify('简历已发送给' + record.descriptor.name);
      if (value?.state === 'requested') notify('已请求发简历，等' + record.descriptor.name + '同意');
    },
    /** Reads the chat again; only new lines from BOSS settle the result. */
    recheckResume: id => operate('read', { id }),
    settleResume: (delivery, sent) => operate('settleResume', { id: delivery.id, expectedRevision: delivery.revision, sent }),
    reconcile(id) { const draft = draftOf(id); if (draft) return operate('reconcile', { id: draft.id }); },
  };
}
