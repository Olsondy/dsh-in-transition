import assert from 'node:assert/strict';
import test from 'node:test';
import { bringForward } from '../src/ego-foreground.js';

const calls=async window=>{const log=[];await bringForward({cdp:async(method,params)=>{log.push(params?.bounds?.windowState?method+':'+params.bounds.windowState:method);if(method==='Browser.getWindowForTarget'){if(!window)throw Error('unsupported');return window;}}});return log;};

test('a minimized Ego window is restored before the page is brought forward; other windows keep their state',async()=>{
  assert.deepEqual(await calls({windowId:1,bounds:{windowState:'minimized'}}),['Browser.getWindowForTarget','Browser.setWindowBounds:normal','Page.bringToFront']);
  assert.deepEqual(await calls({windowId:1,bounds:{windowState:'maximized'}}),['Browser.getWindowForTarget','Page.bringToFront']);
  assert.deepEqual(await calls(null),['Browser.getWindowForTarget','Page.bringToFront']);
});
