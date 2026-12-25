import { z } from 'zod';
import { replyFailure } from './reply-agent.js';

const replySchema = z.object({
  // Written for the owner to follow the run; it is shown while drafting and is not part of the reply.
  plan: z.string().max(4000).optional(),
  text: z.string().trim().max(5000), questions: z.array(z.string().trim().min(1).max(400)).max(6).default([]),
  citations: z.array(z.object({ factId: z.string(), quote: z.string() })).max(40).default([]),
  asks: z.array(z.object({ question: z.string().trim().min(1).max(200), quote: z.string().trim().max(400).default('') })).max(6).default([]),
  // A direct answer to the owner; never part of the reply.
  note: z.string().trim().max(600).default('').catch(''),
  answered: z.object({ question: z.string().trim().max(400), value: z.string().trim().min(1).max(2000) }).nullish().catch(null),
});

const experience = /(?:我|本人)[^，。！？\n]{0,40}(?:熟悉|掌握|精通|擅长|负责|经验|经历|毕业|学历|持有|具备|做过|参与|用过|使用过|搭建|开发过)/;
const start = /到岗(?!位)|入职(?!后|培训)|上岗(?!位)/, startPromise = /我|本人|随时|可以|能|最快|预计|马上|立即|周|月|天|\d/;
const employment = /(?:离职|辞职|裸辞|待业|失业|在职)(?!率|预测|预警|风险|分析|员工|人员|证明|原因|管理|流程)/, theirs = /您|贵|对方|你们/;
const pay = /薪|工资|待遇|\d\s*[kK万]/, payPromise = /我|本人|期望|接受|可以|没问题|要求|目前|现在|面议/;
const moment = /周[一二三四五六日天末]|明天|后天|今天|今晚|明晚|下周|本周|这周|下个?月|月底|上午|中午|下午|晚上|\d{1,2}[:：]\d{2}|[\d一二两三四五六七八九十]+点半?/g;
const available = /可以|方便|有空|有时间|没问题|都行|能(?!力)|参加|准时/;
const deferred = /(?:确认|看一?[下看]|安排|核对|想一?下).{0,14}(?:回复|告诉|跟您|给您|答复|再|同步)|稍后|晚点/;
const inquiry = /(?:想|希望|方便|能否|是否|请问|麻烦|可否).{0,8}(?:了解|请教|问|介绍|知道|说说|聊聊)/;
const counted = /[一二三四五六七八九十百两]+(?:年|个月|周(?![一二三四五六日天末])|岁|万|千)/g;
const assent = /可以|行|好|没问题|方便|同意|接受|ok|确认|答应/i, refusal = /不行|不可以|不方便|不能|没空|不接受|不同意|不好/;

const plain = text => text.replace(/\s+/g, '').replace(/星期|礼拜/g, '周').replace(/：/g, ':').toLowerCase();
const numbers = text => text.match(/\d+(?:\.\d+)?/g) || [];
/** Wording requests such as the two shortcuts; they never answer a question or agree to anything. */
export const wordingOnly = text => /^(?:再?短一点|换个说法)[。.!！]?$/.test(text.trim());
/** Pay, dates and contact details hold for one conversation and are never offered as reusable facts. */
export const ownerOnly = text => pay.test(text) || start.test(text) || employment.test(text) || /面试.{0,8}(?:时间|安排)|约.{0,6}(?:面试|时间)|什么时候|哪天|几点|微信|手机|电话|邮箱|联系方式|身份证|住址/.test(text) || (text.match(moment) || []).length > 0;

/**
 * Sentences that state something about the owner which nothing they confirmed or said supports.
 * Questions to the recruiter and restated job content are never checked.
 * @param basis.facts - confirmed facts and what the owner said in this conversation (`ephemeral`).
 * @param basis.talk - this conversation's exchange with the assistant, oldest first.
 */
export function unsupportedClaims(text, basis, citations = []) {
  const said = basis.facts.map(fact => plain(fact.value)).join('\n'), saidNumbers = new Set(numbers(said));
  const turns = basis.talk || [], lastAnswer = turns.findLastIndex(turn => turn.role === 'owner' && !wordingOnly(turn.text));
  // "可以" may agree to what the recruiter just proposed; a shortcut or an older round does not.
  const agreed = turns.some(turn => turn.role === 'owner' && turn.current && !wordingOnly(turn.text) && assent.test(turn.text) && !refusal.test(turn.text));
  const theirWords = plain((basis.messages || []).filter(item => item.direction === 'incoming').map(item => item.text).join('\n')), theirNumbers = new Set(numbers(theirWords + '\n' + plain(basis.job?.description || '') + '\n' + plain(basis.job?.salary || '')));
  const known = said + '\n' + plain(turns.slice(0, lastAnswer + 1).filter(turn => turn.role === 'assistant').map(turn => turn.text).join('\n'));
  const heard = token => said.includes(token) || agreed && theirWords.includes(token);
  const numbersKnown = clause => numbers(clause).every(value => saidNumbers.has(value) || agreed && theirNumbers.has(value));

  const unsupported = (clause, sentence) => {
    const value = plain(clause), personal = /我|本人/.test(clause);
    if (inquiry.test(clause)) return false;
    if (employment.test(value) && !theirs.test(value) && !said.includes(value.match(employment)[0])) return true;
    if (!deferred.test(sentence)) {
      if (start.test(value) && startPromise.test(value) && !(start.test(said) || agreed)) return true;
      const times = value.match(moment) || [];
      if (times.length && (available.test(value) || start.test(value)) && !times.every(heard)) return true;
      if (pay.test(value) && payPromise.test(value) && !(pay.test(said) || agreed)) return true;
    }
    const committed = personal || pay.test(value) && payPromise.test(value) || available.test(value) || start.test(value);
    if (!(committed ? numbersKnown(value) : numbers(value).every(item => saidNumbers.has(item) || theirNumbers.has(item)))) return true;
    if ((value.match(counted) || []).some(item => !said.includes(item) && !(!personal && theirWords.includes(item)))) return true;
    return experience.test(clause) && (!citations.length || (value.match(/[a-z][a-z0-9.+#]+/g) || []).some(word => !known.includes(word)));
  };
  return (text.match(/[^。！？!?；;\n]+[。！？!?；;]*/g) || []).map(item => item.trim()).filter(sentence => {
    const clauses = sentence.split(/[，,]/), asking = /[？?]$|(?:吗|呢)[。.]?$/.test(sentence);
    return (asking ? clauses.slice(0, -1) : clauses).some(clause => unsupported(clause, sentence));
  });
}

/** Reads one model reply. An unsupported sentence is reported, never a reason to drop the draft. */
export function checkReply(value, basis) {
  const parsed = replySchema.safeParse(value);
  if (!parsed.success) throw replyFailure('invalid-output', '模型草稿格式无效，请重新起草。');
  const { answered, plan: _plan, ...output } = parsed.data;
  if (!output.text && !output.questions.length) throw replyFailure('invalid-output', '模型未返回草稿，请重新起草。');
  output.citations = output.citations.filter(citation => citation.quote && basis.facts.some(fact => fact.id === citation.factId && fact.value.includes(citation.quote)));
  return { ...output, answered: answered || null, claims: unsupportedClaims(output.text, basis, output.citations) };
}

/** Removes one sentence and tidies what is left. */
export const withoutSentence = (text, sentence) => text.replace(sentence, '').replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
