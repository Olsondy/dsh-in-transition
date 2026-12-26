---
name: DSH 求职工作台
description: 继承 DSH 主题、以内容面和底色分层的紧凑操作工作台。
colors:
  primary: "var(--dsw-alias-brand-primary)"
  base: "var(--dsw-alias-bg-base)"
  layer-1: "var(--dsw-alias-bg-layer-1)"
  layer-2: "var(--dsw-alias-bg-layer-2)"
  label-primary: "var(--dsw-alias-label-primary)"
  label-secondary: "var(--dsw-alias-label-secondary)"
  border-1: "var(--dsw-alias-border-l1)"
  border-2: "var(--dsw-alias-border-l2)"
  warning: "var(--dsw-alias-state-warn-primary)"
  success: "var(--dsw-alias-state-success-primary)"
  error: "var(--dsw-alias-state-error-primary)"
typography:
  title:
    fontSize: "17px"
    fontWeight: 650
    letterSpacing: "-0.015em"
  item-title:
    fontSize: "14px"
    fontWeight: 600
  body:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: "14px"
    lineHeight: 1.6
  supporting:
    fontSize: "13px"
  small:
    fontSize: "12px"
rounded:
  control: "6px"
  inset: "8px"
  row: "var(--dsw-radius-md, 12px)"
  surface: "var(--dsw-radius-lg, 16px)"
  composer: "var(--dsw-radius-panel, 28px)"
  pill: "999px"
spacing:
  tight: "4px"
  inline: "8px"
  row: "12px"
  field: "16px"
  panel: "20px"
  gutter: "28px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.base}"
    rounded: "{rounded.control}"
    padding: "4px 12px"
  button-secondary:
    backgroundColor: "{colors.layer-1}"
    textColor: "{colors.label-primary}"
    rounded: "{rounded.control}"
    padding: "4px 12px"
  button-soft:
    backgroundColor: "var(--dsw-alias-bg-module-platform)"
    textColor: "{colors.label-primary}"
    rounded: "{rounded.control}"
    padding: "4px 12px"
  button-raised:
    backgroundColor: "{colors.layer-1}"
    textColor: "{colors.label-primary}"
    rounded: "{rounded.control}"
    padding: "4px 12px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.label-secondary}"
    padding: "4px 12px"
  input:
    backgroundColor: "{colors.base}"
    textColor: "{colors.label-primary}"
    rounded: "{rounded.control}"
    padding: "0 8px"
  tag:
    textColor: "{colors.label-secondary}"
    typography: "{typography.small}"
    rounded: "{rounded.pill}"
    padding: "1px 8px"
  surface-padded:
    backgroundColor: "{colors.layer-1}"
    rounded: "{rounded.surface}"
    padding: "16px 20px 20px"
  list-row:
    backgroundColor: "transparent"
    rounded: "{rounded.row}"
    padding: "10px 12px"
  composer:
    backgroundColor: "{colors.layer-1}"
    rounded: "{rounded.composer}"
    padding: "14px 12px 10px 20px"
---

# Design System: DSH 求职工作台

## Overview

**Creative North Star: 延续 DSH 的操作工作台。** 按 impeccable Operate，以可扫描、克制和一致的操作组织界面。沿用 [proposal-v2.html](docs/prototypes/proposal-v2.html) 的六分区；各区布局以本文为准，收件箱的交互参考见[收件箱对话原型](docs/prototypes/inbox-chat.html)与 [ADR 0010](docs/decisions/0010-turn-the-inbox-into-a-drafting-chat.md)。真实能力逐块替换对应占位；验收证据及未完成边界维护于对应 GitHub 工单。

插件嵌入 DSH 主区域，使用宿主入口、主题与返回对话能力。单文件预览的模拟 rail、主题色板与主题切换器不迁入插件。业务含义见 [PRODUCT.md](PRODUCT.md)、[CONTEXT.md](CONTEXT.md)，页面操作见[原型约定](docs/prototypes/README.md)。本文件维护视觉规则，结构化侧车只补充工具所需元数据。

