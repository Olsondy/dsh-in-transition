import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import test from 'node:test';
import { z } from 'zod';
import { runtime, owner } from './helpers/runtime.mjs';
import { openResumeStore } from '../src/resume-store.js';
import { FACT_LIMIT, factsFor, openPersonalMaterials, materialsHandler } from '../src/personal-materials.js';
import { parseResumeContent } from '../src/resume-parser.js';

import { docxFixture } from './helpers/docx.mjs';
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
const line = (value, extra = {}) => ({ id: randomUUID(), expectedVersion: 0, value, ...extra });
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
  const written = await state.store.fact(line('做过缓存压测'));
  assert.equal(edited.version, 2); assert.equal(state.store.list().materials.find(item => item.version === 1).text, draft.text);
  assert.deepEqual((await state.resumes.readLocalContent(reference(uploaded))).data, data);
  await state.store.close();
  const reopened = state.keep(await openPersonalMaterials(state.facility, state.profile, state.resumes));
  assert.equal(reopened.list().reusable[0].value, written.value);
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

test('one owner list is added to, rewritten and removed, and an answer to the same question replaces the earlier one', async testContext => {
  const { store } = await fixture(testContext), values = () => store.list().reusable.map(item => item.value);
  const first = await store.fact(line('做过缓存项目')), edited = await store.fact({ id: first.id, expectedVersion: 1, value: '做过缓存和搜索项目' });
  assert.deepEqual(values(), ['做过缓存和搜索项目']); await assert.rejects(store.fact({ id: first.id, expectedVersion: 1, value: '过期修改' }), { code: 'materials/conflict' });
  await store.remember({ label: '用过 Kubernetes 吗？', value: '只看过教程' }); await store.remember({ label: '用过 Kubernetes 吗？', value: '在项目里用过' });
  assert.deepEqual(values(), ['做过缓存和搜索项目', '在项目里用过']);
  await store.withdraw({ id: first.id, expectedVersion: edited.version }); assert.deepEqual(values(), ['在项目里用过']);
  for (let count = 1; count < FACT_LIMIT; count++) await store.fact(line('合成经历 ' + count));
  await assert.rejects(store.fact(line('多出的一条')), { code: 'materials/limit' });
});

test('pay, start dates and contact details stay out of the list, work that merely mentions them does not', async testContext => {
  const { store } = await fixture(testContext);
  for (const value of ['期望薪资 30K', '目前月薪两万', '年薪 40 万', '月薪三万', '随时可以到岗', '两周内入职', '电话 13800138000', 'a@example.com']) await assert.rejects(store.fact(line(value)), { code: 'materials/per-conversation' }, value);
  for (const value of ['目前负责薪酬系统开发', '做过薪资核算系统，服务 3 家公司', '负责新人入职流程的自动化', '看到岗位要求后自学过 Rust']) await store.fact(line(value));
  assert.equal(store.list().reusable.length, 4);
});

test('records with the retired preparation purpose still load and reach no Agent', async testContext => {
  const state = await runtime(testContext), id = randomUUID(), at = new Date().toISOString();
  const name = 'job_workbench_materials_' + createHash('sha256').update(resolve(state.profile.dir)).digest('hex').slice(0, 24);
  const domain = await state.facility.open({ name, version: 1, tables: { materials: { valueSchema: z.any() }, facts: { valueSchema: z.any() } } });
  await domain.table('facts').put(id + ':1', { id, version: 1, materialId: randomUUID(), materialVersion: 1, label: '旧事实', value: '旧内容', source: { kind: 'manual', label: '合成', observedAt: at }, scope: { purpose: 'preparation', platform: 'all', context: '*' }, confirmedAt: at, status: 'confirmed', supersedes: [] });
  await domain.close();
  const store = state.keep(await openPersonalMaterials(state.facility, state.profile, {}));
  assert.deepEqual(store.list().reusable, []);
  assert.equal((await store.withdraw({ id, expectedVersion: 1 })).status, 'withdrawn');
});

test('synthetic records see only their own entries; stale text versions and other principals are refused', async testContext => {
  const { store } = await fixture(testContext);
  await store.fact(line('真实经历')); await store.remember({ label: '合成问题', value: '合成回答', context: 'conversation:a' });
  const seen = scope => factsFor(store.list().reusable, scope).map(item => item.value);
  assert.deepEqual(seen({ live: true, context: 'conversation:b' }), ['真实经历']); assert.deepEqual(seen({ live: false, context: 'conversation:a' }), ['合成回答']);
  const draft = await store.save({ id: randomUUID(), expectedVersion: 0, sourceLabel: '本人', text: '缓存；搜索' });
  await store.save({ id: draft.id, expectedVersion: 1, text: '缓存；搜索；修正' });
  await assert.rejects(store.save({ id: draft.id, expectedVersion: 1, text: '冲突' }), { code: 'materials/conflict' });
  assert.equal((await materialsHandler(store)('materials/list', {}, undefined, { principal: { kind: 'api' } })).error.code, 'materials/forbidden');
  assert.equal((await materialsHandler(store)('materials/list', {}, undefined, owner)).value.reusable.length, 2);
});
