/** Pure position rules: scope, filtering, ordering and labels. No state, no Host calls. */
import { platformOf } from '../../platforms.js';

export const controlledAccountId = 'c0000000-0000-4000-8000-000000000001';
const controlledIntent = { key: 'fixture-intent', role: '合成职位', city: '合成城市', salary: '面议' };

export const emptyFilters = () => ({ fit: '', platform: '', education: '', experience: '', keyword: '' });

// BOSS obfuscates digits with private-use glyphs; an unreadable salary is never shown as a value.
export const jobSalary = value => /[\p{Co}\uFFFD\u25A1]/u.test(value || '') || !value ? '薪资待核对' : value;

export function jobSourceForScope(job, account, intent) {
  if (!account || !intent || job.accountRecordId !== account.id) return undefined;
  return [...(job.querySources || [])].reverse().find(source =>
    source.query.accountRecordId === account.id
    && source.query.accountObservationId === (account.accountObservationId || null)
    && ['key', 'role', 'city', 'salary'].every(key => source.query.intent[key] === intent[key]));
}

export const jobMatchesScope = (job, account, intent) => !!jobSourceForScope(job, account, intent);

export function filterLocalJobs(jobs, filters = {}) {
  const terms = (filters.keyword || '').trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return jobs.filter(job => (!filters.platform || platformOf(job) === filters.platform)
    && (!filters.education || job.education === filters.education)
    && (!filters.experience || job.experience === filters.experience)
    && terms.every(term => [job.title, job.company, job.location, ...(job.tags || [])].filter(Boolean).join(' ').toLocaleLowerCase().includes(term)));
}

/** Skipped rows leave the default list; suggestions alone never hide a position. */
export function arrangeFitJobs(jobs, filter, { fitChoice, fitDecision, fitOf }) {
  const shown = jobs.filter(job => filter ? filter === 'unread' ? !fitChoice(job) : fitChoice(job) === filter : fitDecision(job)?.choice !== 'skipped');
  const order = { contact: 0, '': 100, saved: 200, skipped: 300 };
  const score = job => order[fitChoice(job)] + (fitOf(job)?.rank || 0);
  return shown.map((job, index) => ({ job, index })).sort((a, b) => score(a.job) - score(b.job) || a.index - b.index).map(item => item.job);
}

/** The account and intent of each platform that positions must have been read for to count as current. */
export function resolveScopes(environment, liveAccounts) {
  if (environment === 'controlled') return [{ platform: 'boss', account: { id: controlledAccountId, accountObservationId: controlledAccountId, prerequisite: { ready: true } }, intent: controlledIntent }];
  return liveAccounts.filter(Boolean).map(account => ({ platform: platformOf(account), account, intent: account.observation?.intents.find(item => item.key === account.selectedIntent) }));
}
