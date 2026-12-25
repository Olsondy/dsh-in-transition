import { Button, Checkbox, Disclosure, Empty, Field, Hint, IconButton, Panel, Select, Tag, TextArea } from '../ui/index.jsx';
import { ENTRY_FIELDS, fieldLabel, GROUPS, sourceKind, syncLabel, syncTone, valueText } from './online.js';

const SITUATIONS = [['normal', '正常'], ['reset', '重置合成平台'], ['lost-ack', '回执丢失'], ['fail-next', '首项保存失败'], ['partial-failure', '第二项保存失败'], ['external-edit', '本人改动平台'], ['duplicate', '重复经历'], ['missing-required', '缺少必填项'], ['verification', '平台验证']];
const ENTRY_GROUPS = ['work', 'projects'];
const time = value => new Date(value).toLocaleString();
const key = reference => reference ? reference.id + ':' + reference.version : '';

function sourceText(source, { materials, resumes }) {
  if (source.kind === 'workbench') {
    const material = materials.find(item => item.id === source.reference.id && item.version === source.reference.version);
    return [`资料 v${source.reference.version}`, `原附件 v${source.attachment.version}`, material?.source.observedAt && time(material.source.observedAt)].filter(Boolean).join(' · ');
  }
  const record = resumes.find(item => item.id === source.reference.id && item.version === source.reference.version);
  return [`BOSS 附件 v${source.reference.version}`, record?.selection?.description].filter(Boolean).join(' · ');
}

function Source({ online, records }) {
  const { state } = online, { draft, busy } = state, kind = sourceKind(draft), account = online.scope().accountRecordId;
  const options = kind === 'workbench'
    ? records.materials.filter(item => item.source.kind === 'attachment').map(item => [key(item), `${item.source.name} · 资料 v${item.version} / 原附件 v${item.source.reference.version} · ${time(item.source.observedAt)}`])
    : records.resumes.filter(item => item.origin === 'platform-attachment' && item.accountId === account).map(item => [key(item), [`${item.name} · 附件 v${item.version}`, item.selection?.description].filter(Boolean).join(' · ')]);
  return <div className="stack">
    <div className="field-grid">
      <Field label="BOSS 使用"><Select aria-label="BOSS 来源" value={draft.bossOverride} onChange={bossOverride => online.editSource({ bossOverride })} options={[['default', '跟随默认'], ['workbench', '工作台附件'], ['platform', 'BOSS 已有附件']]} /></Field>
      <Field label={kind === 'workbench' ? '工作台正文版本' : 'BOSS 附件版本'}><Select aria-label="在线同步来源版本" placeholder="请选择版本" value={key(draft[kind])} onChange={value => online.setReference(value)} options={[['', '不选择'], ...options]} /></Field>
    </div>
    <Checkbox checked={draft.preferWorkbench} onChange={preferWorkbench => online.editSource({ preferWorkbench })}>默认优先使用工作台简历</Checkbox>
    <div className="row-wrap">
      <Button variant={state.source ? 'outline' : 'primary'} disabled={busy} onClick={online.readSource}>读取来源正文</Button>
      {kind === 'platform' && <Button disabled={busy} onClick={online.readCatalog}>读取 BOSS 附件列表</Button>}
      <Button variant="ghost" disabled={busy} onClick={online.inspect}>只读查看平台现状</Button>
    </div>
  </div>;
}

function Entry({ online, group, entry }) {
  return <div className="sync-entry stack-sm">
    <div className="field-grid">{ENTRY_FIELDS.map(name => { const props = { value: entry[name], maxLength: 6000, onChange: event => online.editEntry(group, entry.sourceId, name, event.target.value) }; return <Field key={name} label={fieldLabel(name)} className={name === 'description' ? 'field-wide' : ''}><TextArea rows={name === 'description' ? 3 : 1} {...props} /></Field>; })}</div>
    <Button variant="ghost" size="sm" title="仅移除本次来源映射，不删除平台经历" onClick={() => online.removeEntry(group, entry.sourceId)}>移除此映射</Button>
  </div>;
}

