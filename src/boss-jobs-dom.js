export function readBossJobsDOM(kind) {
  const visible = element => !!element && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';
  const nodes = (selector, root = document) => [...root.querySelectorAll(selector)].filter(visible);
  const text = element => element?.innerText?.trim().slice(0, 2000) || '';
  const identity = text(nodes('.nav-figure .label-text')[0]);
  const foreground = document.visibilityState === 'visible' && document.hasFocus();
  const result = { foreground, identity, verification: false, jobs: [], slots: [], detail: null };
  if (!foreground) { result.identity = ''; return result; }
  result.verification = /安全验证|请完成验证|访问异常|行为异常/.test(document.body.innerText);
  if (result.verification || !identity) return result;
  const canonical = value => {
    try { const url = new URL(value, location.href); return url.origin === 'https://www.zhipin.com' && /^\/job_detail\/[A-Za-z0-9_-]+\.html$/.test(url.pathname) ? url.origin + url.pathname : null; } catch { return null; }
  };
  if (kind === 'jobs') {
    for (const card of nodes('.job-card-box, .job-card-wrapper').slice(0, 20)) {
      const anchor = nodes('a.job-name[href*="/job_detail/"], a.job-card-left', card)[0];
      const url = canonical(anchor?.href); if (!url) continue;
      const company = nodes('a[href*="/gongsi/"] .boss-name, a[href*="/gongsi/"].company-name, .company-info .company-name', card)[0];
      result.jobs.push({ platformId: new URL(url).pathname.split('/').at(-1).slice(0, -5), url, title: text(nodes('.job-name', card)[0]), company: text(company), salary: text(nodes('.job-salary, .salary', card)[0]), location: text(nodes('.company-location, .job-area', card)[0]), closed: /职位已关闭|停止招聘/.test(text(card)) });
    }
  }
  if (kind === 'attachments') {
    result.slots = nodes('.resume-attachment .annex-content').slice(0, 20).map((element, ordinal) => ({ ordinal, name: text(nodes('.basis > a', element)[0]), description: text(nodes('.desc', element)[0]) })).filter(item => item.name && item.description && /\.(pdf|docx?)$/i.test(item.name));
  }
  if (kind === 'detail') {
    const url = canonical(location.href); if (!url) return result;
    const company = nodes('.sider-company .company-info a[href*="/gongsi/"]').map(text).find(Boolean) || '';
    const description=nodes('.job-detail .text, .job-sec-text')[0]?.innerText?.trim()||'';
    result.detail = { platformId: new URL(url).pathname.split('/').at(-1).slice(0, -5), url, title: text(nodes('.job-primary .name')[0]), company, salary: text(nodes('.job-primary .salary')[0]), location: text(nodes('.job-location', document)[0]), closed: /职位已关闭|停止招聘|该职位已下线/.test(text(nodes('.job-status')[0])), contacted: nodes('.btn-startchat').some(element => text(element) === '继续沟通'), contactAvailable: nodes('.btn-startchat').some(element => text(element) === '立即沟通'), description:description.length<=16000?description:'', descriptionUnavailable:description.length>16000?'岗位描述超过本次有界读取上限，请本人核对。':null };
  }
  return result;
}
