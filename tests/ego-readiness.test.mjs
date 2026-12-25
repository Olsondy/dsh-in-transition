import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { probeEgoReadiness, createEgoHealthProbe } from '../src/ego-readiness.js';

const version = 'ego-browser 0.6.3.17\n  chromium 156.0.8078.96\n  node v24.22.1\n';
const health = () => ({ apiAvailable: true, connected: true, browserVersion: '0.6.3.17' });

function fixture(steps = [{}]) {
  const calls = [], killed = [];
  const spawnImpl = (command, args, options) => {
    const step = steps.shift();
    assert.ok(step, 'unexpected spawn');
    calls.push({ command, args, options });
    if (step.throws) throw step.throws;
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    child.kill = signal => { killed.push(signal); return true; };
    queueMicrotask(() => {
      if (step.error) { child.emit('error', step.error); return; }
      if (step.hang) return;
      for (const data of step.chunks ?? [step.stdout ?? version]) child.stdout.emit('data', data);
      if (step.stderr) child.stderr.emit('data', step.stderr);
      child.emit('close', step.exitCode ?? 0, step.signal ?? null);
    });
    return child;
  };
  return { spawnImpl, calls, killed };
}

test('default detects version, fails closed without a safe health transport, and spawns no runtime', async () => {
  const f = fixture();
  const result = await probeEgoReadiness(f);
  assert.equal(result.status, 'error');
  assert.equal(result.error.code, 'EGO_PROBE_HEALTH_UNVERIFIED');
  assert.equal(result.version.cli, '0.6.3.17');
  assert.equal(f.calls.length, 1);
  assert.deepEqual(f.calls[0], {
    command: 'ego-browser', args: ['--version'],
    options: { shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
  });
});

test('verified Host transport can return ready; unknown/private fields never escape', async () => {
  const f = fixture();
  const result = await probeEgoReadiness({ ...f, readOnlyHealth: () => ({
    ...health(), privateAccount: 'secret', tabs: [{ url: 'private' }],
  }) });
  assert.deepEqual(result, {
    status: 'ready', version: { cli: '0.6.3.17', browser: '0.6.3.17' },
    retry: { attempts: 1, maxAttempts: 2, retryable: false, exhausted: false },
  });
});

test('Windows CLI version on stderr is accepted without returning raw output', async () => {
  const result = await probeEgoReadiness({
    ...fixture([{ stdout: '', stderr: version.replaceAll('\n', '\r\n') }]),
    readOnlyHealth: health,
  });
  assert.equal(result.status, 'ready');
  assert.equal(result.version.cli, '0.6.3.17');
  assert.ok(!JSON.stringify(result).includes('chromium'));
});

for (const mode of ['error', 'throws']) {
  test(`ENOENT via ${mode} reports PATH unavailability without retry or health`, async () => {
    const f = fixture([{ [mode]: Object.assign(new Error('private path'), { code: 'ENOENT' }) }]);
    const result = await probeEgoReadiness({ ...f, readOnlyHealth: () => assert.fail('health called') });
    assert.equal(result.status, 'not-installed');
    assert.equal(result.error.systemCode, 'ENOENT');
    assert.equal(f.calls.length, 1);
    assert.ok(!JSON.stringify(result).includes('private path'));
  });
}

test('preserves permission and process exit diagnostics without stderr or raw exceptions', async () => {
  const permission = await probeEgoReadiness({ ...fixture([{
    error: Object.assign(new Error('secret'), { code: 'EACCES' }),
  }]), retries: 0 });
  assert.equal(permission.error.systemCode, 'EACCES');
  const exited = await probeEgoReadiness({ ...fixture([{
    exitCode: 17, stderr: 'token=secret',
  }]), retries: 0 });
  assert.equal(exited.error.exitCode, 17);
  assert.equal(exited.error.code, 'EGO_PROBE_PROCESS_FAILED');
  assert.ok(!JSON.stringify([permission, exited]).includes('secret'));
});

test('signal exits are errors', async () => {
  const result = await probeEgoReadiness({ ...fixture([{ signal: 'SIGTERM' }]), retries: 0 });
  assert.equal(result.status, 'error');
  assert.equal(result.error.signal, 'SIGTERM');
});

test('version timeout terminates only its own probe and does not retry', async () => {
  const f = fixture([{ hang: true }]);
  const start = performance.now();
  const result = await probeEgoReadiness({ ...f, timeoutMs: 15 });
  assert.equal(result.error.code, 'EGO_PROBE_TIMEOUT');
  assert.deepEqual(f.killed, ['SIGKILL']);
  assert.equal(f.calls.length, 1);
  assert.ok(performance.now() - start < 1000);
});

test('combined output limit terminates probe and rejects a valid prefix', async () => {
  for (const step of [{ stdout: version, stderr: 'x'.repeat(17000) },
    { stdout: version + '中'.repeat(6000) }]) {
    const f = fixture([step]);
    const result = await probeEgoReadiness(f);
    assert.equal(result.error.code, 'EGO_PROBE_OUTPUT_LIMIT');
    assert.deepEqual(f.killed, ['SIGKILL']);
  }
});

test('buffers split version output, validates numeric ordering and rejects unsupported formats', async () => {
  const old = await probeEgoReadiness({ ...fixture(), minVersion: '0.6.3.18',
    readOnlyHealth: () => assert.fail('must check version before health') });
  assert.equal(old.status, 'incompatible');
  assert.equal(old.error.code, 'EGO_PROBE_VERSION_TOO_OLD');
  const compatible = await probeEgoReadiness({ ...fixture([{ chunks: ['ego-brow', 'ser 0.6.3.', '17\n'] }]),
    minVersion: '0.6.3.9', readOnlyHealth: health });
  assert.equal(compatible.status, 'ready');
  for (const stdout of ['', '0.6.3.17', 'ego-browser 0.6.3.17-beta', 'warning\n' + version,
    'ego-browser 9007199254740992.1.1']) {
    const result = await probeEgoReadiness({ ...fixture([{ stdout }]) });
    assert.equal(result.status, 'incompatible', stdout);
  }
});

test('missing official APIs are incompatible; valid version alone never means ready', async () => {
  const result = await probeEgoReadiness({ ...fixture(), readOnlyHealth: () => ({ apiAvailable: false }) });
  assert.equal(result.status, 'incompatible');
  assert.equal(result.error.code, 'EGO_PROBE_API_UNAVAILABLE');
});

test('only valid connected health data with matching versions is ready', async () => {
  for (const value of [null, [], 'ready', {}, { connected: true },
    { ...health(), browserVersion: 'invalid' }]) {
    const result = await probeEgoReadiness({ ...fixture(), retries: 0, readOnlyHealth: () => value });
    assert.equal(result.error.code, 'EGO_PROBE_INVALID_HEALTH');
  }
  const mismatch = await probeEgoReadiness({ ...fixture(), readOnlyHealth: () => ({
    ...health(), browserVersion: '0.6.3.18',
  }) });
  assert.equal(mismatch.error.code, 'EGO_PROBE_VERSION_MISMATCH');
});

test('connection errors retain allowed source codes and bounded retries can recover', async () => {
  for (const code of ['EGO_BROWSER_UNAVAILABLE', 'EGO_TASK_HOST_DISCONNECTED',
    'EGO_CDP_CHANNEL_UNAVAILABLE', 'ECONNREFUSED']) {
    const f = fixture([{}, {}]);
    let calls = 0;
    const result = await probeEgoReadiness({ ...f, readOnlyHealth: () => {
      calls++;
      throw Object.assign(new Error('secret'), { error_code: code });
    } });
    assert.equal(result.status, 'disconnected');
    assert.equal(result.error.sourceCode, code);
    assert.equal(result.retry.exhausted, true);
    assert.equal(calls, 2);
  }
  let attempts = 0;
  const recovered = await probeEgoReadiness({ ...fixture([{}, {}]), readOnlyHealth: () =>
    ++attempts === 1 ? { connected: false } : health() });
  assert.equal(recovered.status, 'ready');
  assert.equal(recovered.retry.attempts, 2);
});

test('health timeout aborts adapter and never overlaps retries, late rejection is handled', async () => {
  let calls = 0, aborted = false;
  const result = await probeEgoReadiness({ ...fixture(), timeoutMs: 15, readOnlyHealth: ({ signal }) => {
    calls++;
    return new Promise((resolve, reject) => signal.addEventListener('abort', () => {
      aborted = true;
      reject(new Error('late rejection'));
    }));
  } });
  assert.equal(result.error.code, 'EGO_PROBE_TIMEOUT');
  assert.equal(result.error.phase, 'health');
  assert.equal(aborted, true);
  assert.equal(calls, 1);
});

test('unexpected health exception is bounded and cannot leak arbitrary codes or credentials', async () => {
  const result = await probeEgoReadiness({ ...fixture([{}, {}, {}]), retries: 2, readOnlyHealth: () => {
    throw Object.assign(new Error('private message'), { code: 'private code' });
  } });
  assert.equal(result.status, 'error');
  assert.equal(result.retry.attempts, 3);
  assert.ok(!JSON.stringify(result).includes('private'));
});

test('configuration validates before spawning; executable arguments never use a shell', async () => {
  for (const options of [{ retries: 3 }, { timeoutMs: 10001 }, { minVersion: 'latest' },
    { command: 'ego.cmd' }, { command: 'bad\nname' }, { readOnlyHealth: true }]) {
    await assert.rejects(probeEgoReadiness({ ...options, spawnImpl: () => assert.fail('spawned') }), TypeError);
  }
  const f = fixture();
  await probeEgoReadiness({ ...f, command: 'C:/space and & chars/ego-browser.exe' });
  assert.equal(f.calls[0].command, 'C:/space and & chars/ego-browser.exe');
  assert.equal(f.calls[0].options.shell, false);
});

test('module has no import-time processes, credential/filesystem reads or browser/task commands', async () => {
  const source = await readFile(new URL('../src/ego-readiness.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /from ['"]node:(?:fs|http|https|net)/);
  assert.doesNotMatch(source, /\.(?:taskSpace|createTaskSpace|useTaskSpace|claimTaskSpace|goto|upgrade)\(/);
  const f = fixture([{}, {}, {}]);
  await probeEgoReadiness({ ...f, retries: 2, readOnlyHealth: () => ({ connected: false }) });
  assert.equal(f.calls.length, 3);
  assert.ok(f.calls.every(call => JSON.stringify(call.args) === '["--version"]'));
});

test('production metadata adapter verifies the browser bridge without creating tasks or leaking extra fields', async () => {
  const f=fixture([{}, {stdout:'EGO_READINESS:'+JSON.stringify({...health(),privateAccount:'private'})}]);
  const result=await probeEgoReadiness({...f,retries:0,readOnlyHealth:createEgoHealthProbe({spawnImpl:f.spawnImpl})});
  assert.equal(result.status,'ready');assert.equal(f.calls.length,2);assert.deepEqual(f.calls[1].args.slice(0,2),['nodejs','-e']);assert.match(f.calls[1].args[2],/ego\.getBrowserVersion\(\)/);assert.doesNotMatch(f.calls[1].args[2],/taskSpace|createTab|listTabs|listProfiles|goto|upgrade|exec|spawn/);assert.equal(f.calls[1].options.shell,false);assert.ok(!JSON.stringify(result).includes('private'));
});
test('metadata disconnection, missing API, mismatched versions and malformed replies never claim ready',async()=>{
  for(const [value,status]of [[{errorCode:'EGO_BROWSER_UNAVAILABLE'},'disconnected'],[{apiAvailable:false},'incompatible'],[{...health(),browserVersion:'0.0.0'},'incompatible'],[null,'error']]){
    const f=fixture([{}, {stdout:'EGO_READINESS:'+JSON.stringify(value)}]);const result=await probeEgoReadiness({...f,retries:0,readOnlyHealth:createEgoHealthProbe({spawnImpl:f.spawnImpl})});assert.equal(result.status,status);
  }
});
test('an unavailable metadata service is bounded and cancellation kills only its diagnostic child',async()=>{
  const f=fixture([{}, {hang:true}]);const result=await probeEgoReadiness({...f,retries:0,timeoutMs:15,readOnlyHealth:createEgoHealthProbe({spawnImpl:f.spawnImpl})});assert.equal(result.error.code,'EGO_PROBE_TIMEOUT');assert.equal(result.error.phase,'health');assert.deepEqual(f.killed,['SIGKILL']);assert.equal(f.calls.length,2);
});
