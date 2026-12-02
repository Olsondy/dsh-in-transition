import { runEgoScript } from './ego-task-driver.js';
import { readOnlineResumeDOM } from './online-resume-dom.js';
import { createBossLiveBrowser } from './boss-live-browser.js';
export function createOnlineResumeBrowser(run=runEgoScript){
  return{
    catalog:(session,signal)=>createBossLiveBrowser(run).attachments(session,signal),
    async read(session,signal){return run(`const entry=(await listTaskSpaces()).find(item=>item.id===${JSON.stringify(session.spaceId)});if(!entry)throw Error('session missing');const task=entry.ownership==='agentDelegatedToUser'?await takeOverTaskSpace(entry.id):await taskSpace(entry.id);const page=task.page(${JSON.stringify(session.page)});await page.goto('https://www.zhipin.com/web/geek/resume');await page.cdp('Page.bringToFront');await page.waitForFunction(()=>!!document.querySelector('.baseinfo-container'),undefined,{timeout:6000});const value=await page.evaluate(${readOnlineResumeDOM.toString()});console.log('JOB_TASK_RESULT:'+JSON.stringify(value));`,signal);},
    async source(session,_record,signal){return{...await this.read(session,signal),slots:[],text:''};},
    async write(){return{dispatched:false,reason:'当前 BOSS 编辑器与保存控件尚未核实，未执行真实写入。'};},
  };
}
