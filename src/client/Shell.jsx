import { useLayoutEffect, useRef } from 'react';
import { JobsPage } from './jobs/JobsPage.jsx';
import { LegacyHtml } from './LegacyHtml.jsx';
import { Banner, Icon } from './ui/index.jsx';

function Tabs({ tabs, current, onSelect }) {
  const nav = useRef(null);
  useLayoutEffect(() => {
    const box = nav.current.getBoundingClientRect(), tab = nav.current.querySelector('[aria-selected="true"]').getBoundingClientRect();
    if (tab.right > box.right) nav.current.scrollLeft += tab.right - box.right;
    else if (tab.left < box.left) nav.current.scrollLeft -= box.left - tab.left;
  }, [current]);
  const onKeyDown = event => {
    const index = tabs.findIndex(tab => tab.id === current), last = tabs.length - 1;
    const next = { ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index ? index - 1 : last, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault(); onSelect(tabs[next].id); nav.current.querySelectorAll('[role="tab"]')[next].focus();
  };
  return <nav ref={nav} className="jw-tabs" role="tablist" aria-label="工作台分区" onKeyDown={onKeyDown}>
    {tabs.map(tab => <button key={tab.id} type="button" id={'jw-tab-' + tab.id} className="jw-tab" role="tab" aria-controls="jw-panel" tabIndex={tab.id === current ? 0 : -1} aria-selected={tab.id === current} onClick={() => onSelect(tab.id)}>
      <Icon name={tab.icon} size={15} /><span>{tab.label}</span>{tab.count > 0 && <span className="jw-tab-count">{tab.count}</span>}
    </button>)}
  </nav>;
}

/** Header, navigation and the current page. `workbench.snapshot()` is taken once per render. */
export function Shell({ workbench }) {
  const { tab, tabs, toast, liveBarHtml, pageHtml, jobsView } = workbench.snapshot();
  return <>
    <header className="jw-header">
      <div className="jw-header-top"><div className="jw-brand"><div className="jw-brand-mark"><Icon name="bag" size={19} /></div><h1>求职工作台</h1></div></div>
      <LegacyHtml html={liveBarHtml} />
      <Tabs tabs={tabs} current={tab} onSelect={workbench.goTab} />
    </header>
    <main className="jw-scroll" id="main-scroll"><div id="jw-panel" role="tabpanel" aria-labelledby={'jw-tab-' + tab} className="jw-container">
      {toast && <Banner tone={toast.tone} onClose={workbench.closeToast}>{toast.text}</Banner>}
      {tab === 'jobs'
        ? <JobsPage jobs={workbench.jobs} view={jobsView} replyFor={workbench.replyFor} onSettings={() => workbench.goTab('settings')} onImportFile={workbench.importResume} />
        : <LegacyHtml key={tab} html={pageHtml} afterWrite={workbench.fitEditors} />}
    </div></main>
  </>;
}
