import { Banner, Button, Disclosure, Empty, Field, IconButton, PageHead, SegmentedFilter, Select, Tag } from '../ui/index.jsx';
import { FILTERS, inFilter, isDone, lastIncoming, statusLabel, statusTone } from './model.js';
import { ReplyBody } from './Reply.jsx';

const SITUATIONS = [['none', '正常'], ['fresh-questions', '新一轮问题'], ['lost-ack', '回执丢失'], ['stale-message', '新消息'], ['failure', '发送失败']];
const clock = value => new Date(value).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
const SPEAKER = { incoming: '对方', outgoing: '本人' };

function Basis({ record, draft, onMaterials }) {
  const { citations = [], resumeHighlights = [], job, model } = draft?.basis || {};
  const facts = (draft?.facts || []).filter(fact => fact.materialId || fact.ephemeral || citations.some(item => item.factId === fact.id));
  return <div className="stack-sm">
    <h4>引用依据</h4>
    {facts.map(fact => <div key={fact.id}>
      <strong>{fact.label}{fact.materialId && ' · v' + fact.version}</strong>
      {(fact.materialId || fact.ephemeral) && <p className="sub">{fact.value}</p>}
      {citations.filter(item => item.factId === fact.id).map((item, index) => <blockquote key={index}>{item.quote}</blockquote>)}
    </div>)}
    {!facts.length && <p className="sub">尚无引用</p>}
    {resumeHighlights.map((item, index) => <div key={index}><strong>简历要点 · v{item.version}</strong><p className="sub">{item.text}</p></div>)}
    {job?.description && <p className="sub basis-job">{job.description}</p>}
    {model && <p className="muted">DSH 默认模型 · {model.model}</p>}
    <div className="row-wrap">{record.jobUrl && <a href={record.jobUrl} target="_blank" rel="noreferrer">查看关联岗位</a>}<Button variant="link" onClick={onMaterials}>管理个人资料</Button></div>
  </div>;
}

function Conversation({ inbox, record, goTab }) {
  const draft = inbox.draftOf(record.id), status = inbox.statusOf(record), done = isDone(status), expanded = inbox.state.open.has(record.id);
  const { descriptor, thread } = record, last = thread?.messages.at(-1), news = status === 'pending' && record.previewChanged;
  // The saved thread is older than the list while a new message, or an answer sent on BOSS, has not been opened.
  const message = news || status === 'waiting' && last?.direction !== 'outgoing' ? record.preview : status === 'waiting' ? last.text : lastIncoming(thread?.messages)?.text;
  return <article className={'conversation' + (done ? ' done' : '')} id={'conversation-' + record.id} aria-label={descriptor.company + ' ' + descriptor.name}>
    <header>
      <strong>{descriptor.company}</strong>
      <span className="sub">{thread?.positionTitle || '岗位待同步'}</span>
      <span className="sub">{[descriptor.name, descriptor.title].filter(Boolean).join(' · ')}</span>
      <Tag tone={news ? 'info' : statusTone(status)}>{news ? '新消息' : statusLabel(status)}</Tag>
      {record.jobWithdrawn && status !== 'withdrawn' && <Tag>岗位已下架</Tag>}
    </header>
    <div className="stack-sm">
      {!done && <p className="reply-incoming"><span className="sr-only">最新消息：</span>{message || record.preview || '暂无消息'}</p>}
      <ReplyBody inbox={inbox} record={record} onAccount={() => goTab('settings', 'accounts')} />
      {expanded && <div className="conversation-more" id={'thread-' + record.id}>
        <div className="chat-thread">{thread?.messages.map((item, index) => <div key={index} className={'bubble' + (item.direction === 'outgoing' ? ' mine' : '')}><span className="muted">{[SPEAKER[item.direction] || '系统', item.time].filter(Boolean).join(' · ')}</span><p>{item.text}</p></div>)
          || <Button disabled={inbox.state.busy} onClick={() => inbox.read(record.id)}>读取近期对话</Button>}</div>
        <Basis record={record} draft={draft} onMaterials={() => goTab('settings', 'materials')} />
      </div>}
    </div>
    <Button variant="ghost" size="sm" className="conversation-toggle" aria-expanded={expanded} aria-controls={'thread-' + record.id} onClick={() => inbox.toggleDrawer(record.id)}>{expanded ? '收起' : '对话与依据'}</Button>
  </article>;
}

export function InboxPage({ workbench: { inbox, goTab } }) {
  const { state } = inbox, controlled = state.environment === 'controlled', records = inbox.visible(), matching = filter => records.filter(record => inFilter(inbox.statusOf(record), filter)), list = matching(state.filter);
  return <>
    <PageHead title="沟通收件箱" meta={controlled ? <Tag tone="warning">合成环境</Tag> : (state.syncing || state.syncedAt) && <span className="muted">{state.syncing ? '正在读取…' : clock(state.syncedAt) + ' 已同步'}</span>}>
      <IconButton icon="refresh" label={controlled ? '读取测试消息' : '读取 BOSS 最新消息'} disabled={state.busy || state.syncing} onClick={inbox.refresh} />
      {state.runningId && <Button onClick={inbox.cancel}>停止起草</Button>}
      <Button variant="primary" disabled={state.busy} onClick={inbox.sync}>{state.runningId ? '正在批量起草…' : controlled ? '同步测试数据' : '同步并批量起草'}</Button>
    </PageHead>
    {state.error && <Banner role="alert">{state.error}</Banner>}
    {state.paused && !state.error && <Banner role="alert" action={<Button size="sm" disabled={state.busy} onClick={inbox.refresh}>重新读取</Button>}>自动同步已暂停：{state.paused}</Banner>}
    <div className="surface">
      <div className="panel-tools"><SegmentedFilter label="按回复状态筛选" value={state.filter} onChange={inbox.setFilter} items={FILTERS.map(([value, label]) => ({ value, label, count: matching(value).length })).filter(item => item.value !== 'withdrawn' || item.count || state.filter === 'withdrawn')} /></div>
      {list.map(record => <Conversation key={record.id} inbox={inbox} record={record} goTab={goTab} />)}
      {!list.length && <Empty title={!state.loaded ? '正在载入…' : records.length ? '此分类下没有对话' : '还没有对话，先同步 BOSS 消息'}>{records.length > 0 && state.filter !== 'all' && <Button onClick={() => inbox.setFilter('all')}>查看全部</Button>}</Empty>}
    </div>
    <div className="page-extra"><Disclosure summary="测试环境" reveal={state.environment === 'controlled'}><div className="surface surface-pad row-wrap">
      <Field label="数据环境"><Select aria-label="对话数据环境" disabled={state.busy} value={state.environment} onChange={inbox.setEnvironment} options={[['live', '真实账号'], ['controlled', '受控合成']]} /></Field>
      {state.environment === 'controlled' && <Field label="受控情形"><Select aria-label="受控测试情形" disabled={state.busy} value={state.mode} onChange={inbox.setMode} options={SITUATIONS} /></Field>}
    </div></Disclosure></div>
  </>;
}
