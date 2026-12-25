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
  surface: "10px"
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
---

# Design System: DSH 求职工作台

## Overview

**Creative North Star: 延续 DSH 的操作工作台。** 按 impeccable Operate，以可扫描、克制和一致的操作组织界面。沿用 [proposal-v2.html](docs/prototypes/proposal-v2.html) 的六分区；各区布局以本文为准。真实能力逐块替换对应占位；验收证据及未完成边界维护于对应 GitHub 工单。

插件嵌入 DSH 主区域，使用宿主入口、主题与返回对话能力。单文件预览的模拟 rail、主题色板与主题切换器不迁入插件。业务含义见 [PRODUCT.md](PRODUCT.md)、[CONTEXT.md](CONTEXT.md)，页面操作见[原型约定](docs/prototypes/README.md)。本文件维护视觉规则，结构化侧车只补充工具所需元数据。

## Colors

前置颜色 token 绑定宿主 `--dsw-alias-*`，不复制预览中的固定深浅色值。品牌色用于主要操作、选中态、链接和焦点；背景层级与细边框组织内容，语义色配合文字说明提醒、成功和失败。柔和状态底色由宿主品牌／状态色与容器背景混合生成；状态文字以宿主语义色 55% 与主文字色混合，避免浅色下直接把亮橙或亮绿用作正文；不另建色板。主要按钮前景沿用插件的宿主 base 角色。

## Typography

使用前置系统字体栈，不引入展示字体。只用四级字号：页面标题 `17px`，正文与条目标题 `14px`，控件与辅助文字 `13px`，字段标签与元信息 `12px`；层级靠字重和颜色拉开。数字采用 `tabular-nums`，长说明上限约 `68ch`，保留用户换行。

## Layout

每页只有一个主要任务，标题行统一为「标题与当前上下文 ＋ 页面级操作」，至多一个 `primary`。先用间距和分隔线分组，不在容器里再套容器。

- **外框：** 顶栏一行放标题与 Ego、BOSS 状态，点状态进入「浏览器与账号」；受控任务执行时，同一位置改为暂停与查看入口。未接入的平台只在设置中说明。
- **导航：** 固定顺序为「今日推进 → 岗位与投递 → 沟通收件箱 → 面试与复盘 → 计划与任务 → 平台与规则」。计数只表示等待本人处理的事项，不表示记录总数。横向滚动而不压缩标签，切换后保持当前项可见。
- **正文：** 独立滚动，最大宽度 `1380px`，内边距 `20px 28px 40px`，各页左边缘对齐。
- **今日：** 按「沟通、岗位、账号与资料、任务」分组，左侧 `168px` 组名、右侧列表；结果未知的事项排在组内最前且不能延后。首次使用时显示准备入口，前提齐全时不显示状态条。稍后事项折叠在末尾。
- **岗位：** 左列选岗位，右列做决定，`minmax(320px,5fr) minmax(0,8fr)`，间距 `16px`；两列占满可用高度并各自滚动。列表每行依次为职位与薪资、公司与地点、决定标签；学历、经验与历史收进「筛选」。勾选只服务批量操作，选中后才出现底部操作条。右列依次为岗位标题、标记（宽屏吸顶）、招呼语或对方回复、判断依据、岗位描述与执行记录。附件、批量投递与测试环境折叠在页脚。
- **收件箱：** 单列审核队列，行间用分隔线。左列 `216px` 认人（公司、岗位、联系人、状态），右列处理（最新消息、草稿、操作），无需进入详情即可逐条发送。涉及薪资、到岗、面试时间时，草稿位置换成本人决定输入。历史对话与引用依据在行内展开。测试环境折叠在页脚。
- **面试：** 左侧手记、右侧复盘，等宽并排。场次多于一个时在标题旁用下拉切换；回忆线索收进「插入线索」下拉。复盘依次为分析与建议、准备行动，追问、原文事实、感受与依据折叠。
- **计划与任务：** 左侧求职计划、右侧受控任务，等宽并排。新建与编辑在原位展开表单。未完成任务默认展开，其余收起。
- **平台与规则：** 左侧 `168px` 分区列表，右侧只显示当前分区，内容宽度上限 `880px`：浏览器与账号、简历与事实、在线简历同步、执行规则。规则页保存操作固定在底部。

| 正文容器宽度 | 响应约定 |
| --- | --- |
| 岗位 ≤840px | 岗位改单列，选中后滚到详情 |
| ≤900px | 面试、计划与任务、收件箱改单列；设置分区列表移到内容上方 |
| ≤600px | 今日组名移到列表上方；字段改单列；带多个操作的行将操作换到下一行 |

断点按正文容器判断，不按窗口判断。表格在自身包裹层滚动，正文不横向溢出。减量靠删除重复信息与渐进展开实现，不缩小字号或裁切关键内容。

## Elevation & Depth

内容以背景层级和 `1px` 边框分组。只有浮在页面之上的下拉列表与说明气泡使用阴影。选中行使用品牌柔和底色，焦点使用清晰轮廓，不加装饰光晕。

## Shapes

