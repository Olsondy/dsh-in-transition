# DSH In Transition · 求职工作台

**在 DeepSeek Harness 中，把简历、岗位、沟通和面试串成清晰的下一步行动。**

`dsh-in-transition` 是一款面向个人求职者的 DSH（DeepSeek Harness）插件，围绕 BOSS 直聘、智联招聘等平台的日常求职流程设计。你掌握求职方向与关键决定，Agent 在可见的 Ego 浏览器中按明确范围处理重复操作。

[核心功能](#核心功能) · [安装与快速开始](#安装与快速开始) · [本地开发](#本地开发) · [文档导航](#文档导航)

## 核心功能

- **今日推进**：把待决定的招聘回复、待确认投递、结果核对与面试记录集中到首页，点击直达原流程处理。
- **岗位与投递**：直接读取各平台账号已设置的求职意向，结合临时筛选评估机会；支持选择工作台简历或平台已有附件投递。
- **沟通收件箱**：选中招聘对话即由 DSH 默认模型写好回复草稿，可以直接编辑，也可以对助手说一句话让它修改，确认后由本人发送；薪资、到岗与面试时间交由本人决定。
- **面试与复盘**：优先保存本人的原始面试手记，按需由 AI 整理问题重点、补充追问并提炼可采纳的准备建议。
- **计划与任务**：将常用的平台选择与执行规则保存为求职计划，每次在线发起前台浏览器任务，支持暂停、核对与手动恢复。
- **平台与规则**：集中管理 Ego 浏览器与平台登录、附件简历库与「关于我」、在线简历同步来源及单次执行上限。

## 安装与快速开始

需要已安装 DeepSeek Harness，且终端可执行 `dsh`。

### 1. 安装插件

直接从本 GitHub 仓库安装到 DSH `web` profile：

```sh
dsh plugin --profile web add https://github.com/Olsondy/dsh-in-transition
```

使用其他 Web profile 时将 `web` 替换为对应名称；也可从本仓库源码打包 `.tgz` 后在 DSH 插件管理页面安装。更新版本时，按管理器提示移除旧版后再重新安装。

启动 DSH，确认「求职工作台」已启用后从左侧导航进入：

```sh
dsh web
```

### 2. 快速开始

1. **连接账号与资料**：进入「平台与规则」，通过 Ego 有界面浏览器完成目标招聘平台官方登录，导入工作台简历，并在「关于我」写下简历没有提到的经历。
2. **查看求职意向**：在「岗位与投递」读取对应平台已设置的岗位方向、地区与薪资条件。
3. **推进日常事项**：在「沟通收件箱」查看助手写好的回复并逐条确认发送，从「今日推进」处理待办，或在「计划与任务」在线发起任务。
4. **沉淀面试复盘**：面试后在「面试与复盘」记录原始问答与感受，按需生成复盘追问与后续准备清单。

交互方案预览与详细运行约定见 [页面与运行说明](docs/prototypes/README.md)。

## 本地开发

源码开发需要 Node.js 与 npm。克隆仓库并安装依赖：

```sh
git clone https://github.com/Olsondy/dsh-in-transition.git
cd dsh-in-transition
npm install --ignore-scripts
```

检查插件脚本语法、构建界面并生成本地 `.tgz` 安装包（Windows、macOS、Linux 通用）：

```sh
node --check ./src/index.js
npm run build
node -e "require('node:fs').mkdirSync('.local/plugin-packages', { recursive: true })"
npm pack . --ignore-scripts --pack-destination ./.local/plugin-packages
```

打包完成后，将 `.local/plugin-packages/` 下生成的 `.tgz` 路径传给 `dsh plugin --profile web add` 即可在本地安装验证。

### 目录结构

```text
dsh-in-transition/
├── package.json               # DSH 插件包元数据与导出
├── cordis.patch.yml           # DSH Loader 声明
├── icon.svg                   # 插件图标
├── locale/                    # 中英文界面资源
├── src/                       # Host 服务、Client 界面、存储与平台模块
├── lib/                       # 构建后的 Client 界面
├── scripts/                   # Client 构建脚本
├── tests/                     # 基于真实 DSH 载体的集成测试
├── README.md                  # 产品介绍、安装与快速开始
├── PRODUCT.md                 # 产品范围与业务边界
├── CONTEXT.md                 # 领域统一术语
├── DESIGN.md                  # 界面设计约定
├── AGENTS.md                  # 仓库协作规范
└── docs/
    ├── agents/                # 阅读地图与工单协作约定
    ├── decisions/             # 架构决策记录（ADR）
    ├── development/           # 模块开发与验证说明
    └── prototypes/            # 交互设计方案预览与说明
```

欢迎提交问题反馈与改进建议；请遵循 [协作规则](AGENTS.md)，使用虚构示例数据，切勿提交账号凭证、Cookie、简历原件或私人对话。

## 文档导航

| 文档 | 说明 |
| --- | --- |
| [产品说明](PRODUCT.md) | 产品范围、业务规则与边界 |
| [领域术语](CONTEXT.md) | 平台账号、求职意向、简历、计划与任务的统一定义 |
| [设计约定](DESIGN.md) | 宿主主题变量、布局、控件与交互规范 |
| [页面与运行说明](docs/prototypes/README.md) | 页面结构、v2 交互预览与本地打包说明 |
| [架构决策](docs/decisions/) | DSH 承载、Ego 登录、资料分流与前台执行恢复记录 |
| [任务阅读地图](docs/agents/reading-map.md) | 按主题快速检索对应文档 |
