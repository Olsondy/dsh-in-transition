import { useEffect, useRef } from 'react';
import { Button, ButtonLink, Disclosure, Icon, IconButton, Input, Select, Tag, TextArea, useDraftText } from '../ui/index.jsx';
import { JobReply } from '../inbox/Reply.jsx';
import { FitTags } from './JobList.jsx';
import { actionLabel, jobSalary, outcomeLabel, receiptTone, runTone } from './model.js';

const DIRECTION = { primary: '主攻方向', adjacent: '可衔接主攻', fallback: '备选方向', unrelated: '方向无关' };
const DRAFT_STATE = { generating: '正在准备', decision: '待本人补充', failed: '未完成', cancelled: '已停止' };
const join = values => values.filter(Boolean).join(' · ');
const time = value => new Date(value).toLocaleString();

function Metadata({ job }) {
  const meta = job.companyMeta, person = job.recruiter, contact = join([person?.name, person?.title, job.activity]);
  return <div>
    <p className="sub"><strong className="entity-company">{job.company || '公司未读出'}</strong> · {join([job.location, job.experience, job.education])}</p>
    <p className="muted">{join([meta?.industry, meta?.size, meta?.funding, ...(job.tags || [])])}</p>
    <p className="muted">{contact}{contact && ' · '}<a href={job.url} target="_blank" rel="noreferrer">BOSS 岗位页</a></p>
  </div>;
}

function DecisionNote({ jobs, job, decision }) {
  const text = useDraftText(() => jobs.fit.notes.get(job.id) ?? decision.note ?? '', value => jobs.editNote(job.id, value));
  const save = () => { if (text.value !== (decision.note ?? '')) jobs.saveNote(job.id); };
  return <label className="job-inline">备注<Input maxLength={400} aria-label="岗位决定备注" {...text} onBlur={save} onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) save(); }} /></label>;
}

function Decision({ jobs, job }) {
  const record = jobs.fitOf(job), decision = jobs.fitDecision(job), busy = jobs.isWorking();
  return <div className="job-block job-decision">
    {jobs.fit.error && <p className="field-error" role="alert">{jobs.fit.error}</p>}
    <div className="between row-wrap">
      <div className="row-wrap">
        <FitTags jobs={jobs} job={job} />
        <label className="job-inline">标记<Select aria-label="标记此岗位" disabled={busy} value={decision?.choice || ''} onChange={choice => jobs.mark(job.id, choice)} options={[['', '未标记'], ['contact', '想沟通'], ['saved', '先收藏'], ['skipped', '不考虑']]} /></label>
      </div>
      <Button variant={!decision && !record?.suggestion ? 'primary' : 'ghost'} disabled={busy || !!job.ended} onClick={() => jobs.assessOne(job.id)}>{record?.result ? '重新判断' : '判断合适度'}</Button>
    </div>
    {decision && <DecisionNote jobs={jobs} job={job} decision={decision} />}
  </div>;
}

function CompareList({ title, items }) {
  return items.length > 0 && <div><h4>{title}</h4><ul>{items.map((item, index) => <li key={index}>{item.text}{item.tag && <> <Tag>{item.tag}</Tag></>}{item.quote && <p className="sub">{item.quote}</p>}</li>)}</ul></div>;
}

function JobLinks({ jobs, title, items }) {
  return items.length > 0 && <div className="row-wrap"><strong>{title}</strong>{items.slice(0, 5).map(item => <Button key={item.id} variant="link" onClick={() => jobs.select(item.id)}>{item.title} · {jobSalary(item.salary)}</Button>)}</div>;
}

function FitReasons({ jobs, job, onImport }) {
  const record = jobs.fitOf(job), result = record?.result, all = jobs.application.jobs, resume = record?.basis?.resume;
  const siblings = all.filter(item => item.id !== job.id && item.environment === job.environment && item.accountRecordId === job.accountRecordId && item.company && item.company === job.company && !item.ended);
  const better = (record?.better || []).map(id => all.find(item => item.id === id)).filter(Boolean);
  if (!result && !record?.reason && !siblings.length && !better.length) return null;
  return <div className="job-block stack">
    {result ? <>
      <div className="row-wrap"><h4>为什么</h4><Tag>{DIRECTION[result.direction]}</Tag></div>
      <div className="job-verdict"><p>{result.summary}</p><p className="sub">{result.reason}</p></div>
      <div className="job-compare">
        <CompareList title="对得上" items={result.matches.map(item => ({ text: item.requirement, quote: item.evidence }))} />
        <CompareList title="简历未体现" items={result.gaps.map(item => ({ text: item.requirement, tag: item.level === 'plus' && '加分项' }))} />
        <CompareList title="要留意" items={[
          ...(record.degree ? [{ text: '学历要求：' + record.degree.quote }] : []),
          ...result.cautions,
          ...(['possible', 'high'].includes(record.outsourcing.level) ? [{ text: '疑似外包：' + record.outsourcing.clues.join('、') }] : []),
        ]} />
      </div>
      {resume && <p className="muted">对照：{resume.name}{resume.at && ' · ' + new Date(resume.at).toLocaleDateString()}{result.omitted ? ` · ${result.omitted} 条缺少原文依据，已略去` : ''}</p>}
      {!resume && !record.basis.facts?.length && <div className="row-wrap"><p className="field-error">没有可读的简历正文，未比较经历。</p><Button size="sm" onClick={onImport}>导入本地简历</Button></div>}
      {record.stale && <p className="field-error">岗位描述已变化，请重新判断。</p>}
    </> : record?.reason && <p className="field-error">{record.reason}</p>}
    <JobLinks jobs={jobs} title="更合适的" items={better} />
    <JobLinks jobs={jobs} title="同公司" items={siblings} />
  </div>;
}

