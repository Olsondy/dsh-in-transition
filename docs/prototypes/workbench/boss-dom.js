export function readBossDOM() {
  const visible = element => !!element && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';
  const nodes = (selector, root = document) => [...root.querySelectorAll(selector)].filter(visible);
  const text = element => element?.innerText?.trim().slice(0, 500) || '';
  const body = document.body.innerText;
  const foreground = document.visibilityState === 'visible' && document.hasFocus();
  const base = { foreground, url: location.origin + location.pathname, login: 'unknown', displayName: '', intentState: 'unknown', intents: [], attachmentState: 'unknown', attachments: [], reason: '当前页面未提供可核对的完整资料结构。' };
  if (/安全验证|请完成验证|滑动验证|访问异常|行为异常/.test(body)) return { ...base, login: 'verification', reason: '平台要求本人完成验证；本次停止读取。' };
  if (/\/web\/user\/|\/login/.test(location.pathname) || nodes('.sign-wrap, .login-register-content, .sign-form').length) return { ...base, login: 'signed-out', reason: '请本人在 BOSS 官方页面扫码或完成登录，再主动读取。' };
  const name = nodes('.nav-figure .label-text, .nav-figure .label-name, .resume-name, .resume-header .name, .name-container .name').map(text).find(value => value && !/登录|注册|我的简历/.test(value));
  if (!name) return base;
  base.displayName = name; base.login = 'observed';
  const section = nodes('.resume-item, .resume-section').find(element => nodes('h3, h2, .title', element).some(heading => /^求职期望$|^求职意向$/.test(text(heading))));
  if (section) {
    const cards = nodes('.expect-item, .resume-expect-item', section);
    base.intents = cards.map((element, index) => ({
      key: String(index), text: text(element),
      role: text(nodes('.expect-job, .job-name, .item-name', element)[0]),
      city: text(nodes('.expect-city, .city-name, .item-city', element)[0]),
      salary: text(nodes('.expect-salary, .salary, .item-salary', element)[0]),
    })).filter(item => item.text);
    base.intentState = base.intents.length ? (base.intents.every(item => item.role && item.city && item.salary) ? 'read' : 'unknown') : /暂未添加求职期望|暂无求职期望|请添加求职期望/.test(text(section)) ? 'missing' : 'unknown';
  }
  const attachmentSection = nodes('.attachment-resume, .resume-attachment, .resume-sider').find(element => /附件简历/.test(text(element)));
  if (attachmentSection) {
    const entries = nodes('.attachment-name, .resume-name, .attachment-title', attachmentSection);
    base.attachments = entries.map(element => ({ name: text(element), readable: false })).filter(item => /\.(pdf|docx?)$/i.test(item.name));
    base.attachmentState = base.attachments.length ? 'identified' : /未上传|暂无附件|上传附件简历/.test(text(attachmentSection)) ? 'missing' : 'unknown';
  }
  base.reason = base.intentState === 'read' ? '已观察页面意向；请本人核对本次身份并明确选择意向。' : base.intentState === 'missing' ? '页面明确提示尚未设置求职意向；请到平台补齐后主动重读。' : '已观察身份，但意向页面结构或必需字段尚未核实；不能通过投递前提。';
  return base;
}
