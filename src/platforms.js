/** Recruitment platforms the workbench can read. Shared by Host and Client; pure data and rules. */
export const PLATFORMS = {
  boss: {
    name: 'BOSS 直聘', short: 'BOSS',
    origins: ['https://www.zhipin.com'], jobsUrl: 'https://www.zhipin.com/web/geek/jobs',
    jobUrl: id => 'https://www.zhipin.com/job_detail/' + id + '.html',
    /** Greetings can be sent from the workbench after the owner's confirmation. */
    sends: true,
  },
  zhaopin: {
    name: '智联招聘', short: '智联',
    origins: ['https://i.zhaopin.com', 'https://www.zhaopin.com', 'https://passport.zhaopin.com'], jobsUrl: 'https://www.zhaopin.com/jobs/',
    jobUrl: id => 'https://www.zhaopin.com/jobdetail/' + id + '.htm',
    sends: false,
  },
};

/** Records saved before other platforms existed carry no platform and belong to BOSS. */
export const platformOf = record => record?.platform || 'boss';
export const platformInfo = record => PLATFORMS[platformOf(record)];
/** The short name inside a Chinese phrase: Latin letters stand apart, Chinese ones do not. */
export const inPhrase = (before, platform, after) => { const { short } = PLATFORMS[platform]; return /[A-Z]/.test(short) ? [before, short, after].filter(Boolean).join(' ') : before + short + after; };
export const isOfficialJob = (platform, { platformId, url }) => /^[A-Za-z0-9_-]+$/.test(platformId || '') && url === PLATFORMS[platform].jobUrl(platformId);