function SentOpening({ jobs, draft }) {
  return <div className="job-block stack-sm">
    <div className="row-wrap"><h4>招呼语</h4><span className="muted num">{time(draft.updatedAt)}</span></div>
    <p className="job-description">{draft.text}</p>
    {draft.state === 'sending' ? <p className="sub" role="status">正在 Ego 中发送，请保持页面可见</p> : draft.reason && <p className={draft.state === 'unknown' ? 'field-error' : 'sub'}>{draft.reason}</p>}
    {draft.state === 'unknown' && <div className="row-wrap">
      <ButtonLink href="https://www.zhipin.com/web/geek/chat">打开 BOSS 聊天</ButtonLink>
      <Button onClick={() => jobs.resolveOpening(draft.id, true)}>已发出</Button>
      <Button onClick={() => jobs.resolveOpening(draft.id, false)}>没有发出</Button>
    </div>}
  </div>;
}

function DraftBasis({ draft, records }) {
  const { model, principles, jdDigest, facts } = draft.basis;
  return <Disclosure className="content-disclosure" summary={`生成依据与历史 · ${records.length}`}>
    <p className="muted">{draft.author === 'user' ? '本人编辑' : 'AI 草稿'} · {model.provider} / {model.model} · {principles.digest} · JD {jdDigest}</p>
    {facts.map((fact, index) => <p key={index} className="sub">{fact.label} · v{fact.version}：{fact.value}</p>)}
    {records.slice(1).map(item => <Disclosure key={item.id} className="content-disclosure" summary={time(item.createdAt)}><p className="sub">{item.text || item.questions.join('；') || item.reason}</p></Disclosure>)}
  </Disclosure>;
}

function DraftEditor({ jobs, job, draft, records }) {
  const busy = jobs.isWorking(), writing = draft.state === 'generating', confirming = jobs.opening.confirm === draft.id;
  const text = useDraftText(() => jobs.draftText(draft), value => jobs.editOpening(draft.id, value));
  return <>
    {draft.questions.length > 0 && <ul>{draft.questions.map((question, index) => <li key={index}>{question}</li>)}</ul>}
    {draft.reason && <p className="field-error">{draft.reason}</p>}
    <TextArea rows={6} maxLength={5000} aria-label="招呼语正文" {...text} />
    {confirming && <div className="job-confirm" role="group" aria-label="确认发送">
      <p>发给 <strong>{join([job.company, job.recruiter?.name])}</strong>，以上全文发出后无法撤回。</p>
      <div className="row-wrap"><Button variant="primary" disabled={busy} onClick={() => jobs.send(draft.id)}>确认发送</Button><Button onClick={() => jobs.askSend(null)}>取消</Button></div>
    </div>}
    <div className="row-wrap">
      {!confirming && <Button variant="primary" disabled={busy || writing} onClick={() => jobs.askSend(draft.id)}>发送…</Button>}
      <Button disabled={writing} title="复制这段文字并打开岗位页，由你在 BOSS 发送" onClick={() => jobs.copyAndOpen(draft.id)}>复制并前往 BOSS <Icon name="external" size={14} /></Button>
      <Button disabled={busy || writing} onClick={() => jobs.saveOpening(draft.id)}>保存编辑</Button>
      <Button variant="ghost" disabled={busy} onClick={() => jobs.generateOpenings([draft.jobId], draft.id)}>重新生成</Button>
    </div>
    <DraftBasis draft={draft} records={records} />
  </>;
}

