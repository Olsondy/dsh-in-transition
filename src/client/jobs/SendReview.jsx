import { useEffect, useRef } from 'react';
import { Button, IconButton, TextArea, useDraftText } from '../ui/index.jsx';

function Row({ jobs, job, draft }) {
  const text = useDraftText(() => jobs.draftText(draft), value => jobs.editOpening(draft.id, value));
  return <li className="job-block stack-sm">
    <div className="between">
      <div><strong>{job.title}</strong><p className="sub">{[job.company || '公司未读出', job.recruiter?.name].filter(Boolean).join(' · ')}</p></div>
      <IconButton icon="close" size="sm" label={'这次不发给 ' + (job.company || job.title)} onClick={() => jobs.toggleTarget(job.id, false)} />
    </div>
    <TextArea rows={4} maxLength={500} aria-label={'发给 ' + (job.company || job.title) + ' 的招呼语'} {...text} />
  </li>;
}

/** Every recipient and full text on one page, with a single confirmation for all of them. */
export function SendReview({ jobs, view }) {
  const rows = view.sendable, title = useRef(null);
  useEffect(() => title.current.focus(), []);
  return <section className="island-main job-detail" aria-label="核对招呼语">
    <div><IconButton icon="back" className="island-back" label="返回岗位列表" onClick={jobs.closeBatch} /></div>
    <header className="job-detail-head"><h3 ref={title} tabIndex={-1}>核对 {rows.length} 条招呼语</h3></header>
    <ul className="job-send-list">{rows.map(({ job, draft }) => <Row key={draft.id} jobs={jobs} job={job} draft={draft} />)}</ul>
    <div className="job-send">
      {jobs.opening.error && <p className="field-error" role="alert">{jobs.opening.error}</p>}
      <div className="job-confirm" role="group" aria-label="确认批量发送">
        <p>以上全文将依次发给这 {rows.length} 个岗位的招聘方，发出后无法撤回。</p>
        <div className="row-wrap"><Button variant="primary" disabled={view.working} onClick={jobs.sendBatch}>确认发送 {rows.length} 条</Button><Button onClick={jobs.closeBatch}>取消</Button></div>
      </div>
    </div>
  </section>;
}
