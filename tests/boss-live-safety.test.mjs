import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { performBossOperation } from '../docs/prototypes/workbench/boss-live-operations.js';

test('unverified live resume entry never gets clicked for either attachment source or online resume',async()=>{
  let effects=0;const document={visibilityState:'visible',hasFocus:()=>true,body:{innerText:'Synthetic visible page'},querySelector:selector=>selector==='.nav-figure .label-text'?{innerText:'Synthetic candidate'}:null};
  const page={evaluate:async(fn,argument)=>runInNewContext('('+fn.toString()+')(argument)',{document,argument,location:{origin:'https://www.zhipin.com'}}),click:async()=>{effects++;throw Error('unexpected outbound click');}};
  const helpers={listTaskSpaces:async()=>[{id:1,ownership:'agent'}],taskSpace:async()=>({page:()=>page})};
  for(const [kind,source]of [['online',null],['attachment',{origin:'workbench-upload'}],['attachment',{origin:'platform-attachment'}]]){
    const result=await performBossOperation({operation:'dispatch',session:{spaceId:1,page:'p1'},job:{platformId:'synthetic',url:'https://www.zhipin.com/job_detail/synthetic.html',expectedIdentity:'Synthetic candidate'},kind,source},helpers);assert.equal(result.status,'blocked');assert.match(result.reason,/未点击/);
  }assert.equal(effects,0);
});

test('read-only conversation selection identifies the visible descriptor rather than a filtered row index',async()=>{
  const requirePlugin=createRequire(new URL('../docs/prototypes/workbench/package.json',import.meta.url)),{parseHTML}=await import(pathToFileURL(requirePlugin.resolve('linkedom')).href),{document}=parseHTML(`<html><body><nav class="nav-figure"><span class="label-text">Synthetic candidate</span></nav><div class="friend-content-warp" id="unreadable"><span class="name-text">Unavailable row</span></div><div class="friend-content-warp" id="target"><div class="figure"><img src="https://example.invalid/avatar.png"></div><div class="name-box"><span class="name-text">Synthetic HR</span><span>Synthetic company</span><span>HR</span></div></div><div class="top-info-content"><div class="base-info"></div></div></body></html>`);
  const prepare=()=>{for(const node of document.querySelectorAll('*')){node.getClientRects=()=>[{}];Object.defineProperty(node,'innerText',{get:()=>node.textContent,configurable:true});}};prepare();document.visibilityState='visible';document.hasFocus=()=>true;let clicked;
  const evaluate=(fn,argument)=>runInNewContext('('+fn.toString()+')(argument)',{document,argument,URL,crypto:{randomUUID},location:{origin:'https://www.zhipin.com',href:'https://www.zhipin.com/web/geek/chat'},getComputedStyle:()=>({visibility:'visible'})});
  const page={goto:async()=>{},cdp:async()=>{},evaluate:async(fn,arg)=>evaluate(fn,arg),waitForFunction:async(fn,arg)=>{assert.ok(evaluate(fn,arg));},click:async selector=>{clicked=document.querySelector(selector.replace('loc=css:','')).id;document.querySelector('.base-info').innerHTML='<a class="name-text">Synthetic HR</a><span>Synthetic company</span><span class="base-title">HR</span>';prepare();}};
  const result=await performBossOperation({operation:'conversation',session:{spaceId:1,page:'p1'},descriptor:{name:'Synthetic HR',company:'Synthetic company',title:'HR',avatar:'https://example.invalid/avatar.png'}},{listTaskSpaces:async()=>[{id:1,ownership:'agent'}],taskSpace:async()=>({page:()=>page})});assert.equal(clicked,'target');assert.equal(result.selected.descriptor.name,'Synthetic HR');assert.equal(result.jobUrl,null);
});
