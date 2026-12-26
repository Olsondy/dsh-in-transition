/** When a plan may read replies. Shared by the page that keeps the time and the Host that decides. */

/** Drafts one run writes at most, whatever the rules allow. */
export const MAX_DRAFTS = 20;

const clock = date => String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');

/** Whether the plan is switched on and `now` lies in its window. Monday is 1. */
export const scheduleOpen = (schedule, now = new Date()) =>
  !!schedule?.enabled && schedule.days.includes(now.getDay() || 7) && clock(now) >= schedule.from && clock(now) < schedule.to;

/** @param lastAt - when the plan last ran. Missed runs are not caught up: at most one is due. */
export const scheduleDue = (schedule, lastAt, now = new Date()) =>
  scheduleOpen(schedule, now) && (!lastAt || now - Date.parse(lastAt) >= schedule.everyMinutes * 60_000);

export const forBoss = plan => plan.platformReferences.some(item => /^boss/i.test(item.platform));
