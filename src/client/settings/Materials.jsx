import { useRef } from 'react';
import { Button, Checkbox, Disclosure, Empty, Field, FilePicker, Hint, IconButton, Input, Panel, Select, TextArea } from '../ui/index.jsx';
import { factScope, sourceName } from './materials.js';

const time = value => new Date(value).toLocaleString();
const size = bytes => bytes < 1024 * 1024 ? Math.max(1, Math.round(bytes / 1024)) + ' KB' : (bytes / 1024 / 1024).toFixed(1) + ' MB';

function ResumeRow({ materials, record, onReplace }) {
  return <li className="item-row">
    <div className="grow"><div className="row-wrap tight"><strong>{record.name}</strong><Hint label="原件校验">原件已保存。SHA-256 {record.contentDigest.replace('sha256:', '')}</Hint></div><p className="sub num">v{record.version} · {size(record.bytes)} · {time(record.createdAt)}</p></div>
    <div className="row-wrap"><Button variant="ghost" disabled={materials.state.busy} onClick={() => materials.parse(record)}>重新读取正文</Button>{onReplace && <Button disabled={materials.resumes.importing} onClick={() => onReplace(record)}>导入新版本</Button>}</div>
  </li>;
}

function Resumes({ materials }) {
  const { resumes } = materials, picker = useRef(null), previous = useRef(null);
  const pick = record => { previous.current = record; picker.current.click(); };
  const all = materials.uploads().sort((left, right) => right.version - left.version), latest = all.filter((item, index) => all.findIndex(other => other.id === item.id) === index), older = all.filter(item => !latest.includes(item));
  return <Panel title="简历附件" hint={<Hint label="附件的保存与用途">PDF / DOC / DOCX，最多 10 MiB。原件保存至当前 DSH 配置，跨工作空间共享；导入不会发送到招聘平台。附件投递无需读出正文，在线同步需要。</Hint>}
    aside={<><IconButton icon="refresh" label="重新载入简历与资料" onClick={() => { materials.loadResumes(); materials.load(); }} /><Button variant={latest.length ? 'outline' : 'primary'} disabled={resumes.importing || !resumes.loaded} onClick={() => pick()}>{resumes.importing ? '正在导入…' : '导入简历'}</Button></>}>
    {resumes.error ? <p className="panel-note field-error" role="alert">{resumes.error}</p> : resumes.message && <p className="panel-note" role="status">{resumes.message}</p>}
    <ul className="item-list">{latest.map(record => <ResumeRow key={record.id} materials={materials} record={record} onReplace={pick} />)}</ul>
    {!latest.length && <Empty title={resumes.loading ? '正在载入…' : '还没有简历'} />}
    {older.length > 0 && <Disclosure className="content-disclosure panel-foot" summary={'旧版本 · ' + older.length}><ul className="item-list">{older.map(record => <ResumeRow key={record.id + record.version} materials={materials} record={record} />)}</ul></Disclosure>}
    <FilePicker ref={picker} accept=".pdf,.doc,.docx" onPick={file => materials.importFile(file, previous.current)} />
  </Panel>;
}

function FactForm({ materials }) {
  const { state } = materials, { fact } = state, conflicts = state.reusable.filter(item => item.label === fact.label), dirty = materials.isDirty();
  const text = key => ({ value: fact[key], onChange: event => materials.editFact({ [key]: event.target.value }) });
  return <div className="panel-part stack">
    <div className="row-wrap tight"><h4>确认一条个人事实</h4><Hint label="事实确认要求">内容须逐字来自已保存的正文。确认后才会用于辅助回复或面试准备。</Hint></div>
    <Field label="事实名称"><Input maxLength={120} placeholder="例如：项目经历" {...text('label')} /></Field>
    <Field label="事实内容"><TextArea rows={3} maxLength={4000} placeholder="从上方正文复制原句" {...text('value')} /></Field>
    <div className="field-grid three">
      <Field label="用途"><Select aria-label="事实用途" value={fact.purpose} onChange={purpose => materials.editFact({ purpose })} options={[['reply', '辅助回复'], ['preparation', '面试准备']]} /></Field>
      <Field label="平台"><Select aria-label="适用平台" value={fact.platform} onChange={platform => materials.editFact({ platform })} options={[['all', '全部平台'], ['boss', 'BOSS 直聘'], ['zhaopin', '智联招聘']]} /></Field>
      <Field label="对话范围"><Input maxLength={240} placeholder="* 表示全部对话" {...text('context')} /></Field>
    </div>
    {conflicts.length > 0 && <div className="stack-sm"><p className="sub">已有同名事实，勾选要替代的（旧版本保留）</p>{conflicts.map(item => <Checkbox key={item.id} checked={state.supersedes.some(ref => ref.id === item.id)} onChange={on => materials.supersede(item, on)}>{item.value} · {factScope(item.scope)}</Checkbox>)}</div>}
    <Checkbox checked={state.confirmed} disabled={dirty} onChange={materials.confirmFact}>我确认该内容真实，并同意仅按上述范围引用</Checkbox>
    <div className="row-wrap"><Button variant="primary" disabled={!materials.canConfirm()} onClick={() => materials.saveFact()}>确认这条事实</Button>{dirty && <span className="field-error">先保存正文修改</span>}</div>
  </div>;
}

