# 读取 BOSS 在线简历

遵循 [ADR 0012](../decisions/0012-read-the-online-resume-without-writing-it.md)：只读取，不填写或修改平台内容。

`online-resume-browser.js` 在工作台自己的 Ego 页面打开官方「我的简历」，`online-resume-dom.js` 读取可见的个人优势、工作与项目经历、教育经历、专业技能和资格证书，不读取 Cookie、隐藏应用状态或平台接口。`online-resume.js` 把每次读取保存在 profile 专属的 `job_workbench_online_resume_<hash>`，按页面身份取最近一次。

## 何时读取

- 本人在「平台与规则 → 浏览器与账号」点击「重新读取在线简历」。
- 判断岗位合适度时，保存的版本超过一天则先重读一次，见[合适度判断](job-fit.md)。

起草回复使用最近一次保存的内容，不触发读取，见[起草与发送](inbox-ai-queue.md)。

## 完整性

页面需要验证、身份与已核对账号不符，或没有读到可识别的工作经历区块时，本次读取失败，不覆盖上次保存的内容。区块明确显示暂无经历时才视为空；页面结构变化不能当作空简历。

列表条目为 `.item-primary > ul > li`，优势正文为 `.advantage-text`，标题含添加按钮时只取标题本身。日期按可见的年月区间解析，隐藏日期保持未知；工作内容与业绩分别记录，项目担任角色不冒充公司。资格证书只核实了栏目名称，条目按可见文字整行读取。

## 接口与验证

本人认证的 `online/latest|inspect` 只返回读取时间，简历正文留在 Host。`tests/online-resume.test.mjs` 覆盖保存、旧记录兼容、不完整页面与权限，`tests/online-resume-dom.test.mjs` 使用合成 DOM 验证结构识别。
