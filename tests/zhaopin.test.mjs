import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import { runtime } from './helpers/runtime.mjs';
import { openBossAccount } from '../src/boss-account.js';
import { openBossApplications } from '../src/boss-applications.js';
import { openJobFit, outsourcingSignal } from '../src/job-fit.js';
import { openJobOpenings } from '../src/job-openings.js';
import { openPersonalMaterials } from '../src/personal-materials.js';
import { openPlanStore } from '../src/plan-store.js';
import { employer, sameTitle } from '../src/zhaopin-live-operations.js';
import { readZhaopinAccountDOM, readZhaopinJobsDOM } from '../src/zhaopin-dom.js';

const requirePlugin = createRequire(new URL('../package.json', import.meta.url));
const { parseHTML } = await import(pathToFileURL(requirePlugin.resolve('linkedom')).href);
function observe(reader, address, body) {
  const { document } = parseHTML('<html><body>' + body + '</body></html>'), location = new URL(address);
  for (const node of document.querySelectorAll('*')) {
    node.getClientRects = () => node.closest('[hidden]') ? [] : [{}];
    Object.defineProperty(node, 'innerText', { get: () => node.textContent });
  }
  document.visibilityState = 'visible';
  return structuredClone(runInNewContext('(' + reader.toString() + ')()', { document, URL, location, getComputedStyle: () => ({ visibility: 'visible' }) }));
}
const intentCard = (role, items) => `<div class="wanna-title__job-container"><p class="wanna-title__job-name"><span class="wanna-title__job-name-text">${role}</span></p><div>${items.map(item => `<div class="wanna-title__content-item"><span>${item}</span></div>`).join('')}</div></div>`;
const resume = cards => `<div class="zp-welcome__username"> 合成账号 </div><div class="resume-wanna-wrapper"><div class="purpose-section-title"><span>全职期望</span><span>（${cards.length}/3）</span></div>${cards.join('')}</div>`;
const account = body => observe(readZhaopinAccountDOM, 'https://i.zhaopin.com/resume', body);

test('the Zhaopin resume page yields identity and every intent, and never guesses a missing one', () => {
  const value = account(resume([intentCard('合成职位', ['20000-30000元/月', '合成城市', '不限行业']), intentCard('合成职位', ['面议', '另一城市', '不限行业'])]));
  assert.deepEqual([value.login, value.displayName, value.intentState], ['observed', '合成账号', 'read']);
  assert.deepEqual(value.intents.map(({ key, role, city, salary }) => [key, role, city, salary]), [['0', '合成职位', '合成城市', '20000-30000元/月'], ['1', '合成职位', '另一城市', '面议']]);
  assert.equal(account(resume([])).intentState, 'missing');
  // A changed layout, where the first field is no pay, must not pass a city off as a salary.
  assert.equal(account(resume([intentCard('合成职位', ['合成城市', '不限行业'])])).intentState, 'unknown');
  assert.equal(observe(readZhaopinAccountDOM, 'https://passport.zhaopin.com/login', '登录').login, 'signed-out');
  assert.equal(account('<p>请完成验证</p>' + resume([])).login, 'verification');
  assert.equal(account('<p>其他页面</p>').login, 'unknown');
});

const card = (title, active, company = '合成公司') => `<div class="job-card${active ? ' job-card--active' : ''}"><div class="job-card__title-main">${title}</div><div class="job-card__company-row"><a class="job-card__company-name">${company}</a><div class="job-card__location">合成城市 东区</div></div></div>`;
const list = `<span class="c-login__top__name">合成账号</span><div class="intention-tabs__item">合成职位</div><div class="intention-tabs__item intention-tabs__item--active">合成职位</div><div class="filter-region-box"><span class="filter-select-box__label">合成城市</span></div>
  <div class="job-list-panel"><div class="advert">广告</div>${card('甲岗位', false)}${card('乙岗位', true)}</div>
  <div class="job-detail-summary"><span class="job-detail-summary__title-text">乙岗位</span><span class="job-detail-summary__salary">2-3万·13薪</span><ul><li class="job-detail-summary__tag">合成城市·东区</li><li class="job-detail-summary__tag">3-5年</li><li class="job-detail-summary__tag">本科</li></ul><a class="job-detail-summary__company-name">合成公司</a><button>立即投递</button></div>
  <span class="job-description__tag">Node.js</span><div class="job-description__content">负责合成服务</div>
  <span class="job-detail-publisher__name">合成联系人</span><div class="job-detail-publisher__job-title">招聘经理 · 合成公司</div><p class="job-company-info__desc">不需要融资 · 20-99人 · 软件服务、软件服务 已审核</p>`;

