import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import { readBossDOM } from '../docs/prototypes/workbench/boss-dom.js';

const requirePlugin = createRequire(new URL('../docs/prototypes/workbench/package.json', import.meta.url));
const { parseHTML } = await import(pathToFileURL(requirePlugin.resolve('linkedom')).href);
const fixture = readFileSync(new URL('./fixtures/boss-resume.html', import.meta.url), 'utf8');
function observe(html = fixture, focused = true) {
  const { document } = parseHTML(html);
  const visibleText = element => [...element.childNodes].map(node => node.nodeType === 3 ? node.textContent : node.nodeType === 1 && !node.closest('[hidden]') ? visibleText(node) : '').join('');
  for (const element of document.querySelectorAll('*')) {
    element.getClientRects = () => element.closest('[hidden]') ? [] : [{ width: 10, height: 10 }];
    Object.defineProperty(element, 'innerText', { get: () => visibleText(element) });
  }
  document.visibilityState = 'visible'; document.hasFocus = () => focused;
  return structuredClone(runInNewContext('(' + readBossDOM.toString() + ')()', { document, location: { origin: 'https://www.zhipin.com', pathname: '/web/geek/resume' }, getComputedStyle: () => ({ visibility: 'visible' }) }));
}

test('real-page-shaped synthetic DOM preserves every intent, nonnumeric salary and attachment name without reading file contents', () => {
  const value = observe();
  assert.equal(value.login, 'observed'); assert.equal(value.displayName, 'Synthetic Account A');
  assert.equal(value.intentState, 'read'); assert.equal(value.intents.length, 2);
  assert.equal(value.intents[0].role, 'Synthetic Role Alpha'); assert.equal(value.intents[0].salary, '面议'); assert.equal(value.intents[1].city, 'Fixture City B');
  assert.deepEqual(value.attachments, [{ name: 'synthetic-account.pdf', readable: false }]);
  assert.ok(!value.intents[0].text.includes('编辑')); assert.equal(value.attachmentState, 'identified');
});

test('navigation and resume identity mismatch rejects all account-scoped data', () => {
  const value = observe(fixture.replace('<p class="name">Synthetic Account A', '<p class="name">Synthetic Account B'));
  assert.equal(value.login, 'unknown'); assert.equal(value.displayName, ''); assert.deepEqual(value.intents, []); assert.deepEqual(value.attachments, []);
});

test('generic account controls are not identities and incomplete fields remain unknown', () => {
  const value = observe('<html><body><nav class="nav-figure"><span class="label-text">我的</span></nav></body></html>');
  assert.equal(value.login, 'unknown');
  const incomplete = observe(fixture.replace('<span class="split-line city-item">Fixture City A</span>', ''));
  assert.equal(incomplete.intentState, 'unknown'); assert.equal(incomplete.intents[0].city, '');
});

test('an upload button alone cannot prove absence; only explicit attachment-empty text proves missing', () => {
  const uploadOnly = '<html><body><nav class="nav-figure"><span class="label-text">Synthetic Account</span></nav><aside class="resume-attachment"><h3>附件简历</h3><button>上传附件简历</button></aside></body></html>';
  assert.equal(observe(uploadOnly).attachmentState, 'unknown');
  assert.equal(observe(uploadOnly.replace('<button>上传附件简历</button>', '<p>暂未上传附件简历</p>')).attachmentState, 'missing');
});

test('unrecognized intent structure never passes as an observed empty requirement', () => {
  const unknown = observe(fixture.replaceAll('expect-list-item', 'changed-list').replaceAll('annex-content', 'changed-attachment'));
  assert.equal(unknown.intentState, 'unknown'); assert.equal(unknown.attachmentState, 'unknown');
});

test('loss of DOM foreground conditions returns no identity, intents or attachments', () => {
  const value = observe(fixture, false);
  assert.equal(value.foreground, false); assert.equal(value.displayName, ''); assert.deepEqual(value.intents, []); assert.deepEqual(value.attachments, []);
});