## Colors

前置颜色 token 绑定宿主 `--dsw-alias-*`，不复制预览中的固定深浅色值。品牌色用于主要操作、选中态、链接和焦点；背景层级组织内容，语义色配合文字说明提醒、成功和失败。柔和状态底色由宿主品牌／状态色与容器背景混合生成；状态文字以宿主语义色 55% 与主文字色混合，避免浅色下直接把亮橙或亮绿用作正文；不另建色板。主要按钮前景沿用宿主的按钮前景角色。

灰阶由宿主变量派生，深浅色共用一套规则，集中定义在 `src/client/styles/base.css`：

| 用途 | 变量 | 来源 |
| --- | --- | --- |
| 列表区底色 | `--jw-side-bg` | 主文字色 3.3% 混入容器底色 |
| 对助手说的话 | `--jw-told-bg` | 主操作蓝 12% 混入容器底色 |
| 行悬停 | `--jw-row-hover` | `--dsw-alias-interactive-bg-hover` 的 60% |
| 行选中 | `--jw-row-selected` | `--dsw-alias-interactive-bg-active` 的 75% |
| 本人消息与回复草稿 | `--jw-mine-bg` | `--dsw-alias-button-primary-dimmed` |
| 对方消息、浅底按钮 | 直接引用 | `--dsw-alias-bg-module-platform` |

悬停与选中是同一种灰的两档，选中更深；不得一个用灰、一个用品牌色。蓝色圆形按钮只表示「对助手说」，对外发送始终是写明接收方的主按钮。

## Typography

使用前置系统字体栈，不引入展示字体。只用四级字号：页面标题 `17px`，正文与条目标题 `14px`，控件与辅助文字 `13px`，字段标签与元信息 `12px`；层级靠字重和颜色拉开。数字采用 `tabular-nums`，长说明上限约 `68ch`，保留用户换行。

## Layout

每页只有一个主要任务，标题行统一为「标题与当前上下文 ＋ 页面级操作」，至多一个 `primary`。用内容面、底色和间距分组，不画分隔线，也不在容器里再套容器；只有表格保留行线。

- **外框：** 顶栏一行放标题与 Ego、BOSS 状态，点状态进入「浏览器与账号」；受控任务执行时，同一位置改为暂停与查看入口。未接入的平台只在设置中说明。
- **导航：** 固定顺序为「今日推进 → 岗位与投递 → 沟通收件箱 → 面试与复盘 → 计划与任务 → 平台与规则」。计数只表示等待本人处理的事项，不表示记录总数。横向滚动而不压缩标签，切换后保持当前项可见。
- **正文：** 独立滚动，最大宽度 `1380px`，内边距 `20px 28px 40px`，各页左边缘对齐。
- **今日：** 按「沟通、岗位、账号与资料、任务」分组，组名在上、列表在下，单列宽度上限 `880px`；结果未知的事项排在组内最前且不能延后。首次使用时显示准备入口，前提齐全时不显示状态条。稍后事项折叠在末尾。
- **岗位：** 左列选岗位，右列做决定，`minmax(320px,5fr) minmax(0,8fr)`，间距 `16px`；两列占满可用高度并各自滚动。列表每行依次为职位与薪资、公司与地点、决定标签；学历、经验与历史收进「筛选」。勾选只服务批量操作，选中后才出现底部操作条。右列依次为岗位标题、标记（宽屏吸顶）、招呼语或对方回复、判断依据、岗位描述与执行记录。附件、批量投递与测试环境折叠在页脚。
- **收件箱：** 一整块内容面占满可用高度，左侧 `292px` 对话列表铺浅灰，右侧对话为白底，两边相连、靠底色区分、不画线，各自滚动。列表顶部只有「待回复」「全部」两个筛选，每行两行字：联系人与公司、时间；最新消息、状态。右侧自上而下是对方与岗位标题（吸顶）、双方消息、回复草稿及其操作、对助手说话的输入框；内容列最宽 `780px`，输入框固定在底部。不另设岗位、依据或事实侧栏。「全部起草」与刷新放在页面标题行，测试环境折叠在页脚。
- **面试：** 左侧手记、右侧复盘，等宽并排。场次多于一个时在标题旁用下拉切换；回忆线索收进「插入线索」下拉。复盘依次为分析与建议、准备行动，追问、原文事实、感受与依据折叠。
- **计划与任务：** 左侧求职计划、右侧受控任务，等宽并排。新建与编辑在原位展开表单。未完成任务默认展开，其余收起。
- **平台与规则：** 左侧 `168px` 分区列表，右侧只显示当前分区，内容宽度上限 `880px`：浏览器与账号、简历与事实、在线简历同步、执行规则。规则页保存操作固定在底部。

