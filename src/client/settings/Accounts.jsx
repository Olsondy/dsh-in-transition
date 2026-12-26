import { Button, ButtonLink, Checkbox, Disclosure, Field, Hint, Panel, Select, Tag } from '../ui/index.jsx';
import { PLATFORMS, inPhrase } from '../../platforms.js';
import { intentLabel, intentText } from './accounts.js';

const EGO_GUIDE = 'https://github.com/citrolabs/ego-lite/blob/main/skills/ego-browser/references/install.md';

/** What each check reads and where missing intents are filled in. */
const HINTS = {
  boss: '在官方页面完成扫码或验证后返回读取身份、求职意向及附件名称。此处只读，不发送、不投递；「读取当前页面」会清除本次选择。AI 回复和判断岗位都参考在线简历，在 BOSS 改过后请重新读取。补齐意向请在官方页面进入「我的简历 → 期望职位」。',
  zhaopin: '在官方页面登录后返回读取身份和求职意向。此处只读，工作台不在智联投递或发消息；「读取当前页面」会清除本次选择。判断岗位时对照 BOSS 在线简历或导入的简历。补齐意向请在官方页面进入「我的简历 → 求职意向」。',
};

const readAt = value => '读取于 ' + new Date(value).toLocaleString();

function Browser({ accounts }) {
  const { browser } = accounts, { result } = browser, ready = accounts.browserReady(), missing = result?.status === 'not-installed';
  const problem = browser.error || result?.error && (result.error.code === 'EGO_PROBE_HEALTH_UNVERIFIED' ? '执行前将核对实际窗口与连接' : result.error.message);
  return <Panel id="sec-browser" title="Ego 浏览器" aside={<Tag tone={ready ? 'success' : 'warning'}>{accounts.browserLabel()}</Tag>}
    hint={<Hint label="Ego 检测说明">{result?.version && `本机版本 ${result.version.cli}。`}检测不会安装或启动浏览器，也不会启动任务；执行前另行核对可见窗口与账号。</Hint>}>
    <div className="surface-pad stack-sm">
      {problem && <p className="sub" role="status">{problem}</p>}
      <div className="row-wrap">
        <Button disabled={browser.loading} onClick={accounts.probe}>{browser.loading ? '正在检测…' : '重新检测'}</Button>
        {result && !ready && <>{(missing || result.status === 'incompatible') && <ButtonLink href="https://lite.ego.app/">安装 Ego</ButtonLink>}<ButtonLink href={EGO_GUIDE}>启动与首次引导</ButtonLink></>}
      </div>
    </div>
  </Panel>;
}

/** The owner confirms who is signed in and which intent this account uses. */
function Identity({ account, observation, observedAt, confirmed }) {
  const { state, hasResume } = account, saved = account.savedIntent();
  const attachments = observation.attachmentState === 'identified' ? observation.attachments.map(item => item.name).join('、') : observation.attachmentState === 'missing' ? '暂无附件' : '状态未知，不能推断不存在';
  const form = <div className="stack-sm">
    <Checkbox checked={state.confirmed} disabled={state.busy} onChange={account.confirmIdentity}>我确认这是本次账号</Checkbox>
    <div className="row-end">
      <Field label="本次求职意向"><Select aria-label="本次求职意向" placeholder="请选择求职意向" disabled={!state.confirmed || state.busy} value={state.intentKey} onChange={account.chooseIntent} options={observation.intents.map(item => [item.key, intentText(item)])} /></Field>
      <Button variant={saved ? 'outline' : 'primary'} disabled={!state.confirmed || state.busy} onClick={account.select}>确认身份与意向</Button>
    </div>
  </div>;
  return <>
    <dl className="facts">
      <dt>当前身份</dt><dd className="num">{[observation.displayName, observedAt && readAt(observedAt)].filter(Boolean).join(' · ')}</dd>
      <dt>求职意向</dt><dd>{saved ? intentText(saved) : '尚未选择'}</dd>
      {hasResume && <><dt>在线简历</dt><dd className="num">{state.resumeAt ? readAt(state.resumeAt) : '尚未读取'}</dd>
        <dt>平台附件</dt><dd>{attachments}</dd></>}
    </dl>
    {confirmed && saved ? <Disclosure className="content-disclosure" summary="更换求职意向">{form}</Disclosure> : form}
  </>;
}

function Account({ account }) {
  const { state, platform, hasResume } = account, { name } = PLATFORMS[platform], current = account.latest(), observation = current?.observation, error = state.error || current?.error, seen = observation?.login === 'observed';
  const tone = current?.error || ['missing', 'failed'].includes(observation?.intentState) ? 'warning' : observation?.intentState === 'read' ? 'success' : 'neutral';
  return <Panel title={name}
    hint={<Hint label={name + '账号核对说明'}>{HINTS[platform]}</Hint>}
    aside={<>{current && <Tag tone={current.identityConfirmedAt ? 'success' : 'warning'}>{current.identityConfirmedAt ? '身份已核对' : '身份待核对'}</Tag>}<Tag tone={tone}>{current?.error ? '读取失败' : '意向' + intentLabel(observation?.intentState).replace(/^意向/, '')}</Tag></>}>
    <div className="surface-pad stack">
      {error && <p className="field-error" role="alert">{error}</p>}
      {seen ? <Identity key={current.id + current.revision} account={account} observation={observation} observedAt={current.observedAt} confirmed={!!current.identityConfirmedAt} /> : current && <p className="sub">{observation?.reason || '完成官方登录后返回读取'}</p>}
      <div className="row-wrap">
        <Button variant={current ? 'outline' : 'primary'} disabled={state.busy} onClick={account.open}>{inPhrase('打开', platform, '官方登录')}</Button>
        <Button variant={current && !seen ? 'primary' : 'outline'} disabled={!current || state.busy} onClick={account.read}>读取当前页面</Button>
        {seen && hasResume && <Button disabled={state.busy} onClick={account.readResume}>{state.resumeAt ? '重新读取在线简历' : '读取在线简历'}</Button>}
        <span className="sub num" role="status">{state.busy ? '正在操作可见的 Ego 页面…' : !seen && current?.observedAt && readAt(current.observedAt)}</span>
      </div>
    </div>
  </Panel>;
}

export function Accounts({ workbench: { accounts } }) {
  return <>
    <Browser accounts={accounts} />
    <div id="sec-accounts" className="stack-lg">{accounts.platforms.map(account => <Account key={account.platform} account={account} />)}</div>
  </>;
}
