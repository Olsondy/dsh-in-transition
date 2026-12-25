const FIELDS = ['company', 'role', 'round', 'raw'];
const equal = (note, record) => !!record && FIELDS.every(key => note[key] === record[key]);
const freshNote = () => ({ id: crypto.randomUUID(), company: '', role: '', round: '', raw: '', saved: null });

/** True while the note holds text that is not stored in DSH. */
export const isDirty = note => note.saved ? !equal(note, note.saved) : FIELDS.some(key => !!note[key]);
/** True once another page has saved a newer version of this note. */
export const isOutdated = note => { const latest = note.latestSaved ?? note.saved; return !!latest && latest.revision !== (note.saved?.revision ?? 0); };

/** Raw notes and the AI reviews generated from their saved versions. The two never overwrite each other. */
export function createInterviewsController({ callHost, render }) {
  const first = freshNote();
  const notes = { drafts: new Map([[first.id, first]]), selected: first.id, scope: null, loaded: false, loading: true, saving: false, error: '', message: '' };
  const reviews = { records: [], loading: false, running: null, error: '' };
  let generation = 0, firstLoad = true;

  const current = () => notes.drafts.get(notes.selected);
  const changeNotes = values => { Object.assign(notes, values); render(); };
  const changeReviews = values => { Object.assign(reviews, values); render(); };

  async function loadNotes() {
    const mine = ++generation;
    changeNotes({ loading: true, error: '', message: '' });
    try {
      const { scope, records } = await callHost('feedback/list', {});
      if (mine !== generation) return;
      Object.assign(notes, { scope, loaded: true });
      for (const record of records) {
        const local = notes.drafts.get(record.id);
        if (local?.saved && record.revision < local.saved.revision) continue;
        notes.drafts.set(record.id, !local || !isDirty(local) || equal(local, record) ? { ...local, ...record, saved: record, latestSaved: record } : { ...local, latestSaved: record });
      }
      const selected = current();
      if (firstLoad && records.length && !selected.saved && !isDirty(selected)) { notes.drafts.delete(notes.selected); notes.selected = records[0].id; }
      firstLoad = false;
    } catch (error) { if (mine === generation) notes.error = '手记载入失败，当前草稿未改动。' + error.message; }
    finally { if (mine === generation) changeNotes({ loading: false }); }
  }

  async function loadReviews() {
    changeReviews({ loading: true });
    try { Object.assign(reviews, { records: await callHost('reviews/list', {}), error: '' }); }
    catch (error) { reviews.error = '复盘载入失败。' + error.message; }
    changeReviews({ loading: false });
  }

  const canSave = note => notes.loaded && !!notes.scope && !notes.saving && !!note.raw.trim() && isDirty(note) && !isOutdated(note);
  const canReview = note => !!note.saved && !isDirty(note) && !reviews.running;

  return {
    notes, reviews, current, canSave, canReview,
    load() { return Promise.all([loadNotes(), loadReviews()]); },
    select(id) { changeNotes({ selected: id, error: '', message: '' }); },
    add() { const note = freshNote(); notes.drafts.set(note.id, note); changeNotes({ selected: note.id, error: '', message: '' }); },
    edit(id, values) { Object.assign(notes.drafts.get(id), values); render(); },
    revert(id) {
      const note = notes.drafts.get(id), saved = note.latestSaved ?? note.saved;
      if (saved) Object.assign(note, saved, { saved, latestSaved: saved });
      changeNotes({ error: '', message: '已恢复已保存的原始手记。' });
    },
    async save() {
      const draft = current(); if (!canSave(draft)) return;
      changeNotes({ saving: true, error: '', message: '' });
      try {
        const record = await callHost('feedback/save', { id: draft.id, company: draft.company, role: draft.role, round: draft.round, raw: draft.raw, expectedRevision: draft.saved?.revision ?? 0, scopeConfirmed: true });
        // Keep edits made while this request was in flight.
        notes.drafts.set(record.id, { ...notes.drafts.get(record.id), saved: record, latestSaved: record });
        notes.message = '手记已保存';
      } catch (error) { notes.error = '保存未确认，当前草稿已保留。' + error.message; }
      changeNotes({ saving: false });
    },

    async generate() {
      const note = current(); if (!canReview(note)) return;
      const id = crypto.randomUUID(); changeReviews({ running: id, error: '' });
      try {
        const record = await callHost('reviews/generate', { id, feedbackId: note.id, expectedRevision: note.saved.revision });
        reviews.records = [record, ...reviews.records.filter(item => item.id !== id)];
        if (record.status !== 'success') reviews.error = record.error;
      } catch (error) { reviews.error = '生成结果未确认，请重新载入复盘核对，原文保留。' + error.message; }
      changeReviews({ running: null });
    },
    cancel() { if (reviews.running) callHost('reviews/cancel', { id: reviews.running }).catch(error => changeReviews({ error: error.message })); },
    async adopt(id, index) {
      const record = reviews.records.find(item => item.id === id); if (!record) return;
      try {
        const saved = await callHost('reviews/adopt', { id, expectedRevision: record.revision, index, adopted: !record.adoptedActions.includes(index) });
        reviews.records = reviews.records.map(item => item.id === id ? saved : item);
      } catch (error) { reviews.error = error.message; }
      render();
    },
  };
}
