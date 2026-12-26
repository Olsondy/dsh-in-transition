import { Component, useLayoutEffect, useRef } from 'react';
import { InboxPage } from './inbox/InboxPage.jsx';
import { InterviewsPage } from './interviews/InterviewsPage.jsx';
import { JobsPage } from './jobs/JobsPage.jsx';
import { PlansPage } from './plans/PlansPage.jsx';
import { intentLabel } from './settings/accounts.js';
import { SettingsPage } from './settings/SettingsPage.jsx';
import { TodayPage } from './today/TodayPage.jsx';
import { Banner, Button, Empty, Icon, Tag } from './ui/index.jsx';

const TABS = [['today', '今日推进', 'today'], ['jobs', '岗位与投递', 'jobs'], ['inbox', '沟通收件箱', 'inbox'], ['interviews', '面试与复盘', 'interview'], ['tasks', '求职计划', 'tasks'], ['settings', '平台与规则', 'settings']];
const PAGES = { today: TodayPage, jobs: JobsPage, inbox: InboxPage, interviews: InterviewsPage, tasks: PlansPage, settings: SettingsPage };

/** Counts mark work that waits for the owner, not how many records exist. */
function Tabs({ counts, current, onSelect }) {
  const nav = useRef(null);
  useLayoutEffect(() => {
    const box = nav.current.getBoundingClientRect(), tab = nav.current.querySelector('[aria-selected="true"]').getBoundingClientRect();
    if (tab.right > box.right) nav.current.scrollLeft += tab.right - box.right;
    else if (tab.left < box.left) nav.current.scrollLeft -= box.left - tab.left;
  }, [current]);
  const onKeyDown = event => {
    const index = TABS.findIndex(([id]) => id === current), last = TABS.length - 1;
    const next = { ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index ? index - 1 : last, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault(); onSelect(TABS[next][0]); nav.current.querySelectorAll('[role="tab"]')[next].focus();
  };
  return <nav ref={nav} className="jw-tabs" role="tablist" aria-label="工作台分区" onKeyDown={onKeyDown}>
    {TABS.map(([id, label, icon]) => <button key={id} type="button" id={'jw-tab-' + id} className="jw-tab" role="tab" aria-controls="jw-panel" tabIndex={id === current ? 0 : -1} aria-selected={id === current} onClick={() => onSelect(id)}>
      <Icon name={icon} size={15} /><span>{label}</span>{counts[id] > 0 && <span className="jw-tab-count" aria-label={counts[id] + ' 项待处理'}>{counts[id]}</span>}
    </button>)}
  </nav>;
}

function StatusLink({ name, label, ok, onClick }) {
  return <button type="button" className="jw-status" onClick={onClick}><span className={'dot ' + (ok ? 'ok' : 'warn')} />{name}<span className="sub">{label}</span></button>;
}

/** Live state of the browser and account, or the controls of a running task. */
function Status({ accounts, tasks, goTab }) {
  const running = tasks.state.running, intent = accounts.latest()?.observation?.intentState;
  if (running) return <div className="row-wrap"><span className="sub" role="status">受控任务执行中</span><Button size="sm" onClick={() => tasks.operate('pause', running)}>暂停派发</Button><Button size="sm" variant="ghost" onClick={() => goTab('tasks')}>查看任务</Button></div>;
  const open = () => goTab('settings', 'accounts');
  return <div className="jw-status-group" role="group" aria-label="浏览器与平台状态">
    <StatusLink name="Ego" label={accounts.browserLabel()} ok={accounts.browserReady()} onClick={open} />
    <StatusLink name="BOSS 直聘" label={intentLabel(intent)} ok={intent === 'read'} onClick={open} />
  </div>;
}

/** Which data every page shows. Real use shows only the title; Alt+click on it opens the test data for acceptance. */
function Brand({ view, isBusy, setTesting }) {
  return <div className="jw-brand"><Icon name="bag" size={18} /><h1 onClick={event => event.altKey && setTesting(true)}>求职工作台</h1>
    {view.testing && <><Tag tone="warning">测试环境</Tag><Button size="sm" variant="ghost" disabled={isBusy()} onClick={() => setTesting(false)}>退出测试</Button></>}
  </div>;
}

/** A page that fails to render must not take the navigation and the other pages with it. */
class PageBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { console.error('[job-workbench]', error); }
  render() { return this.state.failed ? <div className="surface" role="alert"><Empty title="此页未能显示，已填写的内容仍保留"><Button onClick={() => this.setState({ failed: false })}>重新显示</Button></Empty></div> : this.props.children; }
}

/** Header, navigation and the current page. */
export function Shell({ workbench }) {
  const { view: { tab, toast }, today, inbox } = workbench, Page = PAGES[tab];
  return <>
    <header className="jw-header">
      <div className="jw-header-top"><Brand {...workbench} /><Status {...workbench} /></div>
      <Tabs counts={{ today: today.pending().length, inbox: inbox.pendingCount() }} current={tab} onSelect={id => workbench.goTab(id)} />
    </header>
    <main className={'jw-scroll page-' + tab} id="main-scroll"><div id="jw-panel" role="tabpanel" aria-labelledby={'jw-tab-' + tab} className="jw-container">
      {toast && <Banner tone={toast.tone} onClose={workbench.closeToast}>{toast.text}</Banner>}
      <PageBoundary key={tab}><Page workbench={workbench} /></PageBoundary>
    </div></main>
  </>;
}
