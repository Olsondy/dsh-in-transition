# Ego 只读就绪探针

本模块实现 [#5](https://github.com/Olsondy/dsh-in-transition/issues/5) 修订后的首版范围，遵守 [ADR 0003](../decisions/0003-use-ego-and-official-platform-login.md) 与 [ADR 0008](../decisions/0008-run-foreground-tasks-with-persistent-recovery.md)：自动检测并复用本机已有 Ego；未安装或未就绪时提供清晰原因、官方安装／启动引导与手动重新检测，不再等待静默安装器。版本存在不冒充连接健康，真实前台任务另行核对实际页面。

## Host 导出契约

文件：[ego-readiness.js](../../src/ego-readiness.js)。导出 `probeEgoReadiness(options)`、同名默认导出以及冻结的 `READINESS_STATUS` 常量。模块导入没有检测、进程或定时器副作用，无外部依赖。

```js
import { probeEgoReadiness } from './ego-readiness.js';

const result = await probeEgoReadiness({ timeoutMs: 2000, retries: 1 });
```

配置只接受可信 Host 提供的选项，不得直接接受 Client 请求中的可执行文件路径、函数或版本策略：

| 选项 | 默认值 | 契约 |
| --- | --- | --- |
| `command` | `ego-browser` | 原生可执行文件或 PATH 名称；不接受 `.cmd`、`.bat`、`.ps1` 包装器，无需让用户填写路径 |
| `timeoutMs` | `2000` | 每个检测阶段 `1..10000` 毫秒 |
| `retries` | `1` | 内部额外重试 `0..2` 次，最大尝试次数为 `retries + 1` |
| `minVersion` | 不设 | 可选的、由 Host 根据兼容证据制定的最低版本，三段或四段数字；不猜官方最低版本 |
| `readOnlyHealth` | 不设 | Host 已核实不会自动启动浏览器、模型或任务的只读连接适配器 |
| `spawnImpl` | Node `spawn` | 测试注入点，不向 Client 暴露 |

每次尝试依次执行版本和健康阶段，最坏返回时间约为 `2 × timeoutMs × (retries + 1)`，默认约 8 秒，上限约 60 秒，另加本地事件循环延迟。超时、输出超限和缺少已验证健康通道立即结束本轮调用，不内部重复；没有后台计时重试或持久任务。该函数只在一次调用内串行，Host 若允许多个请求同时检测，应在路由层合并并发调用。

返回结构：

```js
{
  status: 'ready',
  version: { cli: '0.6.3.17', browser: '0.6.3.17' },
  retry: { attempts: 1, maxAttempts: 2, retryable: false, exhausted: false }
}
```

失败时另有 `error: { code, message, phase }`；`phase` 为 `version` 或 `health`。错误码均以 `EGO_PROBE_` 开头。权限错误保留白名单 `systemCode`，异常退出保留 `exitCode`/`signal`，已知断连保留 `sourceCode`。不透传异常消息、stdout、stderr、资料路径、任务列表、标签页标题或适配器的其他字段。参数配置错误抛 `TypeError`；检测失败通过结果返回。

| `status` | 含义 |
| --- | --- |
| `not-installed` | `spawn` 返回 `ENOENT`；准确含义是当前 Host 环境无法发现 CLI，也可能是首次引导未结束或旧进程 PATH 未刷新，不是全盘未安装的证明 |
| `incompatible` | CLI 版本格式无法识别、低于显式最低版本、适配器报告缺少 API，或 CLI/宿主版本不一致而未有兼容证明 |
| `disconnected` | 健康适配器报告 `connected: false`，或返回已知断连错误码 |
| `ready` | 本地 CLI 可执行、版本检查通过，且可信适配器报告 API 可用、宿主连接正常、版本匹配 |
| `error` | 进程/权限失败、超时、输出超限、无效健康结果、未知健康错误，或缺少安全健康通道 |

`ready` 只证明上述技术连接条件，不能证明浏览器窗口可见、前台会话有效、用户在线、平台账号身份/登录/意向/附件/操作能力；这些按 ADR 分层核对。没有设置最低版本也不代表所有版本兼容。

失败结果保留尝试次数。只有瞬时连接或一般错误会内部重试；超时会结束调用，避免上一次未停止的适配器与自动重试重叠。修复环境后的显式重新检测可再次调用同一函数，不会启动或恢复任何业务。

## 版本探针与 Host 健康适配器

默认只执行本地 `ego-browser --version`，使用 `spawn(command, ['--version'], { shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })`。没有 shell 命令拼接、凭证读取、服务启停、安装、升级、`nodejs`、任务或页面操作。stdout/stderr 合计上限为 16 KiB；Windows 本机版本命令实际写入 stderr，因此两条流都纳入版本解析，但原始输出不返回。超时或超限只终止该 CLI 子进程。

基础函数不隐式选择健康适配器，供测试或其他调用者明确注入。CLI 版本成功但未注入安全通道时，返回：

```js
{
  status: 'error',
  error: {
    code: 'EGO_PROBE_HEALTH_UNVERIFIED',
    message: '尚无已核实不会启动浏览器的只读健康通道。',
    phase: 'health'
  },
  version: { cli: '0.6.3.17' },
  retry: { attempts: 1, maxAttempts: 2, retryable: false, exhausted: false }
}
```

不能将此状态改写成已就绪、未安装或已确认断连。主线程可先接入该真实失败结果；实际 Host 已显式接入下文的官方元数据适配器；不能把单纯注入的测试替身当作生产就绪验证。

`readOnlyHealth({ signal })` 的契约是返回或 resolve：

```js
{ apiAvailable: true, connected: true, browserVersion: '0.6.3.17' }
```

也可以返回 `{ apiAvailable: false }` 或 `{ connected: false }`。适配器必须使用已核实的官方只读能力、响应 `AbortSignal` 并清理自身资源，不启动浏览器应用、不创建任务或调用模型，不列出或读取凭证；元数据诊断子进程必须有界并及时退出。未知错误脱敏；仅 `EGO_BROWSER_UNAVAILABLE`、`EGO_TASK_HOST_DISCONNECTED`、`EGO_CDP_CHANNEL_UNAVAILABLE`、`ECONNREFUSED`、`ECONNRESET`、`EPIPE` 归为断连。Promise 超时只能约束本函数返回，不能强制停止不合作的外部适配器，因此适配器的清理是 Host 必须验证的工程契约。

## 官方依据与调研结果

核对日期：2026-11-30。读取了项目 AGENTS、PRODUCT、CONTEXT、阅读地图、ADR 0003/0008、Host 入口及包清单，并通过 `gh issue view 5 --repo Olsondy/dsh-in-transition` 读取工单正文。现有安装 skill 为 `2.2.1`；公开仓库本轮解析到提交 `56589ea8b98fd3b17a5d2316bfd8ff7b803d3293`，以下链接固定到该提交。

| 核对项 | 官方证据和结论 |
| --- | --- |
| 分发 | [README](https://github.com/citrolabs/ego-lite/blob/56589ea8b98fd3b17a5d2316bfd8ff7b803d3293/README.md) 链接官方 CDN 的 Windows x64 `.exe`、macOS arm64/x64 `.dmg`，官网为 [lite.ego.app](https://lite.ego.app/)；`npx skills add citrolabs/ego-lite` 只安装 skill，不安装浏览器 |
| Windows 安装 | [Windows 参考](https://github.com/citrolabs/ego-lite/blob/56589ea8b98fd3b17a5d2316bfd8ff7b803d3293/skills/ego-browser/references/install-windows.md) 明确没有安装脚本；下载安装器、打开应用、完成 GUI onboarding，之后新进程才获得 PATH。未给出官方静默参数或插件自动初始化 API |
| macOS 安装 | [macOS 参考](https://github.com/citrolabs/ego-lite/blob/56589ea8b98fd3b17a5d2316bfd8ff7b803d3293/skills/ego-browser/references/install-macos.md) 与 [脚本](https://github.com/citrolabs/ego-lite/blob/56589ea8b98fd3b17a5d2316bfd8ff7b803d3293/skills/ego-browser/scripts/install.sh) 提供 DMG 下载、安装并打开应用；脚本会处理 quarantine，部分路径可能使用 sudo；仍有 GUI onboarding。本轮仅阅读，未执行 |
| 系统支持 | README 为 macOS/Windows，Linux 在 roadmap；未取得最低系统版本、Windows ARM 原生包或正式跨版本兼容矩阵 |
| 许可 | [LICENSE](https://github.com/citrolabs/ego-lite/blob/56589ea8b98fd3b17a5d2316bfd8ff7b803d3293/LICENSE) 是 MIT、版权 CitroLabs 2026；README 明确“仓库内容 MIT，浏览器是单独的免费分发”。不能由此推断浏览器二进制、安装器和全部依赖也具有整体 MIT 再分发许可 |
| 版本/健康 | [Native Bindings API](https://github.com/citrolabs/ego-lite/blob/56589ea8b98fd3b17a5d2316bfd8ff7b803d3293/docs/native-bindings-api.md) 记录 `ego.getBrowserVersion()` 非 task-scoped、不会启动更新，旧版本可能没有；`ego.listTaskSpaces()` 是只读，不选择或接管 Space。不能据此证明 CLI 启动路径也不自动启动浏览器 |
| 生命周期 | 本机 `help nodejs` 描述 embedded Node runtime；使用 `--session` 会保留 runtime、超时会终止该 runtime。[SDK 生命周期文档](https://github.com/citrolabs/ego-lite/blob/56589ea8b98fd3b17a5d2316bfd8ff7b803d3293/docs/native-sdk-lifecycle-requirement.md) 约束 SDK dispose，不是 OS 服务生命周期契约。没有证据支持独立 `status`/`health`/start/stop 或插件重启自动恢复 |
| 升级 | 本机 `help upgrade` 说明它经过 browser-side updater 检查、下载和安装，可能弹窗并重启。只读检测不调用 upgrade，本轮没有升级 |

本机只读 CLI 证据：

```text
ego-browser --version
ego-browser 0.6.3.17
  chromium 156.0.8078.96
  node v24.22.1

ego-browser help status
Unknown help topic: status

ego-browser help health
Unknown help topic: health
```

本轮还在当时可连接的现有环境中，用 `nodejs -e` 调用 `getBrowserVersion()` 和 `listTaskSpaces()`，仅输出 API 存在性、版本和数量，未创建/选择/接管 Space，得到版本 `0.6.3.17`、`updateAvailable: false`、只读列表数量 `2`。这证明当时 API 可调用；不证明宿主关闭时的启动行为，也不证明任何平台登录或前台窗口状态。正式探针因此没有采用该启动路径。没有停浏览器来测试断连，不读取浏览器资料或凭证。

## 验证与剩余交付

测试入口：[ego-readiness.test.mjs](../../tests/ego-readiness.test.mjs)，独立使用 Node 内置测试，不要求 DSH 存储或外部测试框架：

```powershell
node --check docs/prototypes/workbench/ego-readiness.js
node --check tests/ego-readiness.test.mjs
node --test tests/ego-readiness.test.mjs
```

17 项测试覆盖：spawn 同步/异步 ENOENT、权限错误、退出码和 signal、版本分片/空输出/格式/最低版本、Windows stderr 版本输出、stdout 与 stderr 合计超限、版本子进程超时和终止、健康超时与 AbortSignal、晚到拒绝、不兼容/无效健康结果、白名单断连错误、有限重试和恢复、脱敏、固定 argv、无 shell 与零业务副作用。`ready`/`disconnected` 的健康适配器目前是测试替身证据。这些测试本身不构成视觉或实际点击验证；已安装集成的核对见后文及原工单。

真实本机调用 `probeEgoReadiness({ retries: 0 })` 已返回 `error / EGO_PROBE_HEALTH_UNVERIFIED`，并保留 `version.cli: '0.6.3.17'`；该调用只执行版本命令，符合当前缺少安全健康通道的事实。

后续 `0.1.7` 已将本模块纳入 `files`，通过本人认证的 `ego/readiness` 精确路由接入状态条与设置页，并合并并发检测。2026-12-01 在真实 DSH 内点击重新检测，得到 CLI `0.6.4.23` 和连接未核实状态；没有把版本成功标为浏览器可交互。安装、Host 生效与 live Client 证据见原工单。

修订后的首版不分发浏览器二进制，不执行安装器／升级器或后台启动，因而不把未核实的静默参数、整体再分发许可或服务管理接口当作交付前提。缺少安全健康通道时继续显示连接待验证；既不显示假绿灯，也不把本机已有环境误报为未安装。缺失／权限／超时／不兼容路径由探针测试覆盖，干净机器未实际运行安装器。本人明确发起的受控任务已验证现有 CLI 与浏览器 API 复用；这不等于常驻健康轮询或真实招聘平台登录已验证。

2026-12-01 重新核对公开 `main`，其提交仍为 `56589ea8b98fd3b17a5d2316bfd8ff7b803d3293`。通过 Ego 实际阅读 Windows 安装与 Native Bindings 文档：前者仍要求下载安装器和本人 GUI onboarding，没有给出受支持的 Windows 安装脚本或静默初始化接口；后者只说明版本读取不会启动更新、任务列表只读，没有证明 CLI 在浏览器停止时不会自动拉起环境。当前 CLI help 也没有健康／服务生命周期命令。没有为补齐证据停止用户浏览器、运行安装器或升级，也没有以隐藏安装参数替代官方契约。

## 实际连接检测

Host 的 `ego/readiness` 已接入 `createEgoHealthProbe()`，先读 CLI 版本，再经固定的 `ego-browser nodejs -e` 脚本调用官方非任务级 `ego.getBrowserVersion()`；只提取 `currentVersion` 并与 CLI 比较。官方契约见 [Native Bindings Browser Version](https://github.com/citrolabs/ego-lite/blob/main/docs/native-bindings-api.md#browser-version)。不创建或选择 Space，不列出资料目录／页面，不打开页面，不升级或恢复任何业务。这里的 Node 诊断进程与启动浏览器应用是两回事。

本机 `0.6.4.23` 实测可返回匹配版本；指定不存在的命名服务时 CLI 最终提示连接 bootstrap 失败、要求手动打开应用，未回退到已有默认服务，Ego 浏览器进程数量保持不变。Host 将每阶段限制为 5 秒且不自动重试；连接无响应时取消并终止该诊断子进程，不关闭用户浏览器。超时不能当成未安装；窗口前台条件及招聘平台登录仍由实际执行流程另行核对。

适配器 stdout/stderr 合计最多 16 KiB，使用固定标记 JSON 且只返回 API 可用性、连接和版本；原始输出及异常消息不交给 Client。缺失 API、版本不匹配、异常或未知结果均不显示已连接。普通页面载入／重新检测只执行这两个只读阶段，无后台循环。
