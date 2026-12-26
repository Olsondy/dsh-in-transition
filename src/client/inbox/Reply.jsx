import { useEffect, useLayoutEffect, useRef } from 'react';
import { Button, Icon, IconButton, Select, TextArea, useDraftText } from '../ui/index.jsx';
import { duration, hasDraft, isDone, lastIncoming, lastSpoken, replyLog, stepLabel } from './model.js';

const SEND_NOTE = '发出后无法撤回', SHORTCUTS = ['短一点', '换个说法'];

export function Bubble({ mine, by, action, children }) {
  return <div className={'bubble' + (mine ? ' mine' : '')}><span className="muted">{by}</span><p>{children}</p>{action}</div>;
}

/** One line that opens to what it names. */
function Fold({ open, onToggle, label, meta, children }) {
  return <div className="fold">
    <button type="button" className="fold-head" aria-expanded={open} onClick={onToggle}><span>{label}</span>{meta && <span className="num">{meta}</span>}<Icon name="chevron" size={14} /></button>
    {open && <div className="fold-body">{children}</div>}
  </div>;
}

function Version({ inbox, record, item }) {
  const { state } = inbox;
  return <Fold open={state.versions.has(item.id)} onToggle={() => inbox.toggleVersion(item.id)} label={`第 ${item.number} 版草稿`}>
    <p>{item.text}</p><Button size="sm" disabled={state.busy || !!inbox.working(record.id)} onClick={() => inbox.restore(record.id, item.id)}>用回这一版</Button>
  </Fold>;
}

/** What the owner said to the assistant: a bubble in its own colour, never the one of a message to the recruiter. */
function Said({ text, question, children }) {
  return <div className="said"><p><span className="sr-only">我对助手说：</span>{question && <span className="muted">{question}</span>}{text}</p>{children}</div>;
}

function Turns({ inbox, record, turns }) {
  return turns.map(turn => turn.kind === 'version' ? <Version key={turn.id} inbox={inbox} record={record} item={turn} />
    : turn.role === 'assistant' ? <p key={turn.id} className="told"><span className="sr-only">助手：</span>{turn.text}</p>
      : <Said key={turn.id} text={turn.text} question={turn.question}>{turn.remember && <Button variant="link" disabled={!!turn.remembered || inbox.state.busy} onClick={() => inbox.remember(record.id, turn.id)}>{turn.remembered ? '已记住' : '记住，以后直接用'}</Button>}</Said>);
}

/** Reasoning as it arrives. It keeps its newest line in view unless the owner scrolls back. */
function Reasoning({ text, live }) {
  const box = useRef(null), stay = useRef(true);
  useLayoutEffect(() => { if (live && stay.current) box.current.scrollTop = box.current.scrollHeight; }, [text, live]);
  return <p ref={box} className="process-text" data-live={live || undefined} tabIndex={0} onScroll={({ target }) => { stay.current = target.scrollHeight - target.scrollTop - target.clientHeight < 24; }}>{text.replaceAll('**', '').replace(/\n\s*\n/g, '\n').trim()}</p>;
}

function Steps({ steps, live = false }) {
  const latest = steps.findLastIndex(step => step.text);
  return <ol className="process-steps">{steps.map((step, index) => <li key={index} data-running={!step.done || undefined}>
    <Icon name={step.done ? 'check' : 'running'} size={14} /><span>{stepLabel(step)}</span><span className="num">{duration(step.ms)}</span>
    {step.text && (!live || index === latest) && <Reasoning text={step.text} live={live} />}
  </li>)}</ol>;
}

/** How the draft below came about. */
function Process({ inbox, record, draft }) {
  const { trace } = record, open = inbox.state.trace?.conversationId === record.id && inbox.state.trace.draftId === draft.id;
  if (trace?.draftId !== draft.id) return null;
  return <Fold open={open} onToggle={() => inbox.toggleTrace(record.id)} label="思考过程" meta={`用时 ${duration(trace.ms)} · ${new Date(trace.at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`}>{open && <Steps steps={inbox.state.trace.steps} />}</Fold>;
}

