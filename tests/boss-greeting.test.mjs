import assert from 'node:assert/strict';
import test from 'node:test';
import { sendBossGreeting } from '../src/boss-greeting.js';

const job={platformId:'synthetic',url:'https://www.zhipin.com/job_detail/synthetic.html',title:'合成职位',company:'合成公司'},text='您好\n合成招呼语';
/** Answers each page read by its recognizable selector; records every click and fill. */
function harness(options={}){
  const o={toggle:'ui-switch',identity:'合成本人',label:'立即沟通',after:'chat',outgoing:[],linked:job.url,delivered:true,typed:text,company:job.company,...options},log=[],kept=[];let clicked=false,sent=false;
  const descriptor={name:'合成招聘者',company:job.company,title:'HR',avatar:'https://example.invalid/a.png'};
  const page={label:'p2',goto:async()=>{},cdp:async()=>{},waitForSelector:async()=>{},waitForFunction:async()=>{},fill:async(_s,value)=>{log.push('fill:'+value);},
    click:async selector=>{log.push(selector);if(selector.includes('data-jw-chat'))clicked=true;if(selector.includes('btn-send'))sent=true;},
    waitForEvent:async()=>{await new Promise(setImmediate);return log.at(-1)?.includes('right-content')?{url:async()=>o.linked,close:async()=>{}}:null;},
    evaluate:async(fn,argument)=>{const source=fn.toString();
      if(source.includes('origin: location.origin'))return{origin:'https://www.zhipin.com',foreground:true,identity:o.identity,verification:false};
      if(source.includes('.ui-switch'))return o.toggle;
      if(source.includes("setAttribute('data-jw-chat'"))return[clicked&&o.after==='dialog'?'继续沟通':o.label];
      if(source.includes("querySelector('.greet-boss-pop')"))return o.after==='platform';
      if(source.includes("=== '/web/geek/chat'"))return o.after==='chat';
      if(source.includes("querySelector('#chat-input')"))return o.typed;
      if(argument==='detail')return{detail:{platformId:job.platformId,title:job.title,company:o.company,closed:false}};
      if(source.startsWith('function readBossMessagesDOM'))return{selected:{descriptor,messages:[...o.outgoing,...(sent&&o.delivered?[{direction:'outgoing',text,failed:false}]:[])]}};
      throw Error('unexpected read '+source.slice(0,80));}};
  const run=extra=>sendBossGreeting({id:'one',job,text,expectedIdentity:'合成本人',...extra},{settleMs:0,receiptMs:30,taskSpace:async()=>({newPage:async()=>page,finish:async({keep})=>{kept.push(keep);}})});
  return{run,log,kept,sends:()=>log.filter(item=>item.includes('btn-send')).length,chats:()=>log.filter(item=>item.includes('data-jw-chat')).length};
}

test('nothing is clicked when the platform greeting is on, the account or position differs, or during rehearsal',async()=>{
  for(const [options,reason] of [[{toggle:'ui-switch ui-switch-checked'},/自带招呼语已开启/],[{toggle:null},/开关状态/],[{identity:'其他人'},/账号不同/],[{identity:''},/未登录/],[{company:'其他公司'},/不符/],[{label:'停止招聘'},/沟通按钮/]]){
    const h=harness(options),result=await h.run();assert.equal(result.status,'blocked');assert.match(result.reason,reason);assert.deepEqual(h.log,[]);
  }
  const h=harness();assert.equal((await h.run({rehearse:true})).status,'rehearsed');assert.deepEqual(h.log,[]);
  assert.equal((await harness().run({job:{...job,url:'https://example.invalid/job_detail/synthetic.html'}})).status,'blocked');
});

test('one confirmed greeting is sent verbatim, whether BOSS opens the chat page or an in-page dialog',async()=>{
  for(const after of ['chat','dialog']){const h=harness({after}),result=await h.run();assert.equal(result.status,'success',after+result.reason);assert.equal(h.sends(),1);assert.ok(h.log.includes('fill:'+text));assert.deepEqual(h.kept,[[]]);}
});

test('after a chat opens, any doubt stops before sending and an unseen receipt stays unknown',async()=>{
  for(const [options,status] of [[{after:'platform'},'connected'],[{label:'继续沟通',outgoing:[{direction:'outgoing',text:'早先的消息'}]},'existing'],[{linked:'https://www.zhipin.com/job_detail/other.html'},'connected'],[{typed:'被改动'},'connected']]){
    const h=harness(options),result=await h.run();assert.equal(result.status,status,result.reason);assert.equal(h.sends(),0);assert.deepEqual(h.kept,[['p2']]);
  }
  const h=harness({delivered:false}),result=await h.run();assert.equal(result.status,'unknown');assert.equal(h.sends(),1);
});
