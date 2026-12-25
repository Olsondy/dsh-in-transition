export function readBossDOM() {
  const visible = element => !!element && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';
  const nodes = (selector, root = document) => [...root.querySelectorAll(selector)].filter(visible);
  const text = element => element?.innerText?.trim().slice(0, 500) || '';
  // Reading works in a minimized window; only outbound actions require focus.
  const foreground = document.visibilityState === 'visible';
  const base = { foreground, url: location.origin + location.pathname, login: 'unknown', displayName: '', intentState: 'unknown', intents: [], attachmentState: 'unknown', attachments: [], reason: '当前页面未提供可核对的完整资料结构。' };
  if (!foreground) return { ...base, reason: '页面已离开前台，未读取账号资料；请回到可见页面后主动核对。' };
  const body = document.body.innerText;
  if (/安全验证|请完成验证|滑动验证|访问异常|行为异常/.test(body)) return { ...base, login: 'verification', reason: '平台要求本人完成验证；本次停止读取。' };
  if (/\/web\/user\/|\/login/.test(location.pathname) || nodes('.sign-wrap, .login-register-content, .sign-form').length) return { ...base, login: 'signed-out', reason: '请本人在 BOSS 官方页面扫码或完成登录，再主动读取。' };
  const navigationName = nodes('.nav-figure .label-text, .nav-figure .label-name').map(text).find(value => value && !/^(登录|注册|我的|个人中心|账号|用户|我的简历)$/.test(value));
  const resumeName = nodes('.baseinfo-container .user-info > .name, .resume-header .name, .name-container .name').map(text).find(Boolean);
  if (navigationName && resumeName && navigationName !== resumeName) return { ...base, reason: '导航身份与简历页面身份不一致；本次停止核对，不沿用任何账号资料。' };
  const name = resumeName || navigationName;
  if (!name) return base;
  base.displayName = name; base.login = 'observed';
  const section = nodes('.resume-item, .resume-section').find(element => nodes('h3, h2, .title', element).some(heading => /^(求职期望|求职意向|期望职位)$/.test(text(heading))));
  if (section) {
    const cards = nodes('.expect-item, .resume-expect-item, .expect-list-item > li', section);
    base.intents = cards.map((element, index) => ({
      key: String(index), text: text(element),
      role: text(nodes('.expect-job, .job-name, .item-name, .expectation-list .position-item', element)[0]),
      city: text(nodes('.expect-city, .city-name, .item-city, .expectation-list .city-item', element)[0]),
      salary: text(nodes('.expect-salary, .salary, .item-salary, .expectation-list .money-item', element)[0]),
    })).filter(item => item.text);
    base.intentState = base.intents.length ? (base.intents.every(item => item.role && item.city && item.salary) ? 'read' : 'unknown') : /暂未添加求职期望|暂无求职期望|请添加求职期望/.test(text(section)) ? 'missing' : 'unknown';
  }
  const attachmentSection = nodes('.attachment-resume, .resume-attachment, .resume-sider').find(element => nodes('h3, .sider-title', element).some(heading => /^(附件简历|附件管理)$/.test(text(heading))) || /附件简历/.test(text(element)));
  if (attachmentSection) {
    const entries = nodes('.attachment-name, .resume-name, .attachment-title, .annex-content .basis > a', attachmentSection);
    base.attachments = entries.map(element => ({ name: text(element), readable: false })).filter(item => /\.(pdf|docx?)$/i.test(item.name));
    base.attachmentState = base.attachments.length ? 'identified' : /暂未上传附件|未上传附件简历|暂无附件|还未上传附件/.test(text(attachmentSection)) ? 'missing' : 'unknown';
  }
  base.reason = base.intentState === 'read' ? '已观察页面意向；请本人核对本次身份并明确选择意向。' : base.intentState === 'missing' ? '页面明确提示尚未设置求职意向；请到平台补齐后主动重读。' : '已观察身份，但意向页面结构或必需字段尚未核实；不能通过投递前提。';
  return base;
}
