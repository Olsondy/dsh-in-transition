import { spawn as nativeSpawn } from 'node:child_process';

export const READINESS_STATUS = Object.freeze({
  NOT_INSTALLED: 'not-installed', INCOMPATIBLE: 'incompatible',
  DISCONNECTED: 'disconnected', READY: 'ready', ERROR: 'error',
});

const MESSAGES = {
  CLI_NOT_FOUND: '当前 Host 环境找不到 ego-browser；可能未安装或 PATH 尚未更新。',
  SPAWN_FAILED: '无法启动只读版本检测子进程。',
  PROCESS_FAILED: '只读版本检测异常退出。',
  TIMEOUT: '只读检测超过时间上限。',
  OUTPUT_LIMIT: '只读版本检测输出超过大小上限。',
  INVALID_VERSION: '无法识别 Ego CLI 版本。',
  VERSION_TOO_OLD: 'Ego 版本低于 Host 指定的最低要求。',
  VERSION_MISMATCH: 'CLI 与浏览器宿主版本不同，需重新核实兼容性。',
  HEALTH_UNVERIFIED: '尚无已核实不会启动浏览器的只读健康通道。',
  INVALID_HEALTH: '只读健康通道返回的数据不符合契约。',
  API_UNAVAILABLE: '缺少官方只读版本或状态能力。',
  DISCONNECTED: 'Ego 浏览器宿主当前未连接。',
  HEALTH_FAILED: '只读健康通道失败。',
};
const DISCONNECTED_CODES = new Set([
  'EGO_BROWSER_UNAVAILABLE', 'EGO_TASK_HOST_DISCONNECTED',
  'EGO_CDP_CHANNEL_UNAVAILABLE', 'ECONNREFUSED', 'ECONNRESET', 'EPIPE',
]);
const SYSTEM_CODES = new Set(['ENOENT', 'EACCES', 'EPERM', 'EINVAL', 'ENOEXEC']);
const MAX_OUTPUT_BYTES = 16 * 1024;

function integer(value, fallback, min, max, name) {
  const actual = value ?? fallback;
  if (!Number.isSafeInteger(actual) || actual < min || actual > max) {
    throw new TypeError(`${name} must be an integer between ${min} and ${max}`);
  }
  return actual;
}

function versionParts(value) {
  if (typeof value !== 'string' || !/^\d+\.\d+\.\d+(?:\.\d+)?$/.test(value)) return null;
  const parts = value.split('.').map(Number);
  if (!parts.every(Number.isSafeInteger)) return null;
  return [...parts, ...Array(4 - parts.length).fill(0)];
}

function compareVersions(a, b) {
  const left = versionParts(a), right = versionParts(b);
  for (let i = 0; i < 4; i++) {
    if (left[i] !== right[i]) return Math.sign(left[i] - right[i]);
  }
  return 0;
}

function failure(status, code, phase, details = {}) {
  return {
    status,
    error: { code: `EGO_PROBE_${code}`, message: MESSAGES[code], phase, ...details },
  };
}

// Only the local --version command is permitted. Never invokes nodejs, shell,
// an installer, an updater, a daemon, or a browser command.
function readVersion(spawnImpl, command, timeoutMs) {
  return new Promise(resolve => {
    let child, timer, settled = false, bytes = 0;
    const chunks = [];
    const finish = (result, terminate = false) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (terminate) {
        try { child?.kill('SIGKILL'); } catch { /* No other process is targeted. */ }
        child?.stdout?.destroy?.();
        child?.stderr?.destroy?.();
      }
      resolve(result);
    };
    try {
      child = spawnImpl(command, ['--version'], {
        shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
      });
      timer = setTimeout(() => finish(failure('error', 'TIMEOUT', 'version'), true), timeoutMs);
      const collect = chunk => {
        if (settled) return;
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        bytes += buffer.length;
        if (bytes > MAX_OUTPUT_BYTES) {
          finish(failure('error', 'OUTPUT_LIMIT', 'version'), true);
        } else chunks.push(buffer);
      };
      child.stdout.on('data', collect);
      child.stderr.on('data', collect);
      child.stdout.on('error', () => finish(failure('error', 'PROCESS_FAILED', 'version'), true));
      child.stderr.on('error', () => finish(failure('error', 'PROCESS_FAILED', 'version'), true));
      child.once('error', error => finish(spawnFailure(error)));
      child.once('close', (exitCode, signal) => {
        if (settled) return;
        if (exitCode !== 0 || signal) {
          finish(failure('error', 'PROCESS_FAILED', 'version', {
            exitCode: Number.isInteger(exitCode) ? exitCode : null,
            signal: /^SIG[A-Z]+$/.test(signal ?? '') ? signal : null,
          }));
          return;
        }
        const match = Buffer.concat(chunks).toString('utf8').trim().match(
          /^ego-browser (\d+\.\d+\.\d+(?:\.\d+)?)\r?(?:\n|$)/,
        );
        const version = match?.[1];
        finish(versionParts(version) ? { version } : failure('incompatible', 'INVALID_VERSION', 'version'));
      });
    } catch (error) {
      finish(spawnFailure(error), true);
    }
  });
}

