import { useEffect, useLayoutEffect, useRef } from 'react';
import { Banner, Button, Empty, Field, GlideList, IconButton, PageHead, SegmentedFilter, Select, Tag, Toast } from '../ui/index.jsx';
import { isResumeRequest, messageLabel, shownMessages, statusTag } from './model.js';
import { Bubble, Composer, Reply } from './Reply.jsx';
import { ResumeAction, ResumeButton, ResumeDialog, ResumeUnknown } from './Resume.jsx';

const SITUATIONS = [['none', '正常'], ['fresh-questions', '新一轮问题'], ['lost-ack', '回执丢失'], ['stale-message', '新消息'], ['failure', '发送失败'], ['one-resume', '只有一份附件简历'], ['no-resume', '没有附件简历'], ['resume-asked', '对方索要简历']];
const clock = value => new Date(value).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });

function Row({ inbox, record }) {
  const { descriptor } = record, [label, tone] = statusTag(inbox.statusOf(record), inbox.draftOf(record.id), inbox.resumeOf(record).asked);
  return <li><button type="button" id={'conversation-' + record.id} className="chat-row glide-row" aria-current={record.id === inbox.state.selected} onClick={() => inbox.select(record.id)}>
    <strong>{descriptor.name} · {descriptor.company}</strong><span className="muted num">{messageLabel(record)}</span>
    <span className="sub">{record.preview || '暂无消息'}</span><Tag tone={tone}>{label}</Tag>
  </button></li>;
}

function Conversation({ inbox, record, goTab }) {
  const scroll = useRef(null), title = useRef(null), { descriptor, thread } = record, status = inbox.statusOf(record), messages = shownMessages(record, status), talk = record.talk?.length || 0;
  useLayoutEffect(() => { scroll.current.scrollTop = scroll.current.scrollHeight; }, [record.id, messages.length, talk, status]);
  // Steps and reasoning push the draft down while it is written; follow unless the owner scrolled away.
  const { live } = inbox.state;
  useLayoutEffect(() => { const box = scroll.current; if (status === 'generating' && box.scrollHeight - box.scrollTop - box.clientHeight < 240) box.scrollTop = box.scrollHeight; }, [live, status]);
  // In the narrow layout the list, and the row that had focus, is gone.
  useEffect(() => { if (!scroll.current.closest('.chat').querySelector('.chat-side').offsetParent) title.current.focus(); }, [record.id]);
  // The newest card is the one BOSS answers; its button sits right under it, as on BOSS.
  const asking = inbox.resumeOf(record).asked ? messages.findLastIndex(item => isResumeRequest(item.text)) : -1;
  const by = item => [{ incoming: descriptor.name, outgoing: '我', system: '系统' }[item.direction], item.time].filter(Boolean).join(' · ');
  return <section className="island-main chat-pane" aria-label={'与' + descriptor.name + '的对话'}>
    <div ref={scroll} className="chat-scroll"><div className="chat-flow reply-flow">
      <header className="chat-head">
        <IconButton icon="back" className="island-back" label="返回对话列表" onClick={() => inbox.select(null)} />
        <div><h3 ref={title} tabIndex={-1}>{[descriptor.name, descriptor.title].filter(Boolean).join(' · ')}</h3><p className="muted">{[descriptor.company, thread?.positionTitle, thread?.salary].filter(Boolean).join(' · ')}</p></div>
        <ResumeAction inbox={inbox} record={record} inChat={asking >= 0} />
      </header>
      {messages.map((item, index) => <Bubble key={index} mine={item.direction === 'outgoing'} by={by(item)} action={index === asking && <ResumeButton inbox={inbox} record={record} variant="primary" />}>{item.text}</Bubble>)}
      <ResumeUnknown inbox={inbox} record={record} />
      <Reply inbox={inbox} record={record} onAccount={() => goTab('settings', 'accounts')} onMaterials={() => goTab('settings', 'materials')} />
    </div></div>
    <Composer key={record.id} inbox={inbox} record={record} />
    <ResumeDialog key={'resume-' + record.id} inbox={inbox} record={record} />
  </section>;
}

function List({ inbox }) {
  const { state } = inbox, records = inbox.visible(), rows = inbox.rows();
  return <nav className="island-side chat-side" aria-label="对话列表">
    <SegmentedFilter label="按回复状态筛选" value={state.filter} onChange={inbox.setFilter} items={[{ value: 'todo', label: '待回复', count: records.filter(inbox.todo).length }, { value: 'all', label: '全部', count: records.length }]} />
    {rows.length ? <GlideList className="chat-list">{rows.map(record => <Row key={record.id} inbox={inbox} record={record} />)}</GlideList>
      : <Empty title={!state.loaded ? '正在载入…' : records.length ? '都处理完了' : '还没有对话'}>{state.loaded && !records.length && <Button disabled={state.busy || state.syncing} onClick={inbox.refresh}>{state.environment === 'controlled' ? '读取测试消息' : '读取 BOSS 消息'}</Button>}</Empty>}
  </nav>;
}

export function InboxPage({ workbench: { inbox, goTab } }) {
  const { state } = inbox, controlled = state.environment === 'controlled', record = inbox.current(), waiting = inbox.draftable(), batch = state.drafting && !state.drafting.id;
  return <>
    <PageHead title="沟通收件箱" meta={!controlled && (state.syncing || state.syncedAt) && <span className="muted">{state.syncing ? '正在读取…' : clock(state.syncedAt) + ' 已同步'}</span>}>
      <IconButton icon="refresh" label={controlled ? '读取测试消息' : '读取 BOSS 最新消息'} disabled={state.busy || state.syncing} onClick={inbox.refresh} />
      {batch ? <Button className="raised" onClick={() => inbox.cancel()}>停止起草</Button> : <Button className="raised" disabled={state.busy || !!state.drafting || !waiting} onClick={inbox.draftAll}>全部起草{waiting > 0 && ' ' + waiting}</Button>}
    </PageHead>
    {state.error && <Banner role="alert">{state.error}</Banner>}
    {state.paused && !state.error && <Banner role="alert" action={<Button size="sm" disabled={state.busy} onClick={inbox.refresh}>重新读取</Button>}>自动同步已暂停：{state.paused}</Banner>}
    <div className="surface island chat" data-view={record ? 'pane' : 'list'}>
      <List inbox={inbox} />
      {record ? <Conversation key={record.id} inbox={inbox} record={record} goTab={goTab} /> : <section className="island-main chat-pane"><Empty title="选择一个对话" /></section>}
    </div>
    {controlled && <div className="page-extra"><Field label="受控情形"><Select aria-label="受控测试情形" disabled={state.busy} value={state.mode} onChange={inbox.setMode} options={SITUATIONS} /></Field></div>}
    {state.notice && <Toast label={state.notice.label} onAction={state.notice.action}>{state.notice.text}</Toast>}
  </>;
}
