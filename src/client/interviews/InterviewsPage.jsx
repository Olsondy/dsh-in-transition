import { useRef } from 'react';
import { Button, Disclosure, Empty, Field, Hint, IconButton, Input, PageHead, Panel, Select, Tag, TextArea } from '../ui/index.jsx';
import { isDirty, isOutdated } from './controller.js';

const CUES = ['被问到的问题与我的回答', '答得顺的地方与卡住的地方', '了解到的团队/业务新信息', '下一轮安排与反馈时间约定'];
const time = value => new Date(value).toLocaleString();
const noteName = note => [note.company || '未命名面试', note.round, isDirty(note) && '未保存'].filter(Boolean).join(' · ');

function Note({ interviews, note }) {
  const { notes } = interviews, editor = useRef(null), dirty = isDirty(note), latest = note.latestSaved ?? note.saved, outdated = isOutdated(note);
  const text = key => ({ value: note[key], onChange: event => interviews.edit(note.id, { [key]: event.target.value }) });
  function insertCue(cue) {
    const { selectionStart: start, selectionEnd: end } = editor.current, snippet = (start && note.raw[start - 1] !== '\n' ? '\n' : '') + cue + '： ';
    interviews.edit(note.id, { raw: note.raw.slice(0, start) + snippet + note.raw.slice(end) });
    editor.current.focus(); editor.current.setSelectionRange(start + snippet.length, start + snippet.length);
  }
  return <Panel title="面试手记" aside={<Tag tone={dirty ? 'warning' : note.saved ? 'success' : 'neutral'}>{dirty ? '未保存' : note.saved ? '已保存' : '待填写'}</Tag>}
    hint={<Hint label="手记保存范围">{notes.scope ? `保存至当前 DSH 配置「${notes.scope.name}」，本配置内跨工作空间共享，其他配置隔离。未保存编辑仅保留在当前页面。` : '正在确认保存范围；可先填写，载入后保存。'}</Hint>}>
    <div className="surface-pad stack">
      <div className="note-meta">
        <Field label="公司"><Input maxLength={160} {...text('company')} /></Field>
        <Field label="岗位"><Input maxLength={160} {...text('role')} /></Field>
        <Field label="轮次"><Input maxLength={160} {...text('round')} /></Field>
      </div>
      <div className="stack-sm">
        <div className="between"><label className="sub" htmlFor="note-raw">原始记录</label><Select aria-label="插入回忆线索" placeholder="插入线索" onChange={insertCue} options={CUES.map(cue => [cue, cue])} /></div>
        <TextArea ref={editor} id="note-raw" className="note-raw" maxLength={200000} placeholder="被问到的问题、自己的回答、哪里卡住了，以及对团队的真实感受" {...text('raw')} />
      </div>
      {notes.error && <p className="field-error" role="alert">{notes.error}</p>}
      {outdated && <p className="field-error" role="alert">发现另一页面保存的新版本。草稿仍保留，请先核对，或恢复已保存版本。</p>}
      <div className="row-wrap">
        <Button variant={dirty || !note.saved ? 'primary' : 'outline'} disabled={!interviews.canSave(note)} onClick={interviews.save}>{notes.saving ? '正在保存…' : '保存手记'}</Button>
        {latest && (dirty || outdated) && <Button variant="ghost" disabled={notes.saving} onClick={() => interviews.revert(note.id)}>恢复已保存版本</Button>}
        <span className="sub num" role="status">{notes.message || note.saved && '保存于 ' + time(note.saved.updatedAt)}</span>
      </div>
    </div>
  </Panel>;
}

function Points({ title, items, className, open = false }) {
  return <Disclosure className={['content-disclosure', className].filter(Boolean).join(' ')} reveal={open} summary={title}>{items.length ? <ul>{items.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p className="sub">原文信息不足，保持未知</p>}</Disclosure>;
}

function ReviewContent({ interviews, review }) {
  const { content, basis, model } = review;
  return <>
    <Points title="分析与建议" items={content.analysis} className="review-part" open />
    <div className="review-part stack-sm">
      <div className="row-wrap"><h4>准备行动</h4><Hint label="采纳范围">采纳只保存为准备清单，不创建任务、不修改平台意向、不对外跟进。</Hint></div>
      <ul className="action-list">{content.actions.map((action, index) => { const adopted = review.adoptedActions.includes(index); return <li key={index}><span>{action}</span><Button size="sm" variant={adopted ? 'ghost' : 'outline'} icon={adopted ? 'check' : undefined} aria-pressed={adopted} onClick={() => interviews.adopt(review.id, index)}>{adopted ? '已采纳' : '采纳'}</Button></li>; })}</ul>
    </div>
    <div className="review-more">
    <Points title="针对性追问" items={content.questions} />
    <Points title="原文事实" items={content.facts} />
    <Points title="个人感受" items={content.feelings} />
    <Disclosure className="content-disclosure" summary={'生成依据 · 原文 v' + basis.revision}><p className="muted">{model.provider} / {model.model} · {time(review.createdAt)}</p><p className="sub prewrap">{basis.raw}</p></Disclosure>
    </div>
  </>;
}

function Review({ interviews, note }) {
  const { reviews } = interviews, mine = reviews.records.filter(item => item.feedbackId === note.id), review = mine.find(item => item.status === 'success');
  const error = reviews.error || mine[0]?.error;
  const stale = !review ? '' : isDirty(note) ? '手记有未保存编辑，以下复盘仍基于生成时的原文' : review.basis.revision !== note.saved?.revision ? '手记已更新，以下复盘基于旧版本' : '';
  const start = <Button variant={review ? 'outline' : 'primary'} disabled={!interviews.canReview(note)} onClick={interviews.generate}>{reviews.running ? '正在生成…' : review ? '重新生成' : '生成复盘'}</Button>;
  return <Panel title="AI 复盘" hint={<Hint label="复盘依据与保存范围">基于已保存手记，使用发起时的 DSH 默认模型。复盘独立保存，不改写手记，在当前配置内跨工作空间共享。</Hint>}
    aside={<>{reviews.running && <Button onClick={interviews.cancel}>停止</Button>}{(review || reviews.running) && start}</>}>
    <div className="surface-pad stack">
      {stale && <p className="field-error" role="status">{stale}</p>}
      {error && <p className="field-error" role="alert">{error}</p>}
      {review ? <ReviewContent key={review.id} interviews={interviews} review={review} /> : !reviews.running && <Empty title={reviews.loading ? '正在载入…' : note.saved ? '还没有复盘' : '先保存手记，再生成复盘'}>{note.saved && !reviews.loading && start}</Empty>}
    </div>
  </Panel>;
}

export function InterviewsPage({ workbench: { interviews } }) {
  const { notes } = interviews, note = interviews.current(), all = [...notes.drafts.values()];
  return <>
    <PageHead title="面试与复盘" meta={all.length > 1 && <Select className="note-picker" aria-label="切换面试场次" value={note.id} onChange={interviews.select} options={all.map(item => [item.id, noteName(item)])} />}>
      <IconButton icon="refresh" label="重新载入手记与复盘" disabled={notes.loading || notes.saving} onClick={interviews.load} />
      <Button icon="plus" onClick={interviews.add}>新建记录</Button>
    </PageHead>
    <div className="split" key={note.id}><Note interviews={interviews} note={note} /><Review interviews={interviews} note={note} /></div>
  </>;
}
