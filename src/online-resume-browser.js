import { runEgoScript } from './ego-task-driver.js';
import { readOnlineResumeDOM } from './online-resume-dom.js';

export function createOnlineResumeBrowser(run = runEgoScript) {
  return {
    async read(session, signal) {
      return run(`const {bossPage}=await import(${JSON.stringify(new URL('./boss-session.js', import.meta.url).href)});const {page}=await bossPage(${JSON.stringify(session)},{listTaskSpaces,taskSpace,takeOverTaskSpace});await page.goto('https://www.zhipin.com/web/geek/resume');await page.cdp('Page.bringToFront');await page.waitForFunction(()=>!!document.querySelector('.baseinfo-container'),undefined,{timeout:6000});const value=await page.evaluate(${readOnlineResumeDOM.toString()});console.log('JOB_TASK_RESULT:'+JSON.stringify(value));`, signal);
    },
  };
}
