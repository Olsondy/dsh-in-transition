import { Worker } from 'node:worker_threads';

export function parseResumeContent(data, mediaType, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('解析已取消。'));
    const worker = new Worker(new URL('./resume-parser-worker.js', import.meta.url), {
      workerData: { data, mediaType }, resourceLimits: { maxOldGenerationSizeMb: 128 },
      stdout: true, stderr: true,
    });
    let settled = false;
    const finish = (error, value) => {
      if (settled) return;
      settled = true; clearTimeout(timer); signal?.removeEventListener('abort', abort);
      worker.terminate().finally(() => error ? reject(error) : resolve(value));
    };
    const abort = () => finish(new Error('解析已取消，原附件保留。'));
    const timer = setTimeout(() => finish(new Error('解析超过 15 秒限制；可手工补充，原附件保留。')), 15000);
    signal?.addEventListener('abort', abort, { once: true });
    worker.stdout.resume(); worker.stderr.resume();
    worker.once('message', result => result.ok ? finish(null, result.text) : finish(new Error(result.error)));
    worker.once('error', () => finish(new Error('解析失败或超过资源限制，原附件保留。')));
    worker.once('exit', () => { if (!settled) finish(new Error('解析未完成，原附件保留。')); });
  });
}
