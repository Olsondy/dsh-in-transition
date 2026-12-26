import { Button, Checkbox, Field, SearchInput, SegmentedFilter, Select, Tag } from '../ui/index.jsx';
import { PLATFORMS, platformInfo } from '../../platforms.js';
import { jobSalary } from './model.js';

const STAGES = [['', '全部'], ['contact', '沟通'], ['saved', '收藏'], ['unread', '未判断'], ['skipped', '跳过']];
const SUGGESTED = { contact: '建议沟通', saved: '建议收藏', skipped: '建议跳过' };
const DECIDED = { contact: '准备沟通', saved: '已收藏', skipped: '已跳过' };
const CHOICE_TONE = { contact: 'success', saved: 'info', skipped: 'neutral' };
const SENT = { sending: '正在发送', sent: '已发送', unknown: '发送待核对' };

export function FitTags({ jobs, job }) {
  const sent = jobs.openingDispatched(job.id);
  if (sent) return <Tag tone={sent.state === 'sent' ? 'success' : 'warning'}>{SENT[sent.state]}</Tag>;
  const record = jobs.fitOf(job), choice = jobs.fitChoice(job);
  return <>
    {record?.state === 'running' ? <Tag>判断中</Tag>
      : choice ? <Tag tone={CHOICE_TONE[choice]}>{(jobs.fitDecision(job) ? DECIDED : SUGGESTED)[choice]}</Tag>
        : record?.state === 'failed' ? <Tag tone="warning">判断未完成</Tag> : null}
    {['possible', 'high'].includes(record?.outsourcing?.level) && <Tag tone="warning">疑似外包</Tag>}
    {record?.degree && <Tag tone="warning">要求{record.degree.level}</Tag>}
    {record?.better?.length > 0 && <Tag tone="warning">有更合适的</Tag>}
  </>;
}

function JobRow({ jobs, view, job }) {
  const s = jobs.application, active = !jobs.opening.review && job.id === view.job?.id;
  return <li className={'job-row' + (active ? ' selected' : '')}>
    <div className="job-check"><Checkbox label={'选择 ' + job.title} checked={s.selected.includes(job.id)} disabled={!!job.ended || view.past} onChange={on => jobs.toggleTarget(job.id, on)} /></div>
    <button type="button" className="job-open" aria-current={active} title={view.sourceOf(job)?.salary?.status === 'not-applied' ? '平台未按薪资筛选此岗位' : undefined} onClick={() => jobs.select(job.id)}>
      <span className="job-line"><strong>{job.title}</strong><span className="job-salary">{jobSalary(job.salary)}</span></span>
      <span className="job-sub">{[view.platforms.length > 1 && platformInfo(job).short, job.company || '公司未读出', job.location].filter(Boolean).join(' · ')}</span>
      <span className="job-badges"><FitTags jobs={jobs} job={job} />{job.ended && <Tag>机会已结束</Tag>}</span>
    </button>
  </li>;
}

function FilterFields({ jobs, view }) {
  const { filters } = jobs.application;
  const options = key => [...new Set([...view.allJobs.map(item => item[key]), filters[key]].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'zh-CN')).map(value => [value, value]);
  return <div className="job-filter-fields">
    {view.platforms.length > 1 && <Field label="平台"><Select aria-label="平台" value={filters.platform} onChange={value => jobs.setFilter('platform', value)} options={[['', '全部平台'], ...view.platforms.map(platform => [platform, PLATFORMS[platform].name])]} /></Field>}
    {[['education', '学历'], ['experience', '经验']].map(([key, label]) => <Field key={key} label={label}><Select aria-label={label} value={filters[key]} onChange={value => jobs.setFilter(key, value)} options={[['', '全部' + label], ...options(key)]} /></Field>)}
    <Field label="范围"><Select aria-label="范围" value={jobs.application.view} onChange={jobs.setView} options={[['current', '当前意向 · ' + view.currentCount], ['history', '历史 · ' + view.historyCount]]} /></Field>
  </div>;
}

export function JobList({ jobs, view }) {
  const s = jobs.application, { filters } = s;
  const narrowed = [filters.platform, filters.education, filters.experience, view.past].filter(Boolean).length;
  const filtered = !!(filters.fit || filters.platform || filters.education || filters.experience || filters.keyword.trim());
  return <section className="island-side" aria-label="岗位列表">
    <div className="jobs-tools">
      <SegmentedFilter label="按决定查看" value={filters.fit} onChange={value => jobs.setFilter('fit', value)} items={STAGES.map(([value, label]) => ({ value, label, count: view.stageCount(value) }))} />
      <div className="job-search">
        <SearchInput maxLength={160} aria-label="本地关键词筛选" placeholder="搜索职位、公司、技能、地点" value={filters.keyword} onChange={value => jobs.setFilter('keyword', value)} />
        <Button aria-expanded={s.filterOpen} onClick={jobs.toggleFilters}>筛选{narrowed ? ' · ' + narrowed : ''}</Button>
      </div>
      {s.filterOpen && <FilterFields jobs={jobs} view={view} />}
      {(filtered || view.past) && <div className="between"><span className="sub">{view.jobs.length} / {view.allJobs.length}{view.past && ' · 历史岗位'}</span>{filtered && <Button variant="link" onClick={jobs.resetFilters}>清除筛选</Button>}</div>}
    </div>
    <ul className="job-list">
      {view.jobs.map(job => <JobRow key={job.id} jobs={jobs} view={view} job={job} />)}
      {!view.jobs.length && <li className="job-empty">{!s.loaded ? '正在载入…' : filtered ? '没有符合本地筛选的岗位' : '暂无岗位，先读取岗位'}</li>}
    </ul>
    {s.selected.length > 0 && <div className="job-bulk" role="group" aria-label="批量操作">
      <strong>已选 {s.selected.length}</strong>
      <Button size="sm" disabled={view.working || !view.targets.length} onClick={jobs.assessSelected}>判断</Button>
      <Button size="sm" disabled={view.working} onClick={() => jobs.generateOpenings([...s.selected])}>准备招呼语</Button>
      <Button size="sm" title={view.sendable.length ? `单次最多 ${view.sendLimit} 条` : '所选岗位还没有可发送的招呼语'} disabled={view.working || !view.sendable.length} onClick={jobs.askBatch}>批量发送{view.sendable.length ? ' · ' + view.sendable.length : ''}</Button>
      <Button size="sm" variant="ghost" onClick={jobs.clearTargets}>取消选择</Button>
    </div>}
  </section>;
}
