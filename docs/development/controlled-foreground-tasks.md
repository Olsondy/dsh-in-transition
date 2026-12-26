# 受控页面前台任务

[#6](https://github.com/Olsondy/dsh-in-transition/issues/6) 的实现由 `controlled-tasks.js` 管理持久化与协调，`ego-task-driver.js` 经真实可见 Ego 页面执行，复用当前 DSH Connection 的受控页面。不是招聘平台适配器，也不调用模型，不另建 Web 服务。

## 明确范围

任务面板只在[测试环境](boss-core-business.md#测试环境)打开时显示在计划页。

新建任务只保存配置；本人点击「在线发起 / 继续」才启动有界 CLI 调用。首版固定操作为 `controlled-receipt-write`，目标、账号、来源均为明确标记的合成夹具。可选择已保存计划作为规则快照，但不发送该计划的附件。最多处理两个受控目标，并服从保存时的有限 maxBatch；规则、计划和旧任务此后独立。

页面只挂载在当前本机 DSH 的 `/api/jobWorkbench/controlled`，不接受任意外部 URL、脚本、命令或文件路径。Connection 的 `request.url` 使用内部 origin，实际同源地址取经过本机校验的 Origin/Host 头；只允许 http(s) 的 localhost／回环地址。页面和回执 POST 同样要求本人认证。

## 生命周期与协调

- 全部任务共享当前 Host 进程的一个 Ego 操作锁。存在在途动作时拒绝另一任务立即执行，不建立后台等待队列；本人稍后主动重试。锁直到实际子进程关闭、记录保存及必要的空间结束操作之后才释放。
- 明确启动／继续／核对时可激活本任务自己的可见页面；每次派发前另外检查 document.visibilityState、document.hasFocus 和页面的任务 ID、账号、目标、动作 ID、来源版本。普通读取记录不激活浏览器。
- 切换工作台分区本身不发送 pause 或重新授权。实际受控浏览器页面失去前台条件、连接失效、关闭工作台导致请求取消、本人暂停或取消，都会停止后续派发。页面派发后的动作不能被暂停撤回；其结果可能需要核对。
- 不存在后台任务定时器或断连自动重试。CLI 单次上限 20 秒、输出上限 64 KiB，使用 shell:false；超时／取消只终止该 CLI 调用。关闭服务仅等待已经取消的在途调用和存储收敛，不产生新动作。
- 停止时不自动接管用户的其他 Space。自己的执行空间不可用时暂停并说明原因；不通过新建替代 Space 绕过断连或接管状态。

这里验证的是浏览器 DOM 前台条件，不宣称已覆盖所有系统、远程桌面或物理设备的窗口状态；跨多个 Host 进程的协调不在此单进程实现的证明范围内。真实招聘平台执行接入前仍需对应适配器与用户本次授权。

## 状态、证据与恢复

任务领域 `job_workbench_tasks_<profile-directory-hash>` 记录任务、规则／来源依据、关联旧尝试、会话引用、逐目标状态与 before/dispatch/after/reconcile 证据；受控 effects 表独立持久化真实保存回执。当前配置内跨工作空间共享，其他配置隔离，范围在新建前展示。

状态分别为 pending、running、user-paused、waiting-for-user、prerequisite-blocked、unknown、success、failure、cancelled。一个目标等待本人或缺少前提时，其余就绪目标仍串行执行；结果未知或全局前台条件丢失则停止整批新派发。

派发意图在调用浏览器前持久化。派发后未收到可信回执，状态为 unknown，不能直接再次执行。本人选择「只核对未知结果」后，通过真实页面重读固定账号／目标／来源及回执：已经保存则记录成功；确实未保存才回到 pending。核对不会继续写入，之后还要主动继续。成功目标始终跳过。

Host 重启时把残留 running 任务暂停，并把在途目标转为 unknown；载入、处理阻塞和重连不会自动运行。同依据继续保留原任务与证据；规则或验证依据变更时新建关联尝试，拒绝有在途／未知结果的旧任务及无变化的重复尝试。新任务不悄悄替换旧记录。

effects 表用固定 actionId 保存幂等回执；只有当前仍有效的 active lease 可以写入。取消后迟到的页面请求不能绕过该门禁。幂等保护只作用于此受控夹具，不能被宣传为真实招聘网站具有幂等接口。

## 故障夹具与 API

可选情形为正常保存、局部等待本人、局部前提阻塞、明确写入失败、点击后丢失确认。所有情形都读真实 DOM 和持久化回执；故障注入明确标记，不将预设延时视为成功。

本人认证的精确 `jobWorkbench/tasks/` 路由：list、create、run、pause、cancel、reconcile、resolve。create 接收 `{ id, mode, planId?, previousId? }`；大部分控制请求为 `{ id }`，resolve 另有目标 index。只有 run 执行写入；reconcile 只读核对，resolve 只变更受控阻塞状态。

```powershell
$env:DSH_PACKAGE_ROOT = 'D:\Development\Nodejs\nodejs\node_modules\@deepseek-ai\dsh'
node --check docs/prototypes/workbench/controlled-tasks.js
node --check docs/prototypes/workbench/ego-task-driver.js
node --test tests/tasks.test.mjs
```

测试以真实 DSH 存储和受控 driver 校验并发锁、在途暂停／取消、明确失败与未知结果、无重复恢复、规则快照和新尝试关联。实际安装的 Ego 页面验证、主题／窄屏证据与尚未覆盖的场景写回原工单，不将服务替身测试冒充真实平台验收。
