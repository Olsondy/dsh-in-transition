# BOSS 只读账号核对

对应 [#8](https://github.com/Olsondy/dsh-in-transition/issues/8)，依照 [ADR 0003](../decisions/0003-use-ego-and-official-platform-login.md) 和 [ADR 0008](../decisions/0008-run-foreground-tasks-with-persistent-recovery.md)。此实现只打开官方可见页面及读取 DOM，不访问私有接口，不读取 Cookie、存储或隐藏应用状态，不填写平台表单，不发送或投递，不调用模型。

## 操作边界

本人点「打开 BOSS 官方登录」后，通过有界 `ego-browser nodejs` 打开固定 `https://www.zhipin.com/web/user/` 并交出控制。扫码、验证码及安全验证均由本人完成。登录后返回工作台点「我已完成登录，读取当前页面」，才重新接管本次 Space；没有常驻轮询、队列或自动读取。

读取前检查精确官方 origin 和 DOM 可见/焦点条件。只在识别到当前页面身份后导航到固定官方「我的简历」页面，再次检查 origin 与前台条件。遇到平台验证、未登录、身份不明、页面结构变化或超时停止本次读取；不换 Space 绕过接管或失效状态。DOM 前台条件不证明所有系统窗口状态。

`browser-coordinator.js` 提供当前 Host 进程内共享锁，BOSS 打开/读取与受控任务不能并发操作 Ego。锁无后台等待队列，当前调用结束后由本人主动重试。关闭 Client 的请求取消或 Host 关闭会取消当前调用。用户扫码期间没有运行中的浏览器读取任务。

## 分层观察

`boss-dom.js` 仅识别可见、已支持的页面结构；其值交给 Host 再次校验。分别保留：login（unknown/signed-out/verification/observed）、显示身份、intentState（read/missing/unknown/failed）、全部已读意向及其角色/城市/薪资、附件名称与识别状态、观察时间和原因。明确缺失仅来自已识别区块的缺失提示；没找到选择器保持未知，不能当作空资料。

显示名不被冒充为平台稳定账号 ID。本人逐次确认本次可见身份后生成隔离的账号观察标识，不按同名自动合并账号；重读清除原确认和意向选择。即使只有一条意向也不默认选择。历史观察不授权业务，真实操作前仍须新核对。缺失、未知、读取失败或未明确选择均不能通过 `bossApplicationPrerequisite()`。

平台附件当前只记录实际可见名称，`readable:false`，不凭名称编造附件 ID、版本、摘要、投递引用或内容可读性；不能被当作 #7 平台投递适配已完成。实际账号页面结构与登录后的读取结果，须在用户发起的可见会话中验收，受控夹具不代替实号验收。

profile 专属 `job_workbench_boss_<hash>` 保存观察与选择。本人认证的 `boss/list|open|read|select` 精确路由不接受任意 URL、脚本或可执行文件。`permittedScope` 固定为 `identity-intents-attachment-names-read-only`，Client 不能注入观察结果。状态和选择展示于平台设置及岗位意向条；真实投递保持未接入。

`tests/boss.test.mjs` 覆盖真实 DSH 存储、明确发起/选择、重开不运行、失效和范围拒绝、共享锁与 origin 检查；DOM 选择器另经可见受控页面验证。实际账号验收状态写回 #8，无有效证据时保持 OPEN。