test('the position list is read with its active intent and the one position shown beside it', () => {
  const value = observe(readZhaopinJobsDOM, 'https://www.zhaopin.com/jobs/?p=1', list + '<a class="job-detail-view-more" href="https://www.zhaopin.com/jobdetail/CC1J2.htm?refcode=discard">更多</a>');
  assert.deepEqual([value.url, value.identity, value.region, value.tabs.map(tab => tab.active)], ['https://www.zhaopin.com/jobs/', '合成账号', '合成城市', [false, true]]);
  assert.deepEqual(value.cards.map(item => [item.position, item.title, item.active]), [[2, '甲岗位', false], [3, '乙岗位', true]]);
  const { detail } = value;
  assert.deepEqual([detail.platformId, detail.url, detail.salary, detail.experience, detail.education, detail.closed], ['CC1J2', 'https://www.zhaopin.com/jobdetail/CC1J2.htm', '2-3万·13薪', '3-5年', '本科', false]);
  assert.deepEqual([detail.companyMeta, detail.recruiter, detail.description], [{ industry: '软件服务', funding: '不需要融资', size: '20-99人' }, { name: '合成联系人', title: '招聘经理' }, '负责合成服务']);
  // Without its own official link the position has no identity.
  assert.equal(observe(readZhaopinJobsDOM, 'https://www.zhaopin.com/jobs/', list).detail, null);
  assert.equal(observe(readZhaopinJobsDOM, 'https://www.zhaopin.com/jobs/', list + '<a class="job-detail-view-more" href="https://example.invalid/jobdetail/CC1J2.htm">更多</a>').detail, null);
});

test('a position page of its own and a removed position are told apart', () => {
  const page = observe(readZhaopinJobsDOM, 'https://www.zhaopin.com/jobdetail/CC1J2.htm', '<div class="job-summary"><h1 class="summary-planes__title">乙岗位</h1><span class="summary-planes__salary">2-3万</span><ul class="summary-planes__info"><li>合成城市</li><li>经验不限</li><li>大专</li><li>招10人</li></ul></div><div class="describtion-card__detail-content">负责合成服务</div><span class="company-summary__name">合成公司</span><span class="company-summary__text">10000人以上</span>');
  assert.deepEqual([page.missing, page.detail.platformId, page.detail.experience, page.detail.education, page.detail.companyMeta.size, page.detail.description], [false, 'CC1J2', '经验不限', '大专', '10000人以上', '负责合成服务']);
  const gone = observe(readZhaopinJobsDOM, 'https://www.zhaopin.com/jobdetail/CC1J2.htm', '啊哦，页面不小心走丢了···');
  assert.deepEqual([gone.missing, gone.detail], [true, null]);
});

test('a cut title still matches and a staffing firm keeps its client as an outsourcing clue', () => {
  assert.equal(sameTitle('很长的合成…', '很长的合成岗位名称'), true); assert.equal(sameTitle('甲岗位', '甲岗位二'), false);
  assert.equal(employer('合成公司', '合成公司'), '合成公司'); assert.equal(employer('合成公司', '别的公司'), null);
  const company = employer('合成派遣', '客户公司：合成客户'); assert.equal(company, '合成派遣（客户公司：合成客户）');
  assert.equal(outsourcingSignal({ company, companyMeta: { size: '20-99人' } }).level, 'possible');
  assert.equal(outsourcingSignal({ company: '合成', companyMeta: { size: '20-99人' }, detail: { description: '拜访客户公司' } }).level, 'none');
});

