import { spawn } from 'node:child_process';
import { importBringForward } from './ego-foreground.js';

export function runEgoScript(source, signal, timeoutMs = 20000, maxBytes = 65536) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('tasks/cancelled'));
    let output = '', bytes = 0, stopped = false;
    const child = spawn('ego-browser', ['nodejs', '-e', source], { shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    const stop = () => { stopped = true; child.kill(); };
    const timer = setTimeout(stop, timeoutMs);
    signal?.addEventListener('abort', stop, { once: true });
    const collect = chunk => { bytes += chunk.byteLength; if (bytes > maxBytes) stop(); else output += chunk.toString('utf8'); };
    child.stdout.on('data', collect); child.stderr.on('data', collect);
    child.once('error', () => { clearTimeout(timer); signal?.removeEventListener('abort', stop); reject(new Error('tasks/browser-unavailable')); });
    child.once('close', code => {
      clearTimeout(timer); signal?.removeEventListener('abort', stop);
      if (stopped || signal?.aborted) return reject(new Error('tasks/interrupted'));
      const line = output.split(/\r?\n/).findLast(value => value.startsWith('JOB_TASK_RESULT:'));
      // Page checks throw a kebab-case code; keep it so callers can name the actual cause.
      if (code !== 0 || !line) return reject(Object.assign(new Error('tasks/browser-unavailable'), { reason: output.match(/^Error: ([a-z]+(?:-[a-z]+)+)(?=\s)/m)?.[1] || '' }));
      try { resolve(JSON.parse(line.slice('JOB_TASK_RESULT:'.length))); } catch { reject(new Error('tasks/browser-invalid')); }
    });
  });
}

export function createEgoTaskDriver(run = runEgoScript) {
  const print = expression => `console.log('JOB_TASK_RESULT:'+JSON.stringify(${expression}));`;
  const name = '受控页面任务 ';
  // Ego reuses space numbers; the name proves the window is still this driver's own.
  const own = session => `const entry=(await listTaskSpaces()).find(item=>item.id===${JSON.stringify(session.spaceId)}&&item.name?.startsWith(${JSON.stringify(name)}));if(!entry)throw Error('session-missing');const task=await taskSpace(entry.id);`;
  const select = session => `${own(session)}const page=task.page(${JSON.stringify(session.page)});if(!await page.evaluate(()=>document.visibilityState==='visible'&&document.hasFocus()))throw new Error('foreground-lost');`;
  const observe = `const observation=await page.evaluate(()=>JSON.parse(document.querySelector('#observation').textContent));`;
  const foreground = `const foreground=await page.evaluate(()=>document.visibilityState==='visible'&&document.hasFocus());`;
  return {
    async open(task, url, signal) {
      const source = `const version=await ego.getBrowserVersion();const task=await taskSpace(${JSON.stringify(name + task.id)});const page=await task.newPage();await page.goto(${JSON.stringify(url)});${importBringForward}await bringForward(page);${foreground}${observe}${print('{session:{spaceId:task.spaceId,page:page.label},version,foreground,observation}')}`;
      return run(source, signal);
    },
    async begin(session,signal){
      return run(`${own(session)}const page=task.page(${JSON.stringify(session.page)});${importBringForward}await bringForward(page);${print('{activated:true}')}`,signal);
    },
    async observe(session, url, signal) {
      return run(`${select(session)}await page.goto(${JSON.stringify(url)});${foreground}${observe}${print('{foreground,observation}')}`, signal);
    },
    async dispatch(session, url, signal) {
      const source = `${select(session)}await page.goto(${JSON.stringify(url)});${foreground}if(!foreground)throw new Error('foreground-lost');${observe}if(observation.state!=='pending')throw new Error('target-not-ready');await page.click('loc=css:#commit');await page.waitForFunction(()=>{const value=JSON.parse(document.querySelector('#observation').textContent);return value.applied===true||value.state==='failure';});const after=await page.evaluate(()=>JSON.parse(document.querySelector('#observation').textContent));${print('{foreground:true,observation:after}')}`;
      return run(source, signal);
    },
    async finish(session) {
      await run(`${own(session)}await task.finish({keep:[]});${print('{finished:true}')}`);
    },
  };
}