function Opening({ jobs, job, chatted, replyBlock }) {
  const sent = jobs.openingDispatched(job.id);
  // A failed batch must be visible even when this position has no greeting to edit.
  const error = jobs.opening.error && <p className="field-error" role="alert">{jobs.opening.error}</p>, notice = error && <div className="job-block">{error}</div>;
  if (sent) return <><SentOpening jobs={jobs} draft={sent} />{notice}{replyBlock}</>;
  const records = jobs.opening.drafts.filter(item => item.jobId === job.id), draft = records[0];
  // Once both sides have a chat, a first greeting no longer applies.
  if (chatted || !draft && jobs.fitChoice(job) !== 'contact' || job.ended) return <>{notice}{replyBlock}</>;
  const greetings = jobs.plans.rules?.greetings || [];
  return <div className="job-block stack-sm">
    <div className="between row-wrap">
      <div className="row-wrap"><h4>招呼语</h4>{DRAFT_STATE[draft?.state] && <Tag tone={draft.state === 'generating' ? 'neutral' : 'warning'}>{DRAFT_STATE[draft.state]}</Tag>}</div>
      {greetings.length > 1 && draft && draft.state !== 'generating' && <Select className="job-greeting-select" aria-label="换用招呼语" placeholder="换一条" onChange={id => jobs.applyGreeting(draft.id, id)} options={greetings.map(item => [item.id, item.fit])} />}
    </div>
    {error}
    {draft ? <DraftEditor key={draft.id} jobs={jobs} job={job} draft={draft} records={records} />
      : <Button variant="primary" disabled={jobs.isWorking()} onClick={() => jobs.generateOpenings([job.id])}>准备招呼语</Button>}
  </div>;
}

function RunReceipt({ jobs, job, run }) {
  const target = run.targets.find(item => item.jobId === job.id);
  return <div id={'application-' + run.id} className="stack-sm">
    <div className="row-wrap"><Tag tone={runTone(run.state)}>{outcomeLabel(run.state)}</Tag><span className="muted num">{time(run.createdAt)}</span></div>
    <div className="receipt-grid">{Object.entries(target.receipts).map(([kind, result]) => <div key={kind} className="receipt-cell stack-sm">
      <strong>{actionLabel(kind)}</strong><div><Tag tone={receiptTone(result.status)}>{outcomeLabel(result.status)}</Tag></div><p className="muted">{result.reason}</p>
    </div>)}</div>
    <p className="sub">{run.reason}</p>
    <div className="row-wrap">
      {run.state === 'unknown' && <Button size="sm" onClick={() => jobs.operate('reconcile', { id: run.id })}>只读核对未知结果</Button>}
      {['prepared', 'paused'].includes(run.state) && <Button size="sm" onClick={() => jobs.review(run.id)}>核对后继续</Button>}
      {!['finished', 'cancelled'].includes(run.state) && <>
        <Button size="sm" onClick={() => jobs.operate('stop', { id: run.id, cancel: false })}>暂停</Button>
        <Button size="sm" onClick={() => jobs.operate('stop', { id: run.id, cancel: true })}>取消后续动作</Button>
      </>}
    </div>
  </div>;
}

export function JobDetail({ jobs, view, inbox, onImport, onConversation, onAccount }) {
  const { job } = view, s = jobs.application, title = useRef(null);
  // In the narrow layout the list, and the row that had focus, is gone.
  useEffect(() => { if (view.opened && !title.current.closest('.island').querySelector('.island-side').offsetParent) title.current.focus(); }, [job?.id, view.opened]);
  if (!job) return <section className="island-main job-detail" aria-label="岗位详情"><p className="job-empty">{view.allJobs.length ? '此分类下没有岗位' : '读取岗位后，在这里查看判断并准备招呼语'}</p></section>;
  const receipts = view.runs.filter(run => run.targets.some(target => target.jobId === job.id));
  // Keyed by position: scroll offset and opened sections belong to one job.
  return <section key={job.id} className="island-main job-detail" aria-label="岗位详情">
    <div><IconButton icon="back" className="island-back" label="返回岗位列表" onClick={() => jobs.select(null)} /></div>
    <header className="job-detail-head">
      <div className="job-line"><h3 ref={title} tabIndex={-1}>{job.title}</h3><span className="job-salary">{jobSalary(job.salary)}</span></div>
      <Metadata job={job} />
      {job.ended && <p className="field-error">{job.ended.reason}</p>}
    </header>
    <Decision jobs={jobs} job={job} />
    <Opening jobs={jobs} job={job} chatted={inbox.forJob(job).chatted} replyBlock={<JobReply inbox={inbox} jobs={jobs} job={job} onOpen={onConversation} onAccount={onAccount} />} />
    <FitReasons jobs={jobs} job={job} onImport={onImport} />
    <div className="job-block"><Disclosure className="content-disclosure" summary="岗位描述"><p className="job-description">{job.detail?.description || '详情尚未读取'}</p></Disclosure></div>
    {receipts.length > 0 && <div className="job-block stack"><h4>执行记录</h4>{receipts.map(run => <RunReceipt key={run.id} jobs={jobs} job={job} run={run} />)}</div>}
    <div className="job-block row-wrap">
      <Button size="sm" disabled={s.busy} onClick={() => jobs.operate('detail', { jobId: job.id })}>重新读取岗位</Button>
      <Button size="sm" onClick={() => jobs.operate('end', { jobId: job.id, ended: !job.ended })}>{job.ended ? '恢复此机会' : '结束此机会'}</Button>
    </div>
  </section>;
}
