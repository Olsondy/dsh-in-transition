---
name: DSH 求职工作台
description: 以 v2 方案为基准、继承 DSH 主题的紧凑操作工作台。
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
  headline:
    fontSize: "18px"
    fontWeight: 650
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontSize: "17px"
    fontWeight: 650
    letterSpacing: "-0.015em"
  item-title:
    fontSize: "15px"
    fontWeight: 620
  body:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: "14px"
    lineHeight: 1.6
  supporting:
    fontSize: "13px"
  small:
    fontSize: "12px"
  badge:
    fontSize: "11.5px"
    lineHeight: 1.5
rounded:
  badge: "5px"
  control: "7px"
  inset: "8px"
  symbol: "9px"
  bubble: "10px"
  surface: "12px"
  pill: "999px"
spacing:
  inline: "8px"
  row: "12px"
  field: "14px"
  panel: "20px"
  gutter: "28px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.base}"
    rounded: "{rounded.control}"
    padding: "6px 12px"
  button-secondary:
    backgroundColor: "{colors.layer-1}"
    textColor: "{colors.label-primary}"
    rounded: "{rounded.control}"
    padding: "6px 12px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.label-secondary}"
    padding: "6px 8px"
  input:
    backgroundColor: "{colors.base}"
    textColor: "{colors.label-primary}"
    rounded: "{rounded.control}"
    padding: "7px 10px"
  badge:
    backgroundColor: "{colors.layer-2}"
    textColor: "{colors.label-secondary}"
    typography: "{typography.badge}"
    rounded: "{rounded.badge}"
    padding: "2px 8px"
  surface-padded:
    backgroundColor: "{colors.layer-1}"
    rounded: "{rounded.surface}"
    padding: "18px 20px"
---

# Design System: DSH 求职工作台

## Overview

**Creative North Star: 延续 DSH 的操作工作台。** 按 impeccable Operate，以可扫描、克制和一致的操作组织界面。沿用 [proposal-v2.html](docs/prototypes/proposal-v2.html) 的六分区与主辅布局；各区按下述规则收敛常驻内容。真实能力逐块替换对应占位；验收证据及未完成边界维护于对应 GitHub 工单。

插件嵌入 DSH 主区域，使用宿主入口、主题与返回对话能力。单文件预览的模拟 rail、主题色板与主题切换器不迁入插件。业务含义见 [PRODUCT.md](PRODUCT.md)、[CONTEXT.md](CONTEXT.md)，页面操作见[原型约定](docs/prototypes/README.md)。本文件维护视觉规则，结构化侧车只补充工具所需元数据。

## Colors

前置颜色 token 绑定宿主 `--dsw-alias-*`，不复制预览中的固定深浅色值。品牌色用于主要操作、选中态、链接和焦点；背景层级与细边框组织内容，语义色配合文字说明提醒、成功和失败。柔和状态底色由宿主品牌／状态色与容器背景混合生成；状态文字以宿主语义色 55% 与主文字色混合，避免浅色下直接把亮橙或亮绿用作正文；不另建色板。主要按钮前景沿用插件的宿主 base 角色。

## Typography

使用前置系统字体栈，不引入展示字体。顶栏标题 `18px`，页面区块标题 `17px`，容器标题 `15px`；岗位、会话及面试详情标题可用 `16px`。正文 `14px/1.6`，辅助文字 `13px`，元信息 `12px`，标签与小按钮 `12.5px`，导航 `13.5px`。数字采用 `tabular-nums`；长说明上限 `68ch`，文本域行高 `1.75`，保留用户换行。

## Layout

