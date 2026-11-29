---
name: DSH 求职工作台原型
description: 继承 DSH 主题的求职操作界面；整体方向已获用户反馈，视觉与实际操作仍未完整验证。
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
    fontSize: "24px"
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: "-0.025em"
  title:
    fontSize: "18px"
    fontWeight: 620
  item-title:
    fontSize: "15px"
    fontWeight: 620
  body:
    fontFamily: 'system-ui, "Microsoft YaHei", sans-serif'
    fontSize: "14px"
    lineHeight: 1.6
  supporting:
    fontSize: "13px"
  small:
    fontSize: "12px"
  badge:
    fontSize: "11px"
    lineHeight: 1.7
rounded:
  badge: "5px"
  control: "7px"
  symbol: "9px"
  bubble: "10px"
  surface: "12px"
spacing:
  inline: "8px"
  row: "12px"
  field: "16px"
  panel: "20px"
  section: "24px"
  gutter: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.base}"
    rounded: "{rounded.control}"
    padding: "7px 12px"
  button-secondary:
    backgroundColor: "{colors.layer-1}"
    textColor: "{colors.label-primary}"
    rounded: "{rounded.control}"
    padding: "7px 12px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.label-secondary}"
    padding: "6px"
  input:
    backgroundColor: "{colors.base}"
    textColor: "{colors.label-primary}"
    rounded: "{rounded.control}"
    padding: "8px 10px"
  badge:
    backgroundColor: "{colors.layer-2}"
    textColor: "{colors.label-secondary}"
    typography: "{typography.badge}"
    rounded: "{rounded.badge}"
    padding: "2px 7px"
  surface:
    backgroundColor: "{colors.layer-1}"
    rounded: "{rounded.surface}"
  surface-padded:
    backgroundColor: "{colors.layer-1}"
    rounded: "{rounded.surface}"
    padding: "20px"
---

# Design System: DSH 求职工作台原型

## Overview

**Creative North Star: "延续 DSH 的操作工作台"**

本文件描述已实现的工作台扩展，不创建新的视觉品牌。界面继承 DSH 的背景、层级、边框和品牌语义颜色，以紧凑控件、可扫描的文字层级和分隔行组织任务。字体栈与字号取自工作台自身 CSS，并未验证其与宿主计算样式完全相同。方向沿用既有产品与界面约定，没有新增需要用户决策的视觉概念。

**证据与状态：用户已查看原型并认可整体方向；面试手记已有 DSH 宿主内的点击与深浅色、窄屏截图，其余界面未完整验证。** 依据 [PRODUCT.md](./PRODUCT.md)、[工作台界面约定](./docs/prototypes/README.md) 和 [客户端原型](./docs/prototypes/workbench/client.js) 编写。局部截图不等于全局视觉、对比度、辅助技术或所有断点验收；具体结果在对应 GitHub 工单记录。此文档不代替宿主的全局设计系统。

**Key Characteristics:**

- 颜色与 DSH 语义变量保持绑定，不冻结为独立色板。
- 以文字、行与上下文组织操作；用色承担状态与操作提示。
- 控件紧凑，区块之间留白大于区块内部行间距。
- 演示标识常驻，页面内交互与真实平台执行边界清晰。

## Colors

主题颜色完全由前置 token 绑定解析；此处只说明用途，不推测某个主题的具体色相或明暗。

### Primary

品牌色用于主要按钮、链接、导航下划线、焦点轮廓、复选控件与光标。主要按钮文字使用 base 角色。文字选区以品牌色作背景、base 作文字色；该组合的可读性尚未实测。

### Neutral

base 用于整页底色、输入区域与己方消息；layer-1 用于页头、容器和普通按钮；layer-2 用于图标底、徽章、表头、对方消息及选中对话。label-primary 承担主要文字，label-secondary 承担解释、元信息和默认徽章。border-1 承担容器轮廓与行分隔，border-2 承担控件边框和滚动条颜色。局部分隔线变量直接指向 border-1。

### Semantic status

warning 用于需要决定、待填写等提醒；success 用于已保存反馈或模拟开启状态；error 用于任务表单校验。状态必须同时带文字，不能仅靠颜色解释含义。原型没有定义新的 Secondary、Tertiary 色板，也未提取或生成宿主色阶。

**The Host Binding Rule.** 保留宿主 CSS 变量作为规范来源；在没有宿主证据时，不将其替换为硬编码色值或自创色阶。

## Typography

