/** Sending one attachment resume of the BOSS account from an open chat. The DOM readers run in the page, so they are self-contained. */

import { sameFile } from './resume-status.js';

/** Attachment resumes listed on the account's own resume page. */
export function readBossAttachmentsDOM() {
  const text = node => node?.innerText?.trim().slice(0, 500) || '';
  return [...document.querySelectorAll('.resume-attachment .annex-content')].filter(node => node.getClientRects().length).slice(0, 20)
    .map(node => ({ name: text(node.querySelector('.basis > a')), description: text(node.querySelector('.desc')) })).filter(file => file.name);
}

/**
 * The resume side of the open chat: whether BOSS offers the button, whether the recruiter's request still waits for an answer,
 * what BOSS recorded so far (`marks`, oldest first) and which of its own windows is open.
 */
export function readBossResumeDOM() {
  const visible = node => !!node && node.getClientRects().length > 0 && getComputedStyle(node).visibility !== 'hidden';
  const text = node => node?.innerText?.trim().slice(0, 500) || '', plain = node => text(node).replace(/\s+/g, '');
  const buttons = [...document.querySelectorAll('.chat-controls .toolbar-btn')].filter(node => visible(node) && node.textContent.trim() === '发简历');
  const items = [...document.querySelectorAll('.chat-record .message-item')], marks = [];
  for (const item of items) {
    if (!item.classList.contains('item-system')) continue;
    const said = plain(item), file = text(item.querySelector('.message-card-top-title')), mid = item.getAttribute('data-mid') || '';
    if (/附件简历请求已发送/.test(said)) marks.push({ mid, kind: 'requested', file: '' });
    else if (/您的附件简历.*已发送给(对方|Boss)/i.test(said)) marks.push({ mid, kind: 'delivered', file: '' });
    else if (/\.(pdf|docx?)$/i.test(file)) marks.push({ mid, kind: 'file', file });
  }
  // BOSS answers this very card, and sends at once, when its button is clicked while the card is still open.
  const asked = items.some(item => !item.classList.contains('item-myself') && !!item.querySelector('.dialog-icon.resume') && !item.querySelector('.geekboom-footer') && !!item.querySelector('.card-btn:not(.disabled)'));
  const picker = [...document.querySelectorAll('.choose-resume-dialog')].some(visible);
  return {
    available: buttons.length === 1 && !buttons[0].classList.contains('unable'), tip: buttons[0]?.getAttribute('aria-label') || '', asked, marks: marks.slice(-30),
    panel: [...document.querySelectorAll('.panel-resume')].some(visible),
    picker: picker ? [...document.querySelectorAll('.choose-resume-dialog li.list-item')].map(node => ({ name: text(node.querySelector('.resume-name')), description: text(node.querySelector('.item-desc')), selected: node.classList.contains('selected'), usable: !node.classList.contains('video-list-item') && !node.querySelector('.sensitive-words') })) : null,
  };
}

/** While a chat loads, BOSS shows the button as if a request were pending; a real state outlasts this wait. */
export async function readSettledResume(page, settleMs = 2000) {
  const deadline = Date.now() + settleMs;
  for (;;) {
    const value = await page.evaluate(readBossResumeDOM);
    if (value.available || Date.now() >= deadline) return value;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
}

/**
 * Sends the confirmed attachment to the chat that is already open.
 * `blocked`: nothing was sent. `sent`: BOSS wrote new lines into the chat, returned as `marks` with the chat itself. `unknown`: the owner has to check.
 * @param tools - guard, readChat and linkedJob of the page, shared with sending a reply.
 */
export async function sendBossResume(input, { page, guard, readChat, linkedJob }, { openMs = 7000, receiptMs = 9000, pollMs = 300 } = {}) {
  const { descriptor, file, single, direct, expectedIdentity, expectedJobUrl } = input;
  let sent = false, known = new Set();
  const stop = reason => { throw Object.assign(Error(reason), { reason }); };
  const look = () => page.evaluate(readBossResumeDOM);
  const news = state => state.marks.filter(mark => mark.kind !== 'file' && !known.has(mark.mid));
  const check = async () => {
    await guard(expectedIdentity, true);
    if (JSON.stringify((await readChat()).selected?.descriptor) !== JSON.stringify(descriptor)) stop('聊天对象已变化。');
    const state = await look();
    if (!state.available) stop('BOSS 现在不能在这个对话里发简历。');
    if (state.asked !== direct) stop(direct ? '对方的索要已经处理过，请重新确认。' : '对方刚刚索要了简历，请重新确认。');
    return state;
  };
  const until = async (ready, ms) => {
    for (const deadline = Date.now() + ms; ;) {
      const state = await look();
      if (ready(state)) return state;
      if (Date.now() >= deadline) return null;
      await new Promise(resolve => setTimeout(resolve, pollMs));
    }
  };
  const done = async state => ({ status: 'sent', reason: '', marks: state.marks, selected: (await readChat()).selected });
  const receipt = async () => {
    const state = await until(value => news(value).length > 0, receiptMs);
    return state ? done(state) : { status: 'unknown', reason: '没有看到 BOSS 的发送提示。', marks: [] };
  };
  try {
    await guard(expectedIdentity, true);
    if (!expectedJobUrl || await linkedJob() !== expectedJobUrl) stop('聊天对应的岗位已变化。');
    const before = await check();
    if (before.panel || before.picker) stop('BOSS 页面上已有打开的简历窗口，请关闭后重试。');
    known = new Set(before.marks.map(mark => mark.mid));
    const button = await page.evaluate(() => {
      const node = [...document.querySelectorAll('.chat-controls .toolbar-btn')].find(item => item.getClientRects().length && item.textContent.trim() === '发简历'), token = 'jw-' + crypto.randomUUID();
      node.setAttribute('data-jw-resume', token); return '[data-jw-resume="' + token + '"]';
    });
    // From this click on, only a window BOSS opens proves that nothing has been sent yet.
    sent = true;
    await page.click('loc=css:' + button);
    const opened = await until(state => state.panel || state.picker || news(state).length > 0, openMs);
    if (!opened) return { status: 'unknown', reason: 'BOSS 没有任何反应。', marks: [] };
    if (news(opened).length) return await done(opened);
    sent = false;
    if (opened.picker) {
      const index = opened.picker.findIndex(item => sameFile(item, file));
      if (index < 0 || opened.picker.filter(item => sameFile(item, file)).length !== 1) stop('BOSS 的列表里没有唯一找到这份附件。');
      if (!opened.picker[index].usable) stop('BOSS 限制发送这份附件。');
      await page.click('loc=css:.choose-resume-dialog li.list-item >> nth=' + index);
      const chosen = (await check()).picker?.filter(item => item.selected) || [];
      if (chosen.length !== 1 || !sameFile(chosen[0], file)) stop('没有选中确认的那份附件。');
    } else {
      // This window does not name the file, so it is only trusted when the account has a single one.
      if (!single) stop('BOSS 没有让选择附件。');
      if (!(await check()).panel) stop('BOSS 的确认框已关闭。');
    }
    sent = true;
    await page.click('loc=css:' + (opened.picker ? '.choose-resume-dialog .btn-confirm' : '.panel-resume .btns .btn-sure-v2'));
    return await receipt();
  } catch (error) {
    if (sent) return { status: 'unknown', reason: '发送过程中断。', marks: [] };
    // Leaves no half-finished window behind that a stray click could send from.
    await page.goto('https://www.zhipin.com/web/geek/chat', { timeout: 10000 }).catch(() => {});
    return { status: 'blocked', reason: error.reason || error.message, marks: [] };
  }
}