容器 `10px` 圆角，控件 `6px`，内嵌区域 `8px`，标签与计数为胶囊。面板标题行高 `52px`，左右内边距 `20px`。图标使用统一 `1.7px` 线宽的内联 SVG，纯图标按钮提供可访问名称。

## Components

- **共用控件：** 页面只使用 `src/client/ui/` 的控件，不在页面内另写按钮、输入或标签样式。`Button` 分 `primary`、`outline`、`ghost`、`link` 四种，每个区域至多一个 `primary`；`Tag` 只读，以浅底色区分 `neutral`、`success`、`info`、`warning`、`danger`；`SegmentedFilter` 用于单列表的互斥筛选；`Select` 自绘选项列表，不使用原生 `<select>`；`PageHead`、`Panel`、`Empty`、`Hint` 统一页面标题、面板、空态与补充说明。
- **控件：** 普通按钮最小高度 `32px`，小按钮 `28px`；悬停切换背景，禁用透明度 `.4`、光标 `not-allowed`。`:focus-visible` 为品牌色 `2px` 轮廓、偏移 `2px`。按钮状态过渡 `150ms ease-out`；减少动态偏好下禁用动画与过渡。导航提供 tab 关联、键盘切换与可见焦点。
- **信息层级：** 不附教学段落。保存范围、来源规则与读取边界放进 `Hint`：信息图标加气泡，悬停、点击、触屏与键盘均可打开，显示在浏览器顶层，不推动页面也不被裁切。必需条件、错误、冲突与未知结果保持可见；发送、投递与删除的后果在操作处说明，不能只放在 `Hint` 里。
- **今日：** 展示真实任务、资料与账号核对事项，处理入口回到原记录。首次准备、已核对与局部前提丢失分别提示；面试独立可用。提醒不修改原任务或派发动作。
- **岗位：** 意向条显示平台账号、读取时间、内容与缺项入口；真实岗位左表右详情；选择批次固定目标、动作和附件版本，另以未勾选的本次确认触发执行。实际简历发送控件未核实时就地显示阻断，受控成功不代替实号证据。查看详情不等于勾选投递。三项回执分别记录，结果未知先核对，机会结束停止跟进。
- **收件箱：** 列表队列来自真实私有记录，合成环境明确标记。用户点击「同步并批量起草」或单行起草／重写时，调用发起时快照固定的 DSH 默认模型与专用隔离 Agent，结合简历解析要点、匹配用途／平台／对话范围的已确认事实、关联岗位与近期消息预生成自然友好的回复草稿；不调用模型进行普通编辑或发送。薪资、到岗和面试时间强制行内本人决定，沉淀事实默认 `false`，显式勾选才保存，不覆盖平台意向。每行已清晰展示接收方、岗位与完整草稿，点击行内「发送」即代表本次单条发送授权（去掉多余额外 checkbox），后端发前自动核对精确对象与最新消息（变化标 `stale` 停发）并记录发后回执。
- **面试：** 插入线索只补入文字，不生成事实。保存范围收在 `Hint`，点击保存即按该范围保存。载入／保存失败及修订冲突保留草稿，恢复已保存版本单独操作。复盘基于已保存版本显式发起；未保存或过期编辑不发送给模型，并就地提示复盘所依据的版本。原文事实、感受、AI 分析、追问和逐项采纳分开。
- **计划与任务：** 无执行频率、持续启用开关或后台定时入口；保存计划不执行，招聘平台执行未接入时在面板标题标明，不放置不可用的执行按钮。受控任务标明受控环境，新建后另点「在线发起 / 继续」。阻塞原因、逐目标状态、暂停／取消与未知结果核对保持可找到；处理阻塞或核对后不自动写入。受控任务成功不能替代平台验收。
- **平台与规则：** BOSS 官方登录、手动只读观察、身份核对与意向选择依次进行，已读取／确认缺失／未知／读取失败不混同；核对完成后，更换意向收进折叠项。简历只列最新版本，旧版本与历史事实折叠。事实逐条确认用途、平台与对话范围，冲突替代与撤回均保留。在线同步依次为来源、映射、比较，差异以表格展示并在行内决定，确认范围后执行；修改来源或映射会撤销确认。实号模式标明只读比较，不出现保存操作。
- **状态与边界：** 加载、空态、失败与冲突保留当前上下文并提供具体下一步；成功提示以实际结果为准。用简短状态和操作边界提示替代重复的免责段落，不再把真实 AI 复盘或受控任务称为固定演示，也不照搬 standalone 的全量内存保存说明。

## Do's and Don'ts

- **Do** 按唯一 v2 基准与上述明确覆盖项迁移，保留宿主主题和真实 Host 手记存储。
- **Do** 将原文、AI 分析、平台意向、个人事实与执行规则分别表达。
- **Don't** 恢复旧 `0.1.3` 布局、计划频率／启用开关，或复制模拟宿主外壳及主题。
- **Don't** 将样式、已安装页面验收或受控夹具验证扩大为真实平台、自动安装 Ego 或 AI 已实现；分别记录已验证行为与未完成边界。
