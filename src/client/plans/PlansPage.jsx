import { useEffect, useRef } from 'react';
import { Banner, Button, Checkbox, Disclosure, Empty, Field, Hint, IconButton, Input, PageHead, Panel, Select, Tag, TextArea, ToggleChips } from '../ui/index.jsx';
import { DAYS, INTERVALS, MAX_DRAFTS, PLATFORM, SCOPES, daysLabel } from './controller.js';
import { taskLabel, taskTone } from './tasks.js';

const SITUATIONS = [['normal', '正常保存与核对'], ['local-blocker', '一个目标等待本人处理'], ['prerequisite-blocked', '一个目标前提阻塞'], ['lost-ack', '写入后确认响应丢失'], ['failure', '一个目标明确保存失败']];
const time = value => new Date(value).toLocaleString();

/** Limits of the global rules. */
export function LimitFields({ value, onChange }) {
  const text = key => ({ value: value[key], onChange: event => onChange({ [key]: event.target.value }) });
  return <div className="field-grid">
    <Field label="动作范围" className="field-wide"><Select aria-label="动作范围" value={value.actionScope} onChange={actionScope => onChange({ actionScope })} options={SCOPES} /></Field>
    <Field label="单次处理上限"><Input type="number" min="1" max="100" aria-label="单次处理上限" {...text('maxBatch')} /></Field>
    <Field label="同一岗位跟进上限"><Input type="number" min="0" max="10" aria-label="同一岗位跟进上限" {...text('maxFollowUps')} /></Field>
    <Field label="排除条件" className="field-wide"><Input aria-label="排除条件" placeholder="逗号分隔" {...text('exclusions')} /></Field>
  </div>;
}

const every = minutes => minutes < 60 ? `每 ${minutes} 分钟` : `每 ${minutes / 60} 小时`;

const HOW = `电脑未休眠、工作台页面和 Ego 都开着时，按时间读取 ${PLATFORM}的消息列表，给点开过的对话写好草稿。不打开对话，不会自动发送。`;

function ScheduleFields({ plans }) {
  const { schedule } = plans.state.form, edit = plans.editSchedule;
  return <section className="stack">
    <div className="row-wrap tight"><h4>读取 {PLATFORM}的回复，写好草稿</h4><Hint label="计划如何运行">{HOW}</Hint></div>
    <fieldset><legend>日期</legend><ToggleChips label="日期" items={DAYS} value={schedule.days} onChange={days => edit({ days: days.sort() })} /></fieldset>
    <div className="plan-times">
      <fieldset><legend>时段</legend><div className="row-wrap">
        <Input type="time" required aria-label="开始时间" value={schedule.from} onChange={event => edit({ from: event.target.value })} /><span className="sub">至</span>
        <Input type="time" required aria-label="结束时间" value={schedule.to} onChange={event => edit({ to: event.target.value })} /></div></fieldset>
      <Field label="间隔"><Select aria-label="间隔" value={schedule.everyMinutes} onChange={everyMinutes => edit({ everyMinutes })} options={INTERVALS.map(minutes => [minutes, every(minutes)])} /></Field>
    </div>
  </section>;
}

/** Only what a timed run uses; the other limits always follow the global rules. */
function OverrideFields({ plans }) {
  const { form } = plans.state;
  return <div className="plan-rules">
    <div className="field-grid">
      <Field label="到点后"><Select aria-label="到点后" value={form.actionScope === 'collect' ? 'collect' : 'confirm'} onChange={actionScope => plans.editForm({ actionScope })} options={[['confirm', '读取并写好草稿'], ['collect', '只读取，不写草稿']]} /></Field>
      <Field label="每次最多写几条"><Input type="number" required min="1" max={MAX_DRAFTS} disabled={form.actionScope === 'collect'} value={form.maxBatch} onChange={event => plans.editForm({ maxBatch: event.target.value })} /></Field>
    </div>
    <Field label="回复要求（每行一条）"><TextArea disabled={form.actionScope === 'collect'} value={form.replyRules} onChange={event => plans.editForm({ replyRules: event.target.value })} /></Field>
  </div>;
}

/** When a plan reads replies and how its last run went. */
function ScheduleLine({ schedule, run, hold }) {
  const result = run && (run.reason || [run.drafted ? `写好 ${run.drafted} 条草稿` : '没有要起草的回复', run.failed > 0 && `${run.failed} 条失败`].filter(Boolean).join('，'));
  return <>
    <p className="sub">{daysLabel(schedule.days)} {schedule.from}–{schedule.to} · {every(schedule.everyMinutes)}读取回复</p>
    {schedule.enabled && hold ? <p className="field-error">暂停中：{hold}</p> : run && <p className="sub">上次 {time(run.at)} · {result}</p>}
  </>;
}