function Mapping({ online, records }) {
  const { source, mapping, busy } = online.state;
  return <div className="panel-part stack">
    <div className="row-wrap"><h4>{source.name}</h4><Tag tone={mapping.reviewed ? 'success' : 'warning'}>{mapping.reviewed ? '映射已核对' : '映射待核对'}</Tag><span className="sub">{sourceText(source, records)}</span></div>
    <Disclosure className="content-disclosure" summary="来源正文"><pre className="source-text">{source.text}</pre></Disclosure>
    <Disclosure className="content-disclosure" reveal={!mapping.reviewed} summary="字段映射"><div className="stack">
      {['name', 'advantage'].map(name => <Field key={name} label={fieldLabel(name)}><TextArea rows={name === 'name' ? 1 : 3} aria-label={'同步来源' + fieldLabel(name)} maxLength={6000} value={mapping.content.fields[name] || ''} onChange={event => online.editField(name, event.target.value)} /></Field>)}
      {ENTRY_GROUPS.map(group => <section key={group} className="stack-sm"><div className="between"><h4>{GROUPS[group]}</h4><Button size="sm" onClick={() => online.addEntry(group)}>添加</Button></div>{mapping.content[group].map(entry => <Entry key={entry.sourceId} online={online} group={group} entry={entry} />)}</section>)}
      <Button variant={mapping.reviewed ? 'outline' : 'primary'} disabled={busy} onClick={online.saveMapping}>核对并保存映射</Button>
    </div></Disclosure>
    <Button variant={mapping.reviewed ? 'primary' : 'outline'} disabled={busy || !mapping.reviewed} onClick={online.prepare}>读取平台并比较</Button>
  </div>;
}

function Observed({ online }) {
  const { observed: { snapshot }, deletions } = online.state;
  return <Disclosure className="content-disclosure panel-part" summary={'平台当前内容' + (snapshot.readable ? '' : ' · 部分未核实')}><div className="stack">
    <dl className="facts">{Object.entries(snapshot.fields).map(([name, value]) => [<dt key={name}>{fieldLabel(name)}</dt>, <dd key={name + 'value'}>{value}</dd>])}</dl>
    {ENTRY_GROUPS.map(group => snapshot[group].map(entry => <div key={entry.id} className="stack-sm"><h4>{GROUPS[group]}</h4><p>{valueText(entry)}</p><Checkbox checked={deletions.some(item => item.group === group && item.targetId === entry.id)} onChange={on => online.requestDeletion(group, entry.id, on)}>请求移除此平台条目</Checkbox></div>))}
  </div></Disclosure>;
}

function Decision({ online, task, op }) {
  const { busy, targets } = online.state, { kind } = op.decision, decide = choice => online.decide(task.id, op.id, choice), fresh = kind === 'new-entry', pick = kind === 'ambiguous' || fresh && op.candidates.length > 0;
  return <div className="stack-sm">
    {pick && <Select aria-label="匹配的确切平台条目" placeholder="选择平台条目" value={targets[op.id] || ''} onChange={id => online.setTarget(op.id, id)} options={op.candidates.map(item => [item.id, valueText(item)])} />}
    <div className="row-wrap tight">
      <Button size="sm" disabled={busy} onClick={() => decide('keep')}>保留平台</Button>
      {fresh && pick && <Button size="sm" disabled={busy} onClick={() => decide('overwrite')}>匹配所选条目并覆盖</Button>}
      {kind !== 'unreadable' && <Button size="sm" disabled={busy} onClick={() => decide(kind === 'delete' ? 'delete' : fresh ? 'add' : 'overwrite')}>{kind === 'delete' ? '确认移除此条' : fresh ? '新增此条' : '按所选来源覆盖'}</Button>}
    </div>
  </div>;
}

function Operation({ online, task, op }) {
  const open = op.decision && !op.decision.resolved, uncertain = ['unknown', 'sending'].includes(op.status);
  const name = [op.group !== 'fields' && GROUPS[op.group], op.key ? fieldLabel(op.key) : op.value?.title || op.before?.title || '区域'].filter(Boolean).join(' · ');
  return <tr>
    <th scope="row">{name}{op.action === 'delete' && <Tag tone="danger">请求删除</Tag>}</th>
    <td>{op.decision?.kind === 'ambiguous' && !op.targetId ? op.candidates.length + ' 条候选，待选择' : valueText(op.before)}</td>
    <td>{op.action === 'delete' ? '移除此条目' : valueText(op.value)}</td>
    <td><div className="stack-sm">
      <div><Tag tone={open ? 'warning' : syncTone(op.status)} title={op.receipt}>{open ? { required: '待补齐', unreadable: '未核实' }[op.decision.kind] || '待决定' : syncLabel(op.status)}</Tag></div>
      {op.receipt && ['unknown', 'blocked'].includes(op.status) && <p className="field-error">{op.receipt}</p>}
      {op.readbackBefore && uncertain && <Button size="sm" title="仅标记待继续，不立即保存" disabled={online.state.busy} onClick={() => online.confirmAbsent(task.id, op.id)}>本人确认未保存</Button>}
      {open && op.decision.kind !== 'required' && <Decision online={online} task={task} op={op} />}
    </div></td>
  </tr>;
}

