import { readBossJobsDOM } from './boss-jobs-dom.js';
import { readBossMessagesDOM } from './boss-messages-dom.js';
import { readBossDOM } from './boss-dom.js';
import { createHash } from 'node:crypto';
import { jobQuerySchema, readBossJobQueryDOM } from './boss-job-query.js';

export async function performBossOperation(input, helpers) {
  const entry = (await helpers.listTaskSpaces()).find(item => item.id === input.session.spaceId);
  if (!entry) throw Error('session-missing');
  const task = entry.ownership === 'agentDelegatedToUser' ? await helpers.takeOverTaskSpace(entry.id) : await helpers.taskSpace(entry.id);
  let page = task.page(input.session.page);
  const guard = async identity => {
    const valid = await page.evaluate(expected => location.origin === 'https://www.zhipin.com' && document.visibilityState === 'visible' && document.hasFocus() && !/安全验证|请完成验证|访问异常|行为异常/.test(document.body.innerText) && (!expected || document.querySelector('.nav-figure .label-text')?.innerText.trim() === expected), identity || null);
    if (!valid) throw Error('identity-origin-or-foreground-changed');
  };
  const navigate = async url => { const parsed = new URL(url); if (parsed.origin !== 'https://www.zhipin.com') throw Error('invalid-origin'); await page.goto(url, { timeout: 10000 }); await page.cdp('Page.bringToFront'); await guard(); };
  const validJob = job => { const url = new URL(job.url); if (url.origin !== 'https://www.zhipin.com' || url.pathname !== '/job_detail/' + job.platformId + '.html') throw Error('invalid-position'); };
  const readChat = () => page.evaluate(readBossMessagesDOM);
  const tokens = messages => messages.map(item => createHash('sha256').update(JSON.stringify(item)).digest('hex'));
  const linkedJob = async () => {
    if (!await page.evaluate(() => document.querySelector('.chat-position-content .right-content span')?.innerText.trim() === '查看职位')) return null;
    const pending = page.waitForEvent('popup', { timeout: 5000 }).catch(() => null);
    await page.click('loc=css:.chat-position-content .right-content span');
    const popup = await pending; if (!popup) return null;
    const url = new URL(await popup.url()), result = url.origin === 'https://www.zhipin.com' && /^\/job_detail\/[A-Za-z0-9_-]+\.html$/.test(url.pathname) ? url.origin + url.pathname : null;
    if (popup.openedBy === 'agent') await popup.close();
    await page.cdp('Page.bringToFront'); return result;
  };
  const enterChat = async job => {
    await guard(job.expectedIdentity);
    const canContinue = await page.evaluate(() => [...document.querySelectorAll('.btn-startchat')].filter(node => node.getClientRects().length && node.innerText.trim() === '继续沟通').length === 1);
    if (!canContinue) throw Error('existing-conversation-required');
    const pending = page.waitForEvent('popup', { timeout: 3000 }).catch(() => null);
    await page.click('loc=css:.btn-startchat:text-is("继续沟通")'); const popup = await pending; if (popup) page = popup;
    await page.waitForSelector('loc=css:#chat-input', { timeout: 7000 }); await guard(job.expectedIdentity);
    if (await linkedJob() !== job.url) throw Error('conversation-position-mismatch');
  };
  if (input.operation === 'intent') {
    await navigate('https://www.zhipin.com/web/geek/resume');
    await page.waitForFunction(() => !!document.querySelector('.resume-expectList,.resume-expect-item,.expect-item'), undefined, { timeout: 8000 });
    const value = await page.evaluate(readBossDOM);
    return { foreground: value.foreground, identity: value.displayName, verification: value.login === 'verification', intentState: value.intentState, intents: value.intents };
  }
  if (input.operation === 'jobs') {
    try {
      const query = jobQuerySchema.parse(input.query);
      // Re-read the selected account's platform intent before using its native entry.
      await navigate('https://www.zhipin.com/web/geek/resume');
      await page.waitForFunction(() => !!document.querySelector('.resume-expectList,.resume-expect-item,.expect-item'), undefined, { timeout: 8000 });
      await guard(query.expectedIdentity);
      const resume = await page.evaluate(readBossDOM), intent = resume.intents?.find(item => item.key === query.intent.key);
      if (resume.intentState !== 'read' || !intent || ['role', 'city', 'salary'].some(key => intent[key] !== query.intent[key])) throw Error('平台求职意向已变化，请重新读取并选择意向。');
      await navigate('https://www.zhipin.com/web/geek/jobs');
      await page.waitForFunction(() => !!document.querySelector('.expect-list .expect-item'), undefined, { timeout: 8000 });
      await guard(query.expectedIdentity);
      let filters = await page.evaluate(readBossJobQueryDOM, query.intent);
      if (filters.matches !== 1) throw Error('未找到唯一匹配岗位与城市的期望职位入口，已停止；不会读取默认推荐流。');
      const selector = await page.evaluate(expected => {
        const normalize = value => value.replace(/\s+/g, '').replace(/（/g, '(').replace(/）/g, ')');
        const nodes = [...document.querySelectorAll('.expect-list .expect-item')].filter(node => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden' && normalize((node.querySelector('.text-content') || node).innerText.trim()) === normalize(expected.role + '(' + expected.city + ')'));
        if (nodes.length !== 1) return null;
        const token = 'jw-' + crypto.randomUUID(); nodes[0].setAttribute('data-jw-expect', token); return '[data-jw-expect="' + token + '"]';
      }, query.intent);
      if (!selector) throw Error('期望职位入口已变化，未读取岗位。');
      const before = await page.evaluate(() => [...document.querySelectorAll('.job-card-box a[href*="/job_detail/"],.job-card-wrapper a[href*="/job_detail/"]')].map(node => node.getAttribute('href')).join('|'));
      const wasActive = filters.active;
      await page.click('loc=css:' + selector);
      await page.waitForFunction(() => document.querySelectorAll('.expect-list .expect-item.active').length === 1 && !document.querySelector('.c-expect-select .synthesis.active') && !document.querySelector('.job-list-loading,.loading-wrap')?.getClientRects().length, undefined, { timeout: 8000 });
      filters = await page.evaluate(readBossJobQueryDOM, query.intent);
      if (!filters.active) throw Error('岗位与城市筛选未生效，未读取岗位。');
      if (!wasActive) await page.waitForFunction(previous => [...document.querySelectorAll('.job-card-box a[href*="/job_detail/"],.job-card-wrapper a[href*="/job_detail/"]')].map(node => node.getAttribute('href')).join('|') !== previous && !!document.querySelector('.job-card-box,.job-card-wrapper'), before, { timeout: 8000 });
      let salary = { status: 'not-applied', label: '', reason: '平台无精确薪资档位，未额外筛选薪资。' };
      const option = filters.salaryOption || (!filters.salaryUnrestricted ? filters.salaryReset : null);
      if (option) {
        await guard(query.expectedIdentity);
        const alreadyApplied = filters.salaryOption ? filters.selectedLabel === option.label : filters.salaryUnrestricted;
        if (!alreadyApplied) {
          const previous = await page.evaluate(() => [...document.querySelectorAll('.job-card-box a[href*="/job_detail/"],.job-card-wrapper a[href*="/job_detail/"]')].map(node => node.getAttribute('href')).join('|'));
          await page.hover('loc=css:' + filters.salaryOpen);
          await page.click('loc=css:' + option.selector);
          await page.waitForFunction(label => [...document.querySelectorAll('.condition-filter-select')].some(node => node.querySelector('[ka^="sel-job-rec-salary-"]') && (label === '不限' ? ['薪资待遇', '不限'].includes(node.querySelector('.current-select')?.innerText.trim()) : node.querySelector('.current-select')?.innerText.trim() === label)), option.label, { timeout: 8000 });
          await page.waitForFunction(before => [...document.querySelectorAll('.job-card-box a[href*="/job_detail/"],.job-card-wrapper a[href*="/job_detail/"]')].map(node => node.getAttribute('href')).join('|') !== before && !!document.querySelector('.job-card-box,.job-card-wrapper'), previous, { timeout: 8000 });
        }
        if (filters.salaryOption) salary = { status: 'applied', label: option.label, reason: '' };
      } else if (!filters.salaryUnrestricted) throw Error('无法清除旧薪资筛选，未读取岗位。');
      await page.waitForFunction(() => !!document.querySelector('.job-card-box,.job-card-wrapper'), undefined, { timeout: 8000 });
      await guard(query.expectedIdentity);
      // Read filters and cards together so a later selection change cannot mix the two.
      const readResult = new Function('intent', 'const filters = (' + readBossJobQueryDOM.toString() + ')(intent); const jobs = (' + readBossJobsDOM.toString() + ')("jobs"); return { filters, ...jobs };');
      const value = await page.evaluate(readResult, query.intent);
      if (!value.filters.active || salary.status === 'applied' && value.filters.selectedLabel !== salary.label || salary.status === 'not-applied' && !value.filters.salaryUnrestricted) throw Error('岗位、城市或薪资筛选回读不一致，未保存岗位。');
      const { filters: confirmed, ...observed } = value;
      return { ...observed, querySource: { query, source: 'native-expectation', url: confirmed.url, observedAt: new Date().toISOString(), role: confirmed.role, city: confirmed.city, salary } };
    } catch {
      const error = Error('无法回读确认所选期望职位、城市或薪资筛选，未保存岗位；请核对平台意向与可见页面，不会回落默认推荐流。');
      error.code = 'applications/query-unconfirmed'; throw error;
    }
  }
  if (input.operation === 'attachments') { await navigate('https://www.zhipin.com/web/geek/resume'); await page.waitForSelector('loc=css:.resume-attachment', { timeout: 8000 }); return page.evaluate(readBossJobsDOM, 'attachments'); }
  if (input.operation === 'detail') { validJob(input.job); await navigate(input.job.url); await page.waitForSelector('loc=css:.job-primary', { timeout: 7000 }); return page.evaluate(readBossJobsDOM, 'detail'); }
  if (input.operation === 'action-before') {
    validJob(input.job); await navigate(input.job.url); await enterChat(input.job); const value = await readChat();
    return { foreground: value.foreground, identity: value.identity, platformId: input.job.platformId, messageTokens: tokens(value.selected?.messages || []) };
  }
  if (input.operation === 'conversations' || input.operation === 'conversation') {
    await navigate('https://www.zhipin.com/web/geek/chat'); await page.waitForFunction(() => !!document.querySelector('.friend-content-warp'), undefined, { timeout: 8000 });
    let value = await readChat();
    if (input.operation === 'conversation') {
      const selector = await page.evaluate(expected => {
        const visible=node=>node.getClientRects().length&&getComputedStyle(node).visibility!=='hidden',text=node=>node?.innerText?.trim().slice(0,2000)||'';
        const rows=[...document.querySelectorAll('.friend-content-warp')].filter(visible).filter(row=>{const spans=[...row.querySelectorAll('.name-box > span')].filter(visible);let avatar='';try{const url=new URL(row.querySelector('.figure img')?.src,location.href);avatar=(url.origin+url.pathname).slice(0,1000);}catch{}return JSON.stringify({name:text(row.querySelector('.name-text')),company:text(spans[1]),title:text(spans[2]),avatar})===JSON.stringify(expected);});
        if(rows.length!==1)return null;const key='jw-'+crypto.randomUUID();rows[0].setAttribute('data-jw-recipient',key);return '[data-jw-recipient='+key+']';
      },input.descriptor);
      if (!selector) throw Error('recipient-changed');
      await page.click('loc=css:'+selector);
      await page.waitForFunction(expected=>{const header=document.querySelector('.top-info-content .base-info'),text=node=>node?.innerText?.trim()||'';return header&&text(header.querySelector('.name-text'))===expected.name&&text([...header.querySelectorAll(':scope > span:not(.base-title)')].find(node=>node.getClientRects().length))===expected.company&&text(header.querySelector('.base-title'))===expected.title;},input.descriptor,{timeout:7000});
      await guard(); value = await readChat();
      if (JSON.stringify(value.selected?.descriptor) !== JSON.stringify(input.descriptor)) throw Error('recipient-changed');
      value.jobUrl = await linkedJob();
    }
    return value;
  }
  if (input.operation === 'send') {
    await guard(input.context?.expectedIdentity);
    const before = await readChat();
    if (JSON.stringify(before.selected?.descriptor) !== JSON.stringify(input.descriptor) || JSON.stringify(before.selected?.messages) !== JSON.stringify(input.expectedMessages) || !input.context?.expectedJobUrl || await linkedJob() !== input.context.expectedJobUrl) throw Error('stale-conversation');
    await page.fill('loc=css:#chat-input', input.text);
    const filled = await readChat(); await guard(input.context.expectedIdentity);
    if (JSON.stringify(filled.selected?.messages) !== JSON.stringify(before.selected.messages) || JSON.stringify(filled.selected?.descriptor) !== JSON.stringify(input.descriptor)) throw Error('stale-conversation');
    await page.click('loc=css:button.btn-send:not(.disabled)');
    try { await page.waitForFunction(text => [...document.querySelectorAll('.message-item.item-myself .text-content,.message-item.item-my .text-content')].some(node => node.innerText.trim() === text), input.text, { timeout: 7000 }); } catch {}
    return readChat();
  }
  if (input.operation === 'reconcile') {
    validJob(input.job); await navigate(input.job.url); const value = await page.evaluate(readBossJobsDOM, 'detail');
    if (input.kind === 'contact') return { ...value, platformId: input.job.platformId, status: value.detail?.contacted ? 'success' : value.detail?.contactAvailable ? 'absent' : 'unknown' };
    await enterChat(input.job); const observed = await readChat(), before = new Set(input.job.beforeTokens || []);
    const fresh = (observed.selected?.messages || []).filter(item => item.direction === 'outgoing' && !item.failed && !before.has(tokens([item])[0]));
    const found = before.size > 0 && (input.kind === 'online' ? fresh.some(item => /发送了.*在线简历|我的在线简历/.test(item.text)) : fresh.some(item => input.source?.name && item.text.includes(input.source.name)));
    return { foreground: observed.foreground, identity: observed.identity, platformId: input.job.platformId, status: found ? 'success' : 'unknown' };
  }
  if (input.operation !== 'dispatch') throw Error('unsupported-operation');
  validJob(input.job); await guard(input.job.expectedIdentity); let dispatched = false;
  const response = async (status, reason = '') => ({ foreground: await page.evaluate(() => document.visibilityState === 'visible' && document.hasFocus()), identity: await page.evaluate(() => document.querySelector('.nav-figure .label-text')?.innerText.trim() || ''), platformId: input.job.platformId, receipt: input.kind, status, reason });
  try {
    if (input.kind === 'contact') {
      if (new URL(await page.url()).origin + new URL(await page.url()).pathname !== input.job.url) throw Error('position-changed');
      const before = await page.evaluate(readBossJobsDOM, 'detail');
      if (!before.detail?.contactAvailable || before.detail.closed) return response('blocked', '当前页面不能新建沟通，未重复联系。');
      dispatched = true; await page.click('loc=css:.btn-startchat:text-is("立即沟通")');
      try { await page.waitForFunction(() => location.pathname.startsWith('/web/geek/chat') || [...document.querySelectorAll('.btn-startchat')].some(node => node.innerText.trim() === '继续沟通'), undefined, { timeout: 5000 }); } catch {}
      await navigate(input.job.url); const after = await page.evaluate(readBossJobsDOM, 'detail');
      return response(after.detail?.contacted ? 'success' : 'unknown');
    }
    return response('blocked', 'BOSS 简历来源选择与最终发送控件尚未完成实页核对，未点击发简历入口；请本人在官方页面处理，不能以受控回执代替真实发出。');
  } catch { return response(dispatched ? 'unknown' : 'blocked', '当前页面、来源或回执尚未核实；已停止后续派发，请到原页面核对。'); }
}
