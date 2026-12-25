import { controlledAccountId } from '../jobs/model.js';

export const GROUPS = { fields: '基本字段', work: '工作经历', projects: '项目经历' };
export const ENTRY_FIELDS = ['organization', 'title', 'start', 'end', 'description'];
export const fieldLabel = key => ({ name: '姓名', advantage: '个人优势', organization: '组织 / 公司', title: '职位 / 项目名称', start: '开始时间', end: '结束时间', description: '内容' }[key] || key);
export const valueText = value => typeof value === 'string' ? value : value ? Object.entries(value).filter(([key]) => !['id', 'sourceId'].includes(key)).map(([, text]) => text).join(' · ') : '未核实 / 无匹配条目';
export const syncLabel = value => ({
  prepared: '待确认', running: '同步中', finished: '已核对', partial: '部分保存', paused: '已暂停', cancelled: '已取消', unknown: '结果未知',
  pending: '待保存', sending: '派发中', success: '已核对', existing: '已符合', kept: '保留平台', blocked: '待处理',
}[value] || value);
export const syncTone = value => ['finished', 'success', 'existing'].includes(value) ? 'success' : ['unknown', 'partial', 'blocked', 'sending', 'paused'].includes(value) ? 'warning' : ['running', 'prepared', 'pending'].includes(value) ? 'info' : 'neutral';

const cleared = { source: null, mapping: null, observed: null, deletions: [], selected: null, confirmed: false };
/** The source kind a preference resolves to: an explicit BOSS choice, else the default order. */
export const sourceKind = draft => draft.bossOverride !== 'default' ? draft.bossOverride : draft.preferWorkbench ? 'workbench' : 'platform';

/** Online-resume comparison and field-by-field sync. A change to source or mapping voids the confirmation. */
export function createOnlineController({ callHost, render, latestBoss, loadResumes, loadToday }) {
  const state = {
    loaded: false, busy: false, error: '', environment: 'live', preferences: {}, tasks: [], mappings: [], draft: null, ...cleared,
    targets: {}, configured: false, mode: 'normal', running: null,
  };
  const change = values => { Object.assign(state, values); render(); };
  const scope = () => ({ environment: state.environment, accountRecordId: state.environment === 'controlled' ? controlledAccountId : latestBoss()?.id });
  const findTask = id => state.tasks.find(item => item.id === id);

  async function load() {
    try { Object.assign(state, await callHost('online/list', {}), { loaded: true }); state.draft ??= structuredClone(state.preferences[state.environment]); }
    catch (error) { state.error = error.message; }
    render();
  }

  async function operate(operation, payload) {
    if (state.busy) return;
    change({ busy: true, error: '', confirmed: false, running: operation === 'run' ? payload.id : null });
    try {
      if (state.environment === 'controlled' && !state.configured && operation !== 'configure') { await callHost('online/configure', { mode: 'normal' }); state.configured = true; }
      if (['source', 'catalog', 'inspect', 'prepare'].includes(operation)) {
        if (!scope().accountRecordId) throw Error('请先读取 BOSS 账号。');
        if (operation === 'source') {
          const { preferWorkbench, bossOverride, workbench, platform } = state.draft;
          const saved = await callHost('online/savePreferences', { environment: state.environment, expectedRevision: state.preferences[state.environment].revision, value: { preferWorkbench, bossOverride, workbench, platform } });
          state.preferences[state.environment] = saved; state.draft = structuredClone(saved);
        }
        payload = operation === 'prepare' ? { id: crypto.randomUUID(), ...scope(), deletions: state.deletions, ...(state.observed ? { observationId: state.observed.id } : {}) } : scope();
      }
      const result = await callHost('online/' + operation, payload || {});
      if (operation === 'configure') Object.assign(state, { configured: true, observed: null });
      if (operation === 'source') Object.assign(state, { source: result, mapping: structuredClone(result.mapping) });
      if (operation === 'mapping' && state.mapping) state.mapping = result;
      if (operation === 'inspect') Object.assign(state, { observed: result, deletions: [] });
      if (['prepare', 'decide', 'run', 'reconcile', 'resolveUnknown', 'recompare'].includes(operation)) state.selected = result.id;
      if (operation === 'catalog') await loadResumes();
      await load(); await loadToday();
    } catch (error) { state.error = error.message; }
    change({ busy: false, running: null });
  }

  const editMapping = apply => { apply(state.mapping.content); state.mapping.reviewed = false; change({ confirmed: false }); };
  const onTask = (operation, id, values) => { const task = findTask(id); if (task) return operate(operation, { id, expectedRevision: task.revision, ...values }); };

  return {
    state, load, scope,
    reload() { state.confirmed = false; load(); loadToday(); },
    resetConnection() { state.configured = false; },
    task: () => { const task = findTask(state.selected); return task?.environment === state.environment ? task : state.tasks.find(item => item.environment === state.environment); },

    setEnvironment(environment) { change({ environment, ...cleared, draft: structuredClone(state.preferences[environment]) }); },
    setMode(mode) { change({ mode }); },
    applyMode: () => operate('configure', { mode: state.mode }),
    editSource(values) { Object.assign(state.draft, values); change({ source: null, mapping: null, confirmed: false }); },
    setReference(value) { const [id, version] = value.split(':'); this.editSource({ [sourceKind(state.draft)]: id ? { id, version: Number(version) } : null }); },
    readSource: () => operate('source'), readCatalog: () => operate('catalog'), inspect: () => operate('inspect'), prepare: () => operate('prepare'),

    editField(key, text) { editMapping(content => { content.fields[key] = text; }); },
    editEntry(group, sourceId, key, text) { editMapping(content => { content[group].find(item => item.sourceId === sourceId)[key] = text; }); },
    addEntry(group) { editMapping(content => { content[group].push({ sourceId: crypto.randomUUID(), organization: '', title: '', start: '', end: '', description: '' }); }); },
    removeEntry(group, sourceId) { editMapping(content => { content[group] = content[group].filter(item => item.sourceId !== sourceId); }); },
    saveMapping: () => operate('mapping', { key: state.source.key, expectedRevision: state.mapping.revision, content: state.mapping.content, confirmed: true }),
    requestDeletion(group, targetId, on) { change({ deletions: [...state.deletions.filter(item => item.group !== group || item.targetId !== targetId), ...(on ? [{ group, targetId }] : [])] }); },

    selectTask(selected) { change({ selected, confirmed: false }); },
    /** Open a sync record reported by the Today page. */
    openTask(id, environment) { this.setEnvironment(environment); change({ selected: id }); },
    setTarget(operationId, targetId) { state.targets[operationId] = targetId; render(); },
    decide(id, operationId, choice) { const targetId = state.targets[operationId]; return onTask('decide', id, { operationId, choice, ...(targetId ? { targetId } : {}) }); },
    confirmAbsent: (id, operationId) => onTask('resolveUnknown', id, { operationId, confirmedAbsent: true }),
    confirm(confirmed) { change({ confirmed }); },
    run(id) { if (state.confirmed) return onTask('run', id, { confirmed: true }); },
    reconcile: id => operate('reconcile', { id }),
    recompare: id => operate('recompare', { id, newId: crypto.randomUUID() }),
    async stop(id, cancel) {
      try { await callHost('online/stop', { id, cancel }); load(); loadToday(); } catch (error) { change({ error: error.message }); }
    },
  };
}
