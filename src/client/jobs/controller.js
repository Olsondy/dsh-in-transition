import { PLATFORMS, inPhrase, platformInfo, platformOf } from '../../platforms.js';
import { arrangeFitJobs, emptyFilters, filterLocalJobs, jobSourceForScope, resolveScopes } from './model.js';

/**
 * Position-page state and operations. Host remains the source of truth; everything
 * here is either its last snapshot or an unsaved local choice.
 * @param deps.callHost - RPC to the plugin Host.
 * @param deps.render - publishes the current state to the page, synchronously.
 * @param deps.latestAccounts - the newest account check of every platform.
 */
export function createJobsController(deps) {
  const { callHost, render, isDisposed, latestAccounts, plansState, resumesState, showToast } = deps;

  const application = {
    loaded: false, busy: false, error: '', environment: 'live', jobs: [], selected: [], active: null, mode: 'none', view: 'current', scopeKey: '', filters: emptyFilters(), filterOpen: false,
  };
  const opening = { drafts: [], generations: [], running: null, sending: null, confirm: null, review: false, batch: null, outcome: null, error: '', edits: new Map() };
  const fit = { running: null, assessments: [], decisions: [], error: '', message: '', notes: new Map() };

  const openingDispatched = jobId => opening.drafts.find(item => item.jobId === jobId && ['sending', 'sent', 'unknown'].includes(item.state));
  const fitOf = job => fit.assessments.find(item => item.jobId === job.id);
  const fitDecision = job => fit.decisions.find(item => item.jobId === job.id && item.choice);
  const fitChoice = job => fitDecision(job)?.choice || fitOf(job)?.suggestion || '';
  const arrange = (jobs, filter) => arrangeFitJobs(jobs, filter, { fitChoice, fitDecision, fitOf });
  const batchLimit = () => Math.min(20, plansState.rules?.maxBatch || 10);
  const textError = text => !text || text.length > 500 ? '招呼语需为 1 至 500 字。' : '';
  /** The newest greeting of a position, when it is finished, nothing was sent there yet and the platform allows sending. */
  const readyDraft = job => {
    if (!platformInfo(job).sends) return null;
    const draft = opening.drafts.find(item => item.jobId === job.id);
    return draft?.state === 'prepared' && !openingDispatched(job.id) && !deps.isChatted?.(job) ? draft : null;
  };
  const isWorking = () => !!(fit.running || opening.running || opening.sending || application.busy);
  const findDraft = id => opening.drafts.find(item => item.id === id);
  const draftText = draft => opening.edits.get(draft.id) ?? draft.text;

  function fitTargets(jobs, selected) {
    return selected.length ? selected : jobs.filter(job => !job.ended && !fitDecision(job) && fitOf(job)?.state !== 'ready').slice(0, batchLimit()).map(job => job.id);
  }

  /** The platforms one read covers: those the filter leaves, without the ones whose account still needs checking. */
  function readable(scopes) {
    const chosen = scopes.filter(scope => !application.filters.platform || scope.platform === application.filters.platform), ready = chosen.filter(scope => scope.account.prerequisite?.ready);
    return ready.length ? ready : chosen;
  }

  /**
   * Derive what the page shows. A changed account or intent resets local choices, and
   * selection is pruned to visible rows, so no action can target a hidden position.
   */
  function sync() {
    const s = application;
    const scopes = resolveScopes(s.environment, latestAccounts());
    const sourceIn = job => scopes.reduce((found, { account, intent }) => found || jobSourceForScope(job, account, intent), undefined);
    const scopeKey = JSON.stringify([s.environment, scopes.map(({ account, intent }) => [account.id, account.accountObservationId, intent])]);
    if (s.scopeKey !== scopeKey) Object.assign(s, { scopeKey, selected: [], active: null, view: 'current', filters: emptyFilters() });
    const past = s.view === 'history';
    const scoped = s.jobs.filter(item => item.environment === s.environment);
    const current = scoped.filter(sourceIn), history = scoped.filter(item => !sourceIn(item));
    const allJobs = past ? history : current, matched = filterLocalJobs(allJobs, s.filters), jobs = arrange(matched, s.filters.fit);
    s.selected = past ? [] : s.selected.filter(id => jobs.some(item => item.id === id && !item.ended));
    const chosen = jobs.find(item => item.id === s.active);
    const sendable = jobs.filter(job => s.selected.includes(job.id) && readyDraft(job)).slice(0, batchLimit()).map(job => ({ job, draft: readyDraft(job) }));
    if (!sendable.length) opening.review = false;
    return {
      scopes, targetsToRead: readable(scopes), platforms: Object.keys(PLATFORMS).filter(platform => scopes.some(scope => scope.platform === platform) || allJobs.some(job => platformOf(job) === platform)),
      past, allJobs, matched, jobs, job: chosen || jobs[0], opened: !!chosen || opening.review, sendable, sendLimit: batchLimit(),
      currentCount: current.length, historyCount: history.length, working: isWorking(),
      unread: past ? [] : fitTargets(jobs, []), targets: past ? [] : fitTargets(jobs, s.selected),
      stageCount: stage => arrange(matched, stage).length,
      sourceOf: job => past ? job.querySources?.at(-1) : sourceIn(job),
    };
  }

  async function loadOpenings() {
    try { const value = await callHost('openings/list', {}); if (!isDisposed()) Object.assign(opening, value); }
    catch (error) { if (!isDisposed()) opening.error = error.message; }
  }
  async function loadFit() {
    try { const value = await callHost('fit/list', {}); if (!isDisposed()) Object.assign(fit, { assessments: value.assessments, decisions: value.decisions }); }
    catch (error) { if (!isDisposed()) fit.error = error.message; }
  }
  async function load() {
    try {
      const value = await callHost('applications/list', {});
      await loadOpenings(); await loadFit();
      if (!isDisposed()) { Object.assign(application, value, { loaded: true }); render(); }
    } catch (error) { if (!isDisposed()) { application.error = error.message; render(); } }
  }

  async function openingOperation(operation, payload) {
    if (opening.running || opening.sending) return;
    Object.assign(opening, { error: '', confirm: null, review: false, outcome: null });
    if (operation === 'generate') opening.running = payload.id;
    if (operation === 'send') opening.sending = payload.id;
    render();
    try {
      const result = await callHost('openings/' + operation, payload); if (isDisposed()) return;
      await loadOpenings(); await load();
      const unread = operation === 'generate' ? (result.rows || []).filter(row => row.state === 'failed' && !row.draftId).length : 0;
      if (unread) opening.error = unread + ' 个岗位未能读取。请在「平台与规则」重新核对账号后重试。';
    } catch (error) { if (!isDisposed()) opening.error = error.message; }
    finally {
      if (!isDisposed()) {
        if (operation === 'generate') opening.running = null;
        if (operation === 'send') { opening.sending = null; await loadOpenings(); }
        render();
      }
    }
  }

  /**
   * One confirmation covers exactly the texts on screen. They go out one after another through the same Host
   * call as a single greeting; anything but a seen receipt ends the run, and so does closing the workbench.
   */
  async function sendBatch() {
    const { sendable } = sync(); if (!opening.review || isWorking()) return;
    const rows = sendable.map(({ job, draft }) => ({ jobId: job.id, name: [job.company, job.title].filter(Boolean).join(' · '), draft, text: draftText(draft).trim() }));
    const invalid = rows.find(row => textError(row.text));
    if (invalid) { opening.error = invalid.name + '：' + textError(invalid.text); render(); return; }
    const batch = { total: rows.length, done: 0, stopping: false }; let failed = null;
    Object.assign(opening, { batch, review: false, confirm: null, outcome: null, error: '' });
    for (const { jobId, name, draft, text } of rows) {
      if (batch.stopping) break;
      opening.sending = draft.id; render();
      let reason = '';
      try { const result = await callHost('openings/send', { id: draft.id, expectedRevision: draft.revision, text, confirmed: true }); if (result.state !== 'sent') reason = result.reason || '发送结果待核对。'; }
      catch (error) { reason = error.message; }
      if (isDisposed()) return;
      await loadOpenings();
      if (reason) { failed = { jobId, text: name + '：' + reason }; break; }
      batch.done++; application.selected = application.selected.filter(id => id !== jobId);
    }
    const rest = batch.total - batch.done - (failed ? 1 : 0);
    Object.assign(opening, { batch: null, sending: null, outcome: {
      jobId: failed?.jobId, text: ['已发送 ' + batch.done + ' 条招呼语' + (failed ? '后停止。' + failed.text : '。'), rest && '其余 ' + rest + ' 条未发送。'].filter(Boolean).join(' '),
    } });
    await load(); render();
  }

  async function assess(jobIds) {
    if (fit.running || opening.running || application.busy || !jobIds.length) return;
    const id = crypto.randomUUID(); Object.assign(fit, { running: id, error: '', message: '' }); render();
    // Rows appear as each position finishes; the timer only reads local records.
    const timer = setInterval(async () => { await loadFit(); if (!isDisposed() && fit.running === id) render(); }, 3000);
    try {
      const value = await callHost('fit/assess', { id, jobIds });
      if (!isDisposed()) fit.message = [value.notice, value.stopped || (value.failed ? value.failed + ' 个岗位未完成，可单独重试。' : '')].filter(Boolean).join(' ');
    } catch (error) { if (!isDisposed()) fit.error = error.message; }
    finally { clearInterval(timer); if (!isDisposed()) { fit.running = null; await load(); } }
  }

  // Writes are queued so each one carries the revision left by the previous one.
  let fitWrites = Promise.resolve();
  const decide = (jobId, choice, noteOnly = false) => fitWrites = fitWrites.then(() => writeDecision(jobId, choice, noteOnly));
  async function writeDecision(jobId, choice, noteOnly) {
    const previous = fit.decisions.find(item => item.jobId === jobId), next = noteOnly ? previous?.choice : choice;
    fit.error = '';
    if (noteOnly && !next) return;
    try {
      await callHost('fit/decide', { jobId, expectedRevision: previous?.revision || 0, choice: next, note: fit.notes.get(jobId) ?? previous?.note ?? '' });
      if (isDisposed()) return;
      if (!noteOnly && next === 'skipped') application.selected = application.selected.filter(id => id !== jobId);
    } catch (error) { if (!isDisposed()) fit.error = error.message; }
    await loadFit(); if (!isDisposed()) render();
  }

  async function operate(operation, payload) {
    if (application.busy || opening.running || opening.sending) return;
    const s = application;
    s.busy = true; s.error = ''; render();
    try {
      if (operation === 'collect') {
        if (s.environment === 'controlled') await callHost('applications/controlled', { mode: s.mode });
        const scopes = readable(resolveScopes(s.environment, latestAccounts())), failed = [];
        if (!scopes.length) throw Error('先在平台与规则打开并读取平台账号。');
        // One after another in the same browser; what one platform returned stays when the next one fails.
        for (const { platform, account } of scopes) {
          try { await callHost('applications/collect', { accountRecordId: account.id, environment: s.environment }); }
          catch (error) { failed.push((scopes.length > 1 ? PLATFORMS[platform].short + '：' : '') + error.message); }
        }
        if (failed.length < scopes.length) await load();
        if (failed.length) throw Error(failed.join(' '));
      } else await callHost('applications/' + operation, payload || {});
      if (isDisposed()) return;
      await load(); deps.loadConversations();
      await deps.loadToday();
    } catch (error) { if (!isDisposed()) s.error = error.message; }
    finally { if (!isDisposed()) { s.busy = false; render(); } }
  }

  const change = values => { Object.assign(application, values); render(); };
  const toggle = (list, value, on) => [...list.filter(item => item !== value), ...(on ? [value] : [])];

  return {
    application, opening, fit, resumes: resumesState, plans: plansState,
    sync, load, isWorking, openingDispatched, fitOf, fitDecision, fitChoice, fitTargets, draftText, operate,
    refresh() { load(); deps.loadConversations(); },

    setFilter(key, value) { change({ filters: { ...application.filters, [key]: value }, active: null }); },
    resetFilters() { change({ filters: emptyFilters(), active: null }); },
    toggleFilters() { change({ filterOpen: !application.filterOpen }); },
    setView(view) { change({ view, active: null }); },
    setEnvironment(environment) { change({ environment, selected: [] }); },
    setMode(mode) { change({ mode }); },
    select(jobId) { opening.review = false; change({ active: jobId }); },
    toggleTarget(jobId, on) { change({ selected: toggle(application.selected, jobId, on) }); },
    clearTargets() { change({ selected: [] }); },

    assessOne(jobId) { application.active = jobId; return assess([jobId]); },
    assessUnread() { return assess(sync().unread); },
    assessSelected() { return assess(sync().targets); },
    cancelAssess() { if (fit.running) callHost('fit/cancel', { id: fit.running }).catch(error => { fit.error = error.message; render(); }); },
    /** An empty choice withdraws the current mark. */
    mark(jobId, choice) {
      application.active = jobId;
      if (choice || fitDecision({ id: jobId })) return decide(jobId, choice || null);
    },
    editNote(jobId, note) { fit.notes.set(jobId, note); },
    saveNote(jobId) { return decide(jobId, null, true); },

    generateOpenings(jobIds, rewriteId) { return openingOperation('generate', { id: crypto.randomUUID(), jobIds, ...(rewriteId ? { rewriteId } : {}) }); },
    cancelOpenings() { if (opening.running) callHost('openings/cancel', { id: opening.running }).catch(error => { if (!isDisposed()) { opening.error = error.message; render(); } }); },
    editOpening(draftId, text) { opening.edits.set(draftId, text); },
    applyGreeting(draftId, greetingId) {
      const item = plansState.rules.greetings.find(greeting => greeting.id === greetingId);
      if (item) { opening.edits.set(draftId, item.text); render(); }
    },
    askBatch() { if (isWorking()) return; Object.assign(opening, { review: true, confirm: null, outcome: null, error: '' }); render(); },
    closeBatch() { Object.assign(opening, { review: false, error: '' }); render(); },
    sendBatch,
    /** The greeting being sent is finished first; a click in flight cannot be taken back. */
    stopBatch() { if (opening.batch) { opening.batch.stopping = true; render(); } },
    closeOutcome() { opening.outcome = null; render(); },
    askSend(draftId) { opening.confirm = draftId; opening.error = ''; render(); },
    /** Reached only from the confirmation beside the full text; Host rechecks the recipient. */
    send(draftId) {
      const draft = findDraft(draftId); if (!draft || opening.confirm !== draft.id) return;
      const text = draftText(draft).trim();
      if (textError(text)) { opening.error = textError(text); render(); return; }
      return openingOperation('send', { id: draft.id, expectedRevision: draft.revision, text, confirmed: true });
    },
    saveOpening(draftId) { const draft = findDraft(draftId); if (draft) return openingOperation('edit', { id: draft.id, expectedRevision: draft.revision, text: draftText(draft) }); },
    resolveOpening(draftId, sent) { const draft = findDraft(draftId); if (draft) return openingOperation('resolve', { id: draft.id, expectedRevision: draft.revision, sent }); },
    /** Only copies and opens the page; the owner sends it on the platform. */
    async copyAndOpen(draftId) {
      const draft = findDraft(draftId), job = application.jobs.find(item => item.id === draft?.jobId); if (!job) return;
      try {
        await navigator.clipboard.writeText(draftText(draft));
        opening.error = ''; window.open(job.url, '_blank', 'noopener'); showToast(inPhrase('招呼语已复制，请在', platformOf(job), '岗位页粘贴发送。'), 'ok');
      } catch { opening.error = '未能复制，请手动选中文字复制。'; }
      if (!isDisposed()) render();
    },
  };
}