function Comparison({ online, records }) {
  const { state } = online, task = online.task(); if (!task) return null;
  const history = state.tasks.filter(item => item.environment === state.environment), closed = ['finished', 'cancelled'].includes(task.state);
  const unknown = task.operations.some(op => ['unknown', 'sending'].includes(op.status)), unresolved = task.operations.some(op => op.decision && !op.decision.resolved), live = task.environment === 'live';
  return <Panel title="本次比较" id={'online-' + task.id}
    aside={<>{history.length > 1 && <Select className="note-picker" aria-label="在线同步记录" value={task.id} onChange={online.selectTask} options={history.map(item => [item.id, `${time(item.createdAt)} · ${syncLabel(item.state)}`])} />}<Tag tone={syncTone(task.state)}>{syncLabel(task.state)}</Tag>{state.running === task.id && <Button onClick={() => online.stop(task.id, false)}>停止后续保存</Button>}</>}>
    <p className="panel-note sub">{task.basis.source.name} · {sourceText(task.basis.source, records)} · 映射 v{task.basis.mapping.revision}</p>
    <div className="table-wrap" role="region" aria-label="在线简历差异，可横向滚动" tabIndex={0}><table>
      <thead><tr><th scope="col">条目</th><th scope="col">当前平台</th><th scope="col">所选来源</th><th scope="col">决定与回执</th></tr></thead>
      <tbody>{task.operations.map(op => <Operation key={op.id} online={online} task={task} op={op} />)}</tbody>
    </table></div>
    <div className="surface-pad stack">
      {!closed && !unknown && !unresolved && (live ? <p className="field-error">BOSS 保存入口尚未核实，目前只能比较，不能保存。</p>
        : <Checkbox checked={state.confirmed} onChange={online.confirm}>确认以上条目将保存到在线简历{task.operations.some(op => op.action === 'delete') && '，已确认删除的条目将被移除，工作台无法撤回'}</Checkbox>)}
      <div className="row-wrap">
        {unknown ? <Button variant="primary" disabled={state.busy} onClick={() => online.reconcile(task.id)}>只读核对未知结果</Button>
          : !closed && !unresolved && !live && <Button variant="primary" disabled={state.busy || !state.confirmed} onClick={() => online.run(task.id)}>确认同步本次范围</Button>}
        <Button disabled={state.busy || unknown} title="建立新尝试，旧记录保留" onClick={() => online.recompare(task.id)}>重新比较</Button>
        {!closed && <Button variant="ghost" onClick={() => online.stop(task.id, true)}>取消后续保存</Button>}
      </div>
    </div>
  </Panel>;
}

export function OnlineSync({ workbench: { online, materials } }) {
  const { state } = online, controlled = state.environment === 'controlled', records = { materials: materials.state.materials, resumes: materials.resumes.records };
  return <div className="stack-lg" id="sec-sync">
    <Panel title="同步来源" hint={<Hint label="在线同步边界">仅更新本次确认的在线字段与条目；不替换附件、不改意向、不向招聘方发送。来源与映射变更仅用于新尝试。</Hint>}
      aside={<><Tag tone="warning">{controlled ? '合成环境' : 'BOSS 只读比较'}</Tag><IconButton icon="refresh" label="重新载入在线同步记录" onClick={() => online.reload()} /></>}>
      <div className="surface-pad stack">
        {state.error && <p className="field-error" role="alert">{state.error}</p>}
        {state.draft ? <Source online={online} records={records} /> : <Empty title="正在载入…" />}
        {state.source && state.mapping && <Mapping online={online} records={records} />}
        {state.observed && <Observed online={online} />}
      </div>
    </Panel>
    <Comparison online={online} records={records} />
    <div className="page-extra"><Disclosure summary="测试环境" reveal={controlled}><div className="surface surface-pad row-end">
      <Field label="数据环境"><Select aria-label="在线同步验收环境" disabled={state.busy} value={state.environment} onChange={online.setEnvironment} options={[['live', 'BOSS 实号只读'], ['controlled', '受控合成']]} /></Field>
      {controlled && <><Field label="受控情形"><Select aria-label="在线同步受控情形" value={state.mode} onChange={online.setMode} options={SITUATIONS} /></Field><Button disabled={state.busy} onClick={online.applyMode}>应用</Button></>}
    </div></Disclosure></div>
  </div>;
}
