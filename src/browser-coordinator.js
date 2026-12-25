export const browserLocks = new Set();
let holder = null, yieldHolder = null;

/** Whether the shared browser is available. A quiet read gives way to whatever the owner starts. */
export function freeBrowser() {
  if (browserLocks.has('default') && yieldHolder) { const stop = yieldHolder; holder = yieldHolder = null; browserLocks.delete('default'); stop(); }
  return !browserLocks.has('default');
}

/** @param onYield - given only by a quiet read: stops it when another operation needs the browser. */
export function acquireBrowser(onYield = null) {
  if (!freeBrowser()) {
    const error = new Error('共享 Ego 仍有在途操作，请结束或暂停后再主动重试。');
    error.code = 'boss/browser-busy';
    throw error;
  }
  const token = {}; browserLocks.add('default'); holder = token; yieldHolder = onYield;
  return () => { if (holder === token) { holder = yieldHolder = null; browserLocks.delete('default'); } };
}
