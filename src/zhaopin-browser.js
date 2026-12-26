import { createAccountBrowser } from './boss-browser.js';
import { runEgoScript } from './ego-task-driver.js';
import { PLATFORMS } from './platforms.js';
import { readZhaopinAccountDOM } from './zhaopin-dom.js';
import { RESUME_URL, accountSpace } from './zhaopin-live-operations.js';

/** Twenty positions with their full descriptions. */
const MAX_BYTES = 1_048_576;

/** Opens the resume page; without a login Zhaopin leads to its own login page from there. */
export const createZhaopinAccountBrowser = (run = runEgoScript) => createAccountBrowser(run, {
  space: accountSpace, start: RESUME_URL,
  read: `const allowed=${JSON.stringify(PLATFORMS.zhaopin.origins)};const at=async()=>{const url=new URL(await page.url());if(!allowed.includes(url.origin))throw Error('origin-changed');return url;};await at();if(!await page.evaluate(()=>document.visibilityState==='visible'))throw Error('foreground-lost');let value=await page.evaluate(${readZhaopinAccountDOM.toString()});if(!['signed-out','verification'].includes(value.login)){await page.goto('${RESUME_URL}');await page.waitForFunction(()=>location.hostname==='passport.zhaopin.com'||(!!document.querySelector('.wanna-title__job-container .wanna-title__content-item')||/0\\s*\\/\\s*\\d/.test(document.querySelector('.purpose-section-title')?.innerText||''))&&!!document.querySelector('.zp-welcome__username'),undefined,{timeout:8000}).catch(()=>{});await at();value=await page.evaluate(${readZhaopinAccountDOM.toString()});}`,
});

export function createZhaopinLiveBrowser(run = runEgoScript) {
  const invoke = (operation, session, payload, signal, timeout) => run('const {performZhaopinOperation}=await import(' + JSON.stringify(new URL('./zhaopin-live-operations.js', import.meta.url).href) + ');const value=await performZhaopinOperation(' + JSON.stringify({ operation, session, ...payload }) + ',{taskSpace,listTaskSpaces,takeOverTaskSpace});console.log(\'JOB_TASK_RESULT:\'+JSON.stringify(value));', signal, timeout, MAX_BYTES);
  const REASON = { 'verification-required': '智联要求完成验证，请在 Ego 中处理后重试。', 'identity-changed': '智联登录的账号与已核对的不一致，请在平台与规则重新核对。', 'intent-changed': '智联的求职意向已变化，请在平台与规则重新读取并选择。' };
  return {
    async jobs(session, query, signal) {
      try { return await invoke('jobs', session, { query }, signal, 120000); }
      catch (cause) { throw Object.assign(Error(REASON[cause.reason] || '无法确认智联按所选意向给出岗位，未保存岗位。请稍后重试，或在平台与规则重新核对账号与意向。', { cause }), { code: 'applications/query-unconfirmed' }); }
    },
    detail: (session, job, signal) => invoke('detail', session, { job }, signal, 45000),
  };
}
