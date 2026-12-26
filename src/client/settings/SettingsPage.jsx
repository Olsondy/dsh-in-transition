import { PageHead } from '../ui/index.jsx';
import { Accounts } from './Accounts.jsx';
import { Materials } from './Materials.jsx';
import { OnlineSync } from './OnlineSync.jsx';
import { Rules } from './Rules.jsx';

const SECTIONS = [['accounts', '浏览器与账号', Accounts], ['materials', '简历与事实', Materials], ['sync', '在线简历同步', OnlineSync], ['rules', '执行规则', Rules]];

export function SettingsPage({ workbench }) {
  const { section } = workbench.view, Section = SECTIONS.find(([id]) => id === section)[2];
  return <>
    <PageHead title="平台与规则" />
    <div className="surface island settings">
      <nav className="island-side settings-nav" aria-label="设置分区">{SECTIONS.map(([id, label]) => <button key={id} type="button" aria-current={id === section ? 'page' : undefined} onClick={() => workbench.goTab('settings', id)}>{label}</button>)}</nav>
      <div key={section} className="island-main settings-main"><div className="stack-lg"><Section workbench={workbench} /></div></div>
    </div>
  </>;
}
