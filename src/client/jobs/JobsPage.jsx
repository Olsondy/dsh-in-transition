import { useRef } from 'react';
import { Banner, Button, Checkbox, Disclosure, Field, Select, Tag } from '../ui/index.jsx';
import { JobDetail } from './JobDetail.jsx';
import { JobList } from './JobList.jsx';
import { actionLabel } from './model.js';

const FAULTS = [['none', '正常'], ['lost-ack', '回执丢失'], ['lost-ack-no-save', '未保存且回执丢失'], ['failure', '动作失败'], ['account-change', '账号变化']];
const resumeLabel = item => `${item.origin === 'workbench-upload' ? '工作台' : 'BOSS 账号'} · ${item.name} · v${item.version}`;

function Progress({ jobs }) {
  const { fit, opening, application } = jobs;
  if (fit.running) return <><span className="sub" role="status">正在逐个判断岗位</span><Button onClick={jobs.cancelAssess}>停止判断</Button></>;
  if (opening.running) return <><span className="sub" role="status">正在准备招呼语</span><Button onClick={jobs.cancelOpenings}>停止</Button></>;
  if (opening.sending) return <span className="sub" role="status">正在 Ego 中发送，请保持页面可见</span>;
  return application.busy && <span className="sub" role="status">正在处理，请保持 Ego 页面可见</span>;
}

function Head({ jobs, view, onSettings }) {
  const s = jobs.application, { intent, account, unread } = view, controlled = s.environment === 'controlled';
  return <div className="jobs-head">
    <div className="jobs-title">
      <h2>岗位与投递</h2>
      <Button variant="link" title="在平台与规则中更改" onClick={onSettings}>{intent ? [intent.role, intent.city, intent.salary].filter(Boolean).join(' · ') : '选择求职意向'}</Button>
      {controlled ? <Tag tone="warning">合成环境</Tag> : !account?.identityConfirmedAt && <Tag tone="warning">身份待本人核对</Tag>}
    </div>
    <div className="row-wrap">
      <Progress jobs={jobs} />
      <Button variant="ghost" onClick={jobs.refresh}>刷新记录</Button>
      <Button variant={unread.length ? 'outline' : 'primary'} disabled={s.busy} onClick={() => jobs.operate('collect')}>读取 BOSS 岗位</Button>
      {unread.length > 0 && <Button variant="primary" disabled={view.working} onClick={jobs.assessUnread}>判断未看岗位 · {unread.length}</Button>}
    </div>
  </div>;
}

function Confirmation({ jobs, view }) {
  const s = jobs.application, { proposal } = view, { attachment, actions } = proposal.basis;
  const source = jobs.resumes.records.find(item => item.id === attachment?.id && item.version === attachment?.version);
  return <div className="stack-sm" id="application-confirm">
    <h3>确认本次具体岗位与动作</h3>
    <p>{proposal.environment === 'controlled' ? '受控合成环境' : '真实 BOSS 招聘方'} · {proposal.targets.length} 个岗位</p>
    <ul>{proposal.targets.map(target => { const item = s.jobs.find(value => value.id === target.jobId); return <li key={target.jobId}>{item?.company} · {item?.title} · {item?.salary}</li>; })}</ul>
    <p>允许动作：{actions.map(actionLabel).join('、') || '仅收集，不发送'}</p>
    <p>附件：{source ? resumeLabel(source) : attachment ? '所选附件版本未载入' : '未请求附件'}</p>
    <Checkbox checked={s.approved} onChange={jobs.approve}>我已核对以上具体目标、动作与来源，同意本次在线执行</Checkbox>
    <div className="row-wrap"><Button variant="primary" disabled={!s.approved || s.busy || !['prepared', 'paused'].includes(proposal.state)} onClick={() => jobs.run(proposal.id)}>确认并执行本次范围</Button></div>
    <p className="field-error">确认后将向以上岗位执行所选动作；已发送内容无法撤回。</p>
  </div>;
}

function BatchApply({ jobs, view, onImport }) {
  const s = jobs.application, { resumes } = jobs;
  return <Disclosure summary="附件与批量投递" reveal={!!view.proposal}><div className="surface surface-pad stack">
    <div className="stack-sm">
      <h3>本次投递 · {s.selected.length} 个岗位</h3>
      <div className="row-wrap">{['contact', 'online', 'attachment'].map(kind => <Checkbox key={kind} checked={s.actions.includes(kind)} onChange={on => jobs.toggleAction(kind, on)}>{actionLabel(kind)}</Checkbox>)}</div>
      <Field label="附件版本" className="field-compact"><Select aria-label="附件版本" value={s.attachment} onChange={jobs.setAttachment} options={[['', '请选择，不自动替换'], ...view.sources.map(item => [item.id + ':' + item.version, resumeLabel(item) + (item.selection ? ' · ' + item.selection.description : '')])]} /></Field>
      <div className="row-wrap">
        <Button disabled={resumes.importing || !resumes.loaded} onClick={onImport}>{resumes.importing ? '正在导入…' : '导入本地简历'}</Button>
        <Button disabled={s.busy} onClick={() => jobs.operate('attachments')}>读取 BOSS 附件</Button>
        <Button disabled={s.busy || !s.selected.length || !s.actions.length} onClick={jobs.prepare}>核对本次投递范围</Button>
      </div>
      {resumes.error ? <p className="field-error" role="alert">{resumes.error}</p> : resumes.message && <p className="sub" role="status">{resumes.message}</p>}
      {s.environment === 'live' && <p className="field-error">真实 BOSS 暂不支持批量投递，请在岗位右侧逐条发送招呼语。</p>}
    </div>
    {view.proposal && <Confirmation jobs={jobs} view={view} />}
  </div></Disclosure>;
}

function TestEnvironment({ jobs }) {
  const s = jobs.application;
  return <Disclosure summary="测试环境" reveal={s.environment === 'controlled'}><div className="surface surface-pad row-wrap">
    <Field label="数据环境"><Select aria-label="数据环境" value={s.environment} onChange={jobs.setEnvironment} options={[['live', '真实 BOSS'], ['controlled', '受控合成页面']]} /></Field>
    <Field label="受控故障"><Select aria-label="受控故障" value={s.mode} onChange={jobs.setMode} options={FAULTS} /></Field>
  </div></Disclosure>;
}

/**
 * @param props.view - the snapshot from `jobs.sync()` for this render.
 * @param props.replyFor - conversation block of one position, still owned by the inbox page.
 */
export function JobsPage({ jobs, view, replyFor, onSettings, onImportFile }) {
  const file = useRef(null), pickFile = () => file.current.click();
  return <>
    <Head jobs={jobs} view={view} onSettings={onSettings} />
    {jobs.application.error && <Banner role="alert">{jobs.application.error}</Banner>}
    {jobs.fit.message && <Banner>{jobs.fit.message}</Banner>}
    <div className="jobs-split">
      <JobList jobs={jobs} view={view} />
      <JobDetail jobs={jobs} view={view} replyFor={replyFor} onImport={pickFile} />
    </div>
    <div className="jobs-extra"><BatchApply jobs={jobs} view={view} onImport={pickFile} /><TestEnvironment jobs={jobs} /></div>
    <input ref={file} type="file" accept=".pdf,.doc,.docx" hidden onChange={event => { const [picked] = event.target.files; event.target.value = ''; if (picked) onImportFile(picked); }} />
  </>;
}