- **外框：** 顶栏内边距 `14px 28px 0`，只保留标题、轻量状态条与六分区导航。状态条显示 Ego、BOSS 与智联的简短状态；操作边界集中在信息图标的可折叠提示中。任务执行时就地出现暂停和查看入口。不重复放置任务跳转按钮或固定说明页脚，不把虚构账号渲染成已登录。
- **导航：** 固定顺序为「今日推进 → 岗位与投递 → 沟通收件箱 → 面试与复盘 → 计划与任务 → 平台与规则」。间距 `4px`，标签内边距 `10px 12px`，选中下划线 `2px`；横向滚动而不压缩标签，切换后自动保持当前项可见。设置锚点与事项回跳仅滚动正文，不移动顶栏；回跳已收起的任务时展开对应记录。
- **正文：** 独立滚动，最大宽度 `1380px`，居中，内边距 `22px 28px 40px`。今日与任务主辅列为 `minmax(0,1.75fr) minmax(290px,1fr)`，间距 `20px`。
- **岗位：** 左列选岗位，右列做决定，`minmax(320px,5fr) minmax(0,8fr)`，间距 `16px`；两列占满可用高度并各自滚动，重绘保留滚动位置与展开状态。标题行显示当前意向与页面级操作，有未看岗位时「判断未看岗位」是主操作，否则是「读取 BOSS 岗位」。列表每行依次为职位与薪资、公司与地点、决定徽章；顶部按「全部／沟通／收藏／未判断／跳过」切换并计数，学历、经验与历史收进「筛选」。勾选只服务批量操作，选中后才出现底部操作条。右列依次为岗位标题、状态徽章与标记下拉框（宽屏吸顶，不用按钮样式）、招呼语、判断依据、岗位描述与执行记录；招呼语仅在决定或建议沟通、或已有草稿时出现。附件、批量投递与测试环境折叠在页脚。
- **收件箱：** 采用「待回复审核队列」单列列表布局（顶部平台筛选、状态过滤胶囊与「同步并批量起草」主操作）；每行直接呈现平台、公司、岗位、HR 称呼、对方最新消息、行内可编辑预生成草稿与右侧直发操作（发送 / 重写 / 跳过），无需点进二级详情即可逐条发送；涉及薪资、到岗、面试时间时行内呈现决策输入框；历史对话与引用依据收在按需展开的「对话与依据」行内抽屉（`1.4fr : 0.8fr`）。此页不显示重复的全局说明与底栏，操作后果放在发送按钮 tooltip；错误与本人决定只在相应行出现。
- **面试：** 左侧原始手记、右侧独立 AI 复盘，`minmax(0,1.15fr) minmax(0,1fr)`，间距 `20px`。顶部用紧凑场次按钮切换并提供新建；公司、岗位、轮次保留显式标签。回忆线索胶囊收进「插入回忆线索」；原文编辑区至少 `250px` 高。AI 分析默认展开，原文引用、感受、追问和生成依据按需展开，准备行动保持可见。
- **设置：** 页内锚点串联四分区，不增加第二层 Tab；字段预览归在线同步区。

| 宽度 | 响应约定 |
| --- | --- |
| 岗位容器 ≤840px | 岗位改单列，列表最高约半屏，选中后滚到详情；按容器宽度判断 |
| ≤960px | 今日、任务与面试改单列；顶栏 `12px 16px 0`，正文 `16px 16px 32px` |
| ≤760px | 收件箱行内草稿与操作按钮、展开抽屉、通用字段与三项回执改单列；面试元信息紧凑换行，场次按钮可换行 |

表格在自身包裹层滚动，长文本可换行；状态条与按钮组按空间换行，正文不整体横向溢出。`390px` 下公司、岗位、轮次改为单列，设置锚点两列排列，页面主操作独占一行时可伸展。常驻文字减量通过删除重复信息与渐进展开实现，不用缩小字号或裁切关键内容实现。

## Elevation & Depth

插件内容以背景层级和 `1px` 边框分组，不采用模拟宿主 rail 的阴影。选中行使用品牌柔和底色，焦点使用清晰轮廓，不加装饰光晕。

## Shapes

容器 `12px` 圆角，按钮与输入 `7px`，徽章 `5px`，消息气泡 `10px`；状态条、消息底层与回执等内嵌区域使用既有 `8px` 圆角。胶囊只用于状态入口与插入线索等小控件。容器内边距 `18px 20px`，标题行 `14px 20px`，列表行 `16px 20px`；行分隔不另包浮起卡片。图标使用统一 `1.7px` 线宽的内联 SVG，纯图标按钮提供可访问名称。

## Components

