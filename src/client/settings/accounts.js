const READ_ONLY = 'identity-intents-attachment-names-read-only';
const BROWSER = { ready: '连接已验证', 'not-installed': '未安装', incompatible: '版本不兼容', disconnected: '连接未就绪' };

export const intentLabel = value => ({ read: '已读取', missing: '意向缺失', failed: '读取失败' }[value] || '状态未知');
export const intentText = item => item ? [item.role, item.salary, item.city].filter(Boolean).join(' · ') || item.text || '' : '';

/** The read-only account check of one platform. */
function createPlatformAccount({ callHost, render, loadToday }, platform) {
  // Only BOSS has an online resume the workbench reads.
  const hasResume = platform === 'boss';
  const state = { loaded: false, busy: false, error: '', records: [], selected: null, intentKey: '', confirmed: false, resumeAt: null };
  const change = values => { Object.assign(state, values); render(); };

  const latest = () => state.records.find(item => item.id === state.selected) || [...state.records].sort((left, right) => (right.observedAt || '').localeCompare(left.observedAt || ''))[0];

  async function load() {
    try {
      Object.assign(state, { records: await callHost(platform + '/list', {}), loaded: true });
      const current = latest();
      if (hasResume) state.resumeAt = current?.observation?.login === 'observed' ? (await callHost('online/latest', { accountRecordId: current.id })).observedAt : null;
    }
    catch (error) { state.error = error.message; }
    render();
  }
  async function operate(operation, payload) {
    if (state.busy) return;
    change({ busy: true, error: '' });
    try {
      const value = await callHost(platform + '/' + operation, payload);
      Object.assign(state, { selected: value.id, confirmed: false, intentKey: '' });
      await load(); await loadToday();
    } catch (error) { state.error = error.message; }
    change({ busy: false });
  }

  return {
    platform, hasResume, state, latest, load,
    /** The saved choice for this account reading, if the owner made one. */
    savedIntent() { const current = latest(); return current?.selectedIntent == null ? undefined : current.observation?.intents.find(item => item.key === current.selectedIntent); },
    open: () => operate('open', { id: crypto.randomUUID(), permittedScope: READ_ONLY }),
    read() { const current = latest(); if (current) return operate('read', { id: current.id, expectedRevision: current.revision, permittedScope: READ_ONLY }); },
    /** Reads the published resume again, so an edit on BOSS counts right away. */
    async readResume() {
      const current = latest();
      if (state.busy || !current) return;
      change({ busy: true, error: '' });
      try { state.resumeAt = (await callHost('online/inspect', { accountRecordId: current.id })).observedAt; } catch (error) { state.error = error.message; }
      change({ busy: false });
    },
    confirmIdentity(confirmed) { change({ confirmed, ...(confirmed ? {} : { intentKey: '' }) }); },
    chooseIntent(intentKey) { change({ intentKey }); },
    select() { const current = latest(); if (current && state.confirmed) return operate('select', { id: current.id, expectedRevision: current.revision, confirmedIdentity: true, intentKey: state.intentKey || null }); },
  };
}

/** Ego readiness and the account check of every platform. Neither starts a task. BOSS is reached directly, for replies and plans. */
export function createAccountsController(deps) {
  const { callHost, render } = deps, browser = { loading: false, result: null, error: '' };
  const boss = createPlatformAccount(deps, 'boss'), zhaopin = createPlatformAccount(deps, 'zhaopin');
  return {
    ...boss, boss: boss.state, browser, platforms: [boss, zhaopin],
    load: () => Promise.all([boss.load(), zhaopin.load()]),
    latestAccounts: () => [boss.latest(), zhaopin.latest()].filter(Boolean),
    browserReady: () => browser.result?.status === 'ready',
    browserLabel() {
      const { loading, error, result } = browser;
      return loading ? '正在检测' : error ? '检测失败' : !result ? '状态未核实' : BROWSER[result.status] || (result.version ? '已安装 · 待验证' : '检测失败');
    },
    async probe() {
      if (browser.loading) return;
      Object.assign(browser, { loading: true, error: '' }); render();
      try { browser.result = await callHost('ego/readiness', {}); } catch { browser.error = '浏览器状态检测失败，请重新检测。'; }
      browser.loading = false; render();
    },
  };
}
