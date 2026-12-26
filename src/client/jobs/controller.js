import { arrangeFitJobs, controlledAccountId, emptyFilters, filterLocalJobs, jobMatchesScope, jobSourceForScope, resolveScope } from './model.js';

/**
 * Position-page state and operations. Host remains the source of truth; everything
 * here is either its last snapshot or an unsaved local choice.
 * @param deps.callHost - RPC to the plugin Host.
 * @param deps.render - publishes the current state to the page, synchronously.
 */
export function createJobsController(deps) {
  const { callHost, render, isDisposed, latestBoss, plansState, resumesState, showToast, revealConfirmation } = deps;

  const application = {
    loaded: false, busy: false, error: '', environment: 'live', jobs: [], runs: [], selected: [], active: null, actions: ['contact'],
    attachment: '', confirm: null, approved: false, mode: 'none', view: 'current', scopeKey: '', filters: emptyFilters(), filterOpen: false,
  };
  const opening = { drafts: [], generations: [], running: null, sending: null, confirm: null, error: '', edits: new Map() };
  const fit = { running: null, assessments: [], decisions: [], error: '', message: '', notes: new Map() };

  const openingDispatched = jobId => opening.drafts.find(item => item.jobId === jobId && ['sending', 'sent', 'unknown'].includes(item.state));
  const fitOf = job => fit.assessments.find(item => item.jobId === job.id);
  const fitDecision = job => fit.decisions.find(item => item.jobId === job.id && item.choice);
  const fitChoice = job => fitDecision(job)?.choice || fitOf(job)?.suggestion || '';
  const arrange = (jobs, filter) => arrangeFitJobs(jobs, filter, { fitChoice, fitDecision, fitOf });
  const isWorking = () => !!(fit.running || opening.running || opening.sending || application.busy);
  const findDraft = id => opening.drafts.find(item => item.id === id);
  const draftText = draft => opening.edits.get(draft.id) ?? draft.text;
  const dropApproval = () => Object.assign(application, { confirm: null, approved: false });

  function fitTargets(jobs, selected) {
    const limit = Math.min(20, plansState.rules?.maxBatch || 10);
    return selected.length ? selected : jobs.filter(job => !job.ended && !fitDecision(job) && fitOf(job)?.state !== 'ready').slice(0, limit).map(job => job.id);
  }

  /**
   * Derive what the page shows. A changed account or intent resets local choices, and
   * selection is pruned to visible rows, so no action can target a hidden position.
   */
  function sync() {
    const s = application;
    const { account, intent } = resolveScope(s.environment, latestBoss());
    const scopeKey = JSON.stringify([s.environment, account?.id, account?.accountObservationId, intent]);
    if (s.scopeKey !== scopeKey) Object.assign(s, { scopeKey, selected: [], confirm: null, approved: false, active: null, view: 'current', filters: emptyFilters() });
    const past = s.view === 'history';
    const scoped = s.jobs.filter(item => item.environment === s.environment);
    const current = scoped.filter(item => jobMatchesScope(item, account, intent)), history = scoped.filter(item => !jobMatchesScope(item, account, intent));
    const allJobs = past ? history : current, matched = filterLocalJobs(allJobs, s.filters), jobs = arrange(matched, s.filters.fit);
    const selection = past ? [] : s.selected.filter(id => jobs.some(item => item.id === id && !item.ended));
    if (selection.length !== s.selected.length) dropApproval();
    s.selected = selection;
    const runs = s.runs.filter(item => item.environment === s.environment), chosen = jobs.find(item => item.id === s.active);
    return {
      account, intent, past, allJobs, matched, jobs, runs, job: chosen || jobs[0], opened: !!chosen,
      currentCount: current.length, historyCount: history.length, working: isWorking(),
      unread: past ? [] : fitTargets(jobs, []), targets: past ? [] : fitTargets(jobs, s.selected),
      stageCount: stage => arrange(matched, stage).length,
      sourceOf: job => past ? job.querySources?.at(-1) : jobSourceForScope(job, account, intent),
      proposal: runs.find(item => item.id === s.confirm && item.accountRecordId === account?.id),
      sources: resumesState.records.filter(item => item.origin === 'workbench-upload' || item.origin === 'platform-attachment' && item.accountId === (s.environment === 'controlled' ? controlledAccountId : account?.id)),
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
    opening.error = ''; opening.confirm = null;
    if (operation === 'generate') opening.running = payload.id;
    if (operation === 'send') opening.sending = payload.id;
    render();
    try {
      const result = await callHost('openings/' + operation, payload); if (isDisposed()) return;
      await loadOpenings(); await load();
      const unread = operation === 'generate' ? (result.rows || []).filter(row => row.state === 'failed' && !row.draftId).length : 0;
      if (unread) opening.error = unread + ' 个岗位未能读取。请在「平台与规则」重新打开 BOSS 并核对账号后重试。';
    } catch (error) { if (!isDisposed()) opening.error = error.message; }
    finally {
      if (!isDisposed()) {
        if (operation === 'generate') opening.running = null;
        if (operation === 'send') { opening.sending = null; await loadOpenings(); }
        render();
      }
    }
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
      if (!noteOnly) { dropApproval(); if (next === 'skipped') application.selected = application.selected.filter(id => id !== jobId); }
    } catch (error) { if (!isDisposed()) fit.error = error.message; }
    await loadFit(); if (!isDisposed()) render();
  }

  async function operate(operation, payload) {
    if ((application.busy || opening.running) && operation !== 'stop') return;
    const current = latestBoss(), s = application;
    const selectionKey = () => JSON.stringify([s.scopeKey, s.view, s.filters, s.selected]), before = selectionKey();
    s.busy = true; s.error = ''; render();
    try {
      if (operation === 'collect' || operation === 'attachments') {
        if (s.environment === 'controlled') await callHost('applications/controlled', { mode: s.mode });
        if (s.environment === 'live' && !current) throw Error('先在平台与规则打开并读取 BOSS 账号。');
        payload = { accountRecordId: s.environment === 'controlled' ? controlledAccountId : current.id, environment: s.environment };
      }
      const value = await callHost('applications/' + operation, payload || {});
      if (isDisposed()) return;
      // A confirmation prepared for a selection that has since changed must not reappear.
      if (operation === 'prepare') { s.confirm = before === selectionKey() ? value.id : null; s.approved = false; }
      if (operation === 'run') s.approved = false;
      await load(); deps.loadConversations();
      if (operation === 'attachments') await deps.loadResumes();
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

    setFilter(key, value) { change({ filters: { ...application.filters, [key]: value }, confirm: null, approved: false, active: null }); },
    resetFilters() { change({ filters: emptyFilters(), confirm: null, approved: false, active: null }); },
    toggleFilters() { change({ filterOpen: !application.filterOpen }); },
    setView(view) { change({ view, active: null }); },
    setEnvironment(environment) { change({ environment, selected: [], confirm: null, approved: false }); },
    setMode(mode) { change({ mode }); },
    select(jobId) { change({ active: jobId }); },
    toggleTarget(jobId, on) { change({ selected: toggle(application.selected, jobId, on), confirm: null, approved: false }); },
    clearTargets() { change({ selected: [], confirm: null, approved: false }); },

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
    askSend(draftId) { opening.confirm = draftId; opening.error = ''; render(); },
    /** Reached only from the confirmation beside the full text; Host rechecks the recipient. */
    send(draftId) {
      const draft = findDraft(draftId); if (!draft || opening.confirm !== draft.id) return;
      const text = draftText(draft).trim();
      if (!text || text.length > 500) { opening.error = '招呼语需为 1 至 500 字。'; render(); return; }
      return openingOperation('send', { id: draft.id, expectedRevision: draft.revision, text, confirmed: true });
    },
    saveOpening(draftId) { const draft = findDraft(draftId); if (draft) return openingOperation('edit', { id: draft.id, expectedRevision: draft.revision, text: draftText(draft) }); },
    resolveOpening(draftId, sent) { const draft = findDraft(draftId); if (draft) return openingOperation('resolve', { id: draft.id, expectedRevision: draft.revision, sent }); },
    /** Only copies and opens the page; the owner sends it on BOSS. */
    async copyAndOpen(draftId) {
      const draft = findDraft(draftId), job = application.jobs.find(item => item.id === draft?.jobId); if (!job) return;
      try {
        await navigator.clipboard.writeText(draftText(draft));
        opening.error = ''; window.open(job.url, '_blank', 'noopener'); showToast('招呼语已复制，请在 BOSS 岗位页粘贴发送。', 'ok');
      } catch { opening.error = '未能复制，请手动选中文字复制。'; }
      if (!isDisposed()) render();
    },

    toggleAction(kind, on) { change({ actions: toggle(application.actions, kind, on) }); },
    setAttachment(attachment) { change({ attachment, approved: false }); },
    /** A file imported from this page becomes the chosen attachment and voids earlier approval. */
    adoptResume(record) { Object.assign(application, { attachment: record.id + ':' + record.version, confirm: null, approved: false }); },
    prepare() {
      const [id, version] = application.attachment.split(':');
      return operate('prepare', { id: crypto.randomUUID(), jobIds: application.selected, actions: application.actions, ...(id ? { attachment: { id, version: Number(version) } } : {}) });
    },
    review(runId) { change({ confirm: runId, approved: false }); revealConfirmation(); },
    approve(approved) { change({ approved }); },
    run(runId) {
      const record = application.runs.find(item => item.id === runId);
      if (record && application.approved) return operate('run', { id: record.id, expectedRevision: record.revision, confirmed: true });
    },
    /** Open a run reported by the Today page. */
    openRun(runId, environment) {
      // Settle the scope first: a scope change clears the confirmation and active row set below.
      application.environment = environment; sync();
      Object.assign(application, { confirm: runId, approved: false, active: application.runs.find(run => run.id === runId)?.targets[0]?.jobId });
    },
  };
}
