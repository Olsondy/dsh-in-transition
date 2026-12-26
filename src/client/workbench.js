import { createInboxController } from './inbox/controller.js';
import { createInterviewsController } from './interviews/controller.js';
import { createJobsController } from './jobs/controller.js';
import { createPlansController } from './plans/controller.js';
import { createTasksController } from './plans/tasks.js';
import { createAccountsController } from './settings/accounts.js';
import { createMaterialsController } from './settings/materials.js';
import { createTodayController } from './today/controller.js';

/** How often an open workbench reads the BOSS chat list, and how fresh it must be when the inbox opens. */
const SYNC_EVERY = 600_000, SYNC_ON_OPEN = 60_000;
/** How often an open workbench looks whether a plan is due. */
const PLAN_CHECK = 60_000;

/** Where a Today item leads inside 平台与规则. */
const SECTION_OF = { 'sec-accounts': 'accounts', 'sec-resumes': 'materials' };

/**
 * Connects the page controllers to each other, to the Host and to navigation.
 * @param root - element the shell renders into.
 * @param publish - re-renders the shell and returns once the DOM is updated.
 */
export function mountWorkbench(root, ctx, publish) {
  const requests = new Set(), view = { tab: 'today', section: 'accounts', toast: null, testing: false };
  let disposed = false;
  const render = () => { if (!disposed) publish(); };

  /** Host call. After the workbench is closed it never settles, so nothing continues on a dead page. */
  async function callHost(endpoint, payload) {
    const request = new AbortController(); requests.add(request);
    try {
      const result = await ctx.connection.rpc.call('/api', 'jobWorkbench/' + endpoint, payload, request.signal);
      if (disposed) return new Promise(() => {});
      if (!result.ok) throw Object.assign(new Error(result.error.message), { code: result.error.code });
      return result.value;
    } catch (error) { if (disposed) return new Promise(() => {}); throw error; }
    finally { requests.delete(request); }
  }

  function scrollTo(target) {
    // The right side of an island scrolls on its own.
    const scroll = target?.closest('.island-main') || root.querySelector('#main-scroll');
    // scrollIntoView also scrolls hidden flex ancestors and can displace the header.
    if (target && scroll) scroll.scrollTop += target.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 16;
  }
  /** The conversation list scrolls on its own. */
  const showRow = id => root.querySelector('#conversation-' + id)?.scrollIntoView({ block: 'nearest' });
  function goTab(tab, section) {
    Object.assign(view, { tab, toast: null }, section && { section }); render();
    const scroll = root.querySelector('#main-scroll'); if (scroll) scroll.scrollTop = 0;
    if (tab === 'inbox') inbox.autoSync(SYNC_ON_OPEN);
    // Judging a position may have read the online resume again.
    if (tab === 'settings') accounts.load();
  }

  const base = { callHost, render, loadToday: () => today.load() };
  const today = createTodayController(base);
  const accounts = createAccountsController(base);
  const materials = createMaterialsController(base);
  const plans = createPlansController(base);
  const tasks = createTasksController(base);
  const interviews = createInterviewsController(base);
  const inbox = createInboxController({
    ...base, latestBoss: accounts.latest,
    // A timed read must not take the browser between two greetings.
    browserReady: () => accounts.browserReady() && !jobs.opening.batch, loadMaterials: materials.load,
  });
  const jobs = createJobsController({
    ...base, isDisposed: () => disposed, latestAccounts: accounts.latestAccounts, plansState: plans.state, resumesState: materials.resumes,
    loadConversations: inbox.load, isChatted: job => inbox.forJob(job).chatted,
    showToast(text, tone = 'info') { view.toast = { text, tone }; },
  });

  /** Why the plans that are switched on cannot read right now, or null. */
  function planHold() {
    const { browser, boss } = accounts, { paused } = inbox.state;
    if (view.testing || !plans.enabled().length || !boss.loaded || !browser.result && !browser.error) return null;
    if (paused) return { reason: paused, reread: true };
    if (!accounts.browserReady()) return browser.loading ? null : { reason: 'Ego 没有连接，请打开 Ego。' };
    return accounts.latest()?.observation?.login === 'observed' ? null : { reason: '请先登录并核对 BOSS 账号。' };
  }
  /** Time passes only while this page is open. Ego may have been opened after the workbench, so it is looked for again. */
  async function runDuePlan() {
    const plan = !view.testing && plans.due(inbox.state.planRuns); if (!plan) return;
    if (!accounts.browserReady()) await accounts.probe();
    inbox.runPlan(plan.id);
  }

  /** An operation in progress belongs to the data it started with. */
  const isBusy = () => !!(jobs.isWorking() || inbox.state.busy || inbox.state.drafting || tasks.state.running);
  /** The only switch between the real account and synthetic test data. It moves every page together and is not saved. */
  function setTesting(testing) {
    if (testing === view.testing) return;
    if (isBusy()) { view.toast = { text: '当前操作完成后再切换。', tone: 'info' }; return render(); }
    Object.assign(view, { testing, toast: null });
    for (const page of [today, jobs, inbox]) page.setEnvironment(testing ? 'controlled' : 'live');
    if (view.tab === 'inbox') inbox.autoSync(SYNC_ON_OPEN);
  }

  function load() {
    for (const page of [interviews, plans, tasks, materials, accounts, today, jobs, inbox]) page.load();
    materials.loadResumes();
  }

  const stopReset = ctx.on('connection/reset', load);
  load(); accounts.probe().then(() => { if (view.tab === 'inbox') inbox.autoSync(SYNC_ON_OPEN); });
  // Slightly under the interval, so a second open workbench does not double the reads.
  const timer = setInterval(() => inbox.autoSync(SYNC_EVERY - 10_000), SYNC_EVERY), planTimer = setInterval(runDuePlan, PLAN_CHECK);

  return {
    view, today, accounts, materials, plans, tasks, interviews, inbox, jobs, goTab, isBusy, setTesting, planHold,
    closeToast() { view.toast = null; render(); },
    openConversation(record) { inbox.select(record.id); goTab('inbox'); showRow(record.id); },
    /** Open the original record behind a Today item. */
    openItem(item) {
      if (item.conversationId) inbox.select(item.conversationId);
      if (item.materialId) materials.selectLatest(item.materialId);
      if (item.tab === 'tasks') tasks.edit({ focus: item.anchor });
      goTab(item.tab, SECTION_OF[item.anchor]);
      if (item.conversationId) showRow(item.conversationId); else scrollTo(root.querySelector('#' + CSS.escape(item.anchor)));
    },
    dispose() { disposed = true; clearInterval(timer); clearInterval(planTimer); stopReset(); for (const request of requests) request.abort(); },
  };
}