async function fixture(t) {
  const s = await runtime(t), stamp = () => new Date().toISOString(), used = [];
  const signedIn = platform => ({ id: randomUUID(), platform, revision: 1, state: 'observed', session: { spaceId: 1, page: 'p1' }, observedAt: stamp(), identityConfirmedAt: stamp(), selectedIntent: '0', observation: { login: 'observed', displayName: '合成 ' + platform, intentState: 'read', intents: [{ key: '0', role: '合成职位', city: '合成城市', salary: '面议' }] } });
  const boss = signedIn('boss'), zhaopin = signedIn('zhaopin'), urls = { boss: id => 'https://www.zhipin.com/job_detail/' + id + '.html', zhaopin: id => 'https://www.zhaopin.com/jobdetail/' + id + '.htm' };
  const browser = (platform, account, page, extra) => {
    const base = { foreground: true, identity: account.observation.displayName }, item = { platformId: 'one', url: urls[platform]('one'), title: platform + ' 岗位', company: '合成公司', salary: '2-3万', location: '合成城市', closed: false, ...extra };
    return { item, jobs: async (_session, query) => { used.push(platform + ' jobs'); return { ...base, jobs: [structuredClone(item)], querySource: { query, observedAt: stamp(), source: 'native-expectation', url: page, role: query.intent.role, city: query.intent.city, salary: { status: 'not-applied', label: '', reason: 'synthetic' } } }; },
      detail: async (_session, job) => { used.push(platform + ' detail'); return { ...base, detail: { platformId: job.platformId, url: job.url, title: job.title, company: job.company, salary: job.salary, companyMeta: null, description: '读取 ' + platform } }; }, greet: async () => { used.push(platform + ' greet'); return { status: 'success' }; } };
  };
  const live = { boss: browser('boss', boss, 'https://www.zhipin.com/web/geek/jobs'), zhaopin: browser('zhaopin', zhaopin, 'https://www.zhaopin.com/jobs/', { companyMeta: { industry: null, funding: null, size: '20-99人' }, description: '负责合成服务', descriptionUnavailable: null }) };
  const applications = s.keep(await openBossApplications(s.facility, s.profile, { list: () => [boss] }, live.boss, {}, { accounts: { list: () => [zhaopin] }, browser: live.zhaopin }));
  const collect = account => applications.collect({ accountRecordId: account.id, environment: 'live' });
  return { ...s, boss, zhaopin, live, applications, collect, used };
}

test('positions of both platforms are kept apart and a Zhaopin position arrives with its description', async t => {
  const s = await fixture(t); await s.collect(s.boss); const { jobs } = await s.collect(s.zhaopin);
  const [zhaopin] = jobs.filter(job => job.platform === 'zhaopin'), [boss] = jobs.filter(job => job !== zhaopin);
  assert.equal(jobs.length, 2); assert.equal('platform' in boss, false); assert.equal(boss.detail, null);
  assert.deepEqual([zhaopin.detail.description, zhaopin.salary, zhaopin.companyMeta.size], ['负责合成服务', '2-3万', '20-99人']);
  assert.deepEqual(s.used, ['boss jobs', 'zhaopin jobs']);
  await s.applications.detail({ jobId: zhaopin.id }); assert.equal(s.used.at(-1), 'zhaopin detail');
  // A link of the other platform is never an official one.
  s.live.zhaopin.item.url = 'https://www.zhipin.com/job_detail/one.html'; await assert.rejects(s.collect(s.zhaopin), { code: 'applications/invalid-target' });
});