- **共用控件：** React 页面只使用 `src/client/ui/` 的控件，不在页面内另写按钮、输入或标签样式。字号 `12/13/14/17px`，间距 `4/8/12/16/20/24px`，圆角为控件 `6px`、容器 `10px`、标签胶囊。`Button` 分 `primary`、`outline`、`ghost`、`link` 四种，每个区域至多一个 `primary`；`Tag` 只读，以浅底色区分 `neutral`、`success`、`info`、`warning`、`danger`；`SegmentedFilter` 用于单列表的互斥筛选；`Select` 自绘选项列表，不使用原生 `<select>`。以下规格与此冲突时，已迁移页面以本条为准。
- **控件：** 普通按钮最小高度 `32px`，小按钮 `28px`；悬停切换背景／边框，禁用透明度 `.45`、光标 `not-allowed`。`:focus-visible` 为品牌色 `2px` 轮廓、偏移 `2px`。按钮状态过渡 `150ms ease-out`；减少动态偏好下禁用动画与过渡。导航提供 tab 关联、键盘切换与可见焦点；这些属于迁移要求，不代表辅助技术验收通过。
- **信息层级：** 页面标题不附教学段落。保存范围、来源规则、同步说明及读取边界通过统一信息 SVG 与原生 `details/summary` 展开；图标有中文无障碍名称和标题，可用键盘或触屏打开。展开内容在文档流内换行，不用浮层遮挡或被卡片裁切。操作标签、必需条件、错误、冲突与未知结果保持可见；发送／投递后果在操作处明确表达，不能藏入通用帮助。
- **今日：** 主辅列不变，主栏展示真实任务、资料与账号核对事项，携带原记录回跳。首次准备、一个平台已核对与局部前提丢失分别提示；面试独立可用。稍后项仍可展开，未知结果保持可见；提醒不修改原任务或派发动作。
- **岗位：** 意向条显示平台账号、读取时间、内容与缺项入口；真实岗位左表右详情；选择批次固定目标、动作和附件版本，另以未勾选的本次确认触发执行。实际简历发送控件未核实时就地显示阻断，受控成功不代替实号证据。查看详情不等于勾选投递。三项回执分别记录，结果未知先核对，机会结束停止跟进。
- **收件箱：** 列表队列来自真实私有记录，合成环境明确标记。用户点击「同步并批量起草」或单行起草／重写时，调用发起时快照固定的 DSH 默认模型与专用隔离 Agent，结合简历解析要点、匹配用途／平台／对话范围的已确认事实、关联岗位与近期消息预生成自然友好的回复草稿；不调用模型进行普通编辑或发送。薪资、到岗和面试时间强制行内本人决定，沉淀事实默认 `false`，显式勾选才保存，不覆盖平台意向。每行已清晰展示接收方、岗位与完整草稿，点击行内「发送」即代表本次单条发送授权（去掉多余额外 checkbox），后端发前自动核对精确对象与最新消息（变化标 `stale` 停发）并记录发后回执。
- **面试：** 插入胶囊只补入线索，不生成事实。保存按钮旁的信息入口说明「当前 DSH 配置内跨工作空间共享，其他配置隔离」及未保存编辑的范围，点击保存表示按此范围保存，不加 checkbox。载入／保存失败及修订冲突保留草稿，恢复已保存版本单独操作。右侧真实 AI 复盘基于已保存版本显式发起，生成范围收在标题旁的信息入口；展示生成／停止／失败，模型与原文版本归入「生成依据」。原文事实、感受引用、AI 分析、追问和逐项采纳分开。未保存或过期编辑不自动发送给模型；没有单次模型选择器。
- **计划与任务：** 左侧前台任务、右侧可复用计划。无执行频率、持续启用开关或后台定时入口；保存计划不执行。受控任务创建表单按需展开，明确标记受控环境；新建后另点在线发起／继续。未完成任务默认展开，成功／取消记录默认收起；执行依据与逐动作证据分层展开。阻塞原因、逐目标状态、暂停／取消与未知结果核对保持可找到。处理阻塞或核对后不自动写入。招聘平台计划执行仍未接入，不能用受控任务成功替代平台验收。
- **平台与规则：** 四区顺序和页内锚点不变，去除无顺序含义的编号。Ego 检测下接 BOSS 官方登录、手动只读观察、身份核对与明确意向选择，已读取／确认缺失／未知／读取失败不混同。附件校验摘要、事实来源与历史默认折叠；解析草稿、版本切换、人工修正、逐条用途／平台／范围确认、冲突替代、撤回均保留。在线同步显示确切来源与版本，映射表单和正文按需展开，字段／经历差异以表格展示；行内处理保留／覆盖／匹配／删除决定，确认范围后执行，部分与未知回执保持可见。实号模式就地显示只读边界；来源优先开关仅影响在线同步。草稿与原件分离，不加第二层导航。
- **状态与边界：** 加载、空态、失败与冲突保留当前上下文并提供具体下一步；成功提示以实际结果为准。用简短状态和操作边界提示替代重复的免责段落，不再把真实 AI 复盘或受控任务称为固定演示，也不照搬 standalone 的全量内存保存说明。

## Do's and Don'ts

- **Do** 按唯一 v2 基准与上述明确覆盖项迁移，保留宿主主题和真实 Host 手记存储。
- **Do** 将原文、AI 分析、平台意向、个人事实与执行规则分别表达。
- **Don't** 恢复旧 `0.1.3` 布局、计划频率／启用开关，或复制模拟宿主外壳及主题。
- **Don't** 将样式、已安装页面验收或受控夹具验证扩大为真实平台、自动安装 Ego 或 AI 已实现；分别记录已验证行为与未完成边界。
