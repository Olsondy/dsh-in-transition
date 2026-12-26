// Both functions run inside the visible page. Keep all helpers local.

/** Identity and job-search intents on the owner's Zhaopin resume page. */
export function readZhaopinAccountDOM() {
  const visible = element => !!element && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';
  const nodes = (selector, root = document) => [...root.querySelectorAll(selector)].filter(visible);
  const text = element => element?.innerText?.trim().slice(0, 500) || '';
  const base = { foreground: document.visibilityState === 'visible', url: location.origin + location.pathname, login: 'unknown', displayName: '', intentState: 'unknown', intents: [], attachmentState: 'unknown', attachments: [], reason: '当前页面未提供可核对的完整资料结构。' };
  if (!base.foreground) return { ...base, reason: '页面已离开前台，未读取账号资料；请回到可见页面后主动核对。' };
  if (/安全验证|请完成验证|滑动验证|访问异常|行为异常/.test(document.body.innerText)) return { ...base, login: 'verification', reason: '平台要求本人完成验证；本次停止读取。' };
  if (location.hostname === 'passport.zhaopin.com' || /\/login/.test(location.pathname)) return { ...base, login: 'signed-out', reason: '请本人在智联官方页面完成登录，再主动读取。' };
  const name = nodes('.zp-welcome__username').map(text).find(Boolean);
  if (!name) return base;
  base.displayName = name.slice(0, 240); base.login = 'observed';
  const section = nodes('.resume-wanna-wrapper')[0];
  if (section) {
    base.intents = nodes('.wanna-title__job-container', section).slice(0, 20).map((element, index) => {
      // Observed order: salary, city, industries.
      const [salary = '', city = '', ...rest] = nodes('.wanna-title__content-item', element).map(text), role = text(nodes('.wanna-title__job-name-text', element)[0]);
      const paid = /面议|\d.*(?:元|万|千|K)/i.test(salary);
      return { key: String(index), text: [role, salary, city, ...rest].filter(Boolean).join(' · '), role, city: paid ? city : '', salary: paid ? salary : '' };
    }).filter(item => item.text);
    const counts = nodes('.purpose-section-title', section).map(element => text(element).match(/(\d+)\s*\/\s*\d+/)?.[1]).filter(Boolean);
    base.intentState = base.intents.length ? (base.intents.every(item => item.role && item.city && item.salary) ? 'read' : 'unknown') : counts.length && counts.every(count => count === '0') ? 'missing' : 'unknown';
  }
  base.reason = base.intentState === 'read' ? '已观察页面意向；请本人核对本次身份并明确选择意向。' : base.intentState === 'missing' ? '页面明确提示尚未设置求职意向；请到平台补齐后主动重读。' : '已观察身份，但意向页面结构或必需字段尚未核实；不能通过投递前提。';
  return base;
}

/** The position list with its intent tabs, and the one position shown in full: beside the list or on its own page. */
export function readZhaopinJobsDOM() {
  const visible = element => !!element && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';
  const nodes = (selector, root = document) => [...root.querySelectorAll(selector)].filter(visible);
  const text = (element, limit = 160) => element?.innerText?.trim().slice(0, limit) || '';
  const first = selector => nodes(selector)[0];
  const result = { foreground: document.visibilityState === 'visible', url: location.origin + location.pathname, identity: '', verification: false, missing: false, tabs: [], region: '', cards: [], detail: null };
  if (!result.foreground) return result;
  const body = document.body.innerText;
  result.verification = /安全验证|请完成验证|滑动验证|访问异常|行为异常/.test(body);
  if (result.verification) return result;
  result.identity = text(first('.c-login__top__name'));
  result.missing = /页面不小心走丢了/.test(body);
  result.tabs = nodes('.intention-tabs__item').map(element => ({ label: text(element), active: element.classList.contains('intention-tabs__item--active') }));
  result.region = text(first('.filter-region-box .filter-select-box__label'));
  const panel = first('.job-list-panel');
  // `position` addresses the card among all children, so an advertisement in between shifts nothing.
  if (panel) result.cards = [...panel.children].map((element, index) => ({ element, position: index + 1 })).filter(({ element }) => element.classList.contains('job-card') && visible(element)).map(({ element, position }) => ({
    position, active: element.classList.contains('job-card--active'), title: text(nodes('.job-card__title-main', element)[0]), company: text(nodes('.job-card__company-name', element)[0]), location: text(nodes('.job-card__location', element)[0]),
  }));

  const own = location.pathname.match(/^\/jobdetail\/([A-Za-z0-9_-]+)\.htm$/)?.[1], link = first('a.job-detail-view-more');
  let platformId = own;
  if (!own && link) { const target = new URL(link.href, location.href); platformId = target.origin === 'https://www.zhaopin.com' && target.pathname.match(/^\/jobdetail\/([A-Za-z0-9_-]+)\.htm$/)?.[1]; }
  const title = text(first(own ? '.summary-planes__title' : '.job-detail-summary__title-text'), 2000);
  if (!platformId || !title) return result;
  const facts = nodes(own ? '.summary-planes__info > li' : '.job-detail-summary__tag').map(element => text(element));
  const company = nodes(own ? '.company-summary__text' : '.job-company-info__desc').flatMap(element => own ? [text(element)] : text(element, 400).replace(/\s*已审核\s*$/, '').split(/\s+·\s+/)).map(value => value.trim()).filter(Boolean);
  const size = company.find(value => /^\d+(?:-\d+)?人(?:以上|以下)?$/.test(value)) || null, funding = company.find(value => /融资|上市|轮/.test(value)) || null;
  const industry = [...new Set(company.filter(value => value !== size && value !== funding).flatMap(value => value.split('、')))].join('、').slice(0, 160) || null;
  const companyMeta = { industry, funding, size };
  const recruiter = { name: text(first(own ? '.publisher-seo__name' : '.job-detail-publisher__name')) || null, title: text(first(own ? '.publisher-seo__job-title' : '.job-detail-publisher__job-title')).split(/\s+·\s+/)[0] || null };
  const description = first(own ? '.describtion-card__detail-content' : '.job-description__content')?.innerText?.trim() || '';
  result.detail = {
    platformId, url: 'https://www.zhaopin.com/jobdetail/' + platformId + '.htm', title,
    company: text(first(own ? '.company-summary__name' : '.job-detail-summary__company-name')), salary: text(first(own ? '.summary-planes__salary' : '.job-detail-summary__salary')),
    location: facts[0]?.replace(/\s+/g, ' ') || '',
    experience: facts.find(value => /^(?:经验不限|无经验|应届.*|在校.*|\d+(?:-\d+)?年(?:以上|以下)?)$/.test(value)) || null,
    education: facts.find(value => /^(?:学历不限|初中|高中|中专|中技|中专\/中技|大专|本科|硕士|MBA\/EMBA|博士)(?:及以上|及以下)?$/.test(value)) || null,
    tags: [...new Set(nodes(own ? '.describtion-card__skills-item' : '.job-description__tag').map(element => text(element)).filter(Boolean))].slice(0, 6),
    companyMeta: size || funding || industry ? companyMeta : null, recruiter: recruiter.name ? recruiter : null,
    activity: text(first(own ? '.publisher-seo__online' : '.job-detail-publisher__online')) || null,
    closed: /职位已关闭|职位已下线|停止招聘|职位已失效/.test(text(first(own ? '.job-summary' : '.job-detail-summary'), 2000)),
    description: description.length <= 16000 ? description : '', descriptionUnavailable: description.length > 16000 ? '岗位描述超过本次有界读取上限，请本人核对。' : null,
  };
  return result;
}
