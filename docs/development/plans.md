# 求职计划与工作台规则持久化

求职计划由 DSH Host 保存为当前 profile 范围内的可复用配置。保存、载入和修改规则只保存配置，不启动 Agent、Ego 浏览器或招聘平台动作。带有时间安排的计划由本人开启后，才[按时间读取回复](#按时间读取回复)。计划可以先保存为待完善草稿，平台账号、求职意向或资料引用未知时不会由工作台伪造前提。

Host 使用独立的 `job_workbench_plans_<profile-directory-hash>` 领域，避免与面试手记领域重复打开同一个 DSH domain。规则和计划写入共用串行队列，并在持久化写入前执行修订号 CAS。后端拒绝写入时不发布新内存版本，保留上一个成功版本；响应中断时则须先载入核对结果，再使用对应的 `expectedRevision` 重试。CAS 覆盖同一 DSH Host 存储实例的并发页面，不承诺跨多个宿主进程的分布式锁。

`scope` 返回 `{ kind: "profile", name: "当前配置名称" }`。`scopeConfirmed: true` 表示用户已明确选择此业务数据在当前 DSH 配置内跨工作空间共享，每次保存都必须提交；不沿用面试手记的选择。缺少 profile 身份时拒绝打开，不回退到浏览器、源码目录或其他配置。目录摘要是寻址隔离，不是同一操作系统用户之间的加密隔离。

## Connection 路由

所有路由复用现有 DSH Connection 的 `/api` 认证载体，只接受当前环境的 `owner`。Client 通过标准 Connection 请求信封调用以下精确路径：

| 路径 | 请求 | 返回 |
| --- | --- | --- |
| `/api/jobWorkbench/plans/list` | `{}` | `{ scope, rules, plans }` |
| `/api/jobWorkbench/plans/save` | 计划保存请求 | 保存后的计划 |
| `/api/jobWorkbench/rules/save` | 规则保存请求 | 保存后的全局规则 |

`plans/list` 在尚未保存全局规则时返回默认规则和 `revision: 0`：

```json
{
  "actionScope": "confirm",
  "maxBatch": 10,
  "maxFollowUps": 2,
  "exclusions": [],
  "replyRules": []
}
```

规则保存请求为：

```json
{
  "rules": {
    "actionScope": "confirm",
    "maxBatch": 10,
    "maxFollowUps": 2,
    "exclusions": ["已联系岗位"],
    "replyRules": ["只回复明确问题"]
  },
  "expectedRevision": 0,
  "scopeConfirmed": true
}
```

`actionScope` 允许 `collect`（只整理）、`confirm`（确认后操作）或 `scoped`（在明确范围内操作），只记录下次执行的配置，不授予本次平台操作权限。`maxBatch` 必须是 1–100 的整数，`maxFollowUps` 必须是 0–10 的整数；数组中的排除条件和回复规则各最多 100 条，每条必须是最多 160 字符的非空文本。默认值是保守的 `10` 和 `2`，上限用于保证一次配置仍是有限范围。

计划保存请求为：

```json
{
  "id": "99c4fcc4-b439-4e98-bc73-c6e618c7d920",
  "name": "AI 全栈岗位",
  "platformReferences": [
    {
      "platform": "boss",
      "accountId": "unknown",
      "intentReference": "unknown"
    }
  ],
  "materialReferences": [
    { "id": "resume-main", "version": "2026-11-29" }
  ],
  "overrides": {
    "maxBatch": 5,
    "replyRules": ["缺少薪资信息时交给本人"]
  },
  "expectedRevision": 0,
  "scopeConfirmed": true
}
```

`platformReferences` 最多 20 项，`platform` 是所选平台的稳定标识；`accountId` 和 `intentReference` 是该平台账号及该账号意向的引用字符串，可省略，或显式使用 `unknown` / `missing`。不从显示名称生成虚构账号，也不跨账号拼接意向。引用存在也不代表已经读取或验证平台事实。

`platformReferences` 和 `materialReferences` 可以为空；返回的计划会标记 `prerequisiteStatus: "unknown"`，并在 `missingReferences` 中列出缺少的平台、账号、意向或资料引用字段路径。缺少引用的计划仍然保存成功；没有缺少引用也不会被标记为可以执行。

`materialReferences` 最多 100 项，目前契约简化为仅 `{ id, version }`：两个值都是最多 160 字符的稳定非空字符串，不能使用 `unknown` / `missing` 代替真实版本。尚无真实附件时提交空数组；不使用文件名伪造版本，不保存简历原件、解析正文、凭证或浏览器资料。`name` 为最多 160 字符的非空名称；空白仅用于有效性检查，已保存文本不会被修剪。

计划的 `overrides` 只允许覆盖工作台规则字段，并与全局规则和其他计划独立保存。临时筛选不属于持久化计划。达到跟进日期、重新登录、读取历史或保存草稿都不会派发动作。

省略 `overrides` 表示继承全局规则；覆盖字段按字段替换，数组整体替换。保存接口是整条记录替换：再次保存时省略某项覆盖即可恢复继承。修改全局规则不改写计划覆盖；未来的单次执行仍须另外保存实际使用规则快照，本模块不创建执行任务。

返回值使用 `{ ok: true, value }`，失败使用 `{ ok: false, error: { code, message, details: {} } }`。`rules` 返回规则字段及 `id: "global"`、`revision`、`updatedAt`、`scopeConfirmedAt`；默认未落盘规则的修订号为 0，时间为 `null`。计划返回保存字段、独立 `revision`、`createdAt`、`updatedAt`、`scopeConfirmedAt`，另带上述只读前提信息。首次成功保存的修订号为 1，后续每次成功增加 1；各计划和全局规则分别比较修订号。

Client 应从响应填充编辑表单，只提交请求定义的字段；只读元数据不回传给保存接口。嵌套对象也严格拒绝未知字段，避免将临时筛选或手填平台意向混入配置。`plans/invalid` 表示输入或范围确认无效，`plans/conflict` 表示修订号冲突，`plans/storage-failed` 表示存储结果未确认；另有 `plans/forbidden`、`plans/cancelled`、`plans/unavailable`、`plans/scope-unavailable`、`plans/not-found`。错误不带回私人草稿或底层存储诊断。

保存成功前 Client 保留本地草稿，失败不得用旧列表覆盖编辑内容。网络断开后不能从错误推断一定未落盘，应重新载入核对 ID、修订号及字段，再决定重试。输入拒绝或 CAS 冲突不会写入；后端写入拒绝时不会发布新内存版本，也不会改变其他计划。

## 按时间读取回复

对应 [#35](https://github.com/Olsondy/dsh-in-transition/issues/35)，边界见 [ADR 0008](../decisions/0008-run-foreground-tasks-with-persistent-recovery.md)。计划可带 `schedule`，省略即没有时间安排：

```json
{ "enabled": true, "days": [1, 2, 3, 4, 5], "from": "09:00", "to": "19:00", "everyMinutes": 30 }
```

`days` 中 1 为周一、7 为周日，不能为空或重复；时间为本机时间，`from` 须早于 `to`，不跨午夜；`everyMinutes` 为 10–240 的整数。

- **表单：** 只提供已接入的平台，目前为 BOSS 直聘；智联等平台接入后再出现选择。单独规则只列运行时用到的动作范围、起草上限（最多 20）和回复要求，原有的其他覆盖值与资料引用保存时原样保留。
- **触发：** 工作台页面每分钟用 `plan-schedule.js` 检查一次，到时调用 `conversations/runPlan`。Host 重新核对计划、时段和间隔，未到时返回 `waiting`，因此同时打开两个页面不会重复运行。关闭页面即停止，最多只有一次到期，不补跑。
- **过程：** 静默读取一次对话列表（1 分钟内读过则沿用），再依次起草，数量上限取计划或全局规则。计划的动作范围为「只整理候选」时只读取。
- **让出：** 本人发起起草时中止本次运行，未完成的草稿不保存；本人占用浏览器时返回 `busy`。两种情况都不计为已运行，下一分钟再试。
- **记录：** 每个计划只保留最近一次的时间、草稿数、失败数和原因，存入对话领域 `settings` 表的 `plan-runs`。
- **暂停：** 登录失效、安全验证或账号变化时，计划页与今日推进显示原因，由本人重新读取后恢复。Ego 未打开时每次到期重新检测。
- **范围：** 只处理真实账号；目标平台须包含 BOSS。起草规则见[不打开对话的起草](inbox-ai-queue.md#不打开对话的起草)。

## 验证

使用真实 DSH Cordis、JSON backend、DomainFacility 和 Connection 载体运行 Node 内置测试：

```powershell
$env:DSH_PACKAGE_ROOT = 'D:\Development\Nodejs\nodejs\node_modules\@deepseek-ai\dsh'
node --test ./tests/plans.test.mjs
node --test ./tests/plans.test.mjs ./tests/feedback.test.mjs
```

测试覆盖真实落盘重开、未知前提草稿、计划与规则失败写入后的保留与重试、CAS 冲突、规则和引用隔离、返回值防篡改、profile 隔离、非法限值与时间安排、取消/关闭，以及真实 Connection 的 owner 访问、信封方法一致性和核心 Gateway 共存。计划与规则的读写不进入核心 dispatcher；本模块只依赖 Host 存储，不引入 Agent、Ego、网络平台调用或定时器。

Host 集成验证使用真实存储和 Connection，用后端写入拒绝控制失败。Client 已接入 `0.1.7`；实际安装后的保存、回读、规则隔离、拒绝非法限值及冲突保留编辑的点击证据见原工单。测试只使用临时目录和虚构引用，结束后清理，不启动招聘平台或模型。语法检查使用 `node --check`；快照安装与 live Host/Client 核对沿用[面试手记开发说明](feedback-persistence.md)的原生插件管理器流程。没有有效截图和实际操作证据时，不能宣称界面或已安装工作台流程已验收。
