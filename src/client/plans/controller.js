import { MAX_DRAFTS, forBoss, scheduleDue } from '../../plan-schedule.js';

export { MAX_DRAFTS };
/** The one platform a plan can work with; a choice appears once another is connected. */
export const PLATFORM = 'BOSS 直聘';

const DEFAULT_RULES = { actionScope: 'confirm', maxBatch: 10, maxFollowUps: 2, exclusions: [], replyRules: [] };
const DEFAULT_PREFERENCES = { tone: 'natural', openingLength: 'short', supplements: { screening: '', opening: '', reply: '', review: '', resume: '' } };
const EFFORT = { off: '关闭', low: '低', medium: '中', high: '高', max: '最高' };
export const effortLabel = item => EFFORT[item.id] || item.name || item.id;

export const SCOPES = [['collect', '只整理候选，不对外发送'], ['confirm', '整理并准备草稿，确认后操作'], ['scoped', '在本次允许范围内执行常规操作']];

const DEFAULT_SCHEDULE = { days: [1, 2, 3, 4, 5], from: '09:00', to: '19:00', everyMinutes: 30 }, DAY = '一二三四五六日';
export const DAYS = [...DAY].map((name, index) => [index + 1, '周' + name]);
export const INTERVALS = [10, 15, 30, 60, 120, 240];
/** 周一至周五, or the single days when they do not follow each other. */
export function daysLabel(days) {
  const sorted = [...days].sort(), first = sorted[0], last = sorted.at(-1);
  if (sorted.length === 7) return '每天';
  return sorted.length > 2 && last - first === sorted.length - 1 ? `周${DAY[first - 1]}至周${DAY[last - 1]}` : sorted.map(day => '周' + DAY[day - 1]).join('、');
}

// Lists are edited as plain text, so separators survive typing; they are parsed on save.
const limitsForm = rules => ({ actionScope: rules.actionScope, maxBatch: rules.maxBatch, maxFollowUps: rules.maxFollowUps, exclusions: rules.exclusions.join(', '), replyRules: rules.replyRules.join('\n') });
const lines = text => text.split('\n').map(item => item.trim()).filter(Boolean);
const parseLimits = form => ({
  actionScope: form.actionScope, maxBatch: Number(form.maxBatch), maxFollowUps: Number(form.maxFollowUps),
  exclusions: form.exclusions.split(/[,，\n]/).map(item => item.trim()).filter(Boolean),
  replyRules: lines(form.replyRules),
});
const rulesForm = rules => ({ ...limitsForm(rules), reasoningEffort: rules.reasoningEffort || '', greetings: structuredClone(rules.greetings || []), aiPreferences: structuredClone(rules.aiPreferences || DEFAULT_PREFERENCES) });

/** Reusable plans and the global rules they inherit. Only a plan switched on reads replies on time. */
export function createPlansController({ callHost, render }) {
  const state = { loaded: false, loading: false, saving: false, error: '', records: [], rules: null, principles: null, model: null, form: null, planNotice: null, rulesDraft: null, rulesNotice: null };
  const change = values => { Object.assign(state, values); render(); };
  const rulesFor = plan => ({ ...(state.rules || DEFAULT_RULES), ...plan?.overrides });

  const request = plan => {
    const { id, name, platformReferences, materialReferences, overrides, schedule, revision } = plan;
    return { id, name, platformReferences, materialReferences, ...(overrides ? { overrides } : {}), ...(schedule ? { schedule } : {}), expectedRevision: revision, scopeConfirmed: true };
  };
  const keepPlan = record => { state.records = [record, ...state.records.filter(item => item.id !== record.id)]; };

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
    enabled: () => state.records.filter(plan => plan.schedule?.enabled),
    due: runs => state.records.find(plan => forBoss(plan) && scheduleDue(plan.schedule, runs[plan.id]?.at)),
    async toggle(id) {
      const plan = state.records.find(item => item.id === id);
      if (!plan?.schedule || state.saving) return;
      change({ saving: true, planNotice: null });
      try { keepPlan(await callHost('plans/save', request({ ...plan, schedule: { ...plan.schedule, enabled: !plan.schedule.enabled } }))); }
      catch (error) { state.planNotice = { tone: 'warn', text: error.message }; }
      change({ saving: false });
    },

    openForm(id) {
      const record = state.records.find(item => item.id === id), { actionScope, maxBatch, replyRules } = limitsForm(rulesFor(record));
      change({ planNotice: null, form: {
        record, name: record?.name || '跟进 BOSS 回复', useOverrides: !!record?.overrides, actionScope, maxBatch: Math.min(MAX_DRAFTS, maxBatch), replyRules,
        schedule: structuredClone(record?.schedule || { enabled: false, ...DEFAULT_SCHEDULE }),
      } });
    },
    closeForm() { change({ form: null, planNotice: null }); },
    editForm(values) { Object.assign(state.form, values); render(); },
    editSchedule(values) { Object.assign(state.form.schedule, values); render(); },
    /** @param enable - also switch the plan on. One that already runs keeps running either way. */
    async savePlan(enable = false) {
      const { form } = state;
      if (!form || !state.loaded || state.saving) return;
      if (!form.name.trim()) return change({ planNotice: { tone: 'warn', text: '请填写计划名称。' } });
      const { schedule } = form, invalid = !schedule.days.length ? '请至少选择一天。' : !(schedule.from < schedule.to) ? '结束时间要晚于开始时间。' : '';
      if (invalid) return change({ planNotice: { tone: 'warn', text: invalid } });
      change({ saving: true, planNotice: null });
      try {
        const { record: previous } = form, boss = previous?.platformReferences.find(item => forBoss({ platformReferences: [item] }));
        const record = await callHost('plans/save', request({
          id: previous?.id || crypto.randomUUID(), name: form.name,
          platformReferences: [boss || { platform: PLATFORM, accountId: 'unknown', intentReference: 'unknown' }], materialReferences: previous?.materialReferences || [],
          overrides: form.useOverrides && { ...previous?.overrides, actionScope: form.actionScope, maxBatch: Number(form.maxBatch), replyRules: lines(form.replyRules) },
          schedule: { ...schedule, enabled: schedule.enabled || enable }, revision: previous?.revision || 0,
        }));
        keepPlan(record);
        Object.assign(state, { form: null, planNotice: { tone: 'ok', text: record.schedule.enabled ? '计划已保存并开启' : '计划已保存，点「开启」后按时间读取' } });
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