| 正文容器宽度 | 响应约定 |
| --- | --- |
| 岗位 ≤840px | 岗位改单列，选中后滚到详情 |
| ≤900px | 面试、计划与任务改单列；设置分区列表移到内容上方 |
| 收件箱 ≤760px | 列表与对话分两级，一次只显示一级；对话标题左侧出现返回 |
| ≤600px | 字段改单列；带多个操作的行将操作换到下一行 |

断点按正文容器判断，不按窗口判断。表格在自身包裹层滚动，正文不横向溢出。减量靠删除重复信息与渐进展开实现，不缩小字号或裁切关键内容。

## Elevation & Depth

层级由底色和宿主阴影表达，一律引用宿主变量，不自定数值，深浅色随宿主切换。

| 层 | 表现 |
| --- | --- |
| 页面 | `--jw-canvas-bg` 浅灰画布 |
| 内容面 `.surface` | 容器底色加 `--dsw-elevation-panel`（宿主自带的极细描边与轻阴影），不另加边框 |
| 面内分区 | 只换底色，不加描边、阴影或分隔线 |
| 回复草稿、输入框 | `--dsw-elevation-soft`，是内容面内仅有的带阴影元素；草稿待本人处理，输入框与 DSH 自己的一致 |
| 下拉、说明气泡、底部提示条 | 浮在页面之上，使用浮层阴影 |

列表行默认透明，悬停与选中用上文的两档灰。焦点使用清晰轮廓，不加装饰光晕。

## Shapes

内容面与回复草稿 `16px` 圆角，列表行 `12px`，消息气泡 `14px`，对助手说话的输入框 `28px`，控件 `6px`，内嵌区域 `8px`，标签与计数为胶囊。面板标题行高 `52px`，左右内边距 `20px`。

