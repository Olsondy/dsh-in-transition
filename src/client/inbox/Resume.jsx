import { Button, ButtonLink, Dialog, Hint, Tag } from '../ui/index.jsx';

const TAGS = { requested: ['简历等对方同意', 'neutral'], delivered: ['简历已发送', 'success'], sending: ['正在发简历', 'neutral'], unknown: ['简历结果待核对', 'warning'] };

const OPEN = ['sending', 'unknown'];

/** The one entry for sending a resume. It belongs to a single conversation and only opens the confirmation. */
export function ResumeButton({ inbox, record, variant }) {
  const { state } = inbox, status = inbox.resumeOf(record), { hold } = status, reading = state.resume?.id === record.id && state.resume.reading;
  if (OPEN.includes(status.state)) return null;
  return <div className="row-wrap">
    <Button variant={variant} disabled={!!hold || state.busy || !!reading} onClick={() => inbox.askResume(record.id)}>{reading ? '正在读取附件…' : status.state === 'none' || status.asked ? '发简历' : '再发简历'}</Button>
    {hold && <Hint label="为什么不能发简历">{hold}</Hint>}
  </div>;
}

/** @param inChat - the recruiter's request in the chat carries the button, so the heading only names the state. */
export function ResumeAction({ inbox, record, inChat }) {
  const { state, asked } = inbox.resumeOf(record), [label, tone] = asked && !OPEN.includes(state) ? ['对方索要简历', 'info'] : TAGS[state] || [];
  return <div className="row-wrap chat-resume">{label && <Tag tone={tone}>{label}</Tag>}{!inChat && <ResumeButton inbox={inbox} record={record} />}</div>;
}

/** A send without visible evidence. It blocks the next one until the owner has looked. */
export function ResumeUnknown({ inbox, record }) {
  const { state, delivery } = inbox.resumeOf(record), { busy } = inbox.state;
  if (state !== 'unknown') return null;
  return <div className="reply-notice" role="status"><p>简历「{delivery.file.name}」{delivery.receipt}</p><div className="row-wrap">
    <Button disabled={busy} onClick={() => inbox.settleResume(delivery, false)}>没有发出</Button>
    <Button disabled={busy} onClick={() => inbox.settleResume(delivery, true)}>已发出</Button>
    <Button variant="primary" disabled={busy} onClick={() => inbox.recheckResume(record.id)}>去 BOSS 核对</Button>
  </div></div>;
}

const BEFORE = { requested: '上一次请求对方还没有同意。', delivered: '这段对话里已经发过简历。' };

export function ResumeDialog({ inbox, record }) {
  const { resume, busy } = inbox.state; if (!resume || resume.id !== record.id || resume.reading) return null;
  const { files, direct, before, chosen } = resume, { descriptor, thread } = record, again = before !== 'none', close = inbox.closeResume;
  if (!files.length) return <Dialog title="BOSS 账号里没有附件简历" onClose={close} actions={<><Button onClick={close}>取消</Button><Button disabled={busy} onClick={() => inbox.askResume(record.id)}>重新读取</Button><ButtonLink href="https://www.zhipin.com/web/geek/resume">去 BOSS 上传</ButtonLink></>} />;
  return <Dialog title={`发简历给${descriptor.name}`} onClose={close} actions={<>
    <Button disabled={busy} onClick={close}>取消</Button>
    <Button variant="primary" disabled={busy || !chosen} onClick={inbox.sendResume}>{busy ? '正在发送…' : again ? '再次发送简历' : '发送简历'}</Button>
  </>}>
    <dl className="facts">
      <dt>公司</dt><dd>{descriptor.company || '未读出'}</dd>
      <dt>岗位</dt><dd>{thread?.positionTitle || '未读出'}</dd>
      {files.length === 1 && <><dt>附件</dt><dd>{files[0].name}<span className="muted"> {files[0].description}</span></dd></>}
    </dl>
    {files.length > 1 && <fieldset className="resume-files"><legend>选择附件</legend>{files.map((file, index) => <label key={index}><input type="radio" name="resume-file" checked={chosen === file} disabled={busy} onChange={() => inbox.chooseResume(file)} /><span>{file.name}<span className="muted">{file.description}</span></span></label>)}</fieldset>}
    <p className="resume-effect">{BEFORE[before]}{direct ? '对方正在索要，确认后简历立即发出，无法撤回。' : '简历可能立即发出，无法撤回。对方没有索要时，要等对方同意才会收到。'}</p>
  </Dialog>;
}
