import assert from 'node:assert/strict';
import test from 'node:test';
import { unsupportedClaims } from '../src/reply-sources.js';

const said = (...texts) => ({ facts: texts.map(value => ({ value, ephemeral: true })), talk: texts.map(text => ({ role: 'owner', text, current: true })) });
const asked = text => ({ messages: [{ direction: 'incoming', text }] }), resume = { facts: [{ value: '负责内部 Agent 平台与工具接入，使用 React 开发' }] }, cited = [{}];
const flagged = (text, basis = { facts: [] }, citations = []) => unsupportedClaims(text, basis, citations).length > 0;

test('questions, courtesies and restated job content are never held back', () => {
  for (const text of ['您好，方便的。看到岗位既做 Agent 产品，也负责内部工具落地，目前团队更侧重哪一边？', '入职后主要负责哪块业务？', '您好，还在看机会。', '想了解一下薪资范围。', '请问离职率高吗？', '线上面试没问题。我确认一下这周的时间，稍后回复您。', '期待进一步面试交流。', '您周三下午方便吗？', '今天看到这个岗位，觉得挺合适。'])
    assert.equal(flagged(text), false, text);
  assert.equal(flagged('看到岗位要求 3 年经验，想了解具体方向。', { facts: [], job: { description: '3年以上经验' } }), false);
  assert.equal(flagged('这两块我都做过一些。我用 React 开发过控制台。', resume, cited), false);
});

test('statements about the owner need a confirmed fact or their own words', () => {
  for (const text of ['我目前已经离职，可以随时沟通。', '可以下周到岗。', '我周三下午方便，您看可以吗？', '我期望 25K。', '薪资可以面议。', '我有五年开发经验。', '我用过 Playwright。', '我已经离职，方便聊聊吗？'])
    assert.equal(flagged(text), true, text);
  assert.equal(flagged('我用过 Playwright。', resume, cited), true);
  assert.equal(flagged('星期三下午可以。', said('周三下午可以')), false); assert.equal(flagged('我周四下午方便。', said('周三下午')), true);
  assert.equal(flagged('期望薪资 30K。', said('30K 吧')), false); assert.equal(flagged('期望薪资 35K。', said('30K 吧')), true);
});

test('only an actual agreement accepts what the recruiter proposed', () => {
  const text = '周三下午3点没问题。', proposal = asked('周三下午3点可以面试吗');
  assert.equal(flagged(text, { ...said('可以'), ...proposal }), false);
  for (const words of ['短一点', '不可以']) assert.equal(flagged(text, { ...said(words), ...proposal }), true, words);
  assert.equal(flagged(text, { facts: [], ...proposal }), true);
});