function spawnFailure(error) {
  const systemCode = SYSTEM_CODES.has(error?.code) ? error.code : undefined;
  return failure(systemCode === 'ENOENT' ? 'not-installed' : 'error',
    systemCode === 'ENOENT' ? 'CLI_NOT_FOUND' : 'SPAWN_FAILED', 'version',
    systemCode ? { systemCode } : {});
}

function healthFailure(error) {
  const code = error?.error_code ?? error?.code;
  if (DISCONNECTED_CODES.has(code)) {
    return failure('disconnected', 'DISCONNECTED', 'health', { sourceCode: code });
  }
  return failure('error', 'HEALTH_FAILED', 'health');
}

// The adapter must honor AbortSignal and never launch a browser/runtime/task.
// A timeout is terminal for this invocation: do not overlap an uncooperative
// adapter with an automatic retry.
async function readHealth(readOnlyHealth, timeoutMs) {
  const controller = new AbortController();
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(() => readOnlyHealth({ signal: controller.signal }))
        .then(value => ({ value }), healthFailure),
      new Promise(resolve => {
        timer = setTimeout(() => {
          resolve(failure('error', 'TIMEOUT', 'health'));
          controller.abort();
        }, timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function classifyHealth(value, cliVersion, minVersion) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return failure('error', 'INVALID_HEALTH', 'health');
  }
  if (value.apiAvailable === false) return failure('incompatible', 'API_UNAVAILABLE', 'health');
  if (value.connected === false) return failure('disconnected', 'DISCONNECTED', 'health');
  if (value.apiAvailable !== true || value.connected !== true || !versionParts(value.browserVersion)) {
    return failure('error', 'INVALID_HEALTH', 'health');
  }
  if (minVersion && compareVersions(value.browserVersion, minVersion) < 0) {
    return failure('incompatible', 'VERSION_TOO_OLD', 'health');
  }
  if (compareVersions(cliVersion, value.browserVersion) !== 0) {
    return failure('incompatible', 'VERSION_MISMATCH', 'health');
  }
  return { status: READINESS_STATUS.READY, version: { cli: cliVersion, browser: value.browserVersion } };
}

/**
 * Host-only readiness probe, sequential within each call; no import-time work.
 * readOnlyHealth is optional and must be a previously verified, non-autostart
 * adapter: ({ signal }) => Promise<{ apiAvailable, connected, browserVersion }>.
 * Missing transport fails closed, even when the CLI exists.
 */
export async function probeEgoReadiness(options = {}) {
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('options must be an object');
  }
  const { command = 'ego-browser', minVersion, readOnlyHealth, spawnImpl = nativeSpawn } = options;
  if (typeof command !== 'string' || !command || /[\r\n\0]/.test(command) || /\.(?:cmd|bat|ps1)$/i.test(command)) {
    throw new TypeError('command must be a native executable');
  }
  if (minVersion !== undefined && !versionParts(minVersion)) throw new TypeError('invalid minVersion');
  if (readOnlyHealth !== undefined && typeof readOnlyHealth !== 'function') throw new TypeError('invalid readOnlyHealth');
  if (typeof spawnImpl !== 'function') throw new TypeError('invalid spawnImpl');
  const timeoutMs = integer(options.timeoutMs, 2000, 1, 10_000, 'timeoutMs');
  const retries = integer(options.retries, 1, 0, 2, 'retries');
  const maxAttempts = retries + 1;
  for (let attempts = 1; attempts <= maxAttempts; attempts++) {
    let result = await readVersion(spawnImpl, command, timeoutMs);
    const cliVersion = result.version;
    if (cliVersion) {
      if (minVersion && compareVersions(cliVersion, minVersion) < 0) {
        result = failure('incompatible', 'VERSION_TOO_OLD', 'version');
      } else if (!readOnlyHealth) {
        result = failure('error', 'HEALTH_UNVERIFIED', 'health');
      } else {
        const health = await readHealth(readOnlyHealth, timeoutMs);
        result = health.status ? health : classifyHealth(health.value, cliVersion, minVersion);
      }
    }
    const retryable = result.status === READINESS_STATUS.DISCONNECTED ||
      (result.status === READINESS_STATUS.ERROR && ![
        'EGO_PROBE_HEALTH_UNVERIFIED', 'EGO_PROBE_TIMEOUT', 'EGO_PROBE_OUTPUT_LIMIT',
      ].includes(result.error.code));
    if (retryable && attempts < maxAttempts) continue;
    return {
      ...result,
      ...(cliVersion && !result.version ? { version: { cli: cliVersion } } : {}),
      retry: { attempts, maxAttempts, retryable, exhausted: retryable && attempts === maxAttempts },
    };
  }
}

export default probeEgoReadiness;
