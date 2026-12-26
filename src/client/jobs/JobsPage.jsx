import { Fragment, useRef } from 'react';
import { Banner, Button, Field, FilePicker, IconButton, PageHead, Select, Tag } from '../ui/index.jsx';
import { PLATFORMS, inPhrase } from '../../platforms.js';
import { JobDetail } from './JobDetail.jsx';
import { JobList } from './JobList.jsx';
import { SendReview } from './SendReview.jsx';

const FAULTS = [['none', '正常'], ['account-change', '账号变化']];

function Progress({ jobs }) {
  const { fit, opening, application } = jobs;
  if (fit.running) return <><span className="sub" role="status">正在逐个判断岗位</span><Button onClick={jobs.cancelAssess}>停止判断</Button></>;
  if (opening.running) return <><span className="sub" role="status">正在准备招呼语</span><Button onClick={jobs.cancelOpenings}>停止</Button></>;
  if (opening.batch) return <><span className="sub" role="status">{opening.batch.stopping ? '发完当前这条后停止' : `正在发送 ${opening.batch.done + 1} / ${opening.batch.total}，请保持 Ego 页面可见`}</span><Button disabled={opening.batch.stopping} onClick={jobs.stopBatch}>停止发送</Button></>;
  if (opening.sending) return <span className="sub" role="status">正在 Ego 中发送，请保持页面可见</span>;
  return application.busy && <span className="sub" role="status">正在处理，请保持 Ego 页面可见</span>;
}

function Head({ jobs, view, onSettings }) {
  const s = jobs.application, { scopes, targetsToRead, unread } = view, controlled = s.environment === 'controlled', several = scopes.length > 1;
  const named = (platform, text) => several ? PLATFORMS[platform].short + ' ' + text : text;
  return <PageHead title="岗位与投递" meta={<>
    {(several ? scopes : [scopes[0] || {}]).map(({ platform, account, intent }) => <Fragment key={platform || 'none'}>
      <Button variant="link" title="在平台与规则中更改" onClick={onSettings}>{platform ? named(platform, intent ? [intent.role, intent.city, intent.salary].filter(Boolean).join(' · ') : '选择求职意向') : '选择求职意向'}</Button>
      {!controlled && !account?.identityConfirmedAt && <Tag tone="warning">{platform ? named(platform, '身份待本人核对') : '身份待本人核对'}</Tag>}
    </Fragment>)}
  </>}>
    <Progress jobs={jobs} />
    <IconButton icon="refresh" label="刷新记录" onClick={jobs.refresh} />
    <Button variant={unread.length ? 'outline' : 'primary'} disabled={view.working} onClick={() => jobs.operate('collect')}>{targetsToRead.length === 1 ? inPhrase('读取', targetsToRead[0].platform, '岗位') : '读取岗位'}</Button>
    {unread.length > 0 && <Button variant="primary" disabled={view.working} onClick={jobs.assessUnread}>判断未看岗位 · {unread.length}</Button>}
  </PageHead>;
}

export function JobsPage({ workbench }) {
  const { jobs, inbox, goTab, openConversation, materials } = workbench, view = jobs.sync(), { outcome, review } = jobs.opening, file = useRef(null);
  const pickFile = () => file.current.click(), openAccounts = () => goTab('settings', 'accounts');
  return <>
    <Head jobs={jobs} view={view} onSettings={openAccounts} />
    {jobs.application.error && <Banner role="alert">{jobs.application.error}</Banner>}
    {jobs.fit.message && <Banner>{jobs.fit.message}</Banner>}
    {outcome && <Banner tone={outcome.jobId ? 'warn' : 'ok'} onClose={jobs.closeOutcome} action={outcome.jobId && <Button size="sm" onClick={() => jobs.select(outcome.jobId)}>查看岗位</Button>}>{outcome.text}</Banner>}
    <div className="surface island jobs" data-view={view.opened ? 'pane' : 'list'}>
      <JobList jobs={jobs} view={view} />
      {review ? <SendReview jobs={jobs} view={view} />
        : <JobDetail jobs={jobs} view={view} inbox={inbox} onImport={pickFile} onConversation={openConversation} onAccount={openAccounts} />}
    </div>
    {jobs.application.environment === 'controlled' && <div className="page-extra"><Field label="受控故障"><Select aria-label="受控故障" value={jobs.application.mode} onChange={jobs.setMode} options={FAULTS} /></Field></div>}
    <FilePicker ref={file} accept=".pdf,.doc,.docx" onPick={file => materials.importFile(file)} />
  </>;
}
