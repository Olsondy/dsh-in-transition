const workspace = 'BOSS 工作台';
/** Name prefix of the window opened for an account check. */
export const accountSpace = 'BOSS 只读核对 ';

/**
 * The page for one BOSS operation. The login lives in the Ego profile, not in a window, so when the
 * account-check window was closed the workbench reopens its own; callers still verify the identity.
 */
export async function bossPage(session, { listTaskSpaces, taskSpace, takeOverTaskSpace }) {
  const spaces = await listTaskSpaces();
  const enter = entry => entry.ownership === 'agentDelegatedToUser' ? takeOverTaskSpace(entry.id) : taskSpace(entry.id);
  const has = async (task, label) => !task.pages || (await task.pages()).some(page => page.label === label);
  // Ego reuses space numbers, so a saved number alone may now point at somebody else's window.
  const saved = spaces.find(item => item.id === session.spaceId && item.name?.startsWith(accountSpace) && item.ownership !== 'user');
  if (saved) {
    const task = await enter(saved);
    if (await has(task, session.page)) return { task, page: task.page(session.page) };
  }
  // Consecutive operations (read a chat, then send in it) must land on the same page.
  const own = spaces.find(item => item.name === workspace);
  if (own && own.ownership !== 'user') {
    const task = await enter(own);
    return { task, page: await has(task, 'p2') ? task.page('p2') : await task.newPage() };
  }
  const task = await taskSpace(own ? workspace + ' ' + Date.now() : workspace);
  return { task, page: await task.newPage() };
}