/** What the assistant wants to know from the owner; the draft can be sent without it. */
function Asks({ inbox, record }) {
  const asks = inbox.asksOf(record), { busy } = inbox.state;
  return [[true, '对方在问，需要你回答'], [false, '你做过这些吗？我可以帮你写进回复']].map(([blocking, title]) => [title, asks.filter(ask => !!ask.blocking === blocking)]).filter(([, group]) => group.length).map(([title, group]) => <section key={title} className="asks">
    <h4>{title}</h4>
    <ul>{group.map(ask => <li key={ask.question}>
      <div><p>{ask.question}</p>{ask.from && <span className="muted">{ask.from}「{ask.quote}」</span>}</div>
      {!ask.blocking && <Button variant="ghost" disabled={busy} aria-label={'没做过：' + ask.question} onClick={() => inbox.decline(record.id, ask.question)}>没做过</Button>}
      <Button className="raised" aria-label={(ask.blocking ? '回答：' : '做过，补充：') + ask.question} onClick={() => inbox.answer(record.id, ask.question)}>{ask.blocking ? '回答' : '做过，补充'}</Button>
    </li>)}</ul>
  </section>);
}

function Basis({ record, draft, onMaterials }) {
  const { citations = [], model } = draft.basis;
  return <div className="reply-basis stack-sm">
    {citations.map((item, index) => <div key={index}><span className="muted">{draft.facts.find(fact => fact.id === item.factId)?.label}</span><p>「{item.quote}」</p></div>)}
    {!citations.length && <p>这条草稿没有引用个人资料</p>}
    <div className="row-wrap">{record.jobUrl && <a href={record.jobUrl} target="_blank" rel="noreferrer">查看关联岗位</a>}{onMaterials && <Button variant="link" onClick={onMaterials}>管理个人资料</Button>}{model && <span className="muted">{model.model}</span>}</div>
  </div>;
}

function Draft({ inbox, record, draft, onAccount, onMaterials }) {
  const { busy } = inbox.state, { name } = record.descriptor, open = inbox.state.basis.has(record.id), ready = inbox.accountReady(record);
  const text = useDraftText(() => inbox.draftText(draft), value => inbox.editDraft(draft.id, value)), claims = inbox.openClaims(draft);
  return <div className="reply-draft">
    <label className="reply-paper"><span className="muted">回复草稿</span><TextArea className="bare" rows={1} aria-label={`给${name}的回复草稿`} maxLength={5000} disabled={busy} {...text} /></label>
    {claims.map(claim => <div key={claim} className="reply-claim" role="group" aria-label="需要核对的内容"><p>「{claim}」资料里没有写</p><div className="row-wrap"><Button size="sm" disabled={busy} onClick={() => inbox.resolve(record.id, claim, true)}>属实，保留</Button><Button size="sm" disabled={busy} onClick={() => inbox.resolve(record.id, claim, false)}>去掉</Button></div></div>)}
    {draft.basis.jobUnread && <p className="sub">岗位页没有加载出来，草稿未参考岗位描述</p>}
    <div className="reply-actions">
      <Button variant="ghost" disabled={busy} onClick={() => inbox.skip(record.id, true)}>不回复</Button>
      <Button variant="ghost" aria-expanded={open} onClick={() => inbox.toggleBasis(record.id)}>依据</Button>
      {!ready && <Button variant="link" onClick={onAccount}>核对账号与意向后发送</Button>}
      {draft.basis.listedAt ? <Button variant="primary" disabled={busy} onClick={() => inbox.select(record.id)}>核对完整对话</Button> : <Button variant="primary" title={SEND_NOTE} aria-description={SEND_NOTE} disabled={busy || !inbox.canSend(record)} onClick={() => inbox.send(record.id)}>发送给{name}</Button>}
    </div>
    {open && <Basis record={record} draft={draft} onMaterials={onMaterials} />}
  </div>;
}

