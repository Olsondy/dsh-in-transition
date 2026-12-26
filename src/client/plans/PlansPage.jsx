import { Banner, Button, Checkbox, Disclosure, Empty, Field, Hint, IconButton, Input, PageHead, Panel, Select, Tag, TextArea } from '../ui/index.jsx';
import { DAYS, INTERVALS, SCOPES, daysLabel, scopeLabel } from './controller.js';
import { taskLabel, taskTone } from './tasks.js';

const PLATFORMS = ['BOSS 直聘', '智联招聘'];
const SITUATIONS = [['normal', '正常保存与核对'], ['local-blocker', '一个目标等待本人处理'], ['prerequisite-blocked', '一个目标前提阻塞'], ['lost-ack', '写入后确认响应丢失'], ['failure', '一个目标明确保存失败']];
const time = value => new Date(value).toLocaleString();
const toggle = (list, item, on, same) => [...list.filter(value => !same(value, item)), ...(on ? [item] : [])];
const sameVersion = (left, right) => left.id === right.id && String(left.version) === String(right.version);

/** Limits shared by the global rules and by a plan that overrides them. */
export function LimitFields({ value, onChange, prefix = '' }) {
  const text = key => ({ value: value[key], onChange: event => onChange({ [key]: event.target.value }) });
  return <div className="field-grid">
    <Field label="动作范围" className="field-wide"><Select aria-label={prefix + '动作范围'} value={value.actionScope} onChange={actionScope => onChange({ actionScope })} options={SCOPES} /></Field>
    <Field label="单次处理上限"><Input type="number" min="1" max="100" aria-label={prefix + '单次处理上限'} {...text('maxBatch')} /></Field>
    <Field label="同一岗位跟进上限"><Input type="number" min="0" max="10" aria-label={prefix + '同一岗位跟进上限'} {...text('maxFollowUps')} /></Field>
    <Field label="排除条件" className="field-wide"><Input aria-label={prefix + '排除条件'} placeholder="逗号分隔" {...text('exclusions')} /></Field>
  </div>;
}

const every = minutes => minutes < 60 ? `每 ${minutes} 分钟` : `每 ${minutes / 60} 小时`;

function ScheduleFields({ plans }) {
  const { schedule } = plans.state.form, edit = plans.editSchedule;
  return <>
    <fieldset><legend>读取日期</legend><div className="row-wrap">{DAYS.map(([day, label]) => <Checkbox key={day} checked={schedule.days.includes(day)} onChange={on => edit({ days: toggle(schedule.days, day, on, Object.is).sort() })}>{label}</Checkbox>)}</div></fieldset>
    <div className="field-grid three">
      <Field label="开始时间"><Input type="time" required value={schedule.from} onChange={event => edit({ from: event.target.value })} /></Field>
      <Field label="结束时间"><Input type="time" required value={schedule.to} onChange={event => edit({ to: event.target.value })} /></Field>
      <Field label="读取间隔"><Select aria-label="读取间隔" value={schedule.everyMinutes} onChange={everyMinutes => edit({ everyMinutes })} options={INTERVALS.map(minutes => [minutes, every(minutes)])} /></Field>
    </div>
  </>;
}

/** When a plan reads replies and how its last run went. */
function ScheduleLine({ schedule, run, hold }) {
  const result = run && (run.reason || [run.drafted ? `写好 ${run.drafted} 条草稿` : '没有要起草的回复', run.failed > 0 && `${run.failed} 条失败`].filter(Boolean).join('，'));
  return <>
    <p className="sub">{daysLabel(schedule.days)} {schedule.from}–{schedule.to} · {every(schedule.everyMinutes)}读取回复</p>
    {schedule.enabled && hold ? <p className="field-error">暂停中：{hold}</p> : run && <p className="sub">上次 {time(run.at)} · {result}</p>}
  </>;
}

