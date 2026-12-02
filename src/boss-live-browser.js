import { runEgoScript } from './ego-task-driver.js';

export function createBossLiveBrowser(run = runEgoScript) {
  const invoke = (operation, session, payload, signal) => run('const {performBossOperation}=await import(' + JSON.stringify(new URL('./boss-live-operations.js', import.meta.url).href) + ');const value=await performBossOperation(' + JSON.stringify({ operation, session, ...payload }) + ',{taskSpace,listTaskSpaces,takeOverTaskSpace});console.log(\'JOB_TASK_RESULT:\'+JSON.stringify(value));', signal);
  return {
    intent: (session, signal) => invoke('intent', session, {}, signal),
    jobs: (session, signal) => invoke('jobs', session, {}, signal),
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