function PlanForm({ plans }) {
  const { state } = plans, { form } = state, running = !!form.record?.schedule?.enabled, disabled = !state.loaded || state.saving, name = useRef(null);
  // The suggested name is replaced by simply typing.
  useEffect(() => { if (!form.record) name.current.select(); }, []);
  return <form className="surface-pad plan-form" onSubmit={event => { event.preventDefault(); plans.savePlan(event.nativeEvent.submitter?.value !== 'later'); }}>
    <Field label="计划名称" className="plan-name"><Input ref={name} autoFocus maxLength={160} value={form.name} onChange={event => plans.editForm({ name: event.target.value })} /></Field>
    <ScheduleFields plans={plans} />
    <div className="stack-sm"><Checkbox checked={form.useOverrides} onChange={useOverrides => plans.editForm({ useOverrides })}>单独设置起草规则</Checkbox>
      {form.useOverrides && <OverrideFields plans={plans} />}</div>
    <div className="stack-sm">{state.planNotice && <p className="field-error" role="alert">{state.planNotice.text}</p>}
      <div className="row-wrap"><Button type="submit" variant="primary" disabled={disabled}>{state.saving ? '正在保存…' : running ? '保存' : '保存并开启'}</Button>
        {!running && <Button type="submit" value="later" disabled={disabled}>只保存</Button>}
        <Button variant="ghost" onClick={plans.closeForm}>取消</Button></div></div>
  </form>;
}

function Plans({ plans, runs, hold }) {
  const { state } = plans, { form } = state;
  return <Panel title={form ? form.record ? '编辑计划' : '新建计划' : '已保存的计划'}
    hint={!form && <Hint label="计划如何运行">{HOW}计划保存在当前 DSH 配置，各工作空间共用。</Hint>}>
    {form ? <PlanForm plans={plans} /> : <>
      {state.planNotice && <p className="panel-note" role="status">{state.planNotice.text}</p>}
      <ul className="item-list">{state.records.map(plan => { const rules = plans.rulesFor(plan); return <li key={plan.id} className="item-row">
        <div className="grow"><div className="row-wrap"><strong>{plan.name}</strong>{plan.schedule && <Tag tone={plan.schedule.enabled ? 'success' : 'neutral'}>{plan.schedule.enabled ? '已开启' : '未开启'}</Tag>}</div>
          {plan.schedule && <ScheduleLine schedule={plan.schedule} run={runs[plan.id]} hold={hold} />}
          <p className="sub">{[plan.platformReferences.map(item => item.platform).join('、') || '未选择平台', rules.actionScope === 'collect' ? '只读取，不写草稿' : `每次最多写 ${Math.min(MAX_DRAFTS, rules.maxBatch)} 条`, plan.overrides && '单独规则'].filter(Boolean).join(' · ')}</p></div>
        <div className="row-wrap"><Button onClick={() => plans.openForm(plan.id)}>编辑</Button>{plan.schedule && <Button variant={plan.schedule.enabled ? 'outline' : 'primary'} disabled={state.saving} onClick={() => plans.toggle(plan.id)}>{plan.schedule.enabled ? '停用' : '开启'}</Button>}</div>
      </li>; })}</ul>
      {!state.records.length && <Empty title={state.loading ? '正在载入…' : '还没有求职计划'} />}
    </>}
  </Panel>;
}

function TaskForm({ tasks, records }) {
  const { state } = tasks;
  return <div className="surface-pad stack">
    <div className="field-grid">
      <Field label="验证情形"><Select aria-label="受控验证情形" value={state.mode} onChange={mode => tasks.edit({ mode })} options={SITUATIONS} /></Field>
      <Field label="规则依据"><Select aria-label="受控任务规则依据" value={state.planId} onChange={planId => tasks.edit({ planId })} options={[['', '当前全局规则'], ...records.map(plan => [plan.id, plan.name])]} /></Field>
    </div>
    <div className="row-wrap"><Button variant="primary" onClick={() => tasks.create()}>创建任务</Button><Button variant="ghost" onClick={() => tasks.edit({ formOpen: false })}>取消</Button></div>
  </div>;
}