所有角色继承 body 字体栈。没有引入外部字体。前置 token 记录实际字号，标题采用不同字重形成层级，不存在额外 display/hero 字号。

| 角色 | 用途与实现补充 |
| --- | --- |
| headline | 页面唯一主标题；窄屏覆盖见 Layout |
| title | 区块标题；下间距（6px） |
| item-title | 行项目与容器内标题；下间距（4px） |
| body | 正文、按钮和表单控件；控件继承字体 |
| supporting | 副标题、列表说明、表格内容、消息气泡及表单标签 |
| small | 时间、元信息、提示、表头 |
| badge | 徽章及导航数量；徽章不换行 |

时间、导航数量及薪资列使用等宽数字特性 `tabular-nums`。默认段落下间距（12px）；文本域行高（1.8），消息与补充提示保留需要的换行。未为长段正文设置字符宽度上限。

## Layout

工作台作为 DSH 侧栏入口打开主区域；顶部有标题、原型徽章、随就绪状态变化的设置／新建计划按钮、返回对话、常驻演示提示及横向分区导航。根区域占满容器高度并自行滚动；正文居中，最大宽度（1460px），桌面内边距（28px 32px 40px）。页头内边距（24px 32px 0）。以上为 CSS 声明，实际可用空间仍受宿主影响。

桌面主辅网格采用 `minmax(0,1.8fr) minmax(270px,1fr)`，间距（24px）；这是接近三分之二主区、三分之一辅助区的具体实现。收件箱列表与详情采用 `minmax(240px,.85fr) minmax(0,1.5fr)`，间距（20px）。字段为等宽双列，间距（16px），宽字段跨列。容器常规内边距见前置 token；项目行内边距（18px 20px），图标与内容间距（14px）。区块下间距（26px），区块标题下间距（16px），工具栏间距（10px）并可换行。搜索框最大宽度（340px）。

| 条件 | 已实现响应行为 |
| --- | --- |
| 宽度 ≤1050px | 主辅网格变单列；收件箱仍为双列，改为 `minmax(200px,.8fr) minmax(0,1.3fr)`；页头（20px 22px 0），正文（22px），导航间距（18px） |
| 宽度 ≤650px | 页头（18px 16px 0），正文（20px 16px）；主标题（21px）；页头允许换行；收件箱与字段改单列；行内边距（16px 14px），隐藏行图标；网格间距（18px）；容器及任务内边距（16px）；搜索占整行；导航间距（20px） |
| 所有宽度 | 导航横向滚动而不压缩标签；表格包裹区允许滚动；文本域可纵向调整，高度至少（130px），面试记录至少（240px）；工具栏、部分操作行及状态行可换行 |

今日推进及面试页使用主辅网格；其页面策略保留在界面约定中，不升格为所有 DSH 页面的强制布局。面试页有窄屏截图，触控尺寸及其他页面的极长内容仍需分别验证。

## Elevation & Depth

采用背景层次与细边框区分区域，没有为容器添加浮起阴影。对话列表的选中态使用品牌色内嵌左标记（`inset 2px 0`），它是状态标记，不是投影。焦点用轮廓表达，不增加装饰性光晕。

## Shapes

前置 rounded token 记录圆角梯度：容器与页标题图标采用 surface，输入与按钮采用 control，状态徽章采用 badge，行图标采用 symbol，消息气泡采用 bubble。容器为细实线边框（1px）并裁切内部溢出；表格另通过包裹层滚动。行列表以细线分隔，不将每行再包成浮起卡片。

图标为内联线性 SVG，默认尺寸（18px）、线宽（1.7）、圆端点和圆连接；标题图标（24px）置于（40px × 40px）底块。图标属于辅助信息，SVG 标记 `aria-hidden`，纯图标按钮另带可访问名称。

## Components

