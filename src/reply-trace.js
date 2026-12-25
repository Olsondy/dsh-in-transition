const LIMIT = 20000, PLAN = /^\s*(?:```(?:json)?\s*)?\{\s*"plan"\s*:\s*"((?:[^"\\]|\\.)*)("?)/s;

/** What one drafting run did, step by step and with its reasoning, so the owner can follow it. */
export function startTrace(conversationId) {
  const began = Date.now(), steps = [];
  let finished = null, output = '';
  const close = () => { const last = steps.at(-1); if (last && !last.ended) last.ended = Date.now(); };
  const thinking = () => steps.findLast(item => item.kind === 'think');
  return {
    /** @param kind - read | job | think | plan | write */
    step(kind, extra = {}) { close(); if (kind === 'think') output = ''; steps.push({ kind, began: Date.now(), text: '', ...extra }); },
    /** Model output as it arrives; the draft itself is not shown before it is checked. */
    stream(event) {
      const now = steps.at(-1)?.kind, think = thinking(); if (!think) return;
      // The provider started the same request over.
      if (event.type === 'start') { if (now !== 'think') this.step('think'); else think.text = ''; }
      else if (event.type === 'text-delta') {
        if (now === 'write') return;
        // Not every model shows its reasoning; the plan it writes first is there for all of them.
        output += event.text;
        const [, plan, closed] = PLAN.exec(output) || [];
        if (plan) {
          if (now === 'think') this.step('plan');
          // An escape cut in half completes with the next piece.
          try { steps.at(-1).text = JSON.parse(`"${plan.replaceAll('\n', '\\n')}"`); } catch { /* keep what was shown */ }
        }
        if (closed || !plan && output.length > 40) this.step('write');
      }
      else if (event.type === 'reasoning-delta') think.text = (think.text + event.text).slice(0, LIMIT);
      else if (event.type === 'block-end' && event.block.type === 'reasoning' && !think.text) think.text = (event.block.text || '').slice(0, LIMIT);
    },
    end() { close(); finished = Date.now(); },
    view() {
      const now = finished || Date.now();
      return { conversationId, ms: now - began, steps: steps.map(({ began: from, ended, ...item }) => ({ ...item, ms: (ended || now) - from, done: !!ended })) };
    },
  };
}
