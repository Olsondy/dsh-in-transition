import { runEgoScript } from './ego-task-driver.js';
import { importBringForward } from './ego-foreground.js';
import { readBossDOM } from './boss-dom.js';
import { accountSpace } from './boss-session.js';

export function createBossBrowser(run = runEgoScript) {
  const print = expression => `console.log('JOB_TASK_RESULT:'+JSON.stringify(${expression}));`;
  const own = session => `const entry=(await listTaskSpaces()).find(item=>item.id===${JSON.stringify(session.spaceId)}&&item.name?.startsWith(${JSON.stringify(accountSpace)}));if(!entry)throw Error('session-missing');const task=entry.ownership==='agentDelegatedToUser'?await takeOverTaskSpace(entry.id):await taskSpace(entry.id);const page=task.page(${JSON.stringify(session.page)});`;
  return {
    async open(id, signal) {
      return run(`const task=await taskSpace(${JSON.stringify(accountSpace + id)});const page=await task.newPage();await page.goto('https://www.zhipin.com/web/user/');${importBringForward}await bringForward(page);${print('{spaceId:task.spaceId,page:page.label}')}await task.handOff();`, signal);
    },
    async read(session, signal) {
      return run(`${own(session)}await page.cdp('Page.bringToFront');const url=new URL(await page.url());if(url.origin!=='https://www.zhipin.com')throw Error('origin-changed');if(!await page.evaluate(()=>document.visibilityState==='visible'))throw Error('foreground-lost');let value=await page.evaluate(${readBossDOM.toString()});if(value.login==='observed'&&url.pathname!=='/web/geek/resume'){await page.goto('https://www.zhipin.com/web/geek/resume');await page.waitForFunction(()=>!!document.querySelector('.baseinfo-container')&&!!document.querySelector('.resume-expectList,.resume-expect-item,.expect-item'),undefined,{timeout:8000}).catch(()=>{});if(new URL(await page.url()).origin!=='https://www.zhipin.com')throw Error('origin-changed');value=await page.evaluate(${readBossDOM.toString()});}${print('value')}`, signal);
    },
    async handoff(session) { return run(`${own(session)}await task.handOff();${print('{handedOff:true}')}`); },
  };
}
