const STATUS = {
  pending: '待执行', running: '前台执行中', 'user-paused': '用户暂停', 'waiting-for-user': '等待本人处理', 'prerequisite-blocked': '前提阻塞', unknown: '结果未知 · 先核对',
  success: '已核对成功', failure: '明确失败', cancelled: '已取消（未撤回已发动作）',
};
export const taskLabel = status => STATUS[status] || status;
export const taskTone = status => status === 'success' ? 'success' : status === 'running' ? 'info' : ['cancelled', 'pending'].includes(status) ? 'neutral' : 'warning';

/** Foreground tasks on controlled pages. Every write still needs an explicit start or continue. */
export function createTasksController({ callHost, render, loadToday }) {
  const state = { records: [], loading: false, running: null, error: '', formOpen: false, mode: 'normal', planId: '', focus: null };
  const change = values => { Object.assign(state, values); render(); };

  return {
    state,
    async load() {
      change({ loading: true });
      try { Object.assign(state, { records: await callHost('tasks/list', {}), error: '' }); }
      catch (error) { state.error = '任务载入失败。' + error.message; }
      change({ loading: false });
    },
    edit(values) { change(values); },
    async create(previousId) {
      try {
        const record = await callHost('tasks/create', { id: crypto.randomUUID(), mode: state.mode, ...(state.planId ? { planId: state.planId } : {}), ...(previousId ? { previousId } : {}) });
        Object.assign(state, { records: [record, ...state.records], error: '', formOpen: false }); loadToday();
      } catch (error) { state.error = error.message; }
      render();
    },
    async operate(operation, id, index) {
      const exclusive = ['run', 'reconcile'].includes(operation);
      if (exclusive) { if (state.running) return; state.running = id; }
      change({ error: '' });
      try {
        const record = await callHost('tasks/' + operation, { id, ...(index === undefined ? {} : { index }) });
        state.records = state.records.map(item => item.id === id ? record : item);
      } catch (error) { state.error = error.message; }
      if (exclusive) state.running = null;
      loadToday(); render();
    },
  };
}