- **按钮。** 普通与主要按钮的 token 见前置定义，最小高度（36px），内容间距（7px）。普通悬停切换至 layer-2；主要按钮悬停保持品牌底并使用 `brightness(.92)`。背景和边框过渡为（160ms ease-out）。禁用按钮不响应操作、透明度（.45）、默认光标。Ghost 为透明底；文字链接使用品牌色，左对齐。
- **焦点与动效。** 工作台内 `:focus-visible` 使用品牌色实线轮廓（2px），偏移（3px）。`prefers-reduced-motion: reduce` 禁用内部 transition，并将滚动行为改为 auto。没有实现额外进场动效、加载动画或自定义按压动画。
- **导航。** 六个 tab 为今日推进、沟通收件箱、岗位与投递、面试与复盘、任务与计划、平台与简历。选中时文字为主要文字色、字重（600）、底边为品牌色（2px）。使用 `tablist` / `tab` / `tabpanel`，通过 `aria-selected` 和关联 ID 表达选择。当前代码已实现方向键、Home / End 和 roving tabIndex；尚未进行完整辅助技术验收。
- **徽章与容器。** 徽章为 layer-2 底与次级文字，不换行；按状态换用 warning、success 或品牌色，并保留明确文字。容器通过边框及层级分组，不依赖阴影。
- **输入与校验。** 输入、下拉和文本域为 base 底、border-2 边框；placeholder 为次级文字。任务名为空或未选平台时呈现 error 文字并使用 `role=alert`；任务名最多（80）字符。没有声明统一字段错误边框、加载态或异步请求错误态。
- **选择与反馈。** 对话按钮以 `aria-pressed`、layer-2 底和左品牌标记表达选择；岗位使用复选框。操作反馈通过 `role=status` 显示，可手动关闭；切换分区会清除提示。平台过滤器由收件箱与岗位页共享状态；当前代码在可见消息中选择当前会话或回退到首项，进入收件箱时复位平台，筛选平台或搜索变化时清除岗位选择。以上为源码行为，未完成浏览器操作验证。
- **回复与投递。** 回复草稿可编辑，空白草稿禁用模拟发送。列表勾选为空时禁用模拟批量投递；点击后只更新“待确认投递”的岗位，其他选择提示无需重复投递。查看待投递岗位的匹配理由会同时将该岗位加入选择，确认仍需独立点击。关键词过滤固定演示数据；临时条件只更新展示，不触发搜索或重新评估。
- **面试记录。** 支持选择与新建多份手记，填写公司、岗位、轮次和原始正文。首次保存明确当前配置内的共享范围；载入成功、范围已选择、正文非空且有修改时可保存。Host 持久化成功后显示“已保存原文”，失败保留草稿；恢复已保存版本是独立操作。AI 补充单独显示固定演示提示，不修改原文、不调用模型。
- **首次设置。** 首页主区使用三个有序步骤，辅助区保留无需平台登录的面试反馈入口；步骤直达设置页的对应区块，并移动焦点。完成后恢复今日推进，前提失效改用局部缺项提示。就绪状态来自当前模拟账号与所选简历，不以“看过引导”替代。
- **平台与简历。** 单页按账号、附件、在线同步分区，不叠加第二层 Tab。来源开关默认开启，平台行分别显示实际来源与平台附件，来源缺失保留明确原因。文件选择只记录名称，示例内容明确标注；控件沿用现有字号、边框与状态色。窄屏账号行和步骤按钮换行，不压缩来源说明。
- **任务与计划。** 单次同步保留发起时的来源快照，逐平台模拟排队、填写、保存与核对，支持暂停、中断、按原来源重试。计划创建后强制 `enabled:false`，通过独立开关开启；必需前提失效则关闭，恢复登录后仍需主动开启。开关有 `role=switch`、`aria-checked` 和包含计划名的可访问名称。删除即时移除页面内计划；没有真实调度、浏览器执行或业务日志。
- **演示边界。** 常驻提示“招聘平台与 AI 仍为演示 · 面试手记可保存至 DSH · 其余数据刷新后清空”。岗位、消息与日程仍为虚构内容；回复、投递、AI 提示和任务开关为本地模拟。面试手记原文经本人操作保存至 Host，其余状态和未保存编辑保留在组件内存中。未接入真实招聘账号或模型。中文为主要内容，不能称完整国际化。

## Do's and Don'ts

- **Do** 保持宿主颜色变量绑定，用文字与可访问状态共同表达选择和结果。
- **Do** 继承已有控件、容器、字号和响应式规则，并保留演示说明。
- **Do** 保持新建任务默认关闭，开启需要独立显式操作。
- **Do** 将用户原始反馈与 AI 演示补充分别保留。
- **Don't** 在缺少主题取值证据时编造固定色值、色阶或新的视觉身份。
- **Don't** 将模拟发送、投递、保存或任务开启描述为真实平台执行或持久化。
- **Don't** 把源码记录当作渲染截图、对比度测试、无障碍审核或视觉审查通过。
- **Don't** 将整体方向可行等同于布局定稿或视觉验收；后续根据具体反馈调整。
