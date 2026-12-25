import { Button, Checkbox, Field, Hint, Input, Tag, TextArea, useDraftText } from '../ui/index.jsx';
import { isDone, lastIncoming } from './model.js';

const SEND_NOTE = '向此接收方发送上方完整草稿，发出后无法撤回';

function Skip({ inbox, record }) {
  return <Button variant="ghost" disabled={inbox.state.busy} onClick={() => inbox.skip(record.id, true)}>跳过</Button>;
}

/** Salary, start date and similar promises: only the owner's own words go into the reply. */
function Decision({ inbox, record, draft }) {
  const note = inbox.noteOf(record.id), { busy } = inbox.state;
  return <div className="reply-ask stack-sm">
    <Field label={draft.required.join('、')}><TextArea rows={2} aria-label={`给 ${record.descriptor.name} 的本次决定`} maxLength={4000} value={note.answer} onChange={event => inbox.editNote(record.id, { answer: event.target.value })} /></Field>
    <Checkbox checked={note.retain} onChange={retain => inbox.editNote(record.id, { retain })}>存为个人事实</Checkbox>
    {note.retain && <Field label="事实名称" className="field-compact"><Input maxLength={120} title="仅适用于 BOSS 当前对话，不修改平台意向" value={note.label} onChange={event => inbox.editNote(record.id, { label: event.target.value })} /></Field>}
    <div className="row-wrap"><Button variant="primary" disabled={busy} onClick={() => inbox.decide(record.id)}>按此写回复</Button><Skip inbox={inbox} record={record} /></div>
  </div>;
}

function Answer({ inbox, draft, ask }) {
  const text = useDraftText(() => inbox.answerOf(draft.id, ask.index), value => inbox.editAnswer(draft.id, ask.index, value));
  return <Field label={ask.question}>{ask.quote && <span>「{ask.quote}」</span>}<TextArea rows={1} maxLength={2000} disabled={inbox.state.busy} {...text} /></Field>;
}

function Questions({ inbox, record, draft, asks, ready }) {
  return <div className="reply-ask stack-sm" role="group" aria-label={ready ? '可补充' : '需要你补充'}>
    <div className="row-wrap"><strong>{ready ? '可补充' : '需要你补充'}</strong><Hint label="回答的用途">回答会记入个人资料，其他岗位也会用到</Hint></div>
    {asks.map(ask => <Answer key={ask.index} inbox={inbox} draft={draft} ask={ask} />)}
    <div className="row-wrap"><Button variant={ready ? 'outline' : 'primary'} disabled={inbox.state.busy} onClick={() => inbox.supplement(record.id)}>保存并重写回复</Button>{!ready && <Skip inbox={inbox} record={record} />}</div>
  </div>;
}

function Composer({ inbox, record, draft, status }) {
  const { busy } = inbox.state, ready = status === 'prepared', settled = !['unknown', 'sending'].includes(status);
  const text = useDraftText(() => draft ? inbox.draftText(draft) : '', value => inbox.editDraft(draft.id, value));
  return <div className="stack-sm">
    {draft && <TextArea rows={3} aria-label={`给 ${record.descriptor.name} 的回复草稿`} maxLength={5000} disabled={!ready || busy} {...text} />}
    <div className="row-wrap">
      {ready && <Button variant="primary" title={SEND_NOTE} aria-description={SEND_NOTE} disabled={busy || !text.value.trim() || !inbox.accountReady(record)} onClick={() => inbox.send(record.id)}>发送</Button>}
      {status === 'unknown' ? <Button disabled={busy} onClick={() => inbox.reconcile(record.id)}>核对结果</Button>
        : <Button variant={draft ? 'ghost' : 'outline'} disabled={busy || status === 'sending'} onClick={() => inbox.generate(record.id)}>{draft ? '重写' : '生成草稿'}</Button>}
      {settled && <Skip inbox={inbox} record={record} />}
    </div>
  </div>;
}

/** Draft, owner decision and missing facts for one conversation; shared by the inbox and the position detail. */
export function ReplyBody({ inbox, record, onAccount }) {
  const draft = inbox.draftOf(record.id), status = inbox.statusOf(record), ready = status === 'prepared', deciding = status === 'decision';
  if (status === 'skipped') return <Button disabled={inbox.state.busy} onClick={() => inbox.skip(record.id, false)}>恢复到待处理</Button>;
  if (isDone(status)) return null;
  if (status === 'withdrawn') return <div className="row-wrap">
    <Button disabled={inbox.state.busy} onClick={() => inbox.skip(record.id, true)}>跳过</Button>
    <Button variant="ghost" title="草稿会问对方是否还招、有没有类似岗位" disabled={inbox.state.busy} onClick={() => inbox.generate(record.id)}>仍要回复</Button>
  </div>;
  const every = (draft?.basis.asks || []).map((ask, index) => ({ ...ask, index })), asks = every.filter(ask => !ask.answered);
  // An answered question waits for its rewrite; it must not come back as an owner decision.
  const owner = deciding && draft.required.some(item => !every.some(ask => item.startsWith(ask.question)));
  return <>
    {owner ? <Decision inbox={inbox} record={record} draft={draft} /> : (!deciding || !asks.length) && <Composer key={draft?.id} inbox={inbox} record={record} draft={draft} status={status} />}
    {(ready || deciding) && !owner && asks.length > 0 && <Questions key={'asks' + draft.id} inbox={inbox} record={record} draft={draft} asks={asks} ready={ready} />}
    {(ready || deciding) && draft.basis.jobUnread && <p className="sub" role="status">岗位页没有加载出来，草稿未参考岗位描述</p>}
    {ready && !inbox.accountReady(record) && <Button variant="link" onClick={onAccount}>核对账号与意向后发送</Button>}
    {['unknown', 'stale', 'failed', 'blocked'].includes(status) && draft && <p className="field-error" role="status">{draft.receipt}</p>}
  </>;
}

/** The recruiter's side of a contacted position, without leaving the position. */
export function JobReply({ inbox, jobs, job, onOpen, onAccount }) {
  const { record } = inbox.forJob(job), { state } = inbox;
  if (!record && !jobs.openingDispatched(job.id)) return null;
  const last = record?.thread?.messages.at(-1), incoming = lastIncoming(record?.thread?.messages);
  const answered = incoming && last.direction === 'outgoing' && !['unknown', 'sending'].includes(inbox.statusOf(record));
  return <div className="job-block stack-sm">
    <div className="between row-wrap"><h4>对方回复</h4><div className="row-wrap">
      {record && <Button variant="ghost" onClick={() => onOpen(record)}>完整对话</Button>}
      <Button disabled={state.busy || jobs.application.busy || !!jobs.opening.sending} onClick={() => inbox.syncJob(job)}>{state.busy && state.runningId ? '正在读取…' : '检查回复'}</Button>
    </div></div>
    {state.error && <p className="field-error" role="alert">{state.error}</p>}
    {incoming ? <p className="reply-incoming">{incoming.text}</p> : record && <p className="sub">对方还没有回复</p>}
    {incoming && (answered ? <p className="sub">已回复{last.time && ' · ' + last.time}</p> : <ReplyBody inbox={inbox} record={record} onAccount={onAccount} />)}
  </div>;
}
