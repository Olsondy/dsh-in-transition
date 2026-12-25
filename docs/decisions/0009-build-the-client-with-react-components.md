---
status: accepted
date: 2026-12-25
---

# ADR 0009：Client 用 React 组件构建，原型只作设计参考

工作台界面最初用 React 编写，接入 v2 界面时直接沿用了单文件原型的 HTML 字符串写法，此后每个控件都是手写标记，样式逐页分化，每次更新都要重建整页并手动恢复焦点与滚动。用户于 2026-12-25 决定改回 React。

## 决策

- 正式界面一律用 React 组件实现。原型只作布局与交互参考，不得把原型代码搬进 `src/`。
- Client 源码位于 `src/client/`，由 `npm run build` 打包为 `lib/client.js`。React、React DOM 与 JSX runtime 使用 DSH 模块表提供的版本，不打进产物。
- `lib/client.js` 随仓库提交：插件支持从 GitHub 地址直接安装，安装时不执行构建。测试核对产物与源码一致。
- 共用控件集中在 `src/client/ui/`，外观与行为移植自 DSH `ui-primitives` 并保留 MIT 声明；只依赖 `--dsw-*` 主题变量，不 `require` 该包。DSH 插件规范禁止第三方插件加载它：接口随时会变，组件抛错会清空整个面板。
- 界面继续渲染在 Shadow DOM 内，样式与宿主互不影响。

## 备选

- **antd、shadcn/ui 等成套组件库**：视觉与 DSH 不一致，体积或样式工具链成本高。
- **一次重写全部页面**：涉及投递与发送，难以逐项核对，改为逐页迁移。

## 影响

未迁移的页面通过 `LegacyHtml` 承载原有字符串与委托事件，与 React 页面并存。迁移一页时同时删除 `workbench.js` 中对应的渲染与事件代码；最后一页迁完后移除 `LegacyHtml`。