function Text({ materials }) {
  const { state } = materials, { editor } = state, versions = [...state.materials].sort((left, right) => right.createdAt.localeCompare(left.createdAt)), attached = editor?.source?.kind === 'attachment';
  return <Panel title="资料正文" id="material-text" hint={<Hint label="正文与原件">文字型 PDF / DOCX 可自动读出正文；旧 DOC、扫描或加密文件请手工补充。修改会另存为新版本，原附件保留。</Hint>}
    aside={<Button onClick={materials.create}>手工补充</Button>}>
    <div className="surface-pad stack">
      {state.error ? <p className="field-error" role="alert">{state.error}</p> : state.message && <p className="sub" role="status">{state.message}</p>}
      {versions.length > 0 && <Select aria-label="选择资料版本" placeholder="选择资料版本" value={editor ? editor.id + ':' + editor.version : ''} onChange={value => materials.select(...value.split(':'))} options={versions.map(item => [item.id + ':' + item.version, `${sourceName(item.source)} · v${item.version}${item.state === 'unreadable' ? ' · 未读出正文' : ''}`])} />}
      {editor ? <>
        {!attached && <Field label="来源说明"><Input maxLength={240} placeholder="例如：本人核对的项目记录" readOnly={!!editor.version} value={editor.sourceLabel ?? editor.source?.label ?? ''} onChange={event => materials.edit({ sourceLabel: event.target.value })} /></Field>}
        <TextArea className="material-text" aria-label="资料正文" maxLength={200000} value={editor.text} onChange={event => materials.edit({ text: event.target.value })} />
        <div className="row-wrap"><Button variant={materials.isDirty() ? 'primary' : 'outline'} disabled={state.busy || !materials.isDirty()} onClick={materials.save}>{state.busy ? '处理中…' : editor.version ? '另存为新版本' : '保存资料'}</Button></div>
        {!!editor.version && <FactForm materials={materials} />}
      </> : !versions.length && <Empty title={state.loaded ? '导入简历或手工补充后，在这里核对正文' : '正在载入…'} />}
    </div>
  </Panel>;
}

function Facts({ materials, onBasis }) {
  const { state } = materials, isCurrent = fact => state.reusable.some(item => item.id === fact.id && item.version === fact.version), past = state.facts.filter(fact => !isCurrent(fact));
  const origin = fact => `${sourceName(fact.source)} v${fact.materialVersion}`;
  return <Panel title="已确认的事实" hint={<Hint label="事实的使用">辅助回复只使用这里的内容。撤回与换版不改变历史执行依据。</Hint>}>
    <ul className="item-list">{state.reusable.map(fact => <li key={fact.id} className="item-row">
      <div className="grow"><strong>{fact.label}</strong><p>{fact.value}</p><p className="sub">{factScope(fact.scope)} · <Button variant="link" onClick={() => onBasis(fact)}>{origin(fact)}</Button></p></div>
      <Button variant="ghost" disabled={state.busy} title="之后的回复不再引用，历史版本保留" onClick={() => materials.withdraw(fact)}>撤回引用</Button>
    </li>)}</ul>
    {!state.reusable.length && <Empty title="还没有已确认的事实" />}
    {past.length > 0 && <Disclosure className="content-disclosure panel-foot" summary={'历史事实 · ' + past.length}><ul className="item-list">{past.map(fact => <li key={fact.id + fact.version} className="item-row"><div className="grow"><strong>{fact.label} · v{fact.version}</strong><p className="sub">{fact.value}</p><p className="muted">{fact.status === 'withdrawn' ? '已撤回' : '已被替代'} · {factScope(fact.scope)} · {time(fact.confirmedAt)}</p></div><Button variant="ghost" onClick={() => onBasis(fact)}>查看依据</Button></li>)}</ul></Disclosure>}
  </Panel>;
}

export function Materials({ workbench: { materials } }) {
  const page = useRef(null);
  const showBasis = fact => { materials.select(fact.materialId, fact.materialVersion); page.current.querySelector('#material-text').scrollIntoView({ block: 'nearest' }); };
  return <div ref={page} className="stack-lg" id="sec-resumes"><Resumes materials={materials} /><Text materials={materials} /><Facts materials={materials} onBasis={showBasis} /></div>;
}