function Working({ inbox, record }) {
  const run = inbox.working(record.id), waiting = run && inbox.state.queued === run, { live } = inbox.state;
  const steps = live?.conversationId === record.id && live.steps.length ? live.steps : [{ kind: run?.said ? 'think' : 'read', ms: 0, text: '' }];
  return <>
    {run?.said && <Said text={run.said} question={run.payload.question} />}
    {!waiting && <div className="fold-body"><Steps steps={steps} live /></div>}
    <div className="reply-draft"><span className="sr-only" role="status">{waiting ? '等待上一条起草完成' : stepLabel(steps.at(-1))}</span><div className="reply-paper"><span className="muted">{waiting ? '等待上一条起草完成' : '回复草稿'}</span><div className="skeleton"><i /><i /></div></div></div>
  </>;
}

function Notice({ children, actions }) {
  return <div className="reply-notice" role="status"><p>{children}</p><div className="row-wrap">{actions}</div></div>;
}

/** What stands in the draft's place while there is nothing to edit. */
function Outcome({ inbox, record, draft, status }) {
  const { busy } = inbox.state, { id } = record;
  const skip = <Button variant="ghost" disabled={busy} onClick={() => inbox.skip(id, true)}>不回复</Button>;
  const redraft = label => <>{skip}<Button variant="primary" disabled={busy} onClick={() => inbox.generate(id)}>{label}</Button></>;
  switch (status) {
    case 'sending': return <Notice>正在发送…</Notice>;
    case 'unknown': return <Notice actions={<Button variant="primary" disabled={busy} onClick={() => inbox.reconcile(id)}>去 BOSS 核对</Button>}>「{draft.text}」<br />没有读到发送结果，可能已经发出。</Notice>;
    case 'withdrawn': return <Notice actions={redraft('仍要回复')}>这个岗位已在 BOSS 下架。</Notice>;
    case 'stale': return <Notice actions={redraft('按新消息重写')}>对话或资料有变化，刚才的草稿没有发出。</Notice>;
    case 'failed': case 'blocked': return <Notice actions={redraft(draft.basis.stopped ? '继续起草' : '重新起草')}>{draft.receipt}</Notice>;
    case 'pending': return <Notice actions={redraft('起草回复')}>还没有起草回复。</Notice>;
    case 'skipped': return <Notice actions={<Button disabled={busy} onClick={() => inbox.skip(id, false)}>恢复</Button>}>已设为不回复。</Notice>;
    case 'ended': return <Notice>这个机会已结束。</Notice>;
    default: return null;
  }
}

/** The assistant's side of one conversation; shared by the inbox and the position detail. */
export function Reply({ inbox, record, onAccount, onMaterials }) {
  const status = inbox.statusOf(record), draft = inbox.draftOf(record.id), writing = status === 'generating';
  // The assistant's questions stand under the draft while they are open; the log shows them only with their answer.
  const talk = (record.talk || []).filter(turn => turn.kind !== 'asked'), live = status !== 'waiting' && !isDone(status), round = draft?.basis.listedAt ? draft.contextDigest : record.contextDigest;
  const turns = talk.filter(turn => live && turn.contextDigest === round), earlier = talk.filter(turn => !turns.includes(turn));
  const current = live ? replyLog(turns, inbox.state.drafts.filter(item => item.conversationId === record.id), round, !writing && draft ? draft.text : null) : [];
  // The run answers the owner's last words, so it stands before what the assistant said in return.
  const answered = writing ? current.length : current.findLastIndex(turn => turn.role !== 'assistant') + 1;
  return <>
    {earlier.length > 0 && <details className="reply-earlier"><summary>起草过程</summary><Turns inbox={inbox} record={record} turns={earlier} /></details>}
    <Turns inbox={inbox} record={record} turns={current.slice(0, answered)} />
    {draft && live && !writing && status !== 'pending' && <Process inbox={inbox} record={record} draft={draft} />}
    <Turns inbox={inbox} record={record} turns={current.slice(answered)} />
    {writing ? <Working inbox={inbox} record={record} /> : hasDraft(status) ? <><Draft key={draft.id} inbox={inbox} record={record} draft={draft} onAccount={onAccount} onMaterials={onMaterials} /><Asks inbox={inbox} record={record} /></> : <Outcome inbox={inbox} record={record} draft={draft} status={status} />}
  </>;
}

