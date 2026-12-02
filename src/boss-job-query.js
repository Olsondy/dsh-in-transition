import { z } from 'zod';

export const jobQuerySchema = z.object({
  id: z.string().uuid(), accountRecordId: z.string().uuid(), accountObservationId: z.string().uuid().nullable(),
  accountRevision: z.number().int().positive(), identityDigest: z.string(), expectedIdentity: z.string().min(1),
  intent: z.object({ key: z.string().min(1), text: z.string().optional(), role: z.string().min(1), city: z.string().min(1), salary: z.string().min(1) }).strict(),
}).strict();
export const jobQuerySourceSchema = z.object({
  query: jobQuerySchema, observedAt: z.string(),
  source: z.enum(['native-expectation', 'controlled']), url: z.string().url(),
  role: z.string(), city: z.string(),
  salary: z.object({ status: z.enum(['applied', 'not-applied']), label: z.string(), reason: z.string() }).strict(),
}).strict();

// This function also runs inside the visible page. Keep all helpers local.
export function readBossJobQueryDOM(expected) {
  const visible = node => !!node && node.getClientRects().length > 0 && getComputedStyle(node).visibility !== 'hidden';
  const text = node => node?.innerText?.trim() || '';
  const normalized = value => value.replace(/\s+/g, '').replace(/（/g, '(').replace(/）/g, ')');
  const label = normalized(expected.role + '(' + expected.city + ')');
  const entries = [...document.querySelectorAll('.expect-list .expect-item')].filter(visible);
  const matching = entries.filter(node => normalized(text(node.querySelector('.text-content') || node)) === label);
  const selected = entries.filter(node => node.classList.contains('active'));
  const active = matching.length === 1 && selected.length === 1 && selected[0] === matching[0] && ![...document.querySelectorAll('.c-expect-select .synthesis.active')].some(visible);
  const salary = [...document.querySelectorAll('.condition-filter-select')].find(node => node.querySelector('[ka^="sel-job-rec-salary-"]'));
  const options = salary ? [...salary.querySelectorAll('li[ka^="sel-job-rec-salary-"]')].map(node => ({ label: text(node), selector: '[ka="' + node.getAttribute('ka') + '"]' })) : [];
  // Numeric ranges tolerate presentation differences (e.g. 20K-50K / 20-50K), not different ranges.
  const range = value => {
    const compact = value.replace(/\s+/g, '').toUpperCase().replace(/[–—~～至]/g, '-');
    const match = compact.match(/^(\d+(?:\.\d+)?)K?-(\d+(?:\.\d+)?)K(?:元\/月)?$/);
    return match ? match.slice(1).map(Number).join(':') : compact;
  };
  const exact = options.filter(item => range(item.label) === range(expected.salary));
  return {
    matches: matching.length, active, role: active ? expected.role : '', city: active ? expected.city : '',
    selectedLabel: text(salary?.querySelector('.current-select')),
    salaryOption: exact.length === 1 ? exact[0] : null,
    salaryReset: options.find(item => item.label === '不限') || null,
    salaryOpen: salary ? '.condition-filter-select:has-text("' + text(salary.querySelector('.current-select')) + '")' : null,
    salaryUnrestricted: !salary || ['薪资待遇', '不限', ''].includes(text(salary.querySelector('.current-select'))),
    url: location.origin + location.pathname,
  };
}
