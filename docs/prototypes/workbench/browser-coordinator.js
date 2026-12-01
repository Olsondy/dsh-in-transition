export const browserLocks = new Set();

export function acquireBrowser() {
  if (browserLocks.has('default')) {
    const error = new Error('共享 Ego 仍有在途操作，请结束或暂停后再主动重试。');
    error.code = 'boss/browser-busy';
    throw error;
  }
  browserLocks.add('default');
  return () => browserLocks.delete('default');
}
