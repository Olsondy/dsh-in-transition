import { runEgoScript } from './ego-task-driver.js';

export function createBossLiveBrowser(run = runEgoScript) {
  const invoke = (operation, session, payload, signal) => run('const {performBossOperation}=await import(' + JSON.stringify(new URL('./boss-live-operations.js', import.meta.url).href) + ');const value=await performBossOperation(' + JSON.stringify({ operation, session, ...payload }) + ',{taskSpace,listTaskSpaces,takeOverTaskSpace});console.log(\'JOB_TASK_RESULT:\'+JSON.stringify(value));', signal, 45000);
  return {
    // Owns its page, so it works even after the account-check window was closed.
    greet: (input, signal) => run('const {sendBossGreeting}=await import(' + JSON.stringify(new URL('./boss-greeting.js', import.meta.url).href) + ');const value=await sendBossGreeting(' + JSON.stringify(input) + ',{taskSpace});console.log(\'JOB_TASK_RESULT:\'+JSON.stringify(value));', signal, 90000),
    intent: (session, signal) => invoke('intent', session, {}, signal),
    async jobs(session, query, signal) {
      try { return await invoke('jobs', session, { query }, signal); }
      catch {
        const error = Error('无法确认本次岗位与城市筛选，未保存岗位。请在平台与规则重新打开 BOSS、读取并核对账号与意向后重试；不会使用默认推荐流。');
        error.code = 'applications/query-unconfirmed'; throw error;
      }
    },
    attachments: (session, signal) => invoke('attachments', session, {}, signal),
    detail: (session, job, signal) => invoke('detail', session, { job }, signal),
    observeAction: (session, job, kind, signal) => invoke('action-before', session, { job, kind }, signal),
    dispatch: (session, job, kind, source, signal) => invoke('dispatch', session, { job, kind, source }, signal),
    reconcile: (session, job, kind, source, signal) => invoke('reconcile', session, { job, kind, source }, signal),
    conversations: (session, signal) => invoke('conversations', session, {}, signal),
    conversation: (session, descriptor, signal) => invoke('conversation', session, { descriptor }, signal),
    send: (session, descriptor, expectedMessages, text, signal, context) => invoke('send', session, { descriptor, expectedMessages, text, context }, signal),
  };
}
