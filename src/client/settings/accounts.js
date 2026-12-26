const READ_ONLY = 'identity-intents-attachment-names-read-only';
const BROWSER = { ready: '连接已验证', 'not-installed': '未安装', incompatible: '版本不兼容', disconnected: '连接未就绪' };

export const intentLabel = value => ({ read: '已读取', missing: '意向缺失', failed: '读取失败' }[value] || '状态未知');
export const intentText = item => item ? [item.role, item.salary, item.city].filter(Boolean).join(' · ') || item.text || '' : '';

/** Ego readiness and the read-only BOSS account check. Neither starts a task. */
export function createAccountsController({ callHost, render, loadToday }) {
  const browser = { loading: false, result: null, error: '' };
  const boss = { loaded: false, busy: false, error: '', records: [], selected: null, intentKey: '', confirmed: false, resumeAt: null };
  const changeBoss = values => { Object.assign(boss, values); render(); };

  const latest = () => boss.records.find(item => item.id === boss.selected) || [...boss.records].sort((left, right) => (right.observedAt || '').localeCompare(left.observedAt || ''))[0];

  async function load() {
    try {
      Object.assign(boss, { records: await callHost('boss/list', {}), loaded: true });
      const current = latest();
      boss.resumeAt = current?.observation?.login === 'observed' ? (await callHost('online/latest', { accountRecordId: current.id })).observedAt : null;
    }
    catch (error) { boss.error = error.message; }
    render();
  }
  async function operate(operation, payload) {
    if (boss.busy) return;
    changeBoss({ busy: true, error: '' });
    try {
      const value = await callHost('boss/' + operation, payload);
      Object.assign(boss, { selected: value.id, confirmed: false, intentKey: '' });
      await load(); await loadToday();
    } catch (error) { boss.error = error.message; }
    changeBoss({ busy: false });
  }

  return {
    browser, boss, latest, load,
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
    /** The saved choice for this account reading, if the owner made one. */
    savedIntent() { const current = latest(); return current?.selectedIntent == null ? undefined : current.observation?.intents.find(item => item.key === current.selectedIntent); },
    open: () => operate('open', { id: crypto.randomUUID(), permittedScope: READ_ONLY }),
    read() { const current = latest(); if (current) return operate('read', { id: current.id, expectedRevision: current.revision, permittedScope: READ_ONLY }); },
    /** Reads the published resume again, so an edit on BOSS counts right away. */
    async readResume() {
      const current = latest();
      if (boss.busy || !current) return;
      changeBoss({ busy: true, error: '' });
      try { boss.resumeAt = (await callHost('online/inspect', { accountRecordId: current.id })).observedAt; } catch (error) { boss.error = error.message; }
      changeBoss({ busy: false });
    },
    confirmIdentity(confirmed) { changeBoss({ confirmed, ...(confirmed ? {} : { intentKey: '' }) }); },
    chooseIntent(intentKey) { changeBoss({ intentKey }); },
    select() { const current = latest(); if (current && boss.confirmed) return operate('select', { id: current.id, expectedRevision: current.revision, confirmedIdentity: true, intentKey: boss.intentKey || null }); },
  };
}