图标统一来自 [Lucide](https://lucide.dev/)，在 `src/client/icons.js` 按需引入并打包，一个概念只用一个图标，不手绘 SVG、不混用其他图标库。线宽 `1.7px`；圆形按钮里的发送（纸飞机 `send`）与停止为 `2px`。纯图标按钮提供可访问名称。

## Motion

动效只说明位置和状态的变化，时长 `120–150ms`，不弹跳。

- 收件箱列表的悬停是同一块底色在各行之间滑动：`150ms cubic-bezier(.22, 1, .36, 1)`；进入列表时直接出现在当前行，离开时 `120ms` 淡出。选中底色固定在行上，不参与滑动；触屏不出现悬停底色。
- 起草时，正在进行的步骤前是旋转图标，草稿位置显示两条缓慢明暗变化的占位线。
- 减少动态偏好下关闭全部动画与过渡。

## Components

- **共用控件：** 页面只使用 `src/client/ui/` 的控件，不在页面内另写按钮、输入或标签样式。`Button` 分 `primary`、`outline`、`ghost`、`link` 四种，每个区域至多一个 `primary`；`soft`（浅灰底）用于输入框内的常用要求，`raised`（内容面底色与阴影）用于直接放在画布上的次要操作；`Tag` 只读，以浅底色区分 `neutral`、`success`、`info`、`warning`、`danger`；`SegmentedFilter` 用于单列表的互斥筛选；`Select` 自绘选项列表，不使用原生 `<select>`；`PageHead`、`Panel`、`Empty`、`Hint` 统一页面标题、面板、空态与补充说明；`GlideList` 是悬停底色会滑动的可滚动列表；`Toast` 是底部提示条，只用于可撤销的操作，`5s` 后消失，撤销后立即消失。
- **控件：** 普通按钮最小高度 `32px`，小按钮 `28px`；悬停切换背景，禁用透明度 `.4`、光标 `not-allowed`。`:focus-visible` 为品牌色 `2px` 轮廓、偏移 `2px`。按钮状态过渡 `150ms ease-out`；减少动态偏好下禁用动画与过渡。导航提供 tab 关联、键盘切换与可见焦点。
- **信息层级：** 不附教学段落。保存范围、来源规则与读取边界放进 `Hint`：信息图标加气泡，悬停、点击、触屏与键盘均可打开，显示在浏览器顶层，不推动页面也不被裁切。必需条件、错误、冲突与未知结果保持可见；发送、投递与删除的后果在操作处说明，不能只放在 `Hint` 里。
- **今日：** 展示真实任务、资料与账号核对事项，处理入口回到原记录。首次准备、已核对与局部前提丢失分别提示；面试独立可用。提醒不修改原任务或派发动作。
- **岗位：** 意向条显示平台账号、读取时间、内容与缺项入口；真实岗位左表右详情；选择批次固定目标、动作和附件版本，另以未勾选的本次确认触发执行。实际简历发送控件未核实时就地显示阻断，受控成功不代替实号证据。查看详情不等于勾选投递。三项回执分别记录，结果未知先核对，机会结束停止跟进。
- **收件箱：** 本人与助手商量怎么回，再由本人发给对方。
  - **列表：** 状态标签为新消息、有草稿、等你回答、有新消息、结果待核对、等待对方、已发送、不回复等。结果待核对排最前，其余按时间，状态变化不改变顺序；正打开的对话不会从列表里消失。
  - **起草：** 选中待回复的对话即开始起草，草稿位置显示占位，完成后整份出现；可停止，停止后可继续。同一时间只起草一条，等待中的只保留最后选中的那条。
  - **起草过程：** 固定在草稿上方。进行中在浅灰底块里逐行列出读取对话、查看岗位、思考、整理思路、写草稿及各自用时，最新的思考文字限高 `154px` 并跟随到末尾，本人往回滚动时不抢位置。完成后收成一行灰色小字「思考过程 用时 N 秒 · 时间」，不露出内容；点开后各步与思考原文放进浅灰底块、用正文字号与颜色，与标题行一眼可分。模型不返回思考原文时只有思路，不编造。
  - **消息与草稿：** 对方消息在左、本人发出的消息在右，都是灰色系气泡，带名字与时间。草稿不是消息：整宽白底带阴影的卡片，操作都在卡片里，可直接编辑，发送后变为已发消息。
  - **对助手说的话：** 右侧蓝色气泡（`--jw-told-bg`），与输入框的蓝色按钮同一含义；回答某个提问时，气泡内先用小字写出原问题。蓝色只给助手，灰色才是发给对方的。助手的说明用普通文字。发送后收进「起草过程」。
  - **旧草稿：** 每次改写后，上一版按时间收成一行「第 N 版草稿」，点开可看全文并「用回这一版」；用回不调用模型，待核对的内容照样要处理。
  - **草稿操作：** 卡片底部左侧为「不回复」「依据」，右侧为「发送给某某」。发送是唯一对外出口，按钮写明接收方，提示「发出后无法撤回」，点击即为本条授权，不再加确认框。「不回复」可在底部提示条撤销。发送成功后自动切到下一条有草稿的对话。
  - **输入框：** 只对助手说话，内容不会发给对方。上行写话，下行左侧为「短一点」「换个说法」，右侧依次为模型、思考强度和 `34px` 蓝色圆形按钮，起草时按钮变为停止。模型与思考强度用无边框的 `Select`（`quiet`），按提供方分组，默认跟随工作台设置；放不下时换到第二行。`Enter` 提交，`Shift+Enter` 换行。没有草稿时不显示输入框；起草失败时保留，便于换模型或补充要求。
  - **助手提问：** 列在草稿下方，标题写明是谁在问：「助手想问你 · 对方在等答复」或「助手想问你 · 选答」，都不阻止发送。每条是完整问句，选答的注明来自岗位要求或对方的哪句话。「回答」把问题带进输入框；「没有」表示没有这项经历，以后不再问，可撤销。回答可复用的经历后，旁边出现「记住，以后直接用」；薪资、到岗、面试时间和联系方式不提供。
  - **待核对的内容：** 草稿里关于本人却找不到来源的句子，逐句列在草稿下方，用提醒色底，由本人选「属实，保留」或「去掉」，处理完才能发送；草稿始终完整保留。
  - **异常：** 有新消息、岗位已下架、起草失败、结果待核对时，草稿位置换成一句说明和一个主操作。
  - 岗位详情的「对方回复」使用同一套草稿与输入框组件。
- **面试：** 插入线索只补入文字，不生成事实。保存范围收在 `Hint`，点击保存即按该范围保存。载入／保存失败及修订冲突保留草稿，恢复已保存版本单独操作。复盘基于已保存版本显式发起；未保存或过期编辑不发送给模型，并就地提示复盘所依据的版本。原文事实、感受、AI 分析、追问和逐项采纳分开。
- **计划与任务：** 无执行频率、持续启用开关或后台定时入口；保存计划不执行，招聘平台执行未接入时在面板标题标明，不放置不可用的执行按钮。受控任务标明受控环境，新建后另点「在线发起 / 继续」。阻塞原因、逐目标状态、暂停／取消与未知结果核对保持可找到；处理阻塞或核对后不自动写入。受控任务成功不能替代平台验收。
- **平台与规则：** BOSS 官方登录、手动只读观察、身份核对与意向选择依次进行，已读取／确认缺失／未知／读取失败不混同；核对完成后，更换意向收进折叠项。简历只列最新版本，旧版本与历史事实折叠。事实逐条确认用途、平台与对话范围，冲突替代与撤回均保留。在线同步依次为来源、映射、比较，差异以表格展示并在行内决定，确认范围后执行；修改来源或映射会撤销确认。实号模式标明只读比较，不出现保存操作。
- **状态与边界：** 加载、空态、失败与冲突保留当前上下文并提供具体下一步；成功提示以实际结果为准。用简短状态和操作边界提示替代重复的免责段落，不再把真实 AI 复盘或受控任务称为固定演示，也不照搬 standalone 的全量内存保存说明。

## Do's and Don'ts

- **Do** 按唯一 v2 基准与上述明确覆盖项迁移，保留宿主主题和真实 Host 手记存储。
- **Do** 用底色和间距区分区域，圆角、阴影与颜色引用宿主变量。
- **Do** 将原文、AI 分析、平台意向、个人事实与执行规则分别表达。
- **Don't** 把页面切成多张并列小卡片，或用分隔线划分同一块内容面。
- **Don't** 让对助手说话与发给对方共用一个输入框或相同的按钮样式。
- **Don't** 恢复旧 `0.1.3` 布局、计划频率／启用开关，或复制模拟宿主外壳及主题。
- **Don't** 将样式、已安装页面验收或受控夹具验证扩大为真实平台、自动安装 Ego 或 AI 已实现；分别记录已验证行为与未完成边界。
