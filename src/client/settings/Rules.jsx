import { LimitFields } from '../plans/PlansPage.jsx';
import { Button, Disclosure, Empty, Field, Hint, Input, Panel, Select, TextArea } from '../ui/index.jsx';

const SCENES = [['screening', '岗位筛选与解读'], ['opening', '首次沟通开场白'], ['reply', '收件箱多轮回复'], ['review', '面试复盘分析'], ['resume', '在线简历映射与同步辅助']];

function Greeting({ plans, item, index }) {
  return <li className="stack-sm greeting">
    <div className="row-end"><Field label="适用岗位" className="grow"><Input maxLength={80} aria-label={`招呼语 ${index + 1} 适用岗位`} value={item.fit} onChange={event => plans.editGreeting(item.id, { fit: event.target.value })} /></Field><Button variant="ghost" aria-label={`移除招呼语 ${index + 1}`} onClick={() => plans.removeGreeting(item.id)}>移除</Button></div>
    <TextArea rows={4} maxLength={500} aria-label={`招呼语 ${index + 1} 正文`} value={item.text} onChange={event => plans.editGreeting(item.id, { text: event.target.value })} />
  </li>;
}

export function Rules({ workbench: { plans } }) {
  const { state } = plans, rules = state.rulesDraft;
  if (!rules) return <div className="surface"><Empty title={state.error || '正在载入…'}>{state.error && <Button onClick={plans.load}>重新载入</Button>}</Empty></div>;
  const { aiPreferences: preferences, greetings } = rules;
  return <>
    <Panel title="执行范围" hint={<Hint label="规则的用途">用于后续计划，保存不会执行，也不改平台意向。薪资、到岗和面试时间的新承诺始终由本人决定。</Hint>}><div className="surface-pad"><LimitFields value={rules} onChange={plans.editRules} /></div></Panel>
    <Panel title="AI 表达"><div className="surface-pad stack">
      <div className="field-grid three">
        <Field label="沟通语气"><Select aria-label="沟通语气" value={preferences.tone} onChange={tone => plans.editPreferences({ tone })} options={[['natural', '自然友好'], ['direct', '直接简练'], ['formal', '礼貌正式']]} /></Field>
        <Field label="开场白篇幅"><Select aria-label="开场白篇幅" value={preferences.openingLength} onChange={openingLength => plans.editPreferences({ openingLength })} options={[['short', '一至两句'], ['standard', '两至三句']]} /></Field>
        <Field label="思考强度"><Select aria-label="思考强度" value={rules.reasoningEffort} onChange={reasoningEffort => plans.editRules({ reasoningEffort })} options={plans.effortOptions()} /></Field>
      </div>
      <Field label="补充原则（每行一条）"><TextArea rows={3} aria-label="全局补充原则" value={rules.replyRules} onChange={event => plans.editRules({ replyRules: event.target.value })} /></Field>
      <Disclosure className="content-disclosure" summary="按场景补充"><div className="stack">{SCENES.map(([scene, label]) => <Field key={scene} label={label}><TextArea rows={2} maxLength={800} aria-label={label + '补充原则'} value={preferences.supplements[scene] || ''} onChange={event => plans.editPreferences({ supplements: { ...preferences.supplements, [scene]: event.target.value } })} /></Field>)}</div></Disclosure>
      <Disclosure className="content-disclosure" summary="查看内置工作原则"><pre className="source-text">{state.principles?.source || '原则暂不可用，请重新载入。'}</pre></Disclosure>
    </div></Panel>
    <Panel title="招呼语" aside={<Button disabled={greetings.length >= 10} onClick={plans.addGreeting}>添加招呼语</Button>}>
      {greetings.length ? <ul className="surface-pad stack">{greetings.map((item, index) => <Greeting key={item.id} plans={plans} item={item} index={index} />)}</ul> : <Empty title="还没有招呼语" />}
    </Panel>
    <div className="save-bar"><Button variant="primary" disabled={!state.loaded || state.saving} onClick={plans.saveRules}>{state.saving ? '正在保存…' : '保存规则'}</Button>{state.rulesNotice && <span className={state.rulesNotice.tone === 'ok' ? 'sub' : 'field-error'} role="status">{state.rulesNotice.text}</span>}</div>
  </>;
}
