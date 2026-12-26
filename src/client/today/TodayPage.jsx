import { Banner, Button, Disclosure, Empty, IconButton, PageHead, Panel, Tag } from '../ui/index.jsx';

/** What moves an application forward on the left, what it is prepared with on the right. */
const COLUMNS = [[['inbox', '沟通'], ['jobs', '岗位'], ['tasks', '任务']], [['settings', '账号与资料']]];
const unknownFirst = (left, right) => (right.kind === 'unknown') - (left.kind === 'unknown');

function Item({ item, workbench }) {
  const company = item.conversationId && item.source.replace(/^.*? · /, '');
  return <li className="item-row" title={item.source}>
    <div className="grow">
      <div className="row-wrap"><strong>{item.title}</strong>{item.kind === 'unknown' && <Tag tone="warning">待核对</Tag>}{/受控/.test(item.source) && <Tag>合成环境</Tag>}</div>
      <p className="sub">{[company, item.description].filter(Boolean).join(' · ')}</p>
    </div>
    <div className="row-wrap">
      {/* An unknown result must stay in sight until it is settled. */}
      {item.kind !== 'unknown' && <Button variant="ghost" onClick={() => workbench.today.defer(item)}>{item.deferred ? '恢复提醒' : '稍后'}</Button>}
      <Button onClick={() => workbench.openItem(item)}>去处理</Button>
    </div>
  </li>;
}

export function TodayPage({ workbench }) {
  const { today, accounts, goTab } = workbench, { state } = today, pending = today.pending(), later = state.items.filter(item => item.deferred);
  const fresh = accounts.boss.loaded && !accounts.boss.records.length;
  const groups = COLUMNS.map(column => column.map(([tab, label]) => ({ tab, label, items: pending.filter(item => item.tab === tab).sort(unknownFirst) })).filter(group => group.items.length)).filter(column => column.length);
  return <>
    <PageHead title="今日推进" meta={pending.length > 0 && <span className="sub num">{pending.length} 项待处理</span>}><IconButton icon="refresh" label="刷新事项" onClick={today.load} /></PageHead>
    {state.error && <Banner role="alert">{state.error}</Banner>}
    {fresh && <Banner tone="info" action={<Button variant="primary" onClick={() => goTab('settings', 'accounts')}>准备资料与账号</Button>}>先准备简历与平台账号</Banner>}
    {groups.length > 0 && <div className="split">{groups.map(column => <div key={column[0].tab} className="stack">
      {column.map(({ tab, label, items }) => <Panel key={tab} aria-label={label} title={<>{label}<span className="num">{items.length}</span></>}><ul className="item-list">{items.map(item => <Item key={item.key} item={item} workbench={workbench} />)}</ul></Panel>)}
    </div>)}</div>}
    {!pending.length && !fresh && <div className="surface"><Empty title={state.loaded ? '没有待处理事项' : '正在载入…'}>{state.loaded && <div className="row-wrap"><Button onClick={() => goTab('jobs')}>看岗位</Button><Button onClick={() => goTab('interviews')}>记录面试</Button></div>}</Empty></div>}
    {later.length > 0 && <div className="page-extra"><Disclosure summary={'稍后 · ' + later.length}><ul className="surface item-list">{later.map(item => <Item key={item.key} item={item} workbench={workbench} />)}</ul></Disclosure></div>}
  </>;
}
