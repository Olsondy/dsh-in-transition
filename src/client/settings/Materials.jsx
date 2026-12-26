import { useRef } from 'react';
import { Button, Disclosure, Empty, FilePicker, Hint, IconButton, Panel, Select, TextArea } from '../ui/index.jsx';
import { sourceName } from './materials.js';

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
    {!latest.length && <Empty title={resumes.loading ? '正在载入…' : '还没有简历'}>{!resumes.loading && <p className="sub">AI 回复招聘方、判断岗位合适度时，参考的是你的 BOSS 在线简历</p>}</Empty>}
    {older.length > 0 && <Disclosure className="content-disclosure panel-foot" summary={'旧版本 · ' + older.length}><ul className="item-list">{older.map(record => <ResumeRow key={record.id + record.version} materials={materials} record={record} />)}</ul></Disclosure>}
    <FilePicker ref={picker} accept=".pdf,.doc,.docx" onPick={file => materials.importFile(file, previous.current)} />
  </Panel>;
}

function Text({ materials }) {
  const { state } = materials, { editor } = state, versions = [...state.materials].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  return <Panel title="资料正文" id="material-text" hint={<Hint label="正文与原件">文字型 PDF / DOCX 可自动读出正文；旧 DOC、扫描或加密文件可在这里手工补上。修改会另存为新版本，原附件保留。</Hint>}>
    <div className="surface-pad stack">
      {state.error ? <p className="field-error" role="alert">{state.error}</p> : state.message && <p className="sub" role="status">{state.message}</p>}
      <Select aria-label="选择资料版本" placeholder="选择资料版本" value={editor ? editor.id + ':' + editor.version : ''} onChange={value => materials.select(...value.split(':'))} options={versions.map(item => [item.id + ':' + item.version, `${sourceName(item.source)} · v${item.version}${item.state === 'unreadable' ? ' · 未读出正文' : ''}`])} />
      {editor && <>
        <TextArea className="material-text" aria-label="资料正文" maxLength={200000} value={editor.text} onChange={event => materials.edit({ text: event.target.value })} />
        <div className="row-wrap"><Button variant={materials.isDirty() ? 'primary' : 'outline'} disabled={state.busy || !materials.isDirty()} onClick={materials.save}>{state.busy ? '处理中…' : '另存为新版本'}</Button></div>
      </>}
    </div>
  </Panel>;
}

function AboutForm({ materials }) {
  const { about, aboutBusy, aboutError } = materials.state;
  return <div className="stack-sm grow">
    <TextArea autoFocus rows={2} maxLength={1000} aria-label="关于我的一条情况" placeholder="例如：做过无障碍适配，包括键盘导航和读屏" value={about.value} onChange={event => materials.writeAbout(event.target.value)} />
    {aboutError && <p className="field-error" role="alert">{aboutError}</p>}
    <div className="row-wrap"><Button variant="primary" disabled={aboutBusy || !about.value.trim()} onClick={materials.saveAbout}>{aboutBusy ? '正在保存…' : '保存'}</Button><Button disabled={aboutBusy} onClick={materials.closeAbout}>取消</Button></div>
  </div>;
}

function AboutRow({ materials, fact }) {
  const { about, removing, aboutBusy, aboutError } = materials.state;
  if (about?.id === fact.id) return <li className="item-row"><AboutForm materials={materials} /></li>;
  const asked = removing === fact.id, limited = fact.scope.context !== '*';
  return <li className="item-row">
    <div className="grow"><p>{fact.value}</p>
      {(fact.label !== '关于我' || limited) && <p className="sub">{[fact.label !== '关于我' && fact.label, limited && (fact.scope.context.startsWith('job:') ? '仅用于一个岗位' : '仅用于一个对话')].filter(Boolean).join(' · ')}</p>}
      {asked && <p className="field-error" role="alert">{aboutError || '移除后 AI 不再参考，无法恢复'}</p>}
    </div>
    <div className="row-wrap">{asked
      ? <><Button variant="primary" disabled={aboutBusy} onClick={() => materials.remove(fact)}>确认移除</Button><Button disabled={aboutBusy} onClick={materials.closeAbout}>取消</Button></>
      : <><Button variant="ghost" onClick={() => materials.editAbout(fact)}>修改</Button><Button variant="ghost" onClick={() => materials.askRemove(fact)}>移除</Button></>}</div>
  </li>;
}

function About({ materials }) {
  const { state } = materials, { reusable, about } = state, adding = about?.version === 0;
  return <Panel title="关于我" hint={<Hint label="这些内容用在哪里">回复招聘方、准备招呼语、判断岗位合适度和面试复盘时，AI 都会参考。薪资、到岗时间和联系方式每次由你决定，不用写在这里。</Hint>}
    aside={<Button variant={reusable.length ? 'outline' : 'primary'} disabled={!state.loaded || adding} onClick={() => materials.editAbout()}>添加</Button>}>
    <ul className="item-list">
      {adding && <li className="item-row"><AboutForm materials={materials} /></li>}
      {reusable.map(fact => <AboutRow key={fact.id} materials={materials} fact={fact} />)}
    </ul>
    {!reusable.length && !adding && <Empty title={state.loaded ? '写下简历里没有、但招聘方可能会问的经历' : state.error || '正在载入…'} />}
  </Panel>;
}

export function Materials({ workbench: { materials } }) {
  return <div className="stack-lg" id="sec-resumes"><About materials={materials} /><Resumes materials={materials} />{materials.state.materials.length > 0 && <Text materials={materials} />}</div>;
}
