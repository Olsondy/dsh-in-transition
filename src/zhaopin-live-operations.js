import { jobQuerySchema } from './boss-job-query.js';
import { bossPage } from './boss-session.js';
import { PLATFORMS, isOfficialJob } from './platforms.js';
import { readZhaopinAccountDOM, readZhaopinJobsDOM } from './zhaopin-dom.js';

export const accountSpace = '智联 只读核对 ', workspace = '智联 工作台';
export const RESUME_URL = 'https://i.zhaopin.com/resume';
const LIMIT = 20;
/** A long title is cut in the list only. */
export const sameTitle = (card, full) => full === card || card.endsWith('…') && full.startsWith(card.slice(0, -1));
/** Staffing firms are named in the list and their client beside it; both matter to the owner. */
export const employer = (card, detail) => card === detail ? card : /^客户公司[:：]/.test(detail) ? card + '（' + detail + '）' : null;

/**
 * Read-only: the only clicks are an intent tab and position cards, which show a position beside the list.
 * It never touches 先聊聊, 立即投递 or 收藏.
 */
export async function performZhaopinOperation(input, helpers) {
  const { page } = await bossPage(input.session, helpers, { accountSpace, workspace });
  const navigate = async url => { await page.goto(url, { timeout: 15000 }); await page.cdp('Page.bringToFront'); };
  const until = (condition, argument, timeout = 8000) => page.waitForFunction(condition, argument, { timeout }).then(() => true, () => false);
  const read = async identity => {
    const value = await page.evaluate(readZhaopinJobsDOM);
    if (value.verification) throw Error('verification-required');
    if (!value.foreground) throw Error('foreground-lost');
    if (identity && value.identity !== identity) throw Error('identity-changed');
    return value;
  };
  const result = value => ({ foreground: value.foreground, identity: value.identity, verification: value.verification });

  if (input.operation === 'detail') {
    const { job } = input; if (!isOfficialJob('zhaopin', job)) throw Error('invalid-position');
    await navigate(job.url);
    await until(() => !!document.querySelector('.c-login__top__name')?.innerText.trim() && (!!document.querySelector('.describtion-card__detail-content') || document.body.innerText.includes('页面不小心走丢了')));
    const value = await read();
    // A removed position leaves no page of its own; what was read earlier stays.
    if (value.missing) return { ...result(value), detail: { ...job.detail, platformId: job.platformId, url: job.url, title: job.title, company: job.company, closed: true } };
    return { ...result(value), detail: value.detail && { ...value.detail, company: job.company || value.detail.company } };
  }
  if (input.operation !== 'jobs') throw Error('unsupported-operation');

  const query = jobQuerySchema.parse(input.query), { intent } = query;
  await navigate(RESUME_URL);
  await until(() => !!document.querySelector('.wanna-title__job-container .wanna-title__content-item') && !!document.querySelector('.zp-welcome__username'));
  const account = await page.evaluate(readZhaopinAccountDOM), saved = account.intents.find(item => item.key === intent.key);
  if (account.displayName !== query.expectedIdentity) throw Error('identity-changed');
  if (account.intentState !== 'read' || !saved || ['role', 'city', 'salary'].some(key => saved[key] !== intent[key])) throw Error('intent-changed');

  await navigate(PLATFORMS.zhaopin.jobsUrl);
  await until(() => !!document.querySelector('.intention-tabs__item') && !!document.querySelector('.job-card') && !!document.querySelector('.c-login__top__name')?.innerText.trim());
  let value = await read(query.expectedIdentity);
  // Tabs show the role only. The tab at the intent's own place comes first; the city decides.
  const places = value.tabs.map((tab, index) => ({ ...tab, index })).filter(tab => tab.label === intent.role).sort((left, right) => (right.index === Number(intent.key)) - (left.index === Number(intent.key)));
  const cityMatches = region => !!region && region !== '地区' && (region.includes(intent.city) || intent.city.includes(region));
  let confirmed = false;
  for (const { index } of places) {
    if (!value.tabs[index]?.active) {
      const before = await page.evaluate(() => document.querySelector('.job-list-panel')?.innerText || '');
      await page.click('loc=css:.intention-tabs__item:nth-child(' + (index + 1) + ')', { label: 'show positions for intent' });
      if (!await until(({ index, before }) => document.querySelectorAll('.intention-tabs__item--active').length === 1 && document.querySelectorAll('.intention-tabs__item')[index]?.classList.contains('intention-tabs__item--active') && !!document.querySelector('.job-card') && document.querySelector('.job-list-panel').innerText !== before, { index, before })) continue;
      value = await read(query.expectedIdentity);
    }
    if (value.tabs.filter(tab => tab.active).length === 1 && value.tabs[index]?.active && cityMatches(value.region)) { confirmed = true; break; }
  }
  if (!confirmed) throw Error('query-unconfirmed');

  // Long titles are laid out after the cards appear.
  await until(limit => [...document.querySelectorAll('.job-list-panel > .job-card')].slice(0, limit).every(card => card.querySelector('.job-card__title-main')?.innerText.trim()), LIMIT);
  value = await read(query.expectedIdentity);
  const jobs = [];
  for (const card of value.cards.slice(0, LIMIT).filter(item => item.title)) {
    const before = await read(query.expectedIdentity), chosen = before.cards.find(item => item.position === card.position)?.active, shown = chosen ? null : before.detail?.url;
    if (!chosen) await page.click('loc=css:.job-list-panel > :nth-child(' + card.position + ')', { label: 'show position detail' });
    // The card is marked before its text arrives, so wait until the pane shows this card's position.
    await until(({ position, title, shown }) => {
      const link = document.querySelector('a.job-detail-view-more')?.href.split('?')[0];
      return document.querySelector('.job-list-panel')?.children[position - 1]?.classList.contains('job-card--active') && !!link && link !== shown && document.querySelector('.job-detail-summary__title-text')?.innerText.trim().startsWith(title) && !!document.querySelector('.job-description__content')?.innerText.trim();
    }, { position: card.position, title: card.title.replace(/…$/, ''), shown }, 5000);
    const { cards, detail } = await read(query.expectedIdentity);
    if (!cards.find(item => item.position === card.position)?.active || !detail || detail.url === shown || !sameTitle(card.title, detail.title)) continue;
    const company = employer(card.company, detail.company); if (!company) continue;
    if (!jobs.some(job => job.platformId === detail.platformId)) jobs.push({ ...detail, company, location: card.location || detail.location });
  }
  value = await read(query.expectedIdentity);
  return { ...result(value), jobs, querySource: { query, observedAt: new Date().toISOString(), source: 'native-expectation', url: value.url, role: intent.role, city: intent.city, salary: { status: 'not-applied', label: '', reason: '智联按求职意向给出岗位，未按薪资筛选。' } } };
}
