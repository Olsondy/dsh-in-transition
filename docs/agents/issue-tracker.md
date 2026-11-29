# Issue tracker: GitHub

用户已指定使用 GitHub Issues。规格、需求拆分和实现工单以目标 GitHub 仓库的 Issues 为唯一跟踪来源，使用 `gh` CLI 操作，不再将 `.scratch/` 作为工单系统。

## 仓库绑定

目标 GitHub 仓库为 `Olsondy/dsh-in-transition`，使用 `gh` CLI 读写。

实际读写前可从 `git remote -v` 核对目标仓库，或显式传入 `--repo Olsondy/dsh-in-transition`。不要切换到其他未确认仓库，也不要改回本地 Markdown 跟踪。

## 操作约定

以下命令中的 `OWNER/REPO` 是占位符，执行前必须替换成已核实的目标仓库。

- 创建工单：`gh issue create --repo OWNER/REPO --title "..." --body-file <body-file>`。
- 读取工单：`gh issue view <number> --repo OWNER/REPO --json number,title,body,labels,comments`。
- 查找工单：`gh issue list --repo OWNER/REPO --state open --json number,title,body,labels`，按主题、标签和状态缩小范围。
- 评论：`gh issue comment <number> --repo OWNER/REPO --body-file <body-file>`。
- 标签：在实际工作流需要且获得相应授权时，通过 `gh issue edit` 设置；不因初始化配置创建标签。
- 关闭：通过 `gh issue close` 结束已完成事项，在正文或评论中留下结果与必要验证依据。

多行正文先写入 Git 忽略的本地临时文件，再传 `--body-file`；临时文件不是第二套工单来源。不得将简历原件、完整私人对话、账号凭证或浏览器资料粘贴到 Issue。

## 规格、父子工单与依赖

- 一个功能的规格维护在父 Issue 正文，拆分后的工作使用独立子 Issue；不在本地再维护内容相同的正式规格。
- 优先使用 GitHub 原生 sub-issues；当前 CLI 和目标仓库支持时用 `gh issue create --parent` 或相关 API。不可用时，父 Issue 维护任务列表，子 Issue 正文使用 `Part of #<parent>` 关联。
- 阻塞关系优先使用 GitHub 原生 issue dependencies；不可用时在正文使用 `Blocked by: #<number>`，并在执行前读取阻塞项的最新状态。
- 使用 API 时区分显示编号、数据库 id 与 node id；不能把 `#number` 直接当作数据库 id。
- 认领、评论、完成和关闭都更新 GitHub 上的原始 Issue，不另建本地状态副本。

## 技能如何使用

“发布到 issue tracker”表示在明确的目标仓库创建 GitHub Issue。

“获取相关工单”表示通过 `gh` 读取指定仓库下的 Issue。单独的 `#number` 只有在仓库已确定后才可解析；Issue 与 PR 共用编号空间，按实际资源类型处理。

`to-tickets`、`to-spec` 等工程技能应读取本文件，使用 GitHub 上的规格和工单；技能本身是否可用以当前会话为准。

## Pull requests as a triage surface

**PRs as a request surface: no.**

当前未发现已安装的 `triage` 技能，不生成 `triage-labels.md` 或默认五角色标签。以后实际引入该技能时再确定标签词汇，不提前添加不存在的工作流。
