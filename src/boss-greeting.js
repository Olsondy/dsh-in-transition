import { readBossJobsDOM } from './boss-jobs-dom.js';
import { readBossMessagesDOM } from './boss-messages-dom.js';
import { bringForward } from './ego-foreground.js';

const origin = 'https://www.zhipin.com';
const compact = text => (text || '').replace(/\s+/g, '');

/**
 * Sends one owner-confirmed greeting to one position in a visible Ego page.
 * Before the first click every mismatch is `blocked`. Afterwards the result says how far it got:
 * `connected` (chat opened, nothing sent), `success`, or `unknown` (must be checked by the owner).
 */
export async function sendBossGreeting(input, { taskSpace, settleMs = 1500, receiptMs = 8000 }) {
  const { job, text, expectedIdentity, rehearse = false } = input;
  const target = new URL(job.url);
  if (target.origin !== origin || target.pathname !== '/job_detail/' + job.platformId + '.html') return { status: 'blocked', reason: '岗位链接不符，未发送。' };
  const task = await taskSpace('BOSS 发送招呼语 ' + input.id);
  let page = await task.newPage(), stage = 'before';
  const stop = reason => { throw Object.assign(Error(reason), { reason }); };
  const guard = async () => {
    const seen = await page.evaluate(() => ({ origin: location.origin, foreground: document.visibilityState === 'visible' && document.hasFocus(), identity: document.querySelector('.nav-figure .label-text')?.innerText.trim() || '', verification: /安全验证|请完成验证|访问异常|行为异常/.test(document.body.innerText) }));
    if (seen.origin !== origin) stop('页面已离开 BOSS。');
    if (seen.verification) stop('BOSS 要求安全验证，请在 Ego 中完成。');
    if (!seen.identity) stop('BOSS 未登录，请在「平台与规则」重新打开并登录。');
    if (seen.identity !== expectedIdentity) stop('当前 BOSS 账号与已核对的账号不同。');
    if (!seen.foreground) stop('Ego 页面不在前台，请保持可见。');
  };
  const go = async (url, selector) => {
    await page.goto(url, { timeout: 12000 }); await bringForward(page);
    await page.waitForFunction(value => !!document.querySelector(value) && !!document.querySelector('.nav-figure .label-text'), selector, { timeout: 8000 }).catch(() => {});
    await guard();
  };
  const buttons = () => page.evaluate(() => [...document.querySelectorAll('a.btn-startchat')].filter(node => node.getClientRects().length).map((node, index) => { if (!index) node.setAttribute('data-jw-chat', '1'); return node.innerText.trim(); }));
  const chatOpen = () => page.evaluate(() => location.pathname === '/web/geek/chat');
  const linkedJob = async () => {
    const pending = page.waitForEvent('popup', { timeout: 5000 }).catch(() => null);
    await page.click('loc=css:.chat-position-content .right-content span');
    const popup = await pending; if (!popup) return '';
    const url = new URL(await popup.url()); await popup.close(); await bringForward(page);
    return url.origin + url.pathname;
  };
  const enterExisting = async () => {
    const pending = page.waitForEvent('popup', { timeout: 3000 }).catch(() => null);
    await page.click('loc=css:[data-jw-chat]'); const popup = await pending; if (popup) page = popup;
  };
  const run = async () => {
    // With the platform greeting enabled, opening a chat would send words the owner never reviewed.
    await go(origin + '/web/geek/notify-set?type=greetSet', '.greeting-container .ui-switch');
    const readSwitch = () => page.evaluate(() => { const nodes = [...document.querySelectorAll('.greeting-container .ui-switch')]; return nodes.length === 1 ? nodes[0].className.trim() : null; });
    const first = await readSwitch(); await new Promise(resolve => setTimeout(resolve, settleMs)); const settled = await readSwitch();
    if (first === null || settled === null) stop('未能读取 BOSS 自带招呼语的开关状态。');
    if (settled !== 'ui-switch') stop('BOSS 自带招呼语已开启，会先自动发出；请在 BOSS「消息通知 → 设置打招呼语」关闭后重试。');
    await go(job.url, '.job-primary');
    const { detail } = await page.evaluate(readBossJobsDOM, 'detail');
    if (!detail || detail.platformId !== job.platformId || compact(detail.title) !== compact(job.title) || compact(detail.company) !== compact(job.company)) stop('岗位页的职位或公司与工作台记录不符。');
    if (detail.closed) stop('岗位已关闭。');
    const labels = await buttons();
    if (labels.length !== 1 || !['立即沟通', '继续沟通'].includes(labels[0])) stop('未找到唯一的沟通按钮。');
    if (rehearse) return { status: 'rehearsed', reason: labels[0] };
    if (labels[0] === '立即沟通') {
      stage = 'clicked';
      await page.click('loc=css:[data-jw-chat]');
      await page.waitForFunction(() => location.pathname === '/web/geek/chat' || !!document.querySelector('.greet-boss-pop') || [...document.querySelectorAll('a.btn-startchat')].some(node => node.innerText.trim() === '继续沟通') || [...document.querySelectorAll('.greet-pop')].some(node => node.getClientRects().length), undefined, { timeout: 10000 });
      if (await page.evaluate(() => !!document.querySelector('.greet-boss-pop'))) { stage = 'connected'; stop('BOSS 已自动发出它自带的招呼语，工作台的内容未发送，请到 BOSS 查看。'); }
      if (!await chatOpen()) {
        if (!(await buttons()).includes('继续沟通')) { stage = 'before'; stop('BOSS 弹出提醒，未建立沟通；请在岗位页查看并处理。'); }
        stage = 'connected';
        await go(job.url, '.job-primary'); if ((await buttons())[0] !== '继续沟通') stop('未能进入聊天。'); await enterExisting();
      }
      stage = 'connected';
    } else { stage = 'connected'; await enterExisting(); }
    await page.waitForSelector('loc=css:#chat-input', { timeout: 10000 }); await bringForward(page);
    await page.waitForFunction(() => document.querySelector('.chat-position-content .right-content span')?.innerText.trim() === '查看职位', undefined, { timeout: 8000 });
    await guard();
    if (await linkedJob() !== target.origin + target.pathname) stop('聊天对应的岗位不符。');
    let chat = await page.evaluate(readBossMessagesDOM);
    if (!chat.selected) stop('未能唯一确认聊天对象。');
    if (chat.selected.messages.some(item => item.direction === 'outgoing')) { stage = 'existing'; stop('你已经和对方聊过，未重复发送。'); }
    await page.fill('loc=css:#chat-input', text);
    const typed = await page.evaluate(() => { const node = document.querySelector('#chat-input'); return node.value ?? node.innerText; });
    if (compact(typed) !== compact(text)) { await page.fill('loc=css:#chat-input', ''); stop('输入框内容与确认的全文不一致。'); }
    const recipient = JSON.stringify(chat.selected.descriptor); await guard();
    chat = await page.evaluate(readBossMessagesDOM);
    if (JSON.stringify(chat.selected?.descriptor) !== recipient) stop('聊天对象已变化。');
    stage = 'sending';
    await page.click('loc=css:button.btn-send:not(.disabled)');
    const wanted = compact(text), deadline = Date.now() + receiptMs;
    for (;;) {
      chat = await page.evaluate(readBossMessagesDOM);
      const sent = chat.selected?.messages.filter(item => item.direction === 'outgoing' && compact(item.text) === wanted) || [];
      if (JSON.stringify(chat.selected?.descriptor) === recipient && sent.some(item => !item.failed)) return { status: 'success', reason: '', recipient: chat.selected.descriptor.name };
      if (Date.now() > deadline) stop(sent.length ? 'BOSS 显示发送失败，请到聊天页查看。' : '未看到已发出的消息，请到聊天页核对。');
      await new Promise(resolve => setTimeout(resolve, 400));
    }
  };
  let result;
  try { result = await run(); }
  catch (error) {
    const status = { before: 'blocked', existing: 'existing', connected: 'connected' }[stage] || 'unknown';
    const fallback = { blocked: 'BOSS 页面读取失败，未发送。', connected: '已打开聊天，但招呼语未发送。', unknown: '发送结果不确定，请到 BOSS 聊天页核对。' }[status];
    result = { status, reason: error.reason || fallback };
  }
  // Leave the page open whenever the owner has something to look at.
  await task.finish({ keep: ['unknown', 'connected', 'existing'].includes(result.status) ? [page.label] : [] }).catch(() => {});
  return result;
}