function Target({ tasks, task, target, index }) {
  const blocked = ['waiting-for-user', 'prerequisite-blocked', 'failure'].includes(target.status);
  return <li className="task-target">
    <div className="between row-wrap"><strong>{target.id}</strong><div className="row-wrap"><Tag tone={taskTone(target.status)}>{taskLabel(target.status)}</Tag>{blocked && <Button size="sm" disabled={!!tasks.state.running} title="只解除阻塞，不执行" onClick={() => tasks.operate('resolve', task.id, index)}>处理阻塞</Button>}</div></div>
    <Disclosure className="content-disclosure" summary={'动作证据 · ' + target.evidence.length}>
      <p className="muted">{target.account}</p>
      {target.evidence.map((item, at) => <p key={at} className="muted">{item.phase} · {time(item.at)}{item.observation && ` · ${item.observation.target} · 回执 ${item.observation.applied ? '已保存' : '未观察到保存'}`}</p>)}
      {!target.evidence.length && <p className="muted">尚未派发动作</p>}
    </Disclosure>
  </li>;
}

function Task({ tasks, task }) {
  const { running, focus } = tasks.state, active = running === task.id, closed = ['success', 'cancelled'].includes(task.status), unknown = task.targets.some(target => target.status === 'unknown');
  const status = active ? 'running' : task.status, { rules, source } = task.basis;
  return <li id={'task-' + task.id}><Disclosure className="task-record" reveal={!closed || focus === 'task-' + task.id}
    summary={<><span className="grow num">{time(task.createdAt)}</span><Tag tone={taskTone(status)}>{taskLabel(status)}</Tag></>}>
    <div className="stack">
      <p>{task.reason}</p>
      <ul className="task-targets">{task.targets.map((target, index) => <Target key={target.id} tasks={tasks} task={task} target={target} index={index} />)}</ul>
      <div className="row-wrap">
        {active ? <Button onClick={() => tasks.operate('pause', task.id)}>暂停</Button>
          : unknown ? <Button variant="primary" disabled={!!running} onClick={() => tasks.operate('reconcile', task.id)}>只核对未知结果</Button>
            : !closed && <Button variant="primary" disabled={!!running} onClick={() => tasks.operate('run', task.id)}>在线发起 / 继续</Button>}
        {!closed && <Button title="仅停止后续动作，已发动作无法撤回" onClick={() => tasks.operate('cancel', task.id)}>取消剩余动作</Button>}
        <Button variant="ghost" disabled={!!running} title="按当前规则与来源建立新尝试，旧记录保留" onClick={() => tasks.create(task.id)}>新建关联尝试</Button>
      </div>
      <p className="muted">任务 {task.id.slice(0, 8)} · 单次上限 {rules.maxBatch} · 来源 {source.id} v{source.version}{task.previousId && ' · 关联 ' + task.previousId.slice(0, 8)}</p>
    </div>
  </Disclosure></li>;
}

function Tasks({ tasks, records }) {
  const { state } = tasks;
  return <Panel title="前台任务" hint={<Hint label="任务的保存与执行">仅操作本机受控页面，不连接招聘平台。新建只保存依据，另点「在线发起 / 继续」才执行；离开前台停止新派发。</Hint>}
    aside={!state.formOpen && <Button onClick={() => tasks.edit({ formOpen: true })}>新建任务</Button>}>
    {state.error && <p className="panel-note field-error" role="alert">{state.error}</p>}
    {state.formOpen && <TaskForm tasks={tasks} records={records} />}
    <ul className="item-list">{state.records.map(task => <Task key={task.id} tasks={tasks} task={task} />)}</ul>
    {!state.records.length && !state.formOpen && <Empty title={state.loading ? '正在载入…' : '还没有任务'} />}
  </Panel>;
}

export function PlansPage({ workbench: { view, plans, tasks, inbox, planHold } }) {
  return <>
    <PageHead title="求职计划">
      <IconButton icon="refresh" label="重新载入" onClick={() => { plans.load(); tasks.load(); }} />
      {!plans.state.form && <Button variant="primary" icon="plus" onClick={() => plans.openForm()}>新建计划</Button>}
    </PageHead>
    {plans.state.error && <Banner role="alert">{plans.state.error}</Banner>}
    <div className="split"><Plans plans={plans} runs={inbox.state.planRuns} hold={planHold()?.reason} />{view.testing && <Tasks tasks={tasks} records={plans.state.records} />}</div>
  </>;
}
