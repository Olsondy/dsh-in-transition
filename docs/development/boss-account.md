# BOSS 只读账号核对

对应 [#8](https://github.com/Olsondy/dsh-in-transition/issues/8)，依照 [ADR 0003](../decisions/0003-use-ego-and-official-platform-login.md) 和 [ADR 0008](../decisions/0008-run-foreground-tasks-with-persistent-recovery.md)。此实现只打开官方可见页面及读取 DOM，不访问私有接口，不读取 Cookie、存储或隐藏应用状态，不填写平台表单，不发送或投递，不调用模型。

## 操作边界

本人点「打开 BOSS 官方登录」后，通过有界 `ego-browser nodejs` 打开固定 `https://www.zhipin.com/web/user/` 并交出控制。扫码、验证码及安全验证均由本人完成。登录后返回工作台点「我已完成登录，读取当前页面」，才重新接管本次 Space；没有常驻轮询、队列或自动读取。

读取前检查精确官方 origin 和 DOM 可见条件。只在识别到当前页面身份后导航到固定官方「我的简历」页面，再次检查 origin 与可见条件。遇到平台验证、未登录、身份不明、页面结构变化或超时停止本次读取；不换 Space 绕过接管或失效状态。读取不要求窗口焦点，Ego 最小化时可用，也不弹出窗口。

`browser-coordinator.js` 提供当前 Host 进程内共享锁，BOSS 打开/读取与受控任务不能并发操作 Ego。锁无后台等待队列，当前调用结束后由本人主动重试。关闭 Client 的请求取消或 Host 关闭会取消当前调用。用户扫码期间没有运行中的浏览器读取任务。

## 分层观察

`boss-dom.js` 仅识别可见、已支持的页面结构；其值交给 Host 再次校验。分别保留：login（unknown/signed-out/verification/observed）、显示身份、intentState（read/missing/unknown/failed）、全部已读意向及其角色/城市/薪资、附件名称与识别状态、观察时间和原因。明确缺失仅来自已识别区块的缺失提示；没找到选择器保持未知，不能当作空资料。

显示名不被冒充为平台稳定账号 ID。本人逐次确认本次可见身份后生成隔离的账号观察标识，不按同名自动合并账号；重读清除原确认和意向选择。即使只有一条意向也不默认选择。历史观察不授权业务，真实操作前仍须新核对。缺失、未知、读取失败或未明确选择均不能通过 `bossApplicationPrerequisite()`。

账号核对接口只记录实际可见名称，`readable:false`，不凭名称编造附件 ID 或内容可读性。后续岗位服务提供另行读取的账号附件槽位／目录摘要版本引用，见 [BOSS 业务实现](boss-core-business.md)；实际来源发送控件未核实，#7 平台投递适配尚未完成。实际页面须在用户发起的可见会话中核对，受控夹具不代替实号验收。

profile 专属 `job_workbench_boss_<hash>` 保存观察与选择。本人认证的 `boss/list|open|read|select` 精确路由不接受任意 URL、脚本或可执行文件。`permittedScope` 固定为 `identity-intents-attachment-names-read-only`，Client 不能注入观察结果。状态和选择展示于平台设置及岗位意向条；真实投递保持未接入。

`tests/boss.test.mjs` 覆盖真实 DSH 存储、明确发起/选择、重开不运行、失效和范围拒绝、共享锁与 origin 检查。`tests/boss-dom.test.mjs` 使用合成 HTML 与开发依赖 LinkeDOM 验证选择器；可见性以最小适配器模拟，不冒充真实布局。安装测试依赖可在插件目录运行 `npm ci --ignore-scripts`，随后按仓库开发命令运行 Node 测试。

## 实页结构与隐私

2026-12-02 经本人完成登录后核对可见简历页，发现当前实页使用「期望职位」标题、`.resume-expectList`、`.expect-list-item > li` 与 `.expectation-list` 的职位／薪资／城市字段；附件区标题为「附件管理」，名称位于 `.resume-attachment .annex-content .basis > a`。适配器支持这些已观察结构，保留平台原文，不推断数值薪资；未知结构继续返回未知。导航显示身份与简历页身份同时存在但不一致时整份观察拒绝，不拼接跨账号内容；失去 DOM 前台条件时不读取身份、意向或附件。

回归夹具 `tests/fixtures/boss-resume.html` 全部为新编合成资料，只复现必要标签与类名，不复制实页 HTML、真实姓名、手机号、职位意向、文件名或简历内容。该夹具同时在真实可见 Ego 中验证。实号字段只进入用户当前 DSH 配置的私有观察记录；验收输出仅报告状态、数量和一致性断言，仓库与公开工单不保存原值、凭证或完整截图。实际安装的 `0.2.1` 已验证观察结果与可见身份、各项意向字段和附件名称一致；没有代替本人确认身份或选择意向。具体证据维护于 #8。
