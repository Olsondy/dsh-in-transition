export function readBossMessagesDOM() {
  const visible = element => !!element && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';
  const nodes = (selector, root = document) => [...root.querySelectorAll(selector)].filter(visible);
  const text = element => element?.innerText?.trim().slice(0, 2000) || '';
  // Reading works in a minimized window; only outbound actions require focus.
  const foreground = document.visibilityState === 'visible';
  const result = { foreground, identity: '', verification: false, rows: [], selected: null };
  if (!foreground) return result;
  result.identity = text(nodes('.nav-figure .label-text')[0]);
  result.verification = /安全验证|请完成验证|访问异常/.test(document.body.innerText);
  if (!result.identity || result.verification) return result;
  const descriptor = row => {
    const spans = nodes('.name-box > span', row), image = row.querySelector('.figure img');
    let avatar = ''; try { const url = new URL(image?.src, location.href); if (/^https?:$/.test(url.protocol)) avatar = (url.origin + url.pathname).slice(0, 1000); } catch {}
    return { name: text(row.querySelector('.name-text')), company: text(spans[1]), title: text(spans[2]), avatar };
  };
  result.rows = nodes('.friend-content-warp').slice(0, 30).map(row => ({ descriptor: descriptor(row), preview: text(row.querySelector('.last-msg-text')), time: text(row.querySelector('.time')), outgoing: !!row.querySelector('.message-status') })).filter(item => item.descriptor.name && item.descriptor.avatar);
  const header = nodes('.top-info-content .base-info')[0];
  if (!header) return result;
  const name = text(header.querySelector('.name-text')), company = text(nodes(':scope > span:not(.base-title)', header)[0]), title = text(header.querySelector('.base-title'));
  const matching = result.rows.filter(item => item.descriptor.name === name && item.descriptor.company === company && item.descriptor.title === title);
  if (matching.length !== 1) return result;
  // BOSS writes the request for a resume itself, as a card under the recruiter's picture: it has a title and buttons, but no message text.
  const request = element => element.querySelector('.dialog-icon.resume') && element.querySelector('.message-card-top-title');
  const messages = nodes('.chat-record .message-item').slice(-12).map(element => ({ direction: request(element) ? 'system' : element.classList.contains('item-friend') ? 'incoming' : element.classList.contains('item-myself') || element.classList.contains('item-my') ? 'outgoing' : 'system', text: text(request(element) || element.querySelector('.text-content') || element.querySelector('.text')), time: text(element.querySelector('.time')), failed: !!element.querySelector('.send-failed,.status-failed') })).filter(item => item.text);
  result.selected = { descriptor: matching[0].descriptor, positionTitle: text(nodes('.chat-position-content .position-name')[0]), salary: text(nodes('.chat-position-content .salary')[0]), city: text(nodes('.chat-position-content .city')[0]), ended: /职位已关闭|职位已下线|已拒绝/.test(text(nodes('.chat-position-content')[0])), messages };
  return result;
}