test('one batch judges and drafts for both platforms, and nothing can be sent to Zhaopin', async t => {
  const s = await fixture(t), list = () => [s.boss, s.zhaopin], owners = [], seen = [];
  await s.collect(s.boss); const jobs = (await s.collect(s.zhaopin)).jobs, zhaopin = jobs.find(job => job.platform);
  const plans = s.keep(await openPlanStore(s.facility, s.profile)), materials = s.keep(await openPersonalMaterials(s.facility, s.profile, {})), ctx = { get: name => name === 'agentDefaultModel' ? { currentSelection: () => ({ provider: 'synthetic', model: 'default' }) } : undefined };
  const online = { latestResume(owner) { owners.push(owner); return { id: 'r', observedAt: new Date().toISOString(), snapshot: { fields: { advantage: '合成经历' }, work: [], projects: [], education: [] } }; }, async inspect() { throw Error('must stay saved'); } };
  const fit = s.keep(await openJobFit(s.facility, s.profile, s.applications, { list }, {}, materials, plans, ctx, online, async (_ctx, input) => { seen.push(input.resume); return { direction: 'primary', summary: '合成', reason: '合成', matches: [], gaps: [], cautions: [] }; }));
  const run = await fit.assess({ id: randomUUID(), jobIds: jobs.map(job => job.id) });
  assert.deepEqual([run.ready, run.failed], [2, 0]); assert.deepEqual(new Set(owners), new Set(['合成 boss'])); assert.ok(seen.every(text => text.includes('合成经历')));
  // The description was already there, so only the BOSS position was opened.
  assert.deepEqual(s.used.filter(item => item.endsWith('detail')), ['boss detail']);

  const { actionScope } = plans.list().rules; await plans.saveRules({ rules: { actionScope, maxBatch: 10, maxFollowUps: 2, exclusions: [], replyRules: [], greetings: [{ id: randomUUID(), fit: '合成', text: '您好，想了解这个岗位。' }] }, expectedRevision: 0, scopeConfirmed: true });
  const openings = s.keep(await openJobOpenings(s.facility, s.profile, s.applications, { list }, {}, materials, plans, ctx, undefined, async () => ({ greeting: 0, line: '', quote: '' }), s.live.boss));
  assert.equal((await openings.generate({ id: randomUUID(), jobIds: jobs.map(job => job.id) })).rows.filter(row => row.state === 'prepared').length, 2);
  const draft = openings.list().drafts.find(item => item.jobId === zhaopin.id);
  await assert.rejects(openings.send({ id: draft.id, expectedRevision: draft.revision, text: draft.text, confirmed: true }), { code: 'openings/unavailable' });
  assert.equal(openings.list().drafts.find(item => item.id === draft.id).state, 'prepared'); assert.ok(!s.used.some(item => item.endsWith('greet')));
});

test('the account checks of two platforms use separate records', async t => {
  const s = await runtime(t), observed = url => ({ foreground: true, url, login: 'observed', displayName: '合成账号', intentState: 'read', intents: [{ key: '0', text: '合成', role: '合成职位', city: '合成城市', salary: '面议' }], attachmentState: 'unknown', attachments: [], reason: '' });
  const browser = url => ({ open: async () => ({ spaceId: 1, page: 'p1' }), read: async () => observed(url), handoff: async () => {} }), permittedScope = 'identity-intents-attachment-names-read-only';
  const boss = s.keep(await openBossAccount(s.facility, s.profile, browser('https://www.zhipin.com/web/geek/resume')));
  const zhaopin = s.keep(await openBossAccount(s.facility, s.profile, browser('https://i.zhaopin.com/resume'), 'zhaopin'));
  const id = randomUUID(); await zhaopin.open({ id, permittedScope }); const read = await zhaopin.read({ id, expectedRevision: 1, permittedScope });
  assert.equal(read.state, 'observed'); assert.deepEqual(zhaopin.list().map(item => item.platform), ['zhaopin']); assert.deepEqual(boss.list(), []);
  const other = randomUUID(); await boss.open({ id: other, permittedScope });
  assert.equal((await boss.read({ id: other, expectedRevision: 1, permittedScope })).state, 'observed');
});