/** Which model writes the next draft. DSH's default and the workbench settings are not touched. */
function ModelPicker({ inbox }) {
  const { state } = inbox, menu = inbox.modelMenu();
  useEffect(() => { if (!state.models) inbox.loadModels(); }, []);
  return <div className="composer-model">
    <Select className="quiet" aria-label="起草回复使用的模型" value={menu.value} text={menu.name} options={menu.options} onChange={inbox.chooseModel} />
    {menu.efforts.length > 0 && <Select className="quiet" aria-label="思考强度" value={menu.effort} text={menu.effortName} options={menu.efforts} onChange={inbox.chooseEffort} />}
  </div>;
}

/** Speaks to the assistant only; sending to the recruiter happens under the draft. */
export function Composer({ inbox, record }) {
  const status = inbox.statusOf(record), running = status === 'generating', failed = status === 'failed', question = inbox.answerOf(record.id), input = useRef(null);
  const text = useDraftText(() => inbox.sayOf(record.id), value => inbox.editSay(record.id, value)), empty = !text.value.trim();
  useEffect(() => { if (question) input.current?.focus(); }, [question]);
  if (!running && !failed && !hasDraft(status)) return null;
  const submit = () => { inbox.say(record.id, text.value, question || null); input.current?.focus(); };
  return <form className="composer" onSubmit={event => { event.preventDefault(); submit(); }} onPointerDown={event => { if (!event.target.closest('button, textarea')) { event.preventDefault(); input.current.focus(); } }}>
    {question && <div className="composer-question"><span>{question}</span><IconButton icon="close" label="不回答这个问题" onClick={() => inbox.answer(record.id, null)} /></div>}
    <TextArea ref={input} className="bare" rows={1} maxLength={2000} aria-label="告诉助手（不会发给对方）" placeholder={question ? '写下你的回答' : failed ? '告诉助手怎么写' : '告诉助手怎么改'} {...text}
      onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); if (!running) submit(); } }} />
    <div className="composer-tools">
      {!failed && SHORTCUTS.map(label => <Button key={label} className="soft" disabled={running} onClick={() => inbox.say(record.id, label)}>{label}</Button>)}
      <ModelPicker inbox={inbox} />
      {running ? <button type="button" className="composer-send" aria-label="停止起草" title="停止起草" onClick={() => inbox.cancel(record.id)}><Icon name="stop" size={13} strokeWidth={2} fill="currentColor" /></button>
        : <button type="submit" className="composer-send" aria-label="告诉助手" title="告诉助手" disabled={empty}><Icon name="send" strokeWidth={2} /></button>}
    </div>
  </form>;
}

/** The recruiter's side of a contacted position, without leaving the position. */
export function JobReply({ inbox, jobs, job, onOpen, onAccount }) {
  const { record } = inbox.forJob(job), { state } = inbox;
  if (!record && !jobs.openingDispatched(job.id)) return null;
  const last = lastSpoken(record?.thread?.messages), incoming = lastIncoming(record?.thread?.messages), reading = state.drafting?.payload?.jobId === job.id;
  const answered = incoming && last.direction === 'outgoing' && !['unknown', 'sending', 'generating'].includes(inbox.statusOf(record));
  return <div className="job-block stack-sm">
    <div className="between row-wrap"><h4>对方回复</h4><div className="row-wrap">
      {record && <Button variant="ghost" onClick={() => onOpen(record)}>完整对话</Button>}
      <Button disabled={state.busy || !!state.drafting || jobs.application.busy || !!jobs.opening.sending} onClick={() => inbox.syncJob(job)}>{reading ? '正在读取…' : '检查回复'}</Button>
    </div></div>
    {state.error && <p className="field-error" role="alert">{state.error}</p>}
    {!incoming ? record && <p className="sub">对方还没有回复</p> : <div className="reply-flow">
      <Bubble by={[record.descriptor.name, incoming.time].filter(Boolean).join(' · ')}>{incoming.text}</Bubble>
      {answered ? <p className="sub">已回复{last.time && ' · ' + last.time}</p> : <><Reply inbox={inbox} record={record} onAccount={onAccount} /><Composer key={record.id} inbox={inbox} record={record} /></>}
    </div>}
  </div>;
}
