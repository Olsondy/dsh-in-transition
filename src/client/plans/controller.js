const DEFAULT_RULES = { actionScope: 'confirm', maxBatch: 10, maxFollowUps: 2, exclusions: [], replyRules: [] };
const DEFAULT_PREFERENCES = { tone: 'natural', openingLength: 'short', supplements: { screening: '', opening: '', reply: '', review: '', resume: '' } };
const EFFORT = { off: '关闭', low: '低', medium: '中', high: '高', max: '最高' };
export const effortLabel = item => EFFORT[item.id] || item.name || item.id;

export const SCOPES = [['collect', '只整理候选，不对外发送'], ['confirm', '整理并准备草稿，确认后操作'], ['scoped', '在本次允许范围内执行常规操作']];
export const scopeLabel = scope => SCOPES.find(([value]) => value === scope)?.[1] || scope;

// Lists are edited as plain text, so separators survive typing; they are parsed on save.
const limitsForm = rules => ({ actionScope: rules.actionScope, maxBatch: rules.maxBatch, maxFollowUps: rules.maxFollowUps, exclusions: rules.exclusions.join(', '), replyRules: rules.replyRules.join('\n') });
const parseLimits = form => ({
  actionScope: form.actionScope, maxBatch: Number(form.maxBatch), maxFollowUps: Number(form.maxFollowUps),
  exclusions: form.exclusions.split(/[,，\n]/).map(item => item.trim()).filter(Boolean),
  replyRules: form.replyRules.split('\n').map(item => item.trim()).filter(Boolean),
});
const rulesForm = rules => ({ ...limitsForm(rules), reasoningEffort: rules.reasoningEffort || '', greetings: structuredClone(rules.greetings || []), aiPreferences: structuredClone(rules.aiPreferences || DEFAULT_PREFERENCES) });

/** Reusable plans and the global rules they inherit. Saving either never starts an execution. */
export function createPlansController({ callHost, render }) {
  const state = { loaded: false, loading: false, saving: false, error: '', records: [], rules: null, principles: null, model: null, form: null, planNotice: null, rulesDraft: null, rulesNotice: null };
  const change = values => { Object.assign(state, values); render(); };
  const rulesFor = plan => ({ ...(state.rules || DEFAULT_RULES), ...plan?.overrides });

  async function loadModel() {
    try { state.model = await callHost('rules/model', {}); } catch { state.model = null; }
    render();
  }
  async function load() {
    loadModel();
    change({ loading: true, error: '', planNotice: null, rulesNotice: null });
    try {
      const { rules, plans, principles } = await callHost('plans/list', {});
      Object.assign(state, { rules, records: plans, principles, loaded: true });
      state.rulesDraft ??= rulesForm(rules);
    } catch (error) { state.error = '计划与规则载入失败。' + error.message; }
    change({ loading: false });
  }

  return {
    state, load, rulesFor,

    openForm(id) {
      const record = state.records.find(item => item.id === id);
      change({ planNotice: null, form: {
        record, name: record?.name || '', platforms: record?.platformReferences.map(item => item.platform) || [],
        materialReferences: structuredClone(record?.materialReferences || []), useOverrides: !!record?.overrides, ...limitsForm(rulesFor(record)),
      } });
    },
    closeForm() { change({ form: null, planNotice: null }); },
    editForm(values) { Object.assign(state.form, values); render(); },
    async savePlan() {
      const { form } = state;
      if (!form || !state.loaded || state.saving) return;
      if (!form.name.trim()) return change({ planNotice: { tone: 'warn', text: '请填写计划名称。' } });
      change({ saving: true, planNotice: null });
      try {
        const { record: previous } = form;
        const record = await callHost('plans/save', {
          id: previous?.id || crypto.randomUUID(), name: form.name,
          platformReferences: form.platforms.map(platform => previous?.platformReferences.find(item => item.platform === platform) || { platform, accountId: 'unknown', intentReference: 'unknown' }),
          materialReferences: form.materialReferences, ...(form.useOverrides ? { overrides: parseLimits(form) } : {}),
          expectedRevision: previous?.revision || 0, scopeConfirmed: true,
        });
        Object.assign(state, { records: [record, ...state.records.filter(item => item.id !== record.id)], form: null, planNotice: { tone: 'ok', text: '计划已保存，未发起执行' } });
      } catch (error) { state.planNotice = { tone: 'warn', text: '计划保存未确认，表单已保留。' + error.message }; }
      change({ saving: false });
    },

    editRules(values) { Object.assign(state.rulesDraft, values); state.rulesNotice = null; render(); },
    editPreferences(values) { Object.assign(state.rulesDraft.aiPreferences, values); state.rulesNotice = null; render(); },
    addGreeting() { state.rulesDraft.greetings.push({ id: crypto.randomUUID(), fit: '', text: '' }); render(); },
    editGreeting(id, values) { Object.assign(state.rulesDraft.greetings.find(item => item.id === id), values); render(); },
    removeGreeting(id) { state.rulesDraft.greetings = state.rulesDraft.greetings.filter(item => item.id !== id); render(); },
    effortOptions() {
      const { model, rulesDraft: { reasoningEffort: chosen } } = state, efforts = model?.efforts || [], label = effortLabel;
      const inherited = model?.inherited && label(efforts.find(item => item.id === model.inherited) || { id: model.inherited });
      const options = [['', '跟随 DSH' + (inherited ? `（${inherited}）` : '')], ...efforts.map(item => [item.id, label(item)])];
      if (chosen && !efforts.some(item => item.id === chosen)) options.push([chosen, label({ id: chosen }) + (model ? '（当前模型不支持）' : '')]);
      return options;
    },
    async saveRules() {
      const draft = state.rulesDraft;
      if (!draft || !state.loaded || state.saving) return;
      if (draft.greetings.some(item => !item.fit.trim() || !item.text.trim())) return change({ rulesNotice: { tone: 'warn', text: '请填写每条招呼语的适用岗位和正文，或移除空白项。' } });
      change({ saving: true, rulesNotice: null });
      try {
        const rules = { ...parseLimits(draft), aiPreferences: draft.aiPreferences, ...(draft.greetings.length ? { greetings: draft.greetings } : {}), ...(draft.reasoningEffort ? { reasoningEffort: draft.reasoningEffort } : {}) };
        const record = await callHost('rules/save', { rules, expectedRevision: state.rules.revision, scopeConfirmed: true });
        Object.assign(state, { rules: record, rulesDraft: rulesForm(record), rulesNotice: { tone: 'ok', text: '规则已保存' } });
      } catch (error) { state.rulesNotice = { tone: 'warn', text: '规则保存未确认，当前编辑已保留。' + error.message }; }
      change({ saving: false });
    },
  };
}
