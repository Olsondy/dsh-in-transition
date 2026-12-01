import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { runtime, owner } from './helpers/runtime.mjs';
import { openResumeStore } from '../docs/prototypes/workbench/resume-store.js';
import { openPersonalMaterials, materialsHandler } from '../docs/prototypes/workbench/personal-materials.js';
import { parseResumeContent } from '../docs/prototypes/workbench/resume-parser.js';

const requirePlugin = createRequire(new URL('../docs/prototypes/workbench/package.json', import.meta.url));
const requireMammoth = createRequire(requirePlugin.resolve('mammoth'));
const { default: JSZip } = await import(pathToFileURL(requireMammoth.resolve('jszip')).href);
export async function docxFixture(text) {
  const archive = new JSZip();
  archive.file('[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  archive.file('_rels/.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  archive.file('word/document.xml', '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>' + text.replaceAll('&', '&amp;').replaceAll('<', '&lt;') + '</w:t></w:r></w:p></w:body></w:document>');
  return archive.generateAsync({ type: 'nodebuffer' });
}
function pdfFixture() {
  const stream = 'BT /F1 12 Tf 50 700 Td (Synthetic cache project) Tj ET';
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream'];
  let body = '%PDF-1.4\n'; const offsets = [0];
  objects.forEach((item, index) => { offsets.push(Buffer.byteLength(body)); body += (index + 1) + ' 0 obj\n' + item + '\nendobj\n'; });
  const xref = Buffer.byteLength(body);
  body += 'xref\n0 6\n0000000000 65535 f \n' + offsets.slice(1).map(offset => String(offset).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
  return Buffer.from(body);
}
const reference = record => ({ id: record.id, version: record.version });
const factInput = (material, value, extra = {}) => ({ id: randomUUID(), expectedVersion: 0, material: reference(material), label: '项目经历', value, scope: { purpose: 'reply', platform: 'boss', context: '*' }, confirmed: true, ...extra });
async function fixture(testContext) {
  const state = await runtime(testContext);
  const resumes = state.keep(await openResumeStore(state.facility, state.profile, state.attachments));
  const store = state.keep(await openPersonalMaterials(state.facility, state.profile, resumes));
  const upload = async (data, extra = {}) => resumes.import({ id: randomUUID(), expectedVersion: 0, name: 'synthetic.docx', mediaType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', data: data.toString('base64'), sha256: createHash('sha256').update(data).digest('hex'), ...extra });
  return { ...state, resumes, store, upload };
}

test('real DOCX bytes parse to a separate draft; correction, confirmation and reload preserve original versions', async testContext => {
  const state = await fixture(testContext), data = await docxFixture('虚构验收：本人负责缓存项目。');
  const uploaded = await state.upload(data);
  const draft = await state.store.parse({ id: randomUUID(), reference: reference(uploaded) });
  assert.equal(draft.state, 'draft'); assert.match(draft.text, /本人负责缓存项目/); assert.equal(state.store.list().reusable.length, 0);
  const edited = await state.store.save({ id: draft.id, expectedVersion: 1, text: '虚构验收：本人负责缓存项目，完成压测。' });
  const confirmed = await state.store.confirm(factInput(edited, '本人负责缓存项目，完成压测。'));
  assert.equal(confirmed.materialVersion, 2); assert.equal(state.store.list().materials.find(item => item.version === 1).text, draft.text);
  assert.deepEqual((await state.resumes.readLocalContent(reference(uploaded))).data, data);
  await state.store.close();
  const reopened = state.keep(await openPersonalMaterials(state.facility, state.profile, state.resumes));
  assert.equal(reopened.list().reusable[0].value, confirmed.value);
  const other = state.keep(await openPersonalMaterials(state.facility, { name: 'other', dir: state.profile.dir + '-other' }, state.resumes));
  assert.deepEqual(other.list().reusable, []);
});

test('real PDF text extraction succeeds; invalid, old DOC and empty documents fail without touching original bytes', async testContext => {
  assert.match(await parseResumeContent(pdfFixture(), 'application/pdf'), /Synthetic cache project/);
  const state = await fixture(testContext);
  for (const [name, mediaType, data] of [['bad.pdf', 'application/pdf', Buffer.from('%PDF-1.4 damaged')], ['old.doc', 'application/msword', Buffer.from('d0cf11e0a1b11ae1', 'hex')], ['empty.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', await docxFixture('')]]) {
    const uploaded = await state.upload(data, { name, mediaType });
    const result = await state.store.parse({ id: randomUUID(), reference: reference(uploaded) });
    assert.equal(result.state, 'unreadable'); assert.ok(result.error); assert.deepEqual((await state.resumes.readLocalContent(reference(uploaded))).data, data);
  }
});

test('explicit manual entry works without parser or login and cannot infer facts or silently resolve conflicts', async testContext => {
  const { store } = await fixture(testContext);
  const original = await store.save({ id: randomUUID(), expectedVersion: 0, sourceLabel: '本人补充', text: '缓存项目；搜索项目' });
  const first = await store.confirm(factInput(original, '缓存项目'));
  await assert.rejects(store.confirm(factInput(original, '不存在的年限')), { code: 'materials/quote-required' });
  await assert.rejects(store.confirm(factInput(original, '搜索项目')), { code: 'materials/fact-conflict' });
  const replacement = await store.confirm(factInput(original, '搜索项目', { supersedes: [reference(first)] }));
  assert.deepEqual(store.list().reusable.map(item => item.id), [replacement.id]);
  assert.equal(store.list().facts.find(item => item.id === first.id).value, '缓存项目');
  await store.withdraw({ id: replacement.id, expectedVersion: replacement.version }); assert.equal(store.list().reusable.length, 0);
});

test('scope isolation, explicit consent, stale drafts and concurrent versions fail closed', async testContext => {
  const { store } = await fixture(testContext);
  const draft = await store.save({ id: randomUUID(), expectedVersion: 0, sourceLabel: '本人', text: '缓存；搜索' });
  assert.throws(() => store.confirm({ ...factInput(draft, '缓存'), confirmed: false }), { code: 'materials/invalid' });
  await store.confirm(factInput(draft, '缓存'));
  await store.confirm(factInput(draft, '搜索', { scope: { purpose: 'reply', platform: 'zhaopin', context: '*' } }));
  assert.equal(store.list().reusable.length, 2);
  await store.save({ id: draft.id, expectedVersion: 1, text: '缓存；搜索；修正' });
  await assert.rejects(store.confirm(factInput(draft, '搜索')), { code: 'materials/stale' });
  await assert.rejects(store.save({ id: draft.id, expectedVersion: 1, text: '冲突' }), { code: 'materials/conflict' });
  assert.equal((await materialsHandler(store)('materials/list', {}, undefined, { principal: { kind: 'api' } })).error.code, 'materials/forbidden');
  assert.equal((await materialsHandler(store)('materials/list', {}, undefined, owner)).value.reusable.length, 2);
});