function PlanForm({ plans, uploads }) {
  const { state } = plans, { form } = state;
  return <form className="surface-pad stack" onSubmit={event => { event.preventDefault(); plans.savePlan(); }}>
    <Field label="计划名称"><Input autoFocus maxLength={160} value={form.name} onChange={event => plans.editForm({ name: event.target.value })} /></Field>
    <fieldset><legend>目标平台</legend><div className="row-wrap">{PLATFORMS.map(name => <Checkbox key={name} checked={form.platforms.includes(name)} onChange={on => plans.editForm({ platforms: toggle(form.platforms, name, on, Object.is) })}>{name}</Checkbox>)}</div></fieldset>
    {uploads.length > 0 && <fieldset><legend>使用的简历版本</legend><div className="stack-sm">{uploads.map(({ id, version, name }) => <Checkbox key={id + version} checked={form.materialReferences.some(item => sameVersion(item, { id, version }))} onChange={on => plans.editForm({ materialReferences: toggle(form.materialReferences, { id, version: String(version) }, on, sameVersion) })}>{name} · v{version}</Checkbox>)}</div></fieldset>}
    <Checkbox checked={form.useSchedule} onChange={useSchedule => plans.editForm({ useSchedule })}>定时读取回复并写好草稿</Checkbox>
    {form.useSchedule && <ScheduleFields plans={plans} />}
    <Checkbox checked={form.useOverrides} onChange={useOverrides => plans.editForm({ useOverrides })}>为此计划单独设置规则</Checkbox>
    {form.useOverrides && <><LimitFields prefix="本计划" value={form} onChange={plans.editForm} /><Field label="回复规则（每行一条）"><TextArea aria-label="本计划回复规则" value={form.replyRules} onChange={event => plans.editForm({ replyRules: event.target.value })} /></Field></>}
    {state.planNotice && <p className="field-error" role="alert">{state.planNotice.text}</p>}
    <div className="row-wrap"><Button type="submit" variant="primary" disabled={!state.loaded || state.saving}>{state.saving ? '正在保存…' : '保存计划'}</Button><Button variant="ghost" onClick={plans.closeForm}>取消</Button></div>
  </form>;
}

function Plans({ plans, uploads, runs, hold }) {
  const { state } = plans, { form } = state;
  return <Panel title={form ? form.record ? '编辑计划' : '新建计划' : '已保存的计划'}
    hint={<Hint label="计划的保存与执行">计划保存至当前 DSH 配置，跨工作空间共享。平台意向从平台读取，不在此填写。开启后，电脑未休眠、工作台页面和 Ego 都开着时，按时间读取 BOSS 消息列表并写好草稿；不打开对话，不会自动发送。</Hint>}>
    {form ? <PlanForm plans={plans} uploads={uploads} /> : <>
      {state.planNotice && <p className="panel-note" role="status">{state.planNotice.text}</p>}
      <ul className="item-list">{state.records.map(plan => { const rules = plans.rulesFor(plan); return <li key={plan.id} className="item-row">
        <div className="grow"><div className="row-wrap"><strong>{plan.name}</strong>{plan.schedule && <Tag tone={plan.schedule.enabled ? 'success' : 'neutral'}>{plan.schedule.enabled ? '已开启' : '未开启'}</Tag>}</div>
          {plan.schedule && <ScheduleLine schedule={plan.schedule} run={runs[plan.id]} hold={hold} />}
          <p className="sub">{plan.platformReferences.map(item => item.platform).join('、') || '未选择平台'} · {scopeLabel(rules.actionScope)}</p>
          <p className="sub">单次 {rules.maxBatch} 个 · 同岗跟进 {rules.maxFollowUps} 次{plan.overrides && ' · 单独规则'}</p></div>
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

export function PlansPage({ workbench: { view, plans, tasks, materials, inbox, planHold } }) {
  return <>
    <PageHead title="求职计划">
      <IconButton icon="refresh" label="重新载入" onClick={() => { plans.load(); tasks.load(); }} />
      <Button variant={plans.state.form ? 'outline' : 'primary'} icon="plus" onClick={() => plans.openForm()}>新建计划</Button>
    </PageHead>
    {plans.state.error && <Banner role="alert">{plans.state.error}</Banner>}
    <div className="split"><Plans plans={plans} uploads={materials.uploads()} runs={inbox.state.planRuns} hold={planHold()?.reason} />{view.testing && <Tasks tasks={tasks} records={plans.state.records} />}</div>
  </>;
}
