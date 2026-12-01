window.__ModuleLoader__.load({
  id: '@local/job-workbench',
  factory(require) {
    const R = require('react'), h = R.createElement;
    const css = `
    :host {
      --jw-warn-ink: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 55%, var(--dsw-alias-label-primary));
      --jw-success-ink: color-mix(in srgb, var(--dsw-alias-state-success-primary) 55%, var(--dsw-alias-label-primary));
      --jw-error-ink: color-mix(in srgb, var(--dsw-alias-state-error-primary) 55%, var(--dsw-alias-label-primary));
    }
    *, *::before, *::after { box-sizing: border-box; }

    ::selection {
      background: var(--dsw-alias-brand-primary);
      color: var(--dsw-alias-bg-base);
    }
    button, input, select, textarea {
      font: inherit;
      color: inherit;
      accent-color: var(--dsw-alias-brand-primary);
      caret-color: var(--dsw-alias-brand-primary);
    }
    button {
      cursor: pointer;
      transition: background 150ms ease-out, border-color 150ms ease-out, color 150ms ease-out, opacity 150ms ease-out;
    }
    button:disabled {
      cursor: not-allowed;
      opacity: 0.45;
    }
    :focus-visible {
      outline: 2px solid var(--dsw-alias-brand-primary);
      outline-offset: 2px;
    }
    svg { flex-shrink: 0; display: inline-block; vertical-align: middle; }
    h1, h2, h3, h4, p { margin: 0; }
    .num { font-variant-numeric: tabular-nums; }
    .sub { color: var(--dsw-alias-label-secondary); font-size: 13px; }
    .muted { color: var(--dsw-alias-label-muted); font-size: 12px; }
    .prose { max-width: 68ch; }

    /* ==========================================================================
       工作台主结构
       ========================================================================== */
    .jw-app {
      display: flex;
      flex-direction: column;
      min-width: 0;
      height: 100%;
      overflow: hidden;
    }

    /* 紧凑顶栏 */
    .jw-header {
      background: var(--dsw-alias-bg-layer-1);
      border-bottom: 1px solid var(--dsw-alias-border-l1);
      padding: 14px 28px 0;
      flex-shrink: 0;
    }
    .jw-header-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }
    .jw-brand {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
    }
    .jw-brand-mark {
      width: 34px;
      height: 34px;
      border-radius: 9px;
      background: var(--dsw-alias-brand-soft);
      color: var(--dsw-alias-brand-primary);
      display: grid;
      place-items: center;
    }
    .jw-brand h1 {
      font-size: 18px;
      font-weight: 650;
      letter-spacing: -0.02em;
      line-height: 1.25;
    }
    .jw-header-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    /* Ego 前台会话与平台在线态条（ADR 0003 / 0008） */
    .jw-live-bar {
      margin-top: 12px;
      padding: 8px 12px;
      border-radius: 8px;
      background: var(--dsw-alias-bg-base);
      border: 1px solid var(--dsw-alias-border-l1);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      font-size: 12.5px;
    }
    .jw-live-bar.running {
      background: var(--dsw-alias-brand-soft);
      border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 35%, var(--dsw-alias-border-l1));
    }
    .jw-live-bar.offline {
      background: var(--dsw-alias-state-warn-soft);
      border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 35%, var(--dsw-alias-border-l1));
    }
    .jw-status-group {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .jw-pill-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 9px;
      border-radius: 999px;
      border: 1px solid var(--dsw-alias-border-l1);
      background: var(--dsw-alias-bg-layer-1);
      font-size: 12px;
      color: var(--dsw-alias-label-primary);
    }
    .jw-pill-btn:hover { background: var(--dsw-alias-bg-layer-2); }
    .dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--dsw-alias-label-muted);
      flex-shrink: 0;
    }
    .dot.ok { background: var(--dsw-alias-state-success-primary); }
    .dot.warn { background: var(--dsw-alias-state-warn-primary); }
    .dot.err { background: var(--dsw-alias-state-error-primary); }
    .dot.brand { background: var(--dsw-alias-brand-primary); }
    .dot.pulse {
      background: var(--dsw-alias-brand-primary);
      animation: jw-pulse 1.4s ease-in-out infinite;
    }
    @keyframes jw-pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.4; transform: scale(0.82); }
    }

    /* 主导航 Tabs */
    .jw-tabs {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-top: 10px;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .jw-tabs::-webkit-scrollbar { display: none; }
    .jw-tab {
      position: relative;
      flex-shrink: 0;
      border: 0;
      background: transparent;
      color: var(--dsw-alias-label-secondary);
      padding: 10px 12px;
      font-size: 13.5px;
      font-weight: 500;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      border-bottom: 2px solid transparent;
    }
    .jw-tab:hover { color: var(--dsw-alias-label-primary); }
    .jw-tab[aria-selected="true"] {
      color: var(--dsw-alias-label-primary);
      font-weight: 600;
      border-bottom-color: var(--dsw-alias-brand-primary);
    }
    .jw-tab-count {
      font-size: 11px;
      padding: 1px 6px;
      border-radius: 999px;
      background: var(--dsw-alias-bg-layer-2);
      color: var(--dsw-alias-label-secondary);
      font-variant-numeric: tabular-nums;
      line-height: 1.4;
    }
    .jw-tab[aria-selected="true"] .jw-tab-count {
      background: var(--dsw-alias-brand-soft);
      color: var(--dsw-alias-brand-primary);
    }

    /* 内容滚动区 */
    .jw-scroll {
      flex: 1;
      overflow: auto;
      padding: 22px 28px 40px;
    }
    .jw-container {
      max-width: 1380px;
      margin: 0 auto;
    }

    /* ==========================================================================
       通用控件：按钮、徽章、表面、表单
       ========================================================================== */
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-height: 32px;
      padding: 6px 12px;
      border-radius: 7px;
      border: 1px solid var(--dsw-alias-border-l2);
      background: var(--dsw-alias-bg-layer-1);
      color: var(--dsw-alias-label-primary);
      font-size: 13px;
      font-weight: 500;
      white-space: nowrap;
    }
    .btn:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); }
    .btn-primary {
      background: var(--dsw-alias-brand-primary);
      border-color: var(--dsw-alias-brand-primary);
      color: #ffffff;
      font-weight: 600;
    }
    .btn-primary:hover:not(:disabled) { filter: brightness(0.92); background: var(--dsw-alias-brand-primary); }
    .btn-soft {
      background: var(--dsw-alias-brand-soft);
      border-color: transparent;
      color: var(--dsw-alias-brand-primary);
      font-weight: 600;
    }
    .btn-soft:hover:not(:disabled) { filter: brightness(0.96); }
    .btn-ghost {
      border-color: transparent;
      background: transparent;
      color: var(--dsw-alias-label-secondary);
      padding: 6px 8px;
    }
    .btn-ghost:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
    .btn-danger-ghost {
      border-color: transparent;
      background: transparent;
      color: var(--jw-error-ink);
      padding: 6px 8px;
    }
    .btn-danger-ghost:hover:not(:disabled) { background: var(--dsw-alias-state-error-soft); }
    .btn-sm { min-height: 28px; padding: 4px 10px; font-size: 12.5px; }
    .btn-link {
      border: 0;
      background: transparent;
      color: var(--dsw-alias-brand-primary);
      padding: 0;
      font-size: 13px;
      font-weight: 550;
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .btn-link:hover { text-decoration: underline; }

    .badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 11.5px;
      line-height: 1.5;
      padding: 2px 8px;
      border-radius: 5px;
      background: var(--dsw-alias-bg-layer-2);
      color: var(--dsw-alias-label-secondary);
      font-weight: 500;
      white-space: nowrap;
    }
    .badge.brand { background: var(--dsw-alias-brand-soft); color: var(--dsw-alias-brand-primary); }
    .badge.ok { background: var(--dsw-alias-state-success-soft); color: var(--jw-success-ink); }
    .badge.warn { background: var(--dsw-alias-state-warn-soft); color: var(--jw-warn-ink); }
    .badge.err { background: var(--dsw-alias-state-error-soft); color: var(--jw-error-ink); }

    .surface {
      background: var(--dsw-alias-bg-layer-1);
      border: 1px solid var(--dsw-alias-border-l1);
      border-radius: 12px;
      overflow: hidden;
    }
    .surface-pad { padding: 18px 20px; }
    .surface-head {
      padding: 14px 20px;
      border-bottom: 1px solid var(--dsw-alias-border-l1);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .surface-head h2, .surface-head h3 {
      font-size: 15px;
      font-weight: 620;
    }

    .row { display: flex; align-items: center; gap: 10px; }
    .row-wrap { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .between { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .grow { flex: 1; min-width: 0; }
    .stack-sm { display: flex; flex-direction: column; gap: 8px; }
    .stack { display: flex; flex-direction: column; gap: 14px; }
    .stack-lg { display: flex; flex-direction: column; gap: 20px; }
    .divider { border: 0; border-top: 1px solid var(--dsw-alias-border-l1); margin: 14px 0; }

    .section-title {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 14px;
      flex-wrap: wrap;
    }
    .section-title h2 {
      font-size: 17px;
      font-weight: 650;
      letter-spacing: -0.015em;
    }

    /* 表单输入 */
    .input, .select, .textarea {
      border: 1px solid var(--dsw-alias-border-l2);
      border-radius: 7px;
      background: var(--dsw-alias-bg-base);
      color: var(--dsw-alias-label-primary);
      padding: 7px 10px;
      font-size: 13px;
      min-width: 0;
    }
    .textarea {
      width: 100%;
      resize: vertical;
      line-height: 1.75;
      min-height: 120px;
    }
    .input::placeholder, .textarea::placeholder { color: var(--dsw-alias-label-muted); }
    .field {
      display: flex;
      flex-direction: column;
      gap: 5px;
      font-size: 12.5px;
      color: var(--dsw-alias-label-secondary);
    }
    .field-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }
    .field-wide { grid-column: 1 / -1; }
    .check-label {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-size: 13px;
      color: var(--dsw-alias-label-primary);
      cursor: pointer;
    }

    /* Switch 控件 */
    .switch {
      width: 38px;
      height: 22px;
      border-radius: 999px;
      border: 1px solid var(--dsw-alias-border-l2);
      background: var(--dsw-alias-bg-layer-2);
      padding: 2px;
      display: inline-flex;
      align-items: center;
      flex-shrink: 0;
    }
    .switch span {
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: var(--dsw-alias-label-secondary);
      transition: transform 160ms ease-out, background 160ms ease-out;
    }
    .switch[aria-checked="true"] {
      background: var(--dsw-alias-brand-primary);
      border-color: var(--dsw-alias-brand-primary);
    }
    .switch[aria-checked="true"] span {
      transform: translateX(16px);
      background: #ffffff;
    }

    /* 状态提示条 */
    .banner {
      padding: 11px 14px;
      border-radius: 9px;
      border: 1px solid var(--dsw-alias-border-l1);
      background: var(--dsw-alias-bg-layer-1);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      font-size: 13px;
      margin-bottom: 16px;
    }
    .banner.warn { background: var(--dsw-alias-state-warn-soft); border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 28%, transparent); }
    .banner.info { background: var(--dsw-alias-brand-soft); border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 25%, transparent); }
    .banner.ok { background: var(--dsw-alias-state-success-soft); border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 25%, transparent); }

    /* ==========================================================================
       页面专属布局
       ========================================================================== */
    .grid-main-aside {
      display: grid;
      grid-template-columns: minmax(0, 1.75fr) minmax(290px, 1fr);
      gap: 20px;
      align-items: start;
    }

    /* 列表项行 */
    .list-row {
      padding: 16px 20px;
      border-top: 1px solid var(--dsw-alias-border-l1);
      display: flex;
      align-items: flex-start;
      gap: 14px;
    }
    .list-row:first-child { border-top: 0; }
    .list-icon {
      width: 32px;
      height: 32px;
      border-radius: 8px;
      background: var(--dsw-alias-bg-layer-2);
      color: var(--dsw-alias-label-secondary);
      display: grid;
      place-items: center;
      flex-shrink: 0;
      margin-top: 2px;
    }
    .list-icon.warn { background: var(--dsw-alias-state-warn-soft); color: var(--jw-warn-ink); }
    .list-icon.brand { background: var(--dsw-alias-brand-soft); color: var(--dsw-alias-brand-primary); }
    .list-icon.ok { background: var(--dsw-alias-state-success-soft); color: var(--jw-success-ink); }

    /* 岗位与投递：平台意向条 + Master-Detail */
    .intent-strip {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 16px;
    }
    .intent-item {
      padding: 12px 16px;
      border-radius: 10px;
      background: var(--dsw-alias-bg-layer-1);
      border: 1px solid var(--dsw-alias-border-l1);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .intent-item.blocked {
      border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 40%, var(--dsw-alias-border-l1));
      background: var(--dsw-alias-state-warn-soft);
    }

    .jobs-split {
      display: grid;
      grid-template-columns: minmax(0, 1.35fr) minmax(320px, 0.95fr);
      gap: 16px;
      align-items: start;
    }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th {
      text-align: left;
      font-size: 12px;
      font-weight: 550;
      color: var(--dsw-alias-label-secondary);
      background: var(--dsw-alias-bg-base);
      padding: 10px 14px;
      border-bottom: 1px solid var(--dsw-alias-border-l1);
      white-space: nowrap;
    }
    td {
      padding: 13px 14px;
      border-top: 1px solid var(--dsw-alias-border-l1);
      vertical-align: middle;
    }
    tbody tr { cursor: pointer; transition: background 120ms ease-out; }
    tbody tr:hover { background: var(--dsw-alias-bg-base); }
    tbody tr.selected { background: var(--dsw-alias-brand-soft); }

    /* 回执三项条 */
    .receipt-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }
    .receipt-cell {
      padding: 8px 10px;
      border-radius: 8px;
      background: var(--dsw-alias-bg-base);
      border: 1px solid var(--dsw-alias-border-l1);
      font-size: 12px;
    }
    .receipt-cell strong { display: block; margin-top: 2px; font-size: 12.5px; }

    /* 沟通收件箱三栏 */
    .inbox-layout {
      display: grid;
      grid-template-columns: 270px minmax(0, 1.4fr) 270px;
      gap: 16px;
      align-items: start;
    }
    .chat-list-btn {
      display: block;
      width: 100%;
      text-align: left;
      border: 0;
      border-top: 1px solid var(--dsw-alias-border-l1);
      background: transparent;
      padding: 13px 15px;
    }
    .chat-list-btn:first-child { border-top: 0; }
    .chat-list-btn:hover { background: var(--dsw-alias-bg-base); }
    .chat-list-btn.active { background: var(--dsw-alias-brand-soft); }
    .chat-thread {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 16px 0;
    }
    .bubble {
      max-width: 88%;
      padding: 10px 14px;
      border-radius: 10px;
      background: var(--dsw-alias-bg-layer-2);
      font-size: 13px;
      line-height: 1.65;
      white-space: pre-wrap;
    }
    .bubble.mine {
      margin-left: auto;
      background: var(--dsw-alias-brand-soft);
      border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 24%, transparent);
    }
    .decision-box {
      padding: 14px;
      border-radius: 9px;
      background: var(--dsw-alias-state-warn-soft);
      border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 30%, transparent);
    }

    /* 面试与复盘：左右对照 */
    .interview-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
      gap: 20px;
      align-items: start;
    }
    .cue-chip {
      border: 1px solid var(--dsw-alias-border-l2);
      background: var(--dsw-alias-bg-base);
      color: var(--dsw-alias-label-secondary);
      border-radius: 999px;
      padding: 3px 10px;
      font-size: 12px;
    }
    .cue-chip:hover { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-brand-primary); }

    /* 任务进度步骤条 */
    .step-track {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      margin-top: 8px;
    }
    .step-node {
      font-size: 11.5px;
      padding: 2px 8px;
      border-radius: 5px;
      background: var(--dsw-alias-bg-base);
      border: 1px solid var(--dsw-alias-border-l1);
      color: var(--dsw-alias-label-muted);
    }
    .step-node.done {
      background: var(--dsw-alias-state-success-soft);
      border-color: transparent;
      color: var(--jw-success-ink);
    }
    .step-node.active {
      background: var(--dsw-alias-brand-soft);
      border-color: var(--dsw-alias-brand-primary);
      color: var(--dsw-alias-brand-primary);
      font-weight: 600;
    }
    .step-node.warn {
      background: var(--dsw-alias-state-warn-soft);
      border-color: transparent;
      color: var(--jw-warn-ink);
    }

    /* 设置页字段差异预览 */
    .diff-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12.5px;
      margin-top: 10px;
      border: 1px solid var(--dsw-alias-border-l1);
      border-radius: 8px;
      overflow: hidden;
    }
    .diff-table th { padding: 8px 10px; font-size: 11.5px; }
    .diff-table td { padding: 9px 10px; }

    /* 页内锚点条 */
    .sub-nav {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }

    /* 底部诚实演示边界条 */
    .jw-footer-bar {
      padding: 10px 28px;
      border-top: 1px solid var(--dsw-alias-border-l1);
      background: var(--dsw-alias-bg-layer-1);
      font-size: 12px;
      color: var(--dsw-alias-label-muted);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      flex-shrink: 0;
    }

    /* 响应式断点 */
    @media (max-width: 1160px) {
      .inbox-layout { grid-template-columns: 240px minmax(0, 1fr); }
      .inbox-context { grid-column: 1 / -1; }
      .jobs-split { grid-template-columns: 1fr; }
    }
    @media (max-width: 960px) {
      .grid-main-aside, .interview-grid, .intent-strip { grid-template-columns: 1fr; }
      .jw-header { padding: 12px 16px 0; }
      .jw-scroll { padding: 16px 16px 32px; }
      .jw-footer-bar { padding: 10px 16px; }
    }
    @media (max-width: 700px) {
      .inbox-layout { grid-template-columns: 1fr; }
      .field-grid { grid-template-columns: 1fr; }
      .receipt-grid { grid-template-columns: 1fr; }
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation: none !important; transition: none !important; }
    }

:host{display:block;height:100%;min-height:0;min-width:0;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base);font:14px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;--jw-brand-soft:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,var(--dsw-alias-bg-layer-1));--dsw-alias-brand-soft:var(--jw-brand-soft);--dsw-alias-label-muted:var(--dsw-alias-label-secondary);--dsw-alias-state-warn-soft:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 10%,var(--dsw-alias-bg-layer-1));--dsw-alias-state-success-soft:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,var(--dsw-alias-bg-layer-1));--dsw-alias-state-error-soft:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,var(--dsw-alias-bg-layer-1))}
.jw-v2-mount{height:100%;display:flex;flex-direction:column;min-height:0;overflow:hidden}.jw-scroll{min-height:0;scrollbar-color:var(--dsw-alias-border-l2) transparent}.jw-container>*{min-width:0}.btn-primary{color:var(--dsw-alias-bg-base)}.session-picker{max-width:100%;display:flex;gap:6px;flex-wrap:wrap}.interview-meta{display:grid;grid-template-columns:1fr 1.2fr .8fr;gap:8px}.interview-meta .input{width:100%}.interview-review{min-height:420px}.save-scope{font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary)}.review-section{padding-top:14px;border-top:1px solid var(--dsw-alias-border-l1)}.review-section ul{padding-left:18px;margin:8px 0 0}.review-section li{margin:6px 0}.cue-chip{min-height:28px}.cue-chip:focus-visible{outline-offset:2px}.btn[aria-pressed=true]{background:var(--dsw-alias-brand-soft);color:var(--dsw-alias-brand-primary)}.field-error{color:var(--jw-warn-ink);font-size:13px}.sub,.muted,.save-scope{overflow-wrap:anywhere}.jw-footer-bar{font-size:11px}.jw-live-bar .muted{max-width:68ch}.list-row{min-width:0}.receipt-cell strong{overflow-wrap:anywhere}.list-row>.btn{white-space:normal}.jw-header{max-height:48%;overflow:auto}.jw-tabs{min-height:44px}.section-title{align-items:flex-start}.surface-pad{min-width:0}
@media(max-width:700px){.interview-meta{grid-template-columns:1fr 1fr}.interview-meta .field:last-child{grid-column:1/-1}.jw-header-top{gap:8px}.jw-header-actions{margin-left:auto}.jw-live-bar{padding:7px 9px;gap:6px}.jw-status-group{gap:6px}.jw-brand-mark{width:30px;height:30px}.jw-brand h1{font-size:18px}.jw-footer-bar>span:last-child{display:none}.list-row{flex-wrap:wrap}.field-grid{min-width:0}.jw-footer-bar{padding:7px 16px}.session-picker .btn{white-space:normal;text-align:left}.jw-header{max-height:44%}.jw-header-actions .btn-ghost{display:none}.row-wrap>.input{max-width:100%!important}.interview-review{min-height:320px}}

`;
function mountWorkbench(root, ctx) {
      'use strict';

      /* ========================================================================
         图标集（统一 1.7px 线宽，零 emoji）
         ======================================================================== */
      const ICONS = {
        bag: '<path d="M7 7V4h10v3M3 7h18v14H3zM3 12l9 4 9-4M12 13v5"/>',
        today: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
        inbox: '<path d="M4 4h16v14H4z"/><path d="M4 13h5l2 3h2l2-3h5"/>',
        jobs: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
        interview: '<path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h8M8 17h5"/>',
        tasks: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
        settings: '<path d="M4 7h16M4 17h16M9 4v6M15 14v6"/>',
        arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
        play: '<polygon points="6 4 20 12 6 20 6 4"/>',
        pause: '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>',
        check: '<path d="M5 12l4 4L19 6"/>',
        alert: '<path d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>',
        close: '<path d="M6 6l12 12M18 6 6 18"/>',
        plus: '<path d="M12 5v14M5 12h14"/>',
        refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/>',
        sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
        moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
        browser: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/>',
        file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
        spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/>',
        chat: '<path d="M21 11a8 8 0 0 1-8 8H5l-3 3V11a9 9 0 0 1 19 0z"/>',
        external: '<path d="M14 3h7v7M10 14L21 3M19 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"/>'
      };

      function icon(name, size = 16) {
        return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.bag}</svg>`;
      }

      function esc(str) {
        return String(str == null ? '' : str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      }

      function nowClock() {
        return new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
      }

      /* ========================================================================
         状态工厂（支持「已就绪日常态」与「首次进入引导态」一键切换，方便评审）
         ======================================================================== */
      const PLATFORMS = ['BOSS 直聘', '智联招聘'];

      function createInitialState(mode) {
        const ready = mode === 'ready';
        return {
          tab: 'today',
          setupCompleted: ready,
          toast: null,

          /* Ego 浏览器在线态（与平台登录态独立：ADR 0003 / 0008） */
          egoOnline: true,

          /* 平台账号、平台求职意向、平台已有附件 */
          accounts: {
            'BOSS 直聘': {
              loggedIn: ready,
              accountLabel: '陈明 · 138****6214',
              checkedAt: ready ? '10:18' : '',
              intentStatus: ready ? 'ok' : 'unknown', // ok | missing | unknown
              intent: {
                role: '前端 / AI 全栈工程师',
                city: '上海',
                salary: '25–40K',
                readAt: '10:18'
              },
              attachment: {
                id: 'plat-boss-v1',
                name: 'BOSS专用-前端与AI全栈_2026Q4.pdf',
                readable: true,
                updatedAt: '11-24'
              },
              onlineSyncChoice: 'default', // default | workbench | platform
              applyAttachChoice: 'workbench', // workbench | platform
              lastSyncAt: ready ? '昨天 19:20' : ''
            },
            '智联招聘': {
              loggedIn: ready,
              accountLabel: '陈明 · m.chen@demo.cn',
              checkedAt: ready ? '10:19' : '',
              /* 默认演示智联缺少必需求职意向，让评审直观看到 ADR 0002 的逐平台拦截与引导 */
              intentStatus: ready ? 'missing' : 'unknown',
              intent: {
                role: '',
                city: '',
                salary: '',
                readAt: '10:19'
              },
              attachment: {
                id: 'plat-zl-v1',
                name: '智联旧版附件_202609.pdf',
                readable: false, // 故意演示：可投递，但无法直接读取正文做在线同步（ADR 0007）
                updatedAt: '09-12'
              },
              onlineSyncChoice: 'default',
              applyAttachChoice: 'platform',
              lastSyncAt: ''
            }
          },

          /* 工作台附件库（上传文件不解析正文也可用于投递，与在线同步解耦：ADR 0007） */
          workbenchResumes: ready ? [
            {
              id: 'wb-sample-1',
              name: '前端与AI应用开发_通用主版（示例）.pdf',
              readable: true,
              uploadedAt: '11-28 09:40',
              summary: '已解析结构化要点：6 年前端与全栈经历、React/TypeScript、Node.js 与 Agent 应用落地。'
            }
          ] : [],
          activeWorkbenchResumeId: ready ? 'wb-sample-1' : '',
          preferWorkbenchForOnlineSync: true, // 明确仅作用于“在线简历同步”
          syncDiffOpen: { 'BOSS 直聘': true, '智联招聘': false },
          syncSelectedPlatforms: ['BOSS 直聘', '智联招聘'],

          /* 已确认的个人资料事实（辅助回复依据，不混同于简历文件：ADR 0007） */
          facts: [
            { id: 'f-stack', label: '核心技术栈', value: 'React / TypeScript / Node.js / AI Agent 应用开发', scope: '全部平台', confirmed: true },
            { id: 'f-exp', label: '工作年限与亮点', value: '6 年研发经验，主导过复杂前端工作台与内部 AI 工具流', scope: '全部平台', confirmed: true },
            { id: 'f-salary', label: '期望薪资', value: '', scope: '未确认（遇到询问将转交本人）', confirmed: false },
            { id: 'f-onboard', label: '最快到岗时间', value: '', scope: '未确认（遇到询问将转交本人）', confirmed: false }
          ],

          /* 工作台执行规则（独立于平台意向：ADR 0002） */
          rules: {
            actionScope: 'confirm', // collect | confirm | scoped
            maxBatchCount: 10,
            excludeKeywords: '外包, 驻场, 纯维护',
            maxFollowUps: 2,
            escalateCommitments: true
          },

          /* 岗位列表（分别记录沟通、在线提交、附件发送三项回执：ADR 0004） */
          jobFilterPlatform: '全部平台',
          jobSearch: '',
          tempFilterOpen: false,
          tempFilter: { keyword: '', remoteOnly: false },
          selectedJobIds: [2],
          activeJobId: 2,
          jobs: [
            {
              id: 1,
              company: '云岫科技',
              role: '高级前端工程师',
              pay: '25–35K · 14薪',
              city: '上海',
              platform: 'BOSS 直聘',
              stage: '沟通中',
              reason: 'React 与复杂工作台经验高度匹配，招聘方已发来薪资与到岗询问。',
              skills: ['React', 'TypeScript', '工作台架构'],
              receipt: { contacted: '已沟通（今天 09:50）', onlineSubmitted: '已发送在线简历', attachmentSent: '未发送附件' },
              attachMode: 'workbench',
              endedReason: ''
            },
            {
              id: 2,
              company: '拾光智能',
              role: 'AI 应用开发工程师',
              pay: '30–42K · 14薪',
              city: '上海',
              platform: 'BOSS 直聘',
              stage: '待确认投递',
              reason: '技术栈与 AI Agent 方向一致，薪资落在 BOSS 已读意向区间内。',
              skills: ['AI Agent', 'TypeScript', 'Node.js'],
              receipt: { contacted: '未联系', onlineSubmitted: '未提交', attachmentSent: '未发出' },
              attachMode: 'workbench',
              endedReason: ''
            },
            {
              id: 3,
              company: '远山数字',
              role: '前端研发工程师',
              pay: '24–32K · 13薪',
              city: '远程 / 上海',
              platform: 'BOSS 直聘',
              stage: '待跟进',
              reason: '已沟通 3 天，对方表示转业务负责人评估，可礼貌跟进一次。',
              skills: ['TypeScript', '工程化', '组件库'],
              receipt: { contacted: '已沟通（3 天前）', onlineSubmitted: '已发送在线简历', attachmentSent: '已发 BOSS 平台附件' },
              attachMode: 'platform',
              endedReason: ''
            },
            {
              id: 4,
              company: '青禾软件',
              role: '前端技术专家',
              pay: '30–45K · 15薪',
              city: '杭州',
              platform: '智联招聘',
              stage: '待确认投递',
              reason: '方向匹配，但智联招聘当前缺少平台必需求职意向，补齐后可投递。',
              skills: ['前端架构', 'React', '跨端'],
              receipt: { contacted: '未联系', onlineSubmitted: '未提交', attachmentSent: '未发出' },
              attachMode: 'platform',
              endedReason: ''
            },
            {
              id: 5,
              company: '星衡数据',
              role: '全栈研发工程师（AI 方向）',
              pay: '28–38K · 14薪',
              city: '上海',
              platform: 'BOSS 直聘',
              stage: '结果待核对',
              reason: '上次前台任务点击发送附件时页面短暂卡顿，需核对实际投递结果，勿盲目重投。',
              skills: ['React', 'Node.js', 'LLM 工具链'],
              receipt: { contacted: '已打开对话', onlineSubmitted: '已提交', attachmentSent: '结果未知 · 需核对页面' },
              attachMode: 'workbench',
              endedReason: ''
            }
          ],

          /* 沟通收件箱 */
          inboxFilter: 'all', // all | decide | ai | followup
          activeMsgId: 1,
          decisionSalaryInput: '32–36K',
          decisionOnboardInput: '两周内可到岗',
          decisionSaveAsFact: false,
          messages: [
            {
              id: 1,
              jobId: 1,
              company: '云岫科技',
              person: '林女士 · 招聘负责人',
              platform: 'BOSS 直聘',
              role: '高级前端工程师',
              status: '需要你决定',
              kind: 'decide',
              hint: '「期望薪资」与「最快到岗时间」尚未确认，AI 已暂停自动起草承诺，等待你的决定。',
              usedFacts: ['核心技术栈'],
              draft: '',
              thread: [
                { mine: false, time: '09:50', text: '你好，看了你的简历，我们在做 AI 协作工作台方向。方便告知目前的期望薪资，以及最快可以到岗的时间吗？' }
              ]
            },
            {
              id: 2,
              jobId: 2,
              company: '拾光智能',
              person: '陈先生 · 研发经理',
              platform: 'BOSS 直聘',
              role: 'AI 应用开发工程师',
              status: 'AI 可准备草稿',
              kind: 'ai',
              hint: '问题属于已确认事实范围（技术栈与项目经历），可基于已确认资料准备常规草稿。',
              usedFacts: ['核心技术栈', '工作年限与亮点'],
              aiSampleDraft: '您好！我有 6 年研发经验，主力技术栈是 React / TypeScript 和 Node.js，近期主要做复杂工作台与 AI Agent 应用集成。方便的话可以发您一份完整附件，也想进一步了解团队目前的业务场景。',
              draft: '',
              thread: [
                { mine: false, time: '10:05', text: '你好，看你做过工作台和 AI 工具流，想确认下是否熟悉 React / TypeScript 和 Node.js 工程实践？' }
              ]
            },
            {
              id: 3,
              jobId: 3,
              company: '远山数字',
              person: '周女士 · HR',
              platform: 'BOSS 直聘',
              role: '前端研发工程师',
              status: '建议跟进',
              kind: 'followup',
              hint: '距上次对话已 3 天，当前已跟进 0 / 2 次，可礼貌询问业务评估进展。',
              usedFacts: ['核心技术栈'],
              aiSampleDraft: '周女士您好，打扰一下，想跟进下前端研发岗位的业务评估进展。如需补充项目案例或预约时间沟通，我随时配合，谢谢！',
              draft: '',
              thread: [
                { mine: true, time: '3 天前', text: '您好，已发送附件简历，期待进一步沟通。' },
                { mine: false, time: '3 天前', text: '简历收到啦，我先转给业务负责人看一下，有进展同步你。' }
              ]
            }
          ],

          /* 面试与复盘（多场切换 + 原始手记与 AI 复盘分离：ADR 0005） */
          activeInterviewId: 1,
          interviews: [
            {
              id: 1,
              company: '云岫科技',
              role: '高级前端工程师',
              round: '技术一面',
              date: '今天 14:00',
              raw: '',
              savedRaw: '',
              reviewGenerated: false,
              adoptedActions: []
            },
            {
              id: 2,
              company: '远山数字',
              role: '前端研发工程师',
              round: '业务初面',
              date: '11-26 16:00',
              raw: '主要聊了之前主导的插件化架构和状态同步问题。\n1. 问到大规模列表渲染和跨模块事件通信，举了之前的性能优化案例，数据答得比较顺。\n2. 追问了浏览器自动化异常恢复的设计边界，当时讲得有点散，没把“页面核对后再重试”说透。\n3. 团队大概 15 人，节奏偏务实，对方说三天内给复试反馈。',
              savedRaw: '主要聊了之前主导的插件化架构和状态同步问题。\n1. 问到大规模列表渲染和跨模块事件通信，举了之前的性能优化案例，数据答得比较顺。\n2. 追问了浏览器自动化异常恢复的设计边界，当时讲得有点散，没把“页面核对后再重试”说透。\n3. 团队大概 15 人，节奏偏务实，对方说三天内给复试反馈。',
              reviewGenerated: true,
              adoptedActions: ['把异常恢复与幂等核对整理成 2 分钟 STAR 案例']
            }
          ],

          /* 可复用求职计划（无执行频率、无后台开关：ADR 0002 / 0008） */
          planFormOpen: false,
          planDraft: {
            name: '',
            platforms: ['BOSS 直聘'],
            actionScope: 'confirm',
            maxCount: 8,
            maxFollowUps: 2,
            exclusions: '',
            replyRules: '',
            useOverrides: false,
            attachSource: 'workbench'
          },
          plans: [
            {
              id: 101,
              name: 'BOSS 沟通梳理与新岗筛选',
              platforms: ['BOSS 直聘'],
              actionScope: 'confirm',
              maxCount: 10,
              attachSource: 'workbench',
              lastRunAt: ready ? '今天 10:18' : '尚未执行'
            },
            {
              id: 102,
              name: '双平台候选整理（不自动投递）',
              platforms: ['BOSS 直聘', '智联招聘'],
              actionScope: 'collect',
              maxCount: 15,
              attachSource: 'platform',
              lastRunAt: '尚未执行'
            }
          ],

          /* 前台执行任务记录（含来源快照、字段冲突待处理、结果未知核对：ADR 0007 / 0008） */
          tasks: ready ? [
            {
              id: 9001,
              kind: 'sync',
              title: '在线简历同步',
              createdAt: '今天 10:15',
              paused: false,
              snapshotRule: '默认优先工作台简历 · 保留来源未涉及字段',
              targets: [
                {
                  platform: 'BOSS 直聘',
                  sourceLabel: '工作台上传 · 前端与AI应用开发_通用主版（示例）.pdf',
                  readable: true,
                  status: 'waiting_user', // queued | running | waiting_user | unknown | blocked | failed | complete
                  step: 2,
                  reason: '检测到「上一段项目经历」在平台有手动补充的业绩数字，与来源条目不完全一致。请决定保留方式后手动继续。',
                  conflictResolved: false
                },
                {
                  platform: '智联招聘',
                  sourceLabel: '工作台上传 · 前端与AI应用开发_通用主版（示例）.pdf',
                  readable: true,
                  status: 'complete',
                  step: 3,
                  reason: '已完成 4 个字段核对并保存；平台独有字段「到岗状态」已原样保留。',
                  conflictResolved: true
                }
              ]
            }
          ] : []
        };
      }

      let state = createInitialState('ready');
      let tickTimer = null;

      // The v2 composition is independent of the Host persistence contract.
      // Only an explicit save writes raw notes; AI/demo state never enters it.
      const requests = new Set();
      let disposed = false, loadGeneration = 0, firstLoad = true;
      const freshNote = () => ({id:crypto.randomUUID(),company:'',role:'',round:'',raw:'',saved:null,reviewGenerated:false,adoptedActions:[]});
      const firstNote = freshNote();
      const feedback = {drafts:new Map([[firstNote.id,firstNote]]),selected:firstNote.id,scope:null,loaded:false,loading:true,saving:false,error:'',message:''};
      const plansState={loaded:false,loading:true,saving:false,scope:null,error:'',message:'',records:[],rules:null,rulesDraft:null,editing:null};
      const defaultRules={actionScope:'confirm',maxBatch:10,maxFollowUps:2,exclusions:[],replyRules:[]};
      const resumesState={loaded:false,loading:true,importing:false,scope:null,records:[],error:'',message:'',appendTo:null};
      const browserState={loading:false,result:null,error:''};
      const reviewsState={records:[],loading:false,running:null,error:''};
      const tasksState={records:[],loading:false,running:null,error:'',mode:'normal',planId:''};
      const controlledStatus=status=>({'pending':'待执行','running':'前台执行中','user-paused':'用户暂停','waiting-for-user':'等待本人处理','prerequisite-blocked':'前提阻塞','unknown':'结果未知 · 先核对','success':'已核对成功','failure':'明确失败','cancelled':'已取消（未撤回已发动作）'}[status]||status);
      async function loadTasks(){
        tasksState.loading=true;
        try{const records=await callHost('tasks/list',{});if(!disposed){tasksState.records=records;tasksState.error='';}}
        catch(error){if(!disposed)tasksState.error='任务载入失败。'+error.message;}
        finally{if(!disposed){tasksState.loading=false;render();}}
      }
      async function createTask(previousId){
        try{const record=await callHost('tasks/create',{id:crypto.randomUUID(),mode:tasksState.mode,...(tasksState.planId?{planId:tasksState.planId}:{}),...(previousId?{previousId}:{})});if(!disposed){tasksState.records=[record,...tasksState.records];tasksState.error='';}}
        catch(error){if(!disposed)tasksState.error=error.message;}
        finally{if(!disposed)render();}
      }
      async function taskOperation(operation,id,index){
        if(['run','reconcile'].includes(operation)){if(tasksState.running)return;tasksState.running=id;}
        tasksState.error='';render();
        try{const record=await callHost('tasks/'+operation,{id,...(index===undefined?{}:{index})});if(!disposed)tasksState.records=tasksState.records.map(item=>item.id===id?record:item);}
        catch(error){if(!disposed)tasksState.error=error.message;}
        finally{if(!disposed){if(['run','reconcile'].includes(operation))tasksState.running=null;render();}}
      }
      async function loadReviews(){
        reviewsState.loading=true;
        try{const records=await callHost('reviews/list',{});if(!disposed){reviewsState.records=records;reviewsState.error='';}}
        catch(error){if(!disposed)reviewsState.error='复盘载入失败。'+error.message;}
        finally{if(!disposed){reviewsState.loading=false;render();}}
      }
      async function generateReview(note){
        if(reviewsState.running||!note.saved||dirtyNote(note))return;
        const id=crypto.randomUUID();reviewsState.running=id;reviewsState.error='';render();
        try{
          const record=await callHost('reviews/generate',{id,feedbackId:note.id,expectedRevision:note.saved.revision});
          if(!disposed){reviewsState.records=[record,...reviewsState.records.filter(item=>item.id!==id)];if(record.status!=='success')reviewsState.error=record.error;}
        }catch(error){if(!disposed)reviewsState.error='生成结果未确认，请重新载入复盘核对，原文保留。'+error.message;}
        finally{if(!disposed){reviewsState.running=null;render();}}
      }
      async function adoptReview(id,index){
        const record=reviewsState.records.find(item=>item.id===id);if(!record)return;
        try{const saved=await callHost('reviews/adopt',{id,expectedRevision:record.revision,index,adopted:!record.adoptedActions.includes(index)});if(!disposed)reviewsState.records=reviewsState.records.map(item=>item.id===id?saved:item);}
        catch(error){if(!disposed)reviewsState.error=error.message;}
        finally{if(!disposed)render();}
      }
      async function probeBrowser(){
        if(browserState.loading)return;browserState.loading=true;browserState.error='';render();
        try{const result=await callHost('ego/readiness',{});if(!disposed)browserState.result=result;}
        catch(error){if(!disposed)browserState.error='浏览器状态检测失败，请重新检测。';}
        finally{if(!disposed){browserState.loading=false;render();}}
      }
      function browserLabel(){
        if(browserState.loading)return '正在检测';
        if(browserState.error)return '检测失败';
        const result=browserState.result;if(!result)return '状态未核实';
        return {ready:'连接已验证（执行前仍会核对）','not-installed':'未发现本机安装',incompatible:'版本不兼容',disconnected:'连接未就绪',error:result.version?'本机已安装 · 连接待验证':'检测失败'}[result.status];
      }
      async function loadResumes(){
        resumesState.loading=true;
        try{const result=await callHost('resumes/list',{});if(disposed)return;resumesState.scope=result.scope;resumesState.records=result.records;resumesState.loaded=true;resumesState.error='';}
        catch(error){if(!disposed)resumesState.error='附件列表载入失败，未替换任何版本。'+error.message;}
        finally{if(!disposed){resumesState.loading=false;render();}}
      }
      async function importResume(file){
        if(resumesState.importing||!file)return;
        if(!resumesState.loaded){resumesState.error='请先载入附件保存范围。';render();return;}
        if(!file.size||file.size>10*1024*1024){resumesState.error='文件不能为空且不能超过 10 MiB。';render();return;}
        const mediaTypes={pdf:'application/pdf',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'};
        const mediaType=mediaTypes[file.name.split('.').pop().toLowerCase()];
        if(!mediaType){resumesState.error='请选择 PDF、DOC 或 DOCX 简历原件。';render();return;}
        resumesState.importing=true;resumesState.error='';resumesState.message='';render();
        try{
          const bytes=new Uint8Array(await file.arrayBuffer());
          const sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
          let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
          const previous=resumesState.appendTo;
          const record=await callHost('resumes/import',{id:previous?.id||crypto.randomUUID(),expectedVersion:previous?.version||0,name:file.name,mediaType,data:btoa(binary),sha256});
          if(disposed)return;resumesState.records=[record,...resumesState.records];resumesState.appendTo=null;
          resumesState.message='原文件字节已保存至 DSH 附件存储，并完成摘要回读核对。正文尚未解析；未发送到招聘平台。';
        }catch(error){if(!disposed)resumesState.error='附件导入未确认。已有版本保留，请重新载入核对。'+error.message;}
        finally{if(!disposed){resumesState.importing=false;render();}}
      }
      async function loadPlans(){
        if(plansState.loading && plansState.loaded)return;
        plansState.loading=true;plansState.error='';
        try{
          const result=await callHost('plans/list',{});if(disposed)return;
          plansState.scope=result.scope;plansState.rules=result.rules;plansState.records=result.plans;
          if(!plansState.rulesDraft)plansState.rulesDraft=structuredClone(result.rules);
          plansState.loaded=true;
        }catch(error){if(!disposed)plansState.error='计划与规则载入失败。'+error.message;}
        finally{if(!disposed){plansState.loading=false;render();}}
      }
      function rulesFor(plan){return {...(plansState.rules||defaultRules),...(plan?.overrides||{})};}
      async function savePlan(){
        if(!plansState.loaded||plansState.saving)return;
        const d=state.planDraft;
        if(!d.name.trim()){plansState.error='请填写计划名称。';render();return;}
        const overrides=d.useOverrides?{actionScope:d.actionScope,maxBatch:Number(d.maxCount),maxFollowUps:Number(d.maxFollowUps),exclusions:d.exclusions.split(/[,，\n]/).map(x=>x.trim()).filter(Boolean),replyRules:d.replyRules.split('\n').map(x=>x.trim()).filter(Boolean)}:undefined;
        plansState.saving=true;plansState.error='';render();
        try{
          const previous=plansState.editing;
          const record=await callHost('plans/save',{id:previous?.id||crypto.randomUUID(),name:d.name,platformReferences:d.platforms.map(platform=>previous?.platformReferences.find(ref=>ref.platform===platform)||{platform,accountId:'unknown',intentReference:'unknown'}),materialReferences:d.materialReferences||previous?.materialReferences||[],...(overrides?{overrides}:{}),expectedRevision:previous?.revision||0,scopeConfirmed:true});
          if(disposed)return;
          plansState.records=[record,...plansState.records.filter(x=>x.id!==record.id)];state.planFormOpen=false;plansState.editing=null;
          plansState.message='求职计划已保存至 DSH。账号、意向和资料前提待接入；保存未发起任何执行。';
        }catch(error){if(!disposed)plansState.error='计划保存未确认，表单已保留。'+error.message;}
        finally{if(!disposed){plansState.saving=false;render();}}
      }
      async function saveRules(){
        if(!plansState.loaded||plansState.saving)return;
        const d=plansState.rulesDraft;
        plansState.saving=true;plansState.error='';render();
        try{
          const record=await callHost('rules/save',{rules:{actionScope:d.actionScope,maxBatch:Number(d.maxBatch),maxFollowUps:Number(d.maxFollowUps),exclusions:[...d.exclusions],replyRules:[...d.replyRules]},expectedRevision:plansState.rules.revision,scopeConfirmed:true});
          if(disposed)return;plansState.rules=record;plansState.rulesDraft=structuredClone(record);plansState.message='工作台规则已保存至 DSH；各计划覆盖、临时筛选与平台意向未改动，未发起执行。';
        }catch(error){if(!disposed)plansState.error='规则保存未确认，当前编辑已保留。'+error.message;}
        finally{if(!disposed){plansState.saving=false;render();}}
      }
      function editPlan(id){
        const record=plansState.records.find(p=>p.id===id);if(!record)return;
        const rules=rulesFor(record);plansState.editing=record;
        state.planDraft={name:record.name,platforms:record.platformReferences.map(x=>x.platform),materialReferences:structuredClone(record.materialReferences),useOverrides:!!record.overrides,actionScope:rules.actionScope,maxCount:rules.maxBatch,maxFollowUps:rules.maxFollowUps,exclusions:rules.exclusions.join(', '),replyRules:rules.replyRules.join('\n')};
        state.planFormOpen=true;render();
      }
      const equalNote = (a,b) => !!b && ['company','role','round','raw'].every(k=>a[k]===b[k]);
      const dirtyNote = a => a.saved ? !equalNote(a,a.saved) : ['company','role','round','raw'].some(k=>!!a[k]);
      async function callHost(endpoint,payload){
        const request = new AbortController(); requests.add(request);
        try {
          const result = await ctx.connection.rpc.call('/api','jobWorkbench/'+endpoint,payload,request.signal);
          if(!result.ok) throw new Error(result.error.message);
          return result.value;
        } finally { requests.delete(request); }
      }
      async function reloadFeedback(){
        const generation = ++loadGeneration;
        feedback.loading=true;feedback.error='';feedback.message='';render();
        try {
          const result=await callHost('feedback/list',{});
          if(disposed || generation!==loadGeneration)return;
          feedback.scope=result.scope;feedback.loaded=true;
          for(const record of result.records){
            const local=feedback.drafts.get(record.id);
            if(local?.saved && record.revision<local.saved.revision)continue;
            feedback.drafts.set(record.id,!local||!dirtyNote(local)||equalNote(local,record)
              ? {...local,...record,saved:record,latestSaved:record,reviewGenerated:local?.reviewGenerated||false,adoptedActions:local?.adoptedActions||[]}
              : {...local,latestSaved:record});
          }
          const selected=feedback.drafts.get(feedback.selected);
          if(firstLoad && result.records.length && !selected.saved && !dirtyNote(selected)){
            feedback.drafts.delete(feedback.selected);feedback.selected=result.records[0].id;
          }
          firstLoad=false;
        } catch(error){if(!disposed && generation===loadGeneration)feedback.error='手记载入失败，当前草稿未改动。'+error.message;}
        finally {if(!disposed && generation===loadGeneration){feedback.loading=false;render();}}
      }
      async function saveFeedback(){
        const draft=feedback.drafts.get(feedback.selected);
        if(feedback.saving || !feedback.loaded || !feedback.scope || !draft.raw.trim())return;
        feedback.saving=true;feedback.error='';feedback.message='';render();
        try{
          const record=await callHost('feedback/save',{id:draft.id,company:draft.company,role:draft.role,round:draft.round,raw:draft.raw,expectedRevision:draft.saved?.revision??0,scopeConfirmed:true});
          if(disposed)return;
          // Preserve edits made while this request was in flight.
          const current=feedback.drafts.get(record.id);
          feedback.drafts.set(record.id,{...current,saved:record,latestSaved:record});
          feedback.message='原始手记已保存至 DSH，刷新或重新打开后可继续查看。';
        }catch(error){if(!disposed)feedback.error='保存未确认，当前草稿已保留。'+error.message;}
        finally{if(!disposed){feedback.saving=false;render();}}
      }
      function refreshFeedbackEditor(){
        const iv=feedback.drafts.get(feedback.selected),latest=iv.latestSaved??iv.saved;
        const outdated=!!latest&&latest.revision!==(iv.saved?.revision??0);
        const save=root.querySelector('[data-action="save-iv:'+iv.id+'"]');
        if(save)save.disabled=!feedback.loaded||feedback.saving||!iv.raw.trim()||!dirtyNote(iv)||outdated;
        const generate=root.querySelector('[data-action="gen-iv-review:'+iv.id+'"]');
        if(generate)generate.disabled=!iv.saved||dirtyNote(iv)||!!reviewsState.running;
        const reviewHint=root.querySelector('[data-review-stale]');
        const previousReview=reviewsState.records.find(item=>item.feedbackId===iv.id&&item.status==='success');
        if(reviewHint)reviewHint.textContent=dirtyNote(iv)?'当前有未保存编辑；已有复盘仍基于生成时的原文。':previousReview&&previousReview.basis.revision!==iv.saved?.revision?'手记版本已变化，以下保留上次生成依据；不会自动重新生成。':'';
        const restore=root.querySelector('[data-action="revert-iv:'+iv.id+'"]');
        if(restore)restore.disabled=feedback.saving||(!dirtyNote(iv)&&!outdated);
        const badge=root.querySelector('[aria-label="我的原始面试手记"] .badge');
        if(badge){badge.textContent=dirtyNote(iv)?'有未保存修改':iv.saved?'已保存原文':'待填写';badge.className='badge '+(dirtyNote(iv)||!iv.saved?'warn':'ok');}
        const picker=root.querySelector('[data-action="select-iv:'+iv.id+'"]');
        if(picker)picker.textContent=(iv.company||'未命名面试')+' · '+(iv.round||'待补轮次')+(dirtyNote(iv)?' · 未保存':'');
      }

      /* ========================================================================
         领域规则计算函数（严格按用途拆分前提：ADR 0002 / 0007）
         ======================================================================== */
      function getWorkbenchResume() {
        return state.workbenchResumes.find(r => r.id === state.activeWorkbenchResumeId) || null;
      }

      /* 1. 在线简历同步的来源与前提（要求正文可读取） */
      function resolveOnlineSyncSource(platform) {
        const acc = state.accounts[platform];
        const choice = acc.onlineSyncChoice || 'default';
        const kind = choice === 'default' ? (state.preferWorkbenchForOnlineSync ? 'workbench' : 'platform') : choice;
        const resume = kind === 'workbench' ? getWorkbenchResume() : acc.attachment;
        let issue = '';
        if (!state.egoOnline) issue = 'Ego 有界面浏览器未连接';
        else if (!acc.loggedIn) issue = `请先在 Ego 中完成 ${platform} 官方登录`;
        else if (!resume) issue = kind === 'workbench' ? '尚未选择工作台简历，可上传或改用平台附件' : `${platform} 尚未检测到平台已有附件`;
        else if (!resume.readable) issue = `所选简历「${resume.name}」尚未解析正文，无法映射在线表单（不阻塞附件投递）`;
        return { kind, label: kind === 'workbench' ? '工作台上传' : '平台已有附件', resume, issue };
      }

      /* 2. 附件投递的来源与前提（不要求正文已解析！但受平台求职意向约束） */
      function resolveApplyPrereq(platform, attachMode) {
        const acc = state.accounts[platform];
        const kind = attachMode || acc.applyAttachChoice || 'workbench';
        const resume = kind === 'workbench' ? getWorkbenchResume() : acc.attachment;
        const issues = [];
        if (!state.egoOnline) issues.push('Ego 浏览器未连接');
        if (!acc.loggedIn) issues.push(`尚未登录 ${platform}`);
        if (acc.loggedIn && acc.intentStatus !== 'ok') issues.push(`${platform} 缺少投递必需的求职意向，请前往平台补齐`);
        if (!resume) issues.push(kind === 'workbench' ? '未上传工作台附件简历' : `${platform} 无可用平台附件`);
        return { kind, resume, issues, ok: issues.length === 0 };
      }

      /* 3. 辅助回复的前提（只看已确认个人事实与登录态，不强制和同步用同份简历） */
      function resolveReplyPrereq(platform) {
        const acc = state.accounts[platform];
        if (!state.egoOnline) return 'Ego 有界面浏览器未连接，暂停发送';
        if (!acc.loggedIn) return `请先登录 ${platform} 后再发送`;
        return '';
      }

      function getReadyPlatformsCount() {
        return PLATFORMS.filter(p => state.accounts[p].loggedIn && (getWorkbenchResume() || state.accounts[p].attachment)).length;
      }

      function getActiveRunningTask() {
        return state.tasks.find(t => !t.paused && t.targets.some(r => r.status === 'queued' || r.status === 'running')) || null;
      }

      function getPendingActionItems() {
        const items = [];
        // 1. 沟通中需要本人决定
        state.messages.filter(m => m.kind === 'decide').forEach(m => {
          items.push({
            id: 'msg-' + m.id,
            priority: 1,
            icon: 'chat',
            tone: 'warn',
            tag: '需要本人决定',
            source: `${m.platform} · ${m.company} · ${m.role}`,
            title: '招聘方询问薪资与到岗时间，AI 已暂停回复',
            desc: m.hint,
            cta: '去对话处理',
            action: `goto-msg:${m.id}`
          });
        });

        // 2. 前台任务阻塞 / 同步冲突待处理
        state.tasks.forEach(task => {
          task.targets.filter(t => t.status === 'waiting_user' || t.status === 'unknown').forEach(target => {
            items.push({
              id: `task-${task.id}-${target.platform}`,
              priority: 2,
              icon: 'alert',
              tone: 'warn',
              tag: target.status === 'waiting_user' ? '同步差异待确认' : '结果未知需核对',
              source: `前台任务 · ${task.title} · ${target.platform}`,
              title: `${target.platform} 执行暂停，等待本人处理后继续`,
              desc: target.reason,
              cta: '处理并回到原任务',
              action: 'goto-tab:tasks'
            });
          });
        });

        // 3. 岗位投递结果未知需核对
        state.jobs.filter(j => j.stage === '结果待核对').forEach(j => {
          items.push({
            id: 'job-check-' + j.id,
            priority: 2,
            icon: 'alert',
            tone: 'warn',
            tag: '投递结果待核对',
            source: `${j.platform} · ${j.company} · ${j.role}`,
            title: '附件发送结果未确认，请先核对页面现状',
            desc: j.reason,
            cta: '去核对岗位',
            action: `goto-job:${j.id}`
          });
        });

        // 4. 平台缺少必需求职意向
        PLATFORMS.forEach(p => {
          const acc = state.accounts[p];
          if (acc.loggedIn && acc.intentStatus === 'missing') {
            items.push({
              id: 'intent-' + p,
              priority: 3,
              icon: 'external',
              tone: 'warn',
              tag: '平台意向缺项',
              source: `${p} · ${acc.accountLabel}`,
              title: `${p} 缺少投递必需求职意向，已阻断该平台投递`,
              desc: '工作台不伪造平台必填条件，请前往平台补齐后重新读取。',
              cta: '去岗位页查看并补齐',
              action: 'goto-tab:jobs'
            });
          }
        });

        // 5. 待确认投递
        const pendingJobs = state.jobs.filter(j => j.stage === '待确认投递');
        if (pendingJobs.length) {
          items.push({
            id: 'jobs-pending',
            priority: 4,
            icon: 'jobs',
            tone: 'brand',
            tag: `${pendingJobs.length} 个待确认`,
            source: pendingJobs.map(j => `${j.company}（${j.platform}）`).join('、'),
            title: '评估候选岗位并选择本次投递附件',
            desc: '逐个查看匹配理由、平台意向与附件来源后再确认投递。',
            cta: '评估岗位',
            action: 'goto-tab:jobs'
          });
        }

        // 6. 面试反馈待补写
        const pendingInterview = state.interviews.find(i => !i.savedRaw.trim());
        if (pendingInterview) {
          items.push({
            id: 'iv-' + pendingInterview.id,
            priority: 5,
            icon: 'interview',
            tone: 'brand',
            tag: '面试手记待填写',
            source: `${pendingInterview.company} · ${pendingInterview.round} · ${pendingInterview.date}`,
            title: '趁记忆清晰，先记录你的原始面试回忆',
            desc: '原始记录单独保留，需要时再让 AI 做结构化整理与追问。',
            cta: '写面试手记',
            action: `goto-iv:${pendingInterview.id}`
          });
        }

        // 7. 建议跟进
        state.messages.filter(m => m.kind === 'followup').forEach(m => {
          items.push({
            id: 'fu-' + m.id,
            priority: 6,
            icon: 'chat',
            tone: 'ok',
            tag: '建议跟进',
            source: `${m.platform} · ${m.company} · ${m.role}`,
            title: '三天前已发简历，可礼貌询问评估进展',
            desc: m.hint,
            cta: '去准备跟进',
            action: `goto-msg:${m.id}`
          });
        });

        return items.sort((a, b) => a.priority - b.priority);
      }

      /* ========================================================================
         前台串行任务模拟推进（仅在 Ego 在线且未暂停时推进：ADR 0008）
         ======================================================================== */
      function scheduleTaskEngine() {
        if (tickTimer) {
          clearTimeout(tickTimer);
          tickTimer = null;
        }
        const task = getActiveRunningTask();
        if (!task || !state.egoOnline) return;

        tickTimer = setTimeout(() => {
          const target = task.targets.find(r => r.status === 'queued' || r.status === 'running');
          if (!target) { render(); return; }
          if (!state.accounts[target.platform].loggedIn) {
            target.status = 'failed';
            target.reason = `${target.platform} 登录已失效，停止派发新动作。重新登录后可恢复核对。`;
            showToast(`${target.platform} 登录失效，前台任务已停止该平台动作。`, 'warn');
            render();
            return;
          }
          if (target.status === 'queued') {
            target.status = 'running';
            target.step = 0;
          } else if (target.step < 3) {
            target.step += 1;
          } else {
            target.status = 'complete';
            target.reason = task.kind === 'sync'
              ? `已核对保存结果（${nowClock()}），来源未涉及的平台字段保持原样。`
              : `已完成本次前台范围操作并核对页面回执（${nowClock()}）。`;
            if (task.kind === 'sync') {
              state.accounts[target.platform].lastSyncAt = '今天 ' + nowClock();
            }
          }
          render();
        }, 950);
      }

      function showToast(text, tone = 'info') {
        state.toast = { text, tone };
      }

      /* ========================================================================
         各页面视图渲染
         ======================================================================== */
      function renderLiveBar() {
        return `<div class="jw-live-bar" role="region" aria-label="前台执行与平台状态"><div class="jw-status-group">
          <button type="button" class="jw-pill-btn" data-action="goto-tab:settings" title="查看 Ego 检测结果与重新检测"><span class="dot ${browserState.result?.status==='ready'?'ok':'warn'}"></span><span>Ego：<strong>${esc(browserLabel())}</strong></span></button>
          ${PLATFORMS.map(platform=>`<button type="button" class="jw-pill-btn" data-action="goto-tab:settings"><span>${esc(platform)}：尚未接入</span></button>`).join('')}
        </div><div class="row-wrap">${tasksState.running?`<strong class="sub" role="status">受控前台操作进行中 · 离开前台会停止新派发</strong><button type="button" class="btn btn-sm" data-action="task-op:pause:${tasksState.running}">暂停派发</button><button type="button" class="btn btn-sm" data-action="goto-tab:tasks">查看任务</button>`:'<span class="muted">面试复盘与保存功能可独立使用；招聘平台动作尚未开放。检测与重连不会自动执行。</span>'}</div></div>`;
      }

      /* -------------------- Tab 1: 今日推进 -------------------- */
      function renderToday() {
        if (!state.setupCompleted) {
          const step1Done = PLATFORMS.some(p => state.accounts[p].loggedIn);
          const step2Done = !!getWorkbenchResume() || PLATFORMS.some(p => state.accounts[p].loggedIn && state.accounts[p].attachment);
          const readyCount = getReadyPlatformsCount();
          return `
            <div class="banner info">
              <span>当前处于<strong>首次进入引导态</strong>。你可以按步骤体验，或一键载入已配置演示态直接评审日常工作流。</span>
              <button type="button" class="btn btn-sm btn-primary" data-action="load-ready-demo">一键载入已配置演示态</button>
            </div>
            <div class="grid-main-aside">
              <section class="surface">
                <div class="surface-head">
                  <div>
                    <h2>先完成一个平台的登录与简历准备</h2>
                    <p class="sub">按平台分别判断前提，只配置你当前要用的平台即可开始；完成设置不会自动发起同步或投递。</p>
                  </div>
                </div>
                <div>
                  <div class="list-row">
                    <div class="list-icon ${step1Done ? 'ok' : ''}">${step1Done ? icon('check') : '1'}</div>
                    <div class="grow">
                      <div class="row-wrap"><strong>在 Ego 中登录招聘平台</strong><span class="badge ${step1Done ? 'ok' : ''}">${step1Done ? '已登录' : '待完成'}</span></div>
                      <p class="sub" style="margin-top:4px">通过平台官方页扫码或验证码登录，并读取该账号已有的求职意向和平台附件。</p>
                    </div>
                    <button type="button" class="btn" data-action="goto-tab:settings">去登录平台</button>
                  </div>
                  <div class="list-row">
                    <div class="list-icon ${step2Done ? 'ok' : ''}">${step2Done ? icon('check') : '2'}</div>
                    <div class="grow">
                      <div class="row-wrap"><strong>准备附件简历与已确认资料</strong><span class="badge ${step2Done ? 'ok' : ''}">${step2Done ? '已准备' : '待完成'}</span></div>
                      <p class="sub" style="margin-top:4px">可上传本地简历到工作台跨平台投递，也可直接使用目标平台已有附件（不强求正文先解析）。</p>
                    </div>
                    <button type="button" class="btn" data-action="goto-tab:settings">准备资料</button>
                  </div>
                  <div class="list-row">
                    <div class="list-icon">3</div>
                    <div class="grow">
                      <div class="row-wrap"><strong>确认在线简历同步来源与工作台规则</strong><span class="badge">可选确认</span></div>
                      <p class="sub" style="margin-top:4px">在线同步默认优先使用工作台简历；附件投递、在线同步和辅助回复各自独立检查前提。</p>
                    </div>
                    <button type="button" class="btn" data-action="goto-tab:settings">检查来源</button>
                  </div>
                </div>
                <div class="surface-pad" style="border-top:1px solid var(--dsw-alias-border-l1)">
                  <div class="between row-wrap">
                    <span class="sub">当前已就绪平台：<strong class="num">${readyCount}</strong> / ${PLATFORMS.length}</span>
                    <button type="button" class="btn btn-primary" data-action="complete-setup" ${readyCount === 0 ? 'disabled' : ''}>完成基础设置，进入今日推进</button>
                  </div>
                </div>
              </section>

              <aside class="stack">
                <section class="surface surface-pad stack-sm">
                  <div class="between">
                    <h3>现在也可以先记录面试</h3>
                    <span class="badge ok">无需登录平台</span>
                  </div>
                  <p class="sub">面试反馈与复盘独立运行。面试刚结束时可以直接记下原始回忆，稍后再做 AI 结构化整理。</p>
                  <div><button type="button" class="btn" data-action="goto-tab:interviews">填写面试手记 ${icon('arrow', 14)}</button></div>
                </section>
              </aside>
            </div>
          `;
        }

        const pendingItems = getPendingActionItems();
        const latestTask = state.tasks[0];
        const nextInterview = state.interviews[0];
        const partialWarnings = PLATFORMS.filter(p => !state.accounts[p].loggedIn || state.accounts[p].intentStatus === 'missing');

        return `
          ${partialWarnings.length ? `
            <div class="banner warn">
              <span><strong>局部前提提醒：</strong>${partialWarnings.map(p => !state.accounts[p].loggedIn ? `${p} 未登录` : `${p} 缺少投递必需求职意向`).join('；')}。已就绪平台的沟通、同步和投递不受影响。</span>
              <button type="button" class="btn btn-sm" data-action="goto-tab:settings">检查平台设置</button>
            </div>
          ` : ''}

          <div class="grid-main-aside">
            <section class="surface">
              <div class="surface-head">
                <div>
                  <h2>今日推进</h2>
                  <p class="sub">汇总需要你做决定、核对结果、补齐前提或继续跟进的事项，每项都关联原始流程。</p>
                </div>
                <span class="badge brand num">${pendingItems.length} 项待处理</span>
              </div>
              ${pendingItems.length ? `
                <div>
                  ${pendingItems.map(item => `
                    <article class="list-row">
                      <div class="list-icon ${item.tone}">${icon(item.icon)}</div>
                      <div class="grow">
                        <div class="row-wrap" style="gap:8px">
                          <strong>${esc(item.title)}</strong>
                          <span class="badge ${item.tone}">${esc(item.tag)}</span>
                        </div>
                        <div class="muted" style="margin-top:3px">${esc(item.source)}</div>
                        <p class="sub prose" style="margin-top:6px">${esc(item.desc)}</p>
                      </div>
                      <button type="button" class="btn btn-sm" data-action="${item.action}">${esc(item.cta)} ${icon('arrow', 13)}</button>
                    </article>
                  `).join('')}
                </div>
              ` : `
                <div class="surface-pad" style="text-align:center; padding:42px 20px">
                  <h3>当前没有待你决定的阻塞事项</h3>
                  <p class="sub" style="margin:6px 0 16px">你可以前往「计划与任务」发起一次新的在线执行，或在「岗位与投递」继续评估机会。</p>
                  <button type="button" class="btn btn-primary" data-action="goto-tab:tasks">发起在线求职任务</button>
                </div>
              `}
            </section>

            <aside class="stack">
              <section class="surface surface-pad stack-sm">
                <div class="between">
                  <h3>最近前台执行</h3>
                  <button type="button" class="btn-link" data-action="goto-tab:tasks">全部任务</button>
                </div>
                ${latestTask ? `
                  <div style="padding:10px 12px; border-radius:8px; background:var(--dsw-alias-bg-base); border:1px solid var(--dsw-alias-border-l1)">
                    <div class="between">
                      <strong>${esc(latestTask.title)}</strong>
                      <span class="muted num">${esc(latestTask.createdAt)}</span>
                    </div>
                    <div class="stack-sm" style="margin-top:8px">
                      ${latestTask.targets.map(t => `
                        <div class="between" style="font-size:12.5px">
                          <span>${esc(t.platform)}</span>
                          <span class="badge ${t.status === 'complete' ? 'ok' : t.status === 'running' ? 'brand' : 'warn'}">${taskStatusText(t.status)}</span>
                        </div>
                      `).join('')}
                    </div>
                  </div>
                ` : `<p class="sub">尚未查看计划与任务。需要时从已保存的求职计划直接启动。</p>`}
                <div class="row-wrap">
                  <button type="button" class="btn btn-sm btn-primary" data-action="run-plan:101">${icon('play', 13)} 运行示例计划（模拟）</button>
                  <button type="button" class="btn btn-sm" data-action="goto-tab:tasks">管理计划</button>
                </div>
              </section>

              <section class="surface surface-pad stack-sm">
                <div class="between">
                  <h3>面试手记</h3>
                  <span class="badge">${esc(nextInterview.date)}</span>
                </div>
                <div>
                  <strong>${esc(nextInterview.company)} · ${esc(nextInterview.round)}</strong>
                  <p class="sub" style="margin-top:4px">${nextInterview.savedRaw ? '已保存原始手记，可继续补充或查看 AI 复盘。' : '面试已结束，等待写下你的原始回忆。'}</p>
                </div>
                <div>
                  <button type="button" class="btn btn-sm" data-action="goto-iv:${nextInterview.id}">${nextInterview.savedRaw ? '查看手记与复盘' : '写下今天的面试'}</button>
                </div>
              </section>

              <section class="surface surface-pad stack-sm">
                <h3>已确认个人事实（回复依据）</h3>
                <div class="stack-sm">
                  ${state.facts.map(f => `
                    <div class="between" style="font-size:12.5px; gap:8px">
                      <span class="sub">${esc(f.label)}</span>
                      <span class="badge ${f.confirmed ? 'ok' : 'warn'}">${f.confirmed ? '已确认' : '未设 · 转交本人'}</span>
                    </div>
                  `).join('')}
                </div>
                <div><button type="button" class="btn-link" data-action="goto-tab:settings">在设置中维护个人事实 ${icon('arrow', 13)}</button></div>
              </section>
            </aside>
          </div>
        `;
      }

      /* -------------------- Tab 2: 岗位与投递 -------------------- */
      function renderJobs() {
        const filtered = state.jobs.filter(j => {
          if (state.jobFilterPlatform !== '全部平台' && j.platform !== state.jobFilterPlatform) return false;
          const q = (state.jobSearch || '').trim().toLowerCase();
          if (q && ![j.company, j.role, j.city, j.skills.join(' ')].join(' ').toLowerCase().includes(q)) return false;
          if (state.tempFilter.remoteOnly && !j.city.includes('远程')) return false;
          if (state.tempFilter.keyword.trim() && ![j.company, j.role, j.skills.join(' ')].join(' ').toLowerCase().includes(state.tempFilter.keyword.trim().toLowerCase())) return false;
          return true;
        });

        const activeJob = filtered.find(j => j.id === state.activeJobId) || filtered[0] || null;
        if (activeJob && state.activeJobId !== activeJob.id) state.activeJobId = activeJob.id;

        const batchTargets = state.jobs.filter(j => state.selectedJobIds.includes(j.id) && j.stage === '待确认投递');
        const batchBlocked = batchTargets.filter(j => !resolveApplyPrereq(j.platform, j.attachMode).ok);

        return `
          <div class="section-title">
            <div>
              <h2>岗位与投递</h2>
              <p class="sub">优先读取各平台账号已有求职意向；附件投递可选工作台附件或平台已有附件，不要求先解析正文。</p>
            </div>
            <div class="row-wrap">
              <button type="button" class="btn btn-sm" data-action="refresh-intents">${icon('refresh', 13)} 重新读取平台意向（模拟）</button>
            </div>
          </div>

          <!-- 平台已有求职意向底座（ADR 0002） -->
          <div class="intent-strip">
            ${PLATFORMS.map(p => {
              const acc = state.accounts[p];
              const isMissing = acc.loggedIn && acc.intentStatus === 'missing';
              const isOk = acc.loggedIn && acc.intentStatus === 'ok';
              return `
                <div class="intent-item ${isMissing ? 'blocked' : ''}">
                  <div class="grow">
                    <div class="row-wrap" style="gap:8px">
                      <strong>${esc(p)} · 平台求职意向</strong>
                      <span class="badge ${isOk ? 'ok' : isMissing ? 'warn' : ''}">${!acc.loggedIn ? '未登录 · 状态未知' : isOk ? '已读取 · ' + acc.intent.readAt : '缺少投递必需意向'}</span>
                    </div>
                    <div class="sub" style="margin-top:4px">
                      ${!acc.loggedIn
                        ? '登录后从该平台账号读取，不在此处手填替代。'
                        : isOk
                          ? `${esc(acc.intent.role)} · ${esc(acc.intent.city)} · ${esc(acc.intent.salary)}`
                          : '目标平台尚未完善必填意向，已阻断该平台投递。请前往平台补齐后重新读取。'}
                    </div>
                  </div>
                  ${!acc.loggedIn
                    ? `<button type="button" class="btn btn-sm" data-action="goto-tab:settings">去登录</button>`
                    : isMissing
                      ? `<button type="button" class="btn btn-sm btn-primary" data-action="fix-platform-intent:${p}">${icon('external', 13)} 查看模拟补齐结果</button>`
                      : `<button type="button" class="btn btn-sm btn-ghost" data-action="break-platform-intent:${p}" title="演示缺少平台意向时的拦截状态">模拟缺失</button>`
                  }
                </div>
              `;
            }).join('')}
          </div>

          <!-- 工具栏与本次临时筛选 -->
          <div class="row-wrap" style="margin-bottom:14px">
            <select class="select" aria-label="按平台筛选岗位" data-change="job-platform">
              ${['全部平台', ...PLATFORMS].map(p => `<option value="${esc(p)}" ${state.jobFilterPlatform === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}
            </select>
            <input class="input" style="flex:1; max-width:320px" placeholder="搜索岗位、公司、城市或技术栈" value="${esc(state.jobSearch)}" data-input="job-search" />
            <button type="button" class="btn" data-action="toggle-temp-filter">本次临时筛选 ${state.tempFilter.remoteOnly || state.tempFilter.keyword ? '· 已生效' : ''}</button>
            <div class="grow"></div>
            <span class="sub num">已勾选 ${batchTargets.length} 个待投递</span>
            <button type="button" class="btn btn-primary" data-action="batch-apply" ${batchTargets.length === 0 || batchBlocked.length > 0 ? 'disabled' : ''}>确认并模拟批量投递</button>
          </div>

          ${state.tempFilterOpen ? `
            <div class="surface surface-pad" style="margin-bottom:14px">
              <div class="between" style="margin-bottom:10px">
                <strong>本次临时筛选</strong>
                <span class="muted">仅缩小当前候选展示，不会改写平台求职意向或覆盖已保存计划。</span>
              </div>
              <div class="row-wrap">
                <input class="input" placeholder="本次额外包含关键词（例如 Agent）" value="${esc(state.tempFilter.keyword)}" data-input="temp-keyword" style="width:260px" />
                <label class="check-label"><input type="checkbox" ${state.tempFilter.remoteOnly ? 'checked' : ''} data-change="temp-remote" /> 仅看支持远程</label>
                <button type="button" class="btn btn-sm btn-ghost" data-action="clear-temp-filter">清空临时筛选</button>
              </div>
            </div>
          ` : ''}

          ${batchBlocked.length ? `
            <div class="banner warn">
              <span><strong>批量投递受阻：</strong>${[...new Set(batchBlocked.flatMap(j => resolveApplyPrereq(j.platform, j.attachMode).issues))].join('；')}。</span>
              <button type="button" class="btn btn-sm" data-action="goto-tab:settings">检查前置设置</button>
            </div>
          ` : ''}

          <!-- 左侧岗位表 + 右侧详情面板 -->
          <div class="jobs-split">
            <section class="surface">
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th style="width:36px">选</th>
                      <th>岗位 / 公司</th>
                      <th>薪资</th>
                      <th>平台 / 地区</th>
                      <th>状态</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${filtered.length ? filtered.map(j => {
                      const isSel = activeJob && activeJob.id === j.id;
                      const badgeCls = j.stage === '待确认投递' ? 'brand'
                        : j.stage === '结果待核对' ? 'warn'
                        : j.stage === '已模拟投递' ? 'ok'
                        : j.stage.startsWith('已结束') ? '' : 'ok';
                      return `
                        <tr class="${isSel ? 'selected' : ''}" data-action="select-job:${j.id}">
                          <td>
                            <input type="checkbox" aria-label="勾选 ${esc(j.company)}" ${state.selectedJobIds.includes(j.id) ? 'checked' : ''} ${j.stage !== '待确认投递' ? 'disabled' : ''} data-stop-click="1" data-change="toggle-job-check:${j.id}" />
                          </td>
                          <td>
                            <strong>${esc(j.role)}</strong>
                            <div class="sub">${esc(j.company)}</div>
                          </td>
                          <td class="num" style="white-space:nowrap">${esc(j.pay)}</td>
                          <td>
                            <div>${esc(j.platform)}</div>
                            <div class="muted">${esc(j.city)}</div>
                          </td>
                          <td><span class="badge ${badgeCls}">${esc(j.stage)}</span></td>
                        </tr>
                      `;
                    }).join('') : `
                      <tr><td colspan="5" style="text-align:center; padding:36px" class="sub">当前筛选条件下没有匹配岗位。</td></tr>
                    `}
                  </tbody>
                </table>
              </div>
            </section>

            <aside class="surface surface-pad">
              ${activeJob ? renderJobDetail(activeJob) : `<div class="sub" style="padding:24px 0; text-align:center">选择左侧任意岗位查看匹配理由、回执与附件选择。</div>`}
            </aside>
          </div>
        `;
      }

      function renderJobDetail(job) {
        const prereq = resolveApplyPrereq(job.platform, job.attachMode);
        const wb = getWorkbenchResume();
        const platAtt = state.accounts[job.platform].attachment;
        const linkedMsg = state.messages.find(m => m.jobId === job.id);
        const isEnded = job.stage.startsWith('已结束');

        return `
          <div class="stack">
            <div class="between" style="align-items:flex-start">
              <div>
                <h3 style="font-size:16px">${esc(job.role)}</h3>
                <div class="sub" style="margin-top:2px">${esc(job.company)} · ${esc(job.city)} · <span class="num">${esc(job.pay)}</span></div>
              </div>
              <span class="badge brand">${esc(job.platform)}</span>
            </div>

            <div class="row-wrap" style="gap:6px">
              ${job.skills.map(s => `<span class="badge">${esc(s)}</span>`).join('')}
            </div>

            <div>
              <div class="muted" style="margin-bottom:4px">评估与推进说明</div>
              <p class="sub" style="color:var(--dsw-alias-label-primary)">${esc(job.reason)}</p>
            </div>

            <!-- 分别记录沟通、在线简历提交与附件发出（ADR 0004） -->
            <div>
              <div class="muted" style="margin-bottom:6px">分项核对回执（点击不等于成功，已沟通不等于已发附件）</div>
              <div class="receipt-grid">
                <div class="receipt-cell"><span class="muted">沟通状态</span><strong>${esc(job.receipt.contacted)}</strong></div>
                <div class="receipt-cell"><span class="muted">在线简历</span><strong>${esc(job.receipt.onlineSubmitted)}</strong></div>
                <div class="receipt-cell"><span class="muted">附件发出</span><strong>${esc(job.receipt.attachmentSent)}</strong></div>
              </div>
            </div>

            ${job.stage === '结果待核对' ? `
              <div class="decision-box stack-sm">
                <strong>投递结果未知 · 请先核对页面</strong>
                <p class="sub">上次动作发出后未取得回执。系统不会盲目重复投递；请先在 Ego 浏览器观察实际页面状态。</p>
                <div class="row-wrap">
                  <button type="button" class="btn btn-sm btn-primary" data-action="verify-job-sent:${job.id}">核对结果：页面已发出附件</button>
                  <button type="button" class="btn btn-sm" data-action="verify-job-unsent:${job.id}">核对结果：未发出，退回待投递</button>
                </div>
              </div>
            ` : ''}

            ${!isEnded && job.stage === '待确认投递' ? `
              <div class="stack-sm" style="padding:12px; border-radius:9px; background:var(--dsw-alias-bg-base); border:1px solid var(--dsw-alias-border-l1)">
                <strong style="font-size:13px">本次投递附件来源（与在线同步开关独立）</strong>
                <label class="check-label">
                  <input type="radio" name="job-attach-${job.id}" value="workbench" ${job.attachMode === 'workbench' ? 'checked' : ''} data-change="set-job-attach:${job.id}:workbench" />
                  <span>工作台上传附件：${wb ? esc(wb.name) + (wb.readable ? '' : '（未解析正文·可直接投递）') : '尚未上传'}</span>
                </label>
                <label class="check-label">
                  <input type="radio" name="job-attach-${job.id}" value="platform" ${job.attachMode === 'platform' ? 'checked' : ''} data-change="set-job-attach:${job.id}:platform" />
                  <span>${esc(job.platform)} 已有附件：${platAtt ? esc(platAtt.name) + (platAtt.readable ? '' : '（未解析正文·可直接投递）') : '未检测到'}</span>
                </label>
                ${!prereq.ok ? `<div style="color:var(--jw-warn-ink); font-size:12.5px">阻断原因：${esc(prereq.issues.join('；'))}</div>` : ''}
                <div class="row-wrap" style="margin-top:4px">
                  <button type="button" class="btn btn-primary btn-sm" data-action="apply-single:${job.id}" ${!prereq.ok ? 'disabled' : ''}>确认投递此岗位（模拟）</button>
                </div>
              </div>
            ` : ''}

            <div class="row-wrap" style="border-top:1px solid var(--dsw-alias-border-l1); padding-top:12px">
              ${linkedMsg ? `<button type="button" class="btn btn-sm" data-action="goto-msg:${linkedMsg.id}">${icon('chat', 13)} 查看关联沟通</button>` : ''}
              ${!isEnded
                ? `<button type="button" class="btn btn-sm btn-danger-ghost" data-action="end-job:${job.id}">不再考虑（结束跟进）</button>`
                : `<button type="button" class="btn btn-sm" data-action="reopen-job:${job.id}">撤销本地结束标记</button><span class="muted">撤销不代表平台拒绝已撤销</span>`
              }
            </div>
          </div>
        `;
      }

      /* -------------------- Tab 3: 沟通收件箱 -------------------- */
      function renderInbox() {
        const list = state.messages.filter(m => state.inboxFilter === 'all' || m.kind === state.inboxFilter);
        const cur = list.find(m => m.id === state.activeMsgId) || list[0] || null;
        if (cur && state.activeMsgId !== cur.id) state.activeMsgId = cur.id;
        const sendErr = cur ? resolveReplyPrereq(cur.platform) : '';
        const linkedJob = cur ? state.jobs.find(j => j.id === cur.jobId) : null;

        return `
          <div class="section-title">
            <div>
              <h2>沟通收件箱</h2>
              <p class="sub">依据已确认的个人事实准备常规草稿；薪资、到岗时间与面试承诺交由你本人决定。</p>
            </div>
            <div class="row-wrap">
              ${[['all', '全部对话'], ['decide', '需本人决定'], ['ai', 'AI 可起草'], ['followup', '建议跟进']].map(([k, label]) => `
                <button type="button" class="btn btn-sm ${state.inboxFilter === k ? 'btn-soft' : ''}" data-action="inbox-filter:${k}">${label}</button>
              `).join('')}
            </div>
          </div>

          <div class="inbox-layout">
            <!-- 左：对话列表 -->
            <section class="surface">
              ${list.length ? list.map(m => `
                <button type="button" class="chat-list-btn ${cur && cur.id === m.id ? 'active' : ''}" data-action="select-msg:${m.id}">
                  <div class="between" style="gap:6px">
                    <strong style="font-size:13.5px">${esc(m.company)}</strong>
                    <span class="badge ${m.kind === 'decide' ? 'warn' : m.kind === 'done' ? 'ok' : 'brand'}">${esc(m.status)}</span>
                  </div>
                  <div class="sub" style="margin-top:2px">${esc(m.role)}</div>
                  <div class="muted" style="margin-top:3px">${esc(m.platform)} · ${esc(m.person)}</div>
                </button>
              `).join('') : `<div class="surface-pad sub" style="text-align:center">此分类下暂无对话。</div>`}
            </section>

            <!-- 中：对话与决策 -->
            <section class="surface surface-pad">
              ${cur ? `
                <div class="between row-wrap">
                  <div>
                    <h3 style="font-size:16px">${esc(cur.company)} · ${esc(cur.role)}</h3>
                    <div class="sub">${esc(cur.person)} · ${esc(cur.platform)}</div>
                  </div>
                  <span class="badge ${cur.kind === 'decide' ? 'warn' : cur.kind === 'done' ? 'ok' : 'brand'}">${esc(cur.status)}</span>
                </div>

                <div class="chat-thread">
                  ${cur.thread.map(msg => `
                    <div class="bubble ${msg.mine ? 'mine' : ''}">
                      <div class="muted" style="margin-bottom:4px">${msg.mine ? '我（模拟发送）' : esc(cur.person)} · <span class="num">${esc(msg.time)}</span></div>
                      <div>${esc(msg.text)}</div>
                    </div>
                  `).join('')}
                </div>

                ${cur.kind === 'decide' ? `
                  <div class="decision-box stack-sm" style="margin-bottom:14px">
                    <strong>需要你作出新决定（AI 不会替你承诺薪资或到岗时间）</strong>
                    <div class="field-grid">
                      <label class="field">本次答复的期望薪资
                        <input class="input" value="${esc(state.decisionSalaryInput)}" data-input="decision-salary" placeholder="例如 32–36K" />
                      </label>
                      <label class="field">最快到岗时间
                        <input class="input" value="${esc(state.decisionOnboardInput)}" data-input="decision-onboard" placeholder="例如 两周内可到岗" />
                      </label>
                    </div>
                    <label class="check-label">
                      <input type="checkbox" ${state.decisionSaveAsFact ? 'checked' : ''} data-change="decision-save-fact" />
                      <span>同时沉淀为「已确认个人事实」（不覆盖各平台求职意向，仅作后续沟通参考）</span>
                    </label>
                    <div class="row-wrap">
                      <button type="button" class="btn btn-sm btn-primary" data-action="apply-decision:${cur.id}">填入回复草稿</button>
                    </div>
                  </div>
                ` : `
                  <div class="banner info" style="margin-bottom:14px">
                    <span>${esc(cur.hint)}</span>
                    ${cur.aiSampleDraft ? `<button type="button" class="btn btn-sm" data-action="fill-ai-draft:${cur.id}">${icon('spark', 13)} 按已确认事实生成草稿</button>` : ''}
                  </div>
                `}

                ${sendErr ? `<div class="banner warn" style="margin-bottom:12px"><span>${esc(sendErr)}</span><button type="button" class="btn btn-sm" data-action="goto-tab:settings">处理前提</button></div>` : ''}

                <label class="field">回复草稿（发送前可自由编辑）
                  <textarea class="textarea" data-input="msg-draft:${cur.id}" placeholder="输入回复内容，或点击上方辅助填入草稿...">${esc(cur.draft)}</textarea>
                </label>
                <div class="between row-wrap" style="margin-top:12px">
                  <span class="muted">准备草稿与实际发送分开；发送后仅更新本页演示状态。</span>
                  <button type="button" class="btn btn-primary" data-action="send-msg:${cur.id}" ${sendErr || !cur.draft.trim() ? 'disabled' : ''}>模拟发送回复</button>
                </div>
              ` : `<div class="sub">请选择一段对话查看详情。</div>`}
            </section>

            <!-- 右：上下文与本次引用的已确认事实 -->
            <aside class="surface surface-pad inbox-context stack">
              ${cur ? `
                <div>
                  <h3 style="font-size:14px; margin-bottom:6px">关联岗位与资料</h3>
                  <div class="sub">${esc(cur.company)} · ${esc(cur.role)}</div>
                  ${linkedJob ? `
                    <div class="muted num" style="margin-top:4px">${esc(linkedJob.pay)} · ${esc(linkedJob.city)}</div>
                    <div style="margin-top:8px"><button type="button" class="btn-link" data-action="goto-job:${linkedJob.id}">打开岗位详情 ${icon('arrow', 13)}</button></div>
                  ` : ''}
                </div>
                <hr class="divider" style="margin:2px 0" />
                <div>
                  <h3 style="font-size:14px; margin-bottom:8px">本次可引用个人事实</h3>
                  <div class="stack-sm">
                    ${state.facts.map(f => `
                      <div style="padding:8px 10px; border-radius:8px; background:var(--dsw-alias-bg-base); border:1px solid var(--dsw-alias-border-l1)">
                        <div class="between">
                          <strong style="font-size:12.5px">${esc(f.label)}</strong>
                          <span class="badge ${f.confirmed ? 'ok' : 'warn'}">${f.confirmed ? '已确认' : '缺失'}</span>
                        </div>
                        <div class="sub" style="margin-top:3px; font-size:12px">${f.confirmed ? esc(f.value) : '未设置，AI 不可代答'}</div>
                      </div>
                    `).join('')}
                  </div>
                </div>
              ` : ''}
            </aside>
          </div>
        `;
      }

      /* -------------------- Tab 4: 面试与复盘 -------------------- */
      function renderInterviews() {
        const iv=feedback.drafts.get(feedback.selected);
        const latest=iv.latestSaved??iv.saved;
        const outdated=!!latest && latest.revision!==(iv.saved?.revision??0);
        const cues=['被问到的问题与我的回答：','答得顺的地方与卡住的地方：','了解到的团队/业务新信息：','下一轮安排与反馈时间约定：'];
        const review=reviewsState.records.find(item=>item.feedbackId===iv.id&&item.status==='success');
        const latestReview=reviewsState.records.find(item=>item.feedbackId===iv.id);
        return `
          <div class="section-title">
            <div><h2>面试与复盘</h2><p class="sub">自主手记保留原文；AI 整理、追问与可采纳行动在右栏独立呈现。</p></div>
            <div class="session-picker" role="group" aria-label="切换面试场次">
              ${[...feedback.drafts.values()].map(item=>`<button type="button" class="btn btn-sm ${item.id===iv.id?'btn-soft':''}" aria-pressed="${item.id===iv.id}" data-action="select-iv:${item.id}">${esc(item.company||'未命名面试')} · ${esc(item.round||'待补轮次')}${dirtyNote(item)?' · 未保存':''}</button>`).join('')}
              <button type="button" class="btn btn-sm" data-action="new-iv">${icon('plus',13)} 新建记录</button>
              <button type="button" class="btn btn-sm btn-ghost" data-action="reload-feedback" ${feedback.loading||feedback.saving?'disabled':''}>${icon('refresh',13)} ${feedback.loading?'正在载入…':'重新载入'}</button>
            </div>
          </div>
          <div class="interview-grid">
            <section class="surface surface-pad stack" aria-label="我的原始面试手记">
              <div class="between row-wrap"><h3>我的原始面试手记</h3><span class="badge ${feedback.saving||dirtyNote(iv)||!iv.saved?'warn':'ok'}">${feedback.saving?'正在保存…':dirtyNote(iv)?'有未保存修改':iv.saved?'已保存原文':'待填写'}</span></div>
              <div class="interview-meta">
                ${[['company','公司'],['role','岗位'],['round','轮次']].map(([key,label])=>`<label class="field">${label}<input class="input" aria-label="面试${label}" maxlength="160" value="${esc(iv[key])}" placeholder="可稍后补充" data-input="iv-meta:${key}" /></label>`).join('')}
              </div>
              <div><div class="muted" style="margin-bottom:6px">点击插入回忆线索（不必填满）</div><div class="row-wrap" style="gap:6px">${cues.map((cue,i)=>`<button type="button" class="cue-chip" data-action="insert-cue:${iv.id}:${i}">+ ${esc(cue.slice(0,-1))}</button>`).join('')}</div></div>
              <label class="field">原始记录 · AI 不会改写此处<textarea class="textarea" aria-label="我的原始面试手记" maxlength="200000" style="min-height:280px" data-input="iv-raw:${iv.id}" placeholder="写下被问到的问题、自己的回答、哪里卡住了，以及对团队的真实感受……">${esc(iv.raw)}</textarea></label>
              <div class="save-scope">${feedback.scope?'保存至当前 DSH 配置「'+esc(feedback.scope.name)+'」，本配置内各工作空间共享，其他配置隔离。点击「保存原始手记」即按此范围保存；未保存的编辑只在当前页面。':'正在确认 DSH 保存范围；可先写手记，载入后保存。'}</div>
              ${feedback.error?`<div class="field-error" role="alert">${esc(feedback.error)}</div>`:''}
              ${outdated?'<div class="field-error" role="alert">发现另一页面保存的新版本。草稿仍保留，请先核对，或恢复已保存版本。</div>':''}
              ${feedback.message?`<div class="sub" role="status">${esc(feedback.message)}</div>`:''}
              <div class="between row-wrap"><div class="row-wrap"><button type="button" class="btn btn-primary" data-action="save-iv:${iv.id}" ${!feedback.loaded||feedback.saving||!iv.raw.trim()||!dirtyNote(iv)||outdated?'disabled':''}>${feedback.saving?'正在保存…':'保存原始手记'}</button>${latest?`<button type="button" class="btn btn-sm btn-ghost" data-action="revert-iv:${iv.id}" ${feedback.saving||(!dirtyNote(iv)&&!outdated)?'disabled':''}>恢复已保存版本</button>`:''}</div>${iv.saved?`<span class="muted num">最近保存 ${esc(new Date(iv.saved.updatedAt).toLocaleString())}</span>`:''}</div>
            </section>
            <section class="surface surface-pad stack interview-review" aria-label="AI 辅助复盘区">
              <div class="between row-wrap"><h3>AI 面试复盘</h3><span class="badge">${reviewsState.running?'正在生成':'按需生成'}</span></div>
              <p class="sub">基于已保存手记，使用发起时的 DSH 默认模型。原文引用、个人感受与 AI 分析分开保存；不会改写左侧内容，也不会对外发送。</p>
              <p class="save-scope">复盘及本次原文依据保存在当前 DSH 配置内，各工作空间共享，其他配置隔离；点击生成即按此范围保存。</p>
              <div class="row-wrap"><button type="button" class="btn btn-primary" data-action="gen-iv-review:${iv.id}" ${!iv.saved||dirtyNote(iv)||reviewsState.running?'disabled':''}>${icon('spark',14)} ${reviewsState.running?'正在生成复盘…':review?'重新生成复盘':'生成面试复盘'}</button>${reviewsState.running?`<button type="button" class="btn" data-action="cancel-review">停止生成</button>`:''}<button type="button" class="btn btn-ghost" data-action="reload-reviews">重新载入复盘</button></div>
              ${!iv.saved?'<p class="sub">先保存左侧原始手记，再选择生成；保存本身不会调用模型。</p>':''}
              <p class="field-error" data-review-stale role="status">${dirtyNote(iv)?'当前有未保存编辑；已有复盘仍基于生成时的原文。':review&&review.basis.revision!==iv.saved?.revision?'手记版本已变化，以下保留上次生成依据；不会自动重新生成。':''}</p>
              ${reviewsState.error||latestReview?.error?`<p class="field-error" role="alert">${esc(reviewsState.error||latestReview.error)}</p>`:''}
              ${reviewsState.loading?'<p class="sub" role="status">正在载入已保存复盘…</p>':''}
              ${review?`
                <p class="muted">依据原文 v${review.basis.revision} · ${esc(review.model.provider)} / ${esc(review.model.model)} · ${esc(new Date(review.createdAt).toLocaleString())}</p>
                <details><summary class="sub">查看本次生成依据原文</summary><p class="sub" style="white-space:pre-wrap;margin-top:8px">${esc(review.basis.raw)}</p></details>
                ${[['原文事实引用','facts'],['个人感受原文','feelings'],['AI 分析与建议','analysis'],['针对性追问','questions']].map(([label,key])=>`<div class="review-section"><strong>${label}</strong>${review.content[key].length?`<ul class="sub">${review.content[key].map(item=>`<li>${esc(item)}</li>`).join('')}</ul>`:'<p class="sub">原文信息不足，保持未知。</p>'}</div>`).join('')}
                <div class="review-section stack-sm"><strong>可采纳的准备行动</strong><p class="muted">逐项采纳仅保存为准备清单，不创建执行任务、不修改平台意向、不对外跟进。</p>${review.content.actions.map((action,index)=>`<div class="between row-wrap" style="gap:10px;padding:9px 0"><span class="sub">${esc(action)}</span><button type="button" class="btn btn-sm" aria-pressed="${review.adoptedActions.includes(index)}" data-action="adopt-review:${review.id}:${index}">${review.adoptedActions.includes(index)?'已采纳':'采纳'}</button></div>`).join('')}</div>
              `:'<div class="sub" style="padding:24px 0">尚无已生成复盘。由你主动发起，成功结果才会显示在这里。</div>'}
            </section>
          </div>`;
      }

      /* -------------------- Tab 5: 计划与前台任务 -------------------- */
      function taskStatusText(status) {
        return {
          queued: '排队中',
          running: '前台执行中',
          waiting_user: '等待本人处理',
          unknown: '结果未知 · 需核对',
          blocked: '前提阻塞',
          failed: '已中断',
          complete: '已模拟完成'
        }[status] || status;
      }

      function actionScopeText(scope) {
        return {
          collect: '只整理候选，不对外发送',
          confirm: '整理并准备草稿，确认后操作',
          scoped: '在本次允许范围内执行常规操作'
        }[scope] || scope;
      }

      function renderTasks() {
        const busy = !!getActiveRunningTask();
        return `
          <div class="section-title">
            <div>
              <h2>计划与前台任务</h2>
              <p class="sub">求职计划是可复用的配置模板（无定时开关）；每次由你在线点击发起，在 Ego 前台串行运行。</p>
            </div>
            <button type="button" class="btn btn-primary" data-action="toggle-plan-form">${icon('plus', 14)} 新建求职计划</button>
          </div>

          ${plansState.error?`<div class="banner warn" role="alert"><span>${esc(plansState.error)}</span><button type="button" class="btn btn-sm" data-action="reload-plans">重新载入核对</button></div>`:''}
          ${plansState.message?`<div class="banner info" role="status">${esc(plansState.message)}</div>`:''}
          ${state.planFormOpen?`
            <form class="surface surface-pad stack" style="margin-bottom:20px" id="plan-form">
              <div class="between row-wrap"><h3>${plansState.editing?'编辑':'新建'}可复用求职计划</h3><span class="muted">前提不完整也可先保存，平台意向不在此手填。</span></div>
              <label class="field">计划名称<input class="input" aria-label="计划名称" maxlength="160" value="${esc(state.planDraft.name)}" data-input="plan-name" /></label>
              <div class="field"><span>目标平台 · 真实账号与意向尚待接入</span><div class="row-wrap">${PLATFORMS.map(p=>`<label class="check-label"><input type="checkbox" ${state.planDraft.platforms.includes(p)?'checked':''} data-change="plan-plat:${p}" />${esc(p)}</label>`).join('')}</div></div>
              <label class="check-label"><input type="checkbox" data-change="plan-overrides" ${state.planDraft.useOverrides?'checked':''}/>仅此计划覆盖全局规则</label>
              ${state.planDraft.useOverrides?`<div class="field-grid">
                <label class="field">本计划动作范围<select class="select" aria-label="本计划动作范围" data-change="plan-scope">${['collect','confirm','scoped'].map(value=>`<option value="${value}" ${state.planDraft.actionScope===value?'selected':''}>${actionScopeText(value)}</option>`).join('')}</select></label>
                <label class="field">本计划单次处理上限<input class="input" aria-label="本计划单次处理上限" type="number" min="1" max="100" value="${state.planDraft.maxCount}" data-input="plan-max" /></label>
                <label class="field">本计划同岗跟进上限<input class="input" aria-label="本计划同岗跟进上限" type="number" min="0" max="10" value="${state.planDraft.maxFollowUps}" data-input="plan-followups" /></label>
                <label class="field">本计划排除条件<input class="input" aria-label="本计划排除条件" value="${esc(state.planDraft.exclusions)}" data-input="plan-exclusions" placeholder="逗号分隔" /></label>
                <label class="field field-wide">本计划回复规则<textarea class="textarea" aria-label="本计划回复规则" data-input="plan-reply">${esc(state.planDraft.replyRules)}</textarea></label>
              </div>`: '<p class="sub">跟随已保存的全局规则，后续全局修改不覆盖其他计划的专属规则。</p>'}
              <div class="sub">资料版本引用：${state.planDraft.materialReferences?.length?'已选择固定版本':'尚未选择，可先保存草稿；不会用演示附件填补。'}</div>
              <div class="field"><span>固定资料版本（新导入版本不会替换已有引用）</span><div class="stack-sm">${resumesState.records.filter(x=>x.origin==='workbench-upload').map(record=>`<label class="check-label"><input type="checkbox" data-change="plan-material:${record.id}:${record.version}" ${state.planDraft.materialReferences?.some(ref=>ref.id===record.id&&String(ref.version)===String(record.version))?'checked':''} />${esc(record.name)} · v${record.version}</label>`).join('')||'<span class="muted">可稍后在附件库导入真实文件，再编辑计划关联。</span>'}</div></div>
              <p class="save-scope">保存到当前 DSH 配置内，各工作空间共享；其他配置隔离。保存不会发起在线任务。</p>
              <div class="row-wrap"><button type="submit" class="btn btn-primary" ${!plansState.loaded||plansState.saving?'disabled':''}>${plansState.saving?'正在保存…':'保存可复用计划'}</button><button type="button" class="btn" data-action="toggle-plan-form">取消</button></div>
            </form>`:''}

          <div class="grid-main-aside">
            <section class="surface">
              <div class="surface-head"><div><h3>前台执行任务</h3><p class="sub">真实 Ego 页面操作与 DSH 回执存储；当前仅开放受控页面，不连接招聘平台。</p></div><button type="button" class="btn btn-sm" data-action="reload-tasks">刷新记录</button></div>
              <div class="surface-pad stack">
                <label class="field">受控验证情形<select class="select" aria-label="受控验证情形" data-change="controlled-mode">${[['normal','正常保存与核对'],['local-blocker','一个目标等待本人处理'],['prerequisite-blocked','一个目标前提阻塞'],['lost-ack','写入后确认响应丢失'],['failure','一个目标明确保存失败']].map(([value,label])=>`<option value="${value}" ${tasksState.mode===value?'selected':''}>${label}</option>`).join('')}</select></label>
                <label class="field">固定规则依据<select class="select" aria-label="受控任务规则依据" data-change="controlled-plan"><option value="">当前全局规则</option>${plansState.records.map(plan=>`<option value="${plan.id}" ${tasksState.planId===plan.id?'selected':''}>${esc(plan.name)}（含本计划覆盖）</option>`).join('')}</select></label>
                <p class="save-scope">记录保存在当前 DSH 配置内，各工作空间共享。新建只固定依据，必须另点「在线发起 / 继续」才驱动可见 Ego 页面。关闭工作台或离开受控前台页面会停止新派发。</p>
                <button type="button" class="btn" data-action="create-controlled-task">新建受控任务</button>
                ${tasksState.error?`<p class="field-error" role="alert">${esc(tasksState.error)}</p>`:''}
              </div>
              ${tasksState.loading?'<p class="surface-pad sub">正在读取已保存任务…</p>':''}
              ${!tasksState.records.length?'<div class="surface-pad sub">尚无真实前台任务。新建一份受控任务验证执行与恢复；保存计划不启动任务。</div>':tasksState.records.map(task=>`<article class="surface-pad stack" style="border-top:1px solid var(--dsw-alias-border-l1)">
                <div class="between row-wrap"><strong>受控任务 · ${esc(task.id.slice(0,8))}</strong><span class="badge ${task.status==='success'?'ok':task.status==='running'?'brand':'warn'}">${controlledStatus(tasksState.running===task.id?'running':task.status)}</span></div>
                <p class="sub">${esc(task.reason)}</p><p class="muted">创建于 ${esc(new Date(task.createdAt).toLocaleString())} · 固定单次上限 ${task.basis.rules.maxBatch} · 来源 ${esc(task.basis.source.id)} v${esc(task.basis.source.version)}${task.previousId?' · 关联旧尝试 '+esc(task.previousId.slice(0,8)):''}</p>
                ${task.targets.map((target,index)=>`<div class="stack-sm" style="padding:10px 0"><div class="between row-wrap"><strong>${esc(target.id)}</strong><span class="sub">${controlledStatus(target.status)}</span></div><div class="muted">${esc(target.account)} · ${target.evidence.length} 条实际观察／派发记录</div>${['waiting-for-user','prerequisite-blocked','failure'].includes(target.status)?`<button type="button" class="btn btn-sm" data-action="task-op:resolve:${task.id}:${index}" ${tasksState.running?'disabled':''}>处理此受控阻塞（不执行）</button>`:''}<details><summary class="muted">查看逐动作证据</summary>${target.evidence.map(item=>`<p class="muted">${esc(item.phase)} · ${esc(new Date(item.at).toLocaleString())}${item.observation?' · '+esc(item.observation.target)+' · 回执 '+(item.observation.applied?'已保存':'未观察到保存'):''}</p>`).join('')||'<p class="muted">尚未派发动作。</p>'}</details></div>`).join('')}
                <div class="row-wrap"><button type="button" class="btn btn-primary btn-sm" data-action="task-op:run:${task.id}" ${tasksState.running||['success','cancelled'].includes(task.status)||task.targets.some(target=>target.status==='unknown')?'disabled':''}>在线发起 / 继续</button><button type="button" class="btn btn-sm" data-action="task-op:pause:${task.id}" ${tasksState.running!==task.id?'disabled':''}>暂停</button><button type="button" class="btn btn-sm" data-action="task-op:cancel:${task.id}" ${['success','cancelled'].includes(task.status)?'disabled':''}>取消剩余动作</button>${task.targets.some(target=>target.status==='unknown')?`<button type="button" class="btn btn-sm" data-action="task-op:reconcile:${task.id}" ${tasksState.running?'disabled':''}>只核对未知结果</button>`:''}<button type="button" class="btn btn-ghost btn-sm" data-action="new-controlled-attempt:${task.id}" ${tasksState.running?'disabled':''}>按当前新依据建立关联尝试</button></div>
              </article>`).join('')}
            </section>

            <!-- 右：可复用求职计划模板 -->
            <aside class="surface">
              <div class="surface-head">
                <div>
                  <h3>可复用求职计划</h3>
                  <p class="sub">点击发起才运行一次，不设开关与后台定时器。</p>
                </div>
              </div>
              <div>
                ${plansState.loading?'<div class="surface-pad sub" role="status">正在载入已保存计划…</div>':plansState.records.length?plansState.records.map(plan=>{
                  const rules=rulesFor(plan);
                  return `<article class="list-row" style="flex-direction:column;gap:10px"><div class="between row-wrap" style="width:100%"><strong>${esc(plan.name)}</strong><span class="badge warn">前提待完善</span></div><div class="sub">目标平台：${plan.platformReferences.map(x=>esc(x.platform)).join(' / ')||'待选择'}</div><div class="sub">${actionScopeText(rules.actionScope)} · 单次 ${rules.maxBatch} · 同岗跟进 ${rules.maxFollowUps} 次</div><div class="muted">${plan.overrides?'含本计划专属规则':'跟随全局规则'} · 账号、意向及资料须在运行前核对</div><div class="row-wrap"><button type="button" class="btn btn-sm" data-action="edit-plan:${plan.id}">编辑计划</button><button type="button" class="btn btn-sm btn-primary" disabled title="招聘平台执行尚未接入">在线发起本次执行</button></div></article>`;
                }).join(''):'<div class="surface-pad sub">尚无已保存计划。可以先保存一份前提待完善的草稿。</div>'}

              </div>
            </aside>
          </div>
        `;
      }

      /* -------------------- Tab 6: 平台、简历与规则 -------------------- */
      function renderSettings() {
        const wb = getWorkbenchResume();
        const busy = !!getActiveRunningTask();
        const syncReadyList = state.syncSelectedPlatforms.filter(p => !resolveOnlineSyncSource(p).issue);

        return `
          <div class="section-title">
            <div>
              <h2>平台、简历与规则</h2>
              <p class="sub">清晰区分浏览器状态与账号登录、按用途拆分简历来源，并独立维护工作台执行规则。</p>
            </div>
          </div>

          <div class="sub-nav">
            <a class="btn btn-sm" href="#sec-accounts">1. Ego 与平台账号</a>
            <a class="btn btn-sm" href="#sec-resumes">2. 附件库与个人事实</a>
            <a class="btn btn-sm" href="#sec-sync">3. 在线简历同步与字段预览</a>
            <a class="btn btn-sm" href="#sec-rules">4. 工作台执行规则</a>
          </div>

          <div class="stack-lg">
            <!-- 区块 1：Ego 与平台账号 -->
            <section class="surface" id="sec-accounts">
              <div class="surface-head">
                <div>
                  <h3>1. Ego 与平台账号</h3>
                  <p class="sub">浏览器就绪不等于平台已登录；各平台账号、求职意向与附件分别管理。</p>
                </div>
              </div>
              <div class="surface-pad stack">
                <div class="between row-wrap"><strong>Ego 运行环境：${esc(browserLabel())}</strong><button type="button" class="btn btn-sm" data-action="probe-browser" ${browserState.loading?'disabled':''}>${browserState.loading?'正在检测…':'重新检测浏览器'}</button></div>
                <p class="sub">${browserState.result?.version?'已检测本机 Ego '+esc(browserState.result.version.cli)+'。':'工作台自动检测本机已安装的 Ego。'}不会自动安装或启动浏览器；版本存在不等于当前窗口与平台账号可交互。</p>
                ${browserState.error||browserState.result?.error?`<p role="status" class="sub">${esc(browserState.error||(browserState.result.error.code==='EGO_PROBE_HEALTH_UNVERIFIED'?'已确认本机安装；连接尚未验证，发起本次前台任务时会检查实际窗口，不会凭版本直接执行。':browserState.result.error.message))}</p>`:''}
                <div class="row-wrap"><a class="btn btn-sm" href="https://lite.ego.app/" target="_blank" rel="noopener noreferrer">Ego 官方安装入口 ${icon('external',12)}</a><a class="btn btn-sm" href="https://github.com/citrolabs/ego-lite/blob/main/skills/ego-browser/references/install.md" target="_blank" rel="noopener noreferrer">官方启动与首次引导</a></div>
                <p class="sub">未安装时从官方入口安装；已安装但未就绪时，在本机打开 Ego 并完成官方首次引导，保持窗口开启，再点击「重新检测浏览器」。无需在工作台填写路径或执行终端命令。</p>
                <p class="muted">检测、登录与重连不调用模型，不会启动或恢复执行任务。每次前台执行会另外核对实际连接与可见页面。</p>
              </div>
              <div>${PLATFORMS.map(platform=>`<div class="list-row"><div class="list-icon">${icon('browser')}</div><div class="grow"><strong>${esc(platform)}</strong><div class="sub">账号、求职意向与平台附件读取尚未接入。不会将 Ego 版本、其他平台登录或演示资料当作此账号的前提。</div></div><span class="badge">待接入</span></div>`).join('')}</div>
            </section>

            <!-- 区块 2：附件库与已确认个人事实 -->
            <section class="surface" id="sec-resumes">
              <div class="surface-head">
                <div>
                  <h3>2. 附件简历库与已确认个人事实</h3>
                  <p class="sub">附件投递不要求正文已解析；在线同步需要正文可读取；辅助回复仅使用下方已确认事实。</p>
                </div>
                <div class="row-wrap">
                  <button type="button" class="btn btn-sm btn-primary" data-action="real-import" ${resumesState.importing||!resumesState.loaded?'disabled':''}>${icon('file',13)} ${resumesState.importing?'正在导入…':'导入本地 PDF / Word'}</button>
                  <button type="button" class="btn btn-sm" data-action="reload-resumes">重新载入附件</button>
                  <input type="file" id="real-resume-input" accept=".pdf,.doc,.docx" hidden />
                </div>
              </div>
              <div class="surface-pad stack">
                <p class="save-scope">导入的原文件保存至当前 DSH 配置内，各工作空间共享；其他配置隔离。最多 10 MiB，仅保存在 DSH，不向招聘平台发送。</p>
                ${resumesState.error?`<div role="alert" class="field-error">${esc(resumesState.error)}</div>`:''}
                ${resumesState.message?`<div role="status" class="sub">${esc(resumesState.message)}</div>`:''}
                ${resumesState.appendTo?`<div class="banner info">正在为「${esc(resumesState.appendTo.name)}」导入下一版本；旧 v${resumesState.appendTo.version} 引用继续保留。</div>`:''}
                <div class="stack-sm">
                  ${resumesState.loading?'<div class="sub">正在载入附件元数据…</div>':resumesState.records.filter(x=>x.origin==='workbench-upload').map(record=>`<div class="between row-wrap" style="padding:12px 0;border-bottom:1px solid var(--dsw-alias-border-l1)"><div class="grow"><strong>${esc(record.name)} · v${record.version}</strong><div class="muted">工作台原件 · ${record.bytes} 字节 · ${esc(new Date(record.createdAt).toLocaleString())}</div><div class="row-wrap" style="margin-top:5px"><span class="badge ok">原文件已保存</span><span class="badge warn">正文未解析 · 在线同步待补前提</span></div><div class="muted" style="margin-top:5px;overflow-wrap:anywhere">SHA-256 ${esc(record.contentDigest.replace('sha256:',''))}</div></div><button type="button" class="btn btn-sm" data-action="append-resume:${record.id}:${record.version}" ${resumesState.importing?'disabled':''}>导入新版本</button></div>`).join('')||'<p class="sub">尚未导入工作台原件。平台附件可直接作为对应账号来源；真实账号读取尚待平台接入工单。</p>'}
                </div>
                <div class="sub">工作台附件、平台账号附件、在线简历与个人事实分别管理；附件存在不等于正文可读或事实已确认。平台附件不强制下载或重新上传，使用前须核对原账号与版本。</div>

                <hr class="divider" style="margin:2px 0" />

                <div>
                  <div class="between" style="margin-bottom:8px">
                    <strong style="font-size:13.5px">已确认个人事实（辅助回复依据，不自动修改平台意向）</strong>
                    <span class="muted">缺失项遇到招聘方询问时会自动转交你决定</span>
                  </div>
                  <div class="field-grid">
                    ${state.facts.map(f => `
                      <label class="field">
                        <span>${esc(f.label)} <span class="muted">（${f.confirmed ? '已确认' : '未确认'}）</span></span>
                        <input class="input" value="${esc(f.value)}" placeholder="留空则由 AI 转交你本人决定" data-input="fact-val:${f.id}" />
                      </label>
                    `).join('')}
                  </div>
                </div>
              </div>
            </section>

            <!-- 区块 3：在线简历同步与字段差异预览 -->
            <section class="surface" id="sec-sync">
              <div class="surface-head">
                <div>
                  <h3>3. 在线简历同步（含字段映射预览）</h3>
                  <p class="sub">按选定来源填写平台在线表单，保留来源未涉及的字段；此开关不影响「岗位与投递」的附件选择。</p>
                </div>
                <div class="row">
                  <span style="font-size:13px">优先使用工作台简历</span>
                  <button type="button" class="switch" role="switch" aria-label="在线同步优先使用工作台上传的简历" aria-checked="${state.preferWorkbenchForOnlineSync}" data-action="toggle-prefer-wb"><span></span></button>
                </div>
              </div>

              <div>
                ${PLATFORMS.map(p => {
                  const acc = state.accounts[p];
                  const resolved = resolveOnlineSyncSource(p);
                  const conflictBoth = !!wb && acc.loggedIn && !!acc.attachment;
                  const diffOpen = !!state.syncDiffOpen[p];
                  return `
                    <div class="list-row" style="flex-direction:column; gap:10px">
                      <div class="between row-wrap" style="width:100%">
                        <label class="check-label">
                          <input type="checkbox" ${state.syncSelectedPlatforms.includes(p) ? 'checked' : ''} data-change="toggle-sync-plat:${p}" />
                          <strong>${esc(p)}</strong>
                          <span class="badge ${resolved.issue ? 'warn' : 'ok'}">${resolved.issue ? '需补齐前提' : '可发起同步'}</span>
                        </label>
                        <div class="row-wrap">
                          <button type="button" class="btn btn-sm btn-ghost" data-action="toggle-sync-diff:${p}">${diffOpen ? '收起字段预览' : '预览字段映射与保留规则'}</button>
                          <button type="button" class="btn btn-sm" data-action="start-sync-single:${p}" ${resolved.issue || busy ? 'disabled' : ''}>单独同步此平台（模拟）</button>
                        </div>
                      </div>

                      <div class="field-grid" style="width:100%">
                        <label class="field">${esc(p)} 的在线同步来源
                          <select class="select" data-change="set-sync-source:${p}">
                            <option value="default" ${acc.onlineSyncChoice === 'default' ? 'selected' : ''}>跟随默认（当前：${state.preferWorkbenchForOnlineSync ? '工作台上传' : '平台已有附件'}）</option>
                            <option value="workbench" ${acc.onlineSyncChoice === 'workbench' ? 'selected' : ''}>固定使用：工作台上传简历</option>
                            <option value="platform" ${acc.onlineSyncChoice === 'platform' ? 'selected' : ''}>固定使用：${esc(p)} 已有附件</option>
                          </select>
                        </label>
                        <div class="field">
                          <span>本次实际采用来源</span>
                          <div style="padding:7px 10px; border-radius:7px; background:var(--dsw-alias-bg-base); border:1px solid var(--dsw-alias-border-l1); color:var(--dsw-alias-label-primary)">
                            <strong>${esc(resolved.label)}</strong> · ${resolved.resume ? esc(resolved.resume.name) : '未选择可用简历'}
                          </div>
                        </div>
                      </div>

                      ${conflictBoth ? `<div class="muted">两份来源同时存在（平台另有：${esc(acc.attachment.name)}）。本次严格按上方所选来源填写，不自动混合或静默回退。</div>` : ''}
                      ${resolved.issue ? `<div style="font-size:12.5px; color:var(--jw-warn-ink)">阻塞原因：${esc(resolved.issue)}</div>` : ''}

                      ${diffOpen ? `
                        <div style="width:100%">
                          <table class="diff-table">
                            <thead>
                              <tr><th>平台在线字段 / 条目</th><th>策略</th><th>说明</th></tr>
                            </thead>
                            <tbody>
                              <tr><td>个人优势与核心技能</td><td><span class="badge brand">按来源更新</span></td><td class="sub">按本次选定来源的已解析要点同步，保存后重新读取核对。</td></tr>
                              <tr><td>工作与项目经历条目</td><td><span class="badge warn">匹配核对</span></td><td class="sub">先与平台已有条目配对更新（不重复新增）；若存在差异则转为待处理项交由你决定。</td></tr>
                              <tr><td>平台独有字段（如到岗状态 / 隐藏公司）</td><td><span class="badge ok">原样保留</span></td><td class="sub">来源未涉及的内容不清空、不删除。</td></tr>
                              <tr><td>平台已有附件简历文件</td><td><span class="badge ok">不替换</span></td><td class="sub">在线同步仅更新在线表单，不替换平台附件，也不向招聘方投递。</td></tr>
                            </tbody>
                          </table>
                        </div>
                      ` : ''}
                    </div>
                  `;
                }).join('')}
              </div>

              <div class="surface-pad between row-wrap" style="border-top:1px solid var(--dsw-alias-border-l1)">
                <span class="sub">已勾选 ${state.syncSelectedPlatforms.length} 个平台，其中 <strong class="num">${syncReadyList.length}</strong> 个满足同步条件；发起后在前台串行执行。</span>
                <button type="button" class="btn btn-primary" data-action="start-sync-batch" ${syncReadyList.length === 0 || busy ? 'disabled' : ''}>${icon('play', 13)} 发起所选平台同步（模拟）</button>
              </div>
            </section>

            <section class="surface surface-pad stack" id="sec-rules">
              <div class="between row-wrap"><div><h3>工作台执行规则</h3><p class="sub">独立于平台意向；保存后用于后续计划，不发起执行。</p></div><span class="badge">真实 DSH 保存</span></div>
              ${plansState.error?`<div role="alert" class="field-error">${esc(plansState.error)}</div>`:''}
              ${plansState.message?`<div role="status" class="sub">${esc(plansState.message)}</div>`:''}
              ${plansState.rulesDraft?`<div class="field-grid">
                <label class="field">默认对外动作范围<select class="select" aria-label="默认对外动作范围" data-change="saved-rule:actionScope">${['collect','confirm','scoped'].map(value=>`<option value="${value}" ${plansState.rulesDraft.actionScope===value?'selected':''}>${actionScopeText(value)}</option>`).join('')}</select></label>
                <label class="field">单次处理上限<input class="input" aria-label="单次处理上限" type="number" min="1" max="100" value="${plansState.rulesDraft.maxBatch}" data-input="saved-rule:maxBatch" /></label>
                <label class="field">同一岗位主动跟进上限<input class="input" aria-label="同一岗位主动跟进上限" type="number" min="0" max="10" value="${plansState.rulesDraft.maxFollowUps}" data-input="saved-rule:maxFollowUps" /></label>
                <label class="field">排除条件（逗号分隔）<input class="input" aria-label="排除条件" value="${esc(plansState.rulesDraft.exclusions.join(', '))}" data-input="saved-rule:exclusions" /></label>
                <label class="field field-wide">回复规则（每行一条）<textarea class="textarea" aria-label="回复规则" data-input="saved-rule:replyRules">${esc(plansState.rulesDraft.replyRules.join('\n'))}</textarea></label>
              </div>`:'<p class="sub">正在载入规则…</p>'}
              <p class="sub">涉及薪资、到岗日期和面试时间的新承诺始终转交本人决定。</p>
              <p class="save-scope">保存至当前 DSH 配置内，各工作空间共享；其他配置隔离。</p>
              <div class="row-wrap"><button type="button" class="btn btn-primary" data-action="save-rules" ${!plansState.loaded||plansState.saving?'disabled':''}>保存工作台规则</button><button type="button" class="btn" data-action="reload-plans">重新载入核对</button></div>
            </section>
          </div>
        `;
      }

      /* ========================================================================
         主渲染函数
         ======================================================================== */
      function render() {
        const app = root;
        state.interviews=[...feedback.drafts.values()].map(item=>({...item,date:item.saved?new Date(item.saved.updatedAt).toLocaleDateString():'未保存',savedRaw:item.saved?.raw||''}));
        state.activeInterviewId=feedback.selected;
        const focused=root.getRootNode().activeElement;
        const focusKey=focused?.getAttribute('data-input');
        const focusAction=focused?.getAttribute('data-action');
        const selection=focusKey&&typeof focused.selectionStart==='number'?[focused.selectionStart,focused.selectionEnd]:null;
        const scroll=root.querySelector('#main-scroll')?.scrollTop||0;
        const pendingCount = state.setupCompleted ? getPendingActionItems().length : null;
        const tabs = [
          { id: 'today', label: '今日推进', icon: 'today', count: pendingCount },
          { id: 'jobs', label: '岗位与投递', icon: 'jobs', count: state.jobs.filter(j => !j.stage.startsWith('已结束')).length },
          { id: 'inbox', label: '沟通收件箱', icon: 'inbox', count: state.messages.length },
          { id: 'interviews', label: '面试与复盘', icon: 'interview', count: state.interviews.length },
          { id: 'tasks', label: '计划与任务', icon: 'tasks', count: tasksState.records.length + plansState.records.length },
          { id: 'settings', label: '平台与规则', icon: 'settings', count: null }
        ];

        const viewHtml = {
          today: renderToday,
          jobs: renderJobs,
          inbox: renderInbox,
          interviews: renderInterviews,
          tasks: renderTasks,
          settings: renderSettings
        }[state.tab]();


        app.innerHTML = `
          <header class="jw-header">
            <div class="jw-header-top">
              <div class="jw-brand">
                <div class="jw-brand-mark">${icon('bag', 19)}</div>
                <div>
                  <div class="row" style="gap:8px">
                    <h1>求职工作台</h1>
                  </div>
                </div>
              </div>

              <div class="jw-header-actions">
                <button type="button" class="btn btn-sm btn-ghost" data-action="switch-demo-mode">
                  ${state.setupCompleted ? '切换：首次引导态' : '切换：已就绪日常态'}
                </button>
                <button type="button" class="btn btn-sm btn-primary" data-action="${state.setupCompleted ? 'goto-tab:tasks' : 'goto-tab:settings'}">
                  ${state.setupCompleted ? icon('play', 13) + ' 查看计划与任务' : '继续基础设置'}
                </button>
              </div>
            </div>

            ${renderLiveBar()}

            <nav class="jw-tabs" role="tablist" aria-label="工作台分区">
              ${tabs.map(t => `
                <button type="button" id="jw-tab-${t.id}" class="jw-tab" role="tab" aria-controls="jw-panel" tabindex="${state.tab===t.id?0:-1}" aria-selected="${state.tab === t.id}" data-action="goto-tab:${t.id}">
                  ${icon(t.icon, 15)}
                  <span>${t.label}</span>
                  ${t.count != null ? `<span class="jw-tab-count">${t.count}</span>` : ''}
                </button>
              `).join('')}
            </nav>
          </header>

          <main class="jw-scroll" id="main-scroll"><div id="jw-panel" role="tabpanel" aria-labelledby="jw-tab-${state.tab}" class="jw-container">
            ${state.toast ? `
                <div class="banner ${state.toast.tone}" role="status">
                  <span>${esc(state.toast.text)}</span>
                  <button type="button" class="btn btn-sm btn-ghost" data-action="close-toast" aria-label="关闭提示">${icon('close', 14)}</button>
                </div>
              ` : ''}
              ${viewHtml}
            </div>
          </main>

          <footer class="jw-footer-bar">
            <span>手记、复盘、计划与附件保存至 DSH · 招聘平台功能尚未接入</span>
            <span>平台功能待接入：平台意向优先 · 按用途拆来源 · 纯前台在线执行 · 原始手记与 AI 复盘分离</span>
          </footer>
        `;

        if(focusKey){const next=[...root.querySelectorAll('[data-input]')].find(el=>el.getAttribute('data-input')===focusKey);if(next){next.focus({preventScroll:true});if(selection)next.setSelectionRange(...selection);}}
        if(!focusKey&&focusAction){const next=[...root.querySelectorAll('[data-action]')].find(el=>el.getAttribute('data-action')===focusAction);next?.focus({preventScroll:true});}
        const sc=root.querySelector('#main-scroll');if(sc)sc.scrollTop=scroll;
        scheduleTaskEngine();
      }

      /* ========================================================================
         事件委托处理（所有交互闭环）
         ======================================================================== */
      function startSyncTask(platforms) {
        if (getActiveRunningTask()) {
          showToast('当前已有前台任务在运行，同一共享 Ego 浏览器会话需依次执行。', 'warn');
          return;
        }
        const targets = platforms.map(p => {
          const res = resolveOnlineSyncSource(p);
          return {
            platform: p,
            sourceLabel: res.resume ? `${res.label} · ${res.resume.name}` : '未确定来源',
            readable: !!(res.resume && res.resume.readable),
            status: res.issue ? 'blocked' : 'queued',
            step: 0,
            reason: res.issue || ''
          };
        });
        if (!targets.some(t => t.status === 'queued')) {
          showToast('所选平台均不满足在线同步前提，请先补齐登录与可读取的简历来源。', 'warn');
          return;
        }
        state.tasks.unshift({
          id: Date.now(),
          kind: 'sync',
          title: '在线简历同步',
          createdAt: '今天 ' + nowClock(),
          paused: false,
          snapshotRule: `${state.preferWorkbenchForOnlineSync ? '默认优先工作台简历' : '默认优先平台附件'} · 保留未涉及字段`,
          targets
        });
        state.tab = 'tasks';
        showToast('已发起前台在线简历同步任务（来源快照已固定，在 Ego 会话中按平台串行模拟）。', 'ok');
      }

      function runPlan(planId) {
        const plan = state.plans.find(p => p.id === planId);
        if (!plan) return;
        if (!state.egoOnline) {
          showToast('Ego 有界面浏览器未连接，无法发起前台任务。', 'warn');
          return;
        }
        if (getActiveRunningTask()) {
          showToast('当前已有前台任务在运行，请等待完成或先暂停。', 'warn');
          return;
        }
        const targets = plan.platforms.map(p => {
          const acc = state.accounts[p];
          let issue = '';
          if (!acc.loggedIn) issue = `尚未登录 ${p}`;
          else if (plan.actionScope !== 'collect' && acc.intentStatus === 'missing') issue = `${p} 缺少投递必需求职意向`;
          return {
            platform: p,
            sourceLabel: acc.intentStatus === 'ok'
              ? `平台意向：${acc.intent.role}（${acc.intent.city}） · 附件：${plan.attachSource === 'workbench' ? '工作台上传' : '平台已有'}`
              : '平台意向待补齐',
            readable: true,
            status: issue ? 'blocked' : 'queued',
            step: 0,
            reason: issue
          };
        });
        plan.lastRunAt = '今天 ' + nowClock();
        state.tasks.unshift({
          id: Date.now(),
          kind: 'plan',
          title: `计划执行 · ${plan.name}`,
          createdAt: '今天 ' + nowClock(),
          paused: false,
          snapshotRule: `${actionScopeText(plan.actionScope)} · 单次上限 ${plan.maxCount}`,
          targets
        });
        state.tab = 'tasks';
        showToast(`已发起前台执行「${plan.name}」。切到其他页面查看资料不会打断当前执行。`, 'ok');
      }

      root.addEventListener('click', (e) => {
        const anchor=e.target.closest('a[href^="#sec-"]');if(anchor){e.preventDefault();root.querySelector(anchor.getAttribute('href'))?.scrollIntoView({block:'start'});return;}
        if (e.target.closest('[data-stop-click]')) return;
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const raw = btn.getAttribute('data-action');
        const parts = raw.split(':');
        const cmd = parts[0];

        if (cmd === 'goto-tab') {
          state.tab = parts[1];
          state.toast = null;
          render();
          const sc = root.querySelector('#main-scroll');
          if (sc) sc.scrollTop = 0;
          return;
        }
        if (cmd === 'goto-msg') {
          state.activeMsgId = Number(parts[1]);
          state.inboxFilter = 'all';
          state.tab = 'inbox';
          state.toast = null;
          render();
          return;
        }
        if (cmd === 'goto-job') {
          state.activeJobId = Number(parts[1]);
          state.jobFilterPlatform = '全部平台';
          state.tab = 'jobs';
          state.toast = null;
          render();
          return;
        }
        if (cmd === 'goto-iv') {
          feedback.selected = parts[1];
          state.tab = 'interviews';
          state.toast = null;
          render();
          return;
        }
        if (cmd === 'close-toast') {
          state.toast = null;
          render();
          return;
        }
        if (cmd === 'switch-demo-mode') {
          const nextMode = state.setupCompleted ? 'onboarding' : 'ready';
          state = createInitialState(nextMode);
          showToast(nextMode === 'ready' ? '已载入已配置演示态，可直接体验完整日常闭环。' : '已重置为首次进入引导态。', 'info');
          render();
          return;
        }
        if (cmd === 'load-ready-demo') {
          state = createInitialState('ready');
          showToast('已载入已配置演示态（BOSS 已就绪，智联演示缺意向，含待确认同步冲突与薪资决策）。', 'info');
          render();
          return;
        }
        if (cmd === 'complete-setup') {
          if (getReadyPlatformsCount() > 0) {
            state.setupCompleted = true;
            state.tab = 'today';
            showToast('基础设置已完成。未自动发起同步、投递或任何对外联系。', 'ok');
            render();
          }
          return;
        }
        if (cmd === 'toggle-ego') {
          state.egoOnline = !state.egoOnline;
          if (!state.egoOnline) {
            state.tasks.forEach(t => {
              if (t.targets.some(r => r.status === 'running' || r.status === 'queued')) {
                t.paused = true;
                t.targets.forEach(r => {
                  if (r.status === 'running') {
                    r.status = 'unknown';
                    r.reason = 'Ego 有界面浏览器已断开，已停止派发新动作。重连后请核对页面再手动恢复。';
                  }
                });
              }
            });
            showToast('已模拟断开 Ego 浏览器：所有前台任务立即停止派发新动作，不在后台继续运行。', 'warn');
          } else {
            showToast('Ego 有界面浏览器已重连。暂停或中断的任务需由你手动确认恢复，不会自动重启。', 'ok');
          }
          render();
          return;
        }

        /* 岗位页操作 */
        if (cmd === 'select-job') {
          state.activeJobId = Number(parts[1]);
          render();
          return;
        }
        if (cmd === 'toggle-temp-filter') {
          state.tempFilterOpen = !state.tempFilterOpen;
          render();
          return;
        }
        if (cmd === 'clear-temp-filter') {
          state.tempFilter = { keyword: '', remoteOnly: false };
          render();
          return;
        }
        if (cmd === 'refresh-intents') {
          PLATFORMS.forEach(p => {
            if (state.accounts[p].loggedIn) state.accounts[p].intent.readAt = nowClock();
          });
          showToast('已模拟从已登录平台账号重新读取求职意向。', 'info');
          render();
          return;
        }
        if (cmd === 'fix-platform-intent') {
          const p = parts[1];
          state.accounts[p].intentStatus = 'ok';
          state.accounts[p].intent = { role: '前端架构 / AI 应用研发', city: '杭州', salary: '28–45K', readAt: nowClock() };
          showToast(`已模拟在 ${p} 官网补齐必填求职意向并重新读取，现可继续该平台投递。`, 'ok');
          render();
          return;
        }
        if (cmd === 'break-platform-intent') {
          const p = parts[1];
          state.accounts[p].intentStatus = 'missing';
          showToast(`已模拟 ${p} 缺少投递必需求职意向：该平台投递已被阻断。`, 'warn');
          render();
          return;
        }
        if (cmd === 'apply-single') {
          const job = state.jobs.find(j => j.id === Number(parts[1]));
          if (!job) return;
          const prereq = resolveApplyPrereq(job.platform, job.attachMode);
          if (!prereq.ok) return;
          job.stage = '已模拟投递';
          job.receipt = {
            contacted: '已发起沟通（' + nowClock() + '）',
            onlineSubmitted: '已核对提交',
            attachmentSent: `已模拟发出：${prereq.resume.name}`
          };
          state.selectedJobIds = state.selectedJobIds.filter(id => id !== job.id);
          showToast(`已完成「${job.company} · ${job.role}」模拟投递（使用${prereq.kind === 'workbench' ? '工作台' : '平台'}附件），未访问真实平台。`, 'ok');
          render();
          return;
        }
        if (cmd === 'batch-apply') {
          const targets = state.jobs.filter(j => state.selectedJobIds.includes(j.id) && j.stage === '待确认投递');
          targets.forEach(job => {
            const prereq = resolveApplyPrereq(job.platform, job.attachMode);
            if (!prereq.ok) return;
            job.stage = '已模拟投递';
            job.receipt = {
              contacted: '已发起沟通（' + nowClock() + '）',
              onlineSubmitted: '已核对提交',
              attachmentSent: `已模拟发出：${prereq.resume.name}`
            };
          });
          state.selectedJobIds = [];
          showToast(`已完成 ${targets.length} 个岗位的模拟批量投递，并分别记录了沟通与附件回执。`, 'ok');
          render();
          return;
        }
        if (cmd === 'verify-job-sent') {
          const job = state.jobs.find(j => j.id === Number(parts[1]));
          if (job) {
            job.stage = '已模拟投递';
            job.receipt.attachmentSent = '已核对：页面确认已发出';
            job.reason = '已通过页面核对确认附件实际发出，无需重复投递。';
            showToast('已记录页面核对结果：附件已实际发出。', 'ok');
            render();
          }
          return;
        }
        if (cmd === 'verify-job-unsent') {
          const job = state.jobs.find(j => j.id === Number(parts[1]));
          if (job) {
            job.stage = '待确认投递';
            job.receipt.attachmentSent = '已核对：未发出';
            job.reason = '已核对页面尚未发出附件，可在下方选择附件后重新投递。';
            showToast('已退回待确认投递，可重新选择附件投递。', 'info');
            render();
          }
          return;
        }
        if (cmd === 'end-job') {
          const job = state.jobs.find(j => j.id === Number(parts[1]));
          if (job) {
            job.stage = '已结束 · 不再考虑';
            job.endedReason = '用户手动标记不再考虑';
            state.selectedJobIds = state.selectedJobIds.filter(id => id !== job.id);
            showToast(`已结束「${job.company} · ${job.role}」的后续推进与跟进，保留历史记录。`, 'info');
            render();
          }
          return;
        }
        if (cmd === 'reopen-job') {
          const job = state.jobs.find(j => j.id === Number(parts[1]));
          if (job) {
            job.stage = '待确认投递';
            showToast('已撤销本地结束标记。再次操作前仍需核对招聘平台当前状态。', 'info');
            render();
          }
          return;
        }

        /* 沟通收件箱操作 */
        if (cmd === 'inbox-filter') {
          state.inboxFilter = parts[1];
          render();
          return;
        }
        if (cmd === 'select-msg') {
          state.activeMsgId = Number(parts[1]);
          render();
          return;
        }
        if (cmd === 'apply-decision') {
          const msg = state.messages.find(m => m.id === Number(parts[1]));
          if (!msg) return;
          const sal = state.decisionSalaryInput.trim();if(!sal||!state.decisionOnboardInput.trim()){showToast('请明确填写本次薪资与到岗答复，系统不替你作承诺。','warn');render();return;}
          const onb = state.decisionOnboardInput.trim() || '协商确认';
          msg.draft = `林女士您好，感谢联系！我对这个岗位很感兴趣。目前我的期望薪资在 ${sal} 左右，${onb}。方便的话可以约个时间进一步交流团队的具体业务方向。`;
          if (state.decisionSaveAsFact) {
            const fSal = state.facts.find(f => f.id === 'f-salary');
            const fOnb = state.facts.find(f => f.id === 'f-onboard');
            if (fSal && state.decisionSalaryInput.trim()) { fSal.value = sal; fSal.confirmed = true; fSal.scope = '用户对话中确认'; }
            if (fOnb && state.decisionOnboardInput.trim()) { fOnb.value = onb; fOnb.confirmed = true; fOnb.scope = '用户对话中确认'; }
            showToast('已填入回复草稿，并将薪资与到岗时间沉淀为「已确认个人事实」（未改动平台意向）。', 'ok');
          } else {
            showToast('已仅针对本次回复填入草稿，未保存到全局个人事实。', 'info');
          }
          render();
          return;
        }
        if (cmd === 'fill-ai-draft') {
          const msg = state.messages.find(m => m.id === Number(parts[1]));
          if (msg && msg.aiSampleDraft) {
            msg.draft = msg.aiSampleDraft;
            showToast('已按已确认事实填入演示草稿（未调用真实模型，发送前可继续编辑）。', 'info');
            render();
          }
          return;
        }
        if (cmd === 'send-msg') {
          const msg = state.messages.find(m => m.id === Number(parts[1]));
          if (!msg || !msg.draft.trim() || resolveReplyPrereq(msg.platform)) return;
          msg.thread.push({ mine: true, time: nowClock(), text: msg.draft.trim() });
          msg.draft = '';
          msg.kind = 'done';
          msg.status = '已模拟回复';
          msg.hint = '已模拟发送，仅更新当前演示页面，未向招聘平台发送消息。';
          showToast(`已模拟向「${msg.company}」发送回复。`, 'ok');
          render();
          return;
        }

        /* 面试与复盘操作 */
        if(cmd==='select-iv'){feedback.selected=parts[1];feedback.error='';feedback.message='';render();return;}
        if(cmd==='new-iv'){const note=freshNote();feedback.drafts.set(note.id,note);feedback.selected=note.id;feedback.error='';feedback.message='';render();return;}
        if(cmd==='reload-feedback'){reloadFeedback();return;}
        if(cmd==='reload-reviews'){loadReviews();return;}
        if(cmd==='create-controlled-task'){createTask();return;}
        if(cmd==='new-controlled-attempt'){createTask(parts[1]);return;}
        if(cmd==='reload-tasks'){loadTasks();return;}
        if(cmd==='task-op'){taskOperation(parts[1],parts[2],parts[3]===undefined?undefined:Number(parts[3]));return;}
        if(cmd==='cancel-review'){if(reviewsState.running)callHost('reviews/cancel',{id:reviewsState.running}).catch(error=>{reviewsState.error=error.message;render();});return;}
        if(cmd==='adopt-review'){adoptReview(parts[1],Number(parts[2]));return;}
        if(['insert-cue','save-iv','revert-iv','gen-iv-review'].includes(cmd)){
          const iv=feedback.drafts.get(parts[1]);if(!iv)return;
          if(cmd==='insert-cue'){
            const cues=['被问到的问题与我的回答：','答得顺的地方与卡住的地方：','了解到的团队/业务新信息：','下一轮安排与反馈时间约定：'];
            const editor=root.querySelector('[data-input="iv-raw:'+iv.id+'"]');
            const position=editor?.selectionStart??iv.raw.length;
            const end=editor?.selectionEnd??position;
            const snippet=(position&&iv.raw[position-1]!=='\n'?'\n':'')+cues[Number(parts[2])]+' ';
            iv.raw=iv.raw.slice(0,position)+snippet+iv.raw.slice(end);render();
            const next=root.querySelector('[data-input="iv-raw:'+iv.id+'"]');next.focus();next.setSelectionRange(position+snippet.length,position+snippet.length);
          }else if(cmd==='save-iv'){saveFeedback();}
          else if(cmd==='revert-iv'){const saved=iv.latestSaved??iv.saved;if(saved)Object.assign(iv,saved,{saved,latestSaved:saved});feedback.error='';feedback.message='已恢复已保存的原始手记。';render();}
          else if(cmd==='gen-iv-review'){generateReview(iv);}
          return;
        }

        /* 计划与前台任务操作 */
        if(cmd==='edit-plan'){editPlan(parts[1]);return;}
        if(cmd==='save-rules'){saveRules();return;}
        if(cmd==='reload-plans'){loadPlans();return;}
        if (cmd === 'toggle-plan-form') {
          if(!state.planFormOpen){plansState.editing=null;const rules=plansState.rules||defaultRules;state.planDraft={name:'',platforms:[],materialReferences:[],useOverrides:false,actionScope:rules.actionScope,maxCount:rules.maxBatch,maxFollowUps:rules.maxFollowUps,exclusions:rules.exclusions.join(', '),replyRules:rules.replyRules.join('\n')};}
          state.planFormOpen = !state.planFormOpen;
          render();
          return;
        }
        if (cmd === 'run-plan') {
          runPlan(Number(parts[1]));
          render();
          return;
        }
        if (cmd === 'delete-plan') {
          state.plans = state.plans.filter(p => p.id !== Number(parts[1]));
          showToast('已删除该求职计划模板。', 'info');
          render();
          return;
        }
        if (cmd === 'pause-task') {
          const task = state.tasks.find(t => t.id === Number(parts[1]));
          if (task) {
            task.paused = !task.paused;
            showToast(task.paused ? '已暂停前台任务，停止派发新动作（已发出的动作无法撤回）。' : '已由你手动继续前台任务。', 'info');
            render();
          }
          return;
        }
        if (cmd === 'sim-captcha') {
          const task = state.tasks.find(t => t.id === Number(parts[1]));
          const row = task && task.targets.find(r => r.status === 'running' || r.status === 'queued');
          if (row) {
            row.status = 'failed';
            row.reason = `${row.platform} 触发官方安全验证，已停止操作并交给你处理。完成后请手动恢复。`;
            showToast(`已模拟 ${row.platform} 触发安全验证中断。`, 'warn');
            render();
          }
          return;
        }
        if (cmd === 'sim-unknown') {
          const task = state.tasks.find(t => t.id === Number(parts[1]));
          const row = task && task.targets.find(r => r.status === 'running' || r.status === 'queued');
          if (row) {
            row.status = 'unknown';
            row.reason = '已点击保存按钮但页面响应超时，结果未知。请先核对实际页面再决定是否重试，防止重复写入。';
            showToast('已模拟动作结果未知：需先核对页面现状。', 'warn');
            render();
          }
          return;
        }
        if (cmd === 'resolve-conflict') {
          const task = state.tasks.find(t => t.id === Number(parts[1]));
          const row = task && task.targets[Number(parts[2])];
          const choice = parts[3];
          if (row) {
            row.status = 'queued';
            task.paused = true; // 遵循 ADR 0008：处理完待办不自动继续，需要用户手动点继续！
            row.reason = choice === 'keep'
              ? '已记录你的决定：保留平台原有业绩数字，仅更新其余字段。点击上方「手动继续」恢复执行。'
              : '已记录你的决定：按工作台版本覆盖该经历条目。点击上方「手动继续」恢复执行。';
            showToast('冲突已处理并回到原任务。请由你手动点击「手动继续」恢复前台浏览器操作。', 'ok');
            render();
          }
          return;
        }
        if (cmd === 'resolve-unknown') {
          const task = state.tasks.find(t => t.id === Number(parts[1]));
          const row = task && task.targets[Number(parts[2])];
          const mode = parts[3];
          if (row) {
            if (mode === 'done') {
              row.status = 'complete';
              row.step = 3;
              row.reason = `经页面核对确认已实际保存（${nowClock()}），避免重复操作。`;
              showToast('已记录核对结果：实际已保存。', 'ok');
            } else {
              task.paused = false;
              row.status = 'queued';
              row.step = 0;
              row.reason = '';
              showToast(`已重新排队执行 ${row.platform}（未修改其他已完成平台）。`, 'info');
            }
            render();
          }
          return;
        }
        if (cmd === 'retry-target') {
          const task = state.tasks.find(t => t.id === Number(parts[1]));
          const row = task && task.targets[Number(parts[2])];
          if (row) {
            if (!state.accounts[row.platform].loggedIn) {
              showToast(`请先恢复 ${row.platform} 登录状态再重试。`, 'warn');
            } else {
              task.paused = false;
              row.status = 'queued';
              row.step = 0;
              row.reason = '';
              showToast(`已手动恢复 ${row.platform} 的前台执行。`, 'ok');
            }
            render();
          }
          return;
        }

        if(cmd==='probe-browser'){probeBrowser();return;}
        if(cmd==='reload-resumes'){loadResumes();return;}
        if(cmd==='real-import'){resumesState.appendTo=null;root.querySelector('#real-resume-input').click();return;}
        if(cmd==='append-resume'){
          resumesState.appendTo=resumesState.records.filter(x=>x.id===parts[1]).sort((a,b)=>b.version-a.version)[0]||null;
          root.querySelector('#real-resume-input').click();return;
        }
        /* 平台与规则设置操作 */
        if (cmd === 'login-platform') {
          const p = parts[1];
          state.accounts[p].loggedIn = true;
          state.accounts[p].checkedAt = nowClock();
          if (state.accounts[p].intentStatus === 'unknown') {
            state.accounts[p].intentStatus = p === 'BOSS 直聘' ? 'ok' : 'missing';
          }
          showToast(`${p} 已模拟登录（未自动发起同步或投递任务）。`, 'ok');
          render();
          return;
        }
        if (cmd === 'logout-platform') {
          const p = parts[1];
          state.accounts[p].loggedIn = false;
          showToast(`已模拟 ${p} 登录失效：相关发送、投递与同步将被拦截。`, 'warn');
          render();
          return;
        }
        if (cmd === 'trigger-upload') {
          const inp = root.querySelector('#resume-file-input');
          if (inp) inp.click();
          return;
        }
        if (cmd === 'add-sample-resume') {
          const exists = state.workbenchResumes.find(r => r.id === 'wb-sample-1');
          if (!exists) {
            state.workbenchResumes.unshift({
              id: 'wb-sample-1',
              name: '前端与AI应用开发_通用主版（示例）.pdf',
              readable: true,
              uploadedAt: nowClock(),
              summary: '已解析结构化要点：6 年前端与全栈经历、React/TypeScript、Node.js 与 Agent 应用落地。'
            });
          }
          state.activeWorkbenchResumeId = 'wb-sample-1';
          showToast('已载入含解析内容的示例简历，可用于附件投递与在线简历同步。', 'ok');
          render();
          return;
        }
        if (cmd === 'remove-wb-resume') {
          const id = parts[1];
          state.workbenchResumes = state.workbenchResumes.filter(r => r.id !== id);
          if (state.activeWorkbenchResumeId === id) {
            state.activeWorkbenchResumeId = state.workbenchResumes[0] ? state.workbenchResumes[0].id : '';
          }
          showToast('已从工作台移除该简历。', 'info');
          render();
          return;
        }
        if (cmd === 'toggle-prefer-wb') {
          state.preferWorkbenchForOnlineSync = !state.preferWorkbenchForOnlineSync;
          showToast(`在线简历同步已切换为默认优先使用「${state.preferWorkbenchForOnlineSync ? '工作台上传简历' : '各平台已有附件'}」（不影响附件投递选择）。`, 'info');
          render();
          return;
        }
        if (cmd === 'toggle-sync-diff') {
          const p = parts[1];
          state.syncDiffOpen[p] = !state.syncDiffOpen[p];
          render();
          return;
        }
        if (cmd === 'start-sync-single') {
          startSyncTask([parts[1]]);
          render();
          return;
        }
        if (cmd === 'start-sync-batch') {
          startSyncTask(state.syncSelectedPlatforms);
          render();
          return;
        }
      });

      root.addEventListener('change', (e) => {
        const el = e.target;
        if(el.id==='real-resume-input'){const file=el.files?.[0];if(file)importResume(file);return;}
        if (el.id === 'resume-file-input') {
          const f = el.files && el.files[0];
          if (!f) return;
          const id = 'wb-file-' + Date.now();
          state.workbenchResumes.unshift({
            id,
            name: f.name,
            readable: false,
            uploadedAt: nowClock(),
            summary: '演示原型仅记录文件名，未保留附件字节；不能用于真实投递。'
          });
          state.activeWorkbenchResumeId = id;
          showToast(`已选择「${f.name}」的文件名；此演示尚未保留文件字节，不能用于真实投递。`, 'ok');
          render();
          return;
        }

        const raw = el.getAttribute('data-change');
        if (!raw) return;
        const parts = raw.split(':');
        const cmd = parts[0];

        if (cmd === 'job-platform') {
          state.jobFilterPlatform = el.value;
          state.selectedJobIds = [];
          render();
        } else if (cmd === 'temp-remote') {
          state.tempFilter.remoteOnly = el.checked;
          render();
        } else if (cmd === 'toggle-job-check') {
          const id = Number(parts[1]);
          state.selectedJobIds = el.checked
            ? [...new Set([...state.selectedJobIds, id])]
            : state.selectedJobIds.filter(x => x !== id);
          render();
        } else if (cmd === 'set-job-attach') {
          const job = state.jobs.find(j => j.id === Number(parts[1]));
          if (job) { job.attachMode = parts[2]; render(); }
        } else if (cmd === 'decision-save-fact') {
          state.decisionSaveAsFact = el.checked;
        } else if(cmd==='controlled-mode'){tasksState.mode=el.value;
        } else if(cmd==='controlled-plan'){tasksState.planId=el.value;
        } else if(cmd==='plan-material'){
          const ref={id:parts[1],version:parts[2]};
          const refs=state.planDraft.materialReferences||[];
          state.planDraft.materialReferences=el.checked?[...refs.filter(x=>!(x.id===ref.id&&x.version===ref.version)),ref]:refs.filter(x=>!(x.id===ref.id&&x.version===ref.version));
        } else if(cmd==='plan-overrides'){
          state.planDraft.useOverrides=el.checked;render();
        } else if(cmd==='saved-rule'){
          plansState.rulesDraft[parts[1]]=el.value;
        } else if (cmd === 'plan-scope') {
          state.planDraft.actionScope = el.value;
        } else if (cmd === 'plan-plat') {
          const p = parts[1];
          state.planDraft.platforms = el.checked
            ? [...new Set([...state.planDraft.platforms, p])]
            : state.planDraft.platforms.filter(x => x !== p);
        } else if (cmd === 'select-wb-resume') {
          state.activeWorkbenchResumeId = parts[1];
          render();
        } else if (cmd === 'toggle-sync-plat') {
          const p = parts[1];
          state.syncSelectedPlatforms = el.checked
            ? [...new Set([...state.syncSelectedPlatforms, p])]
            : state.syncSelectedPlatforms.filter(x => x !== p);
          render();
        } else if (cmd === 'set-sync-source') {
          state.accounts[parts[1]].onlineSyncChoice = el.value;
          render();
        } else if (cmd === 'rule-scope') {
          state.rules.actionScope = el.value;
          showToast('已更新默认工作台执行规则（用于下次发起的任务，不影响已发起任务）。', 'info');
          render();
        }
      });

      root.addEventListener('input', (e) => {
        const el = e.target;
        const raw = el.getAttribute('data-input');
        if (!raw) return;
        const parts = raw.split(':');
        const cmd = parts[0];

        if (cmd === 'job-search') {
          state.jobSearch = el.value;
          render();
          // 保持输入框焦点
          const next = root.querySelector('[data-input="job-search"]');
          if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
        } else if (cmd === 'temp-keyword') {
          state.tempFilter.keyword = el.value;
          render();
          const next = root.querySelector('[data-input="temp-keyword"]');
          if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
        } else if (cmd === 'decision-salary') {
          state.decisionSalaryInput = el.value;
        } else if (cmd === 'decision-onboard') {
          state.decisionOnboardInput = el.value;
        } else if (cmd === 'msg-draft') {
          const msg = state.messages.find(m => m.id === Number(parts[1]));
          if (msg) {
            msg.draft = el.value;
            const sendBtn = root.querySelector(`[data-action="send-msg:${msg.id}"]`);
            if (sendBtn) sendBtn.disabled = !!resolveReplyPrereq(msg.platform) || !msg.draft.trim();
          }
        } else if(cmd==='iv-meta'){
          feedback.drafts.get(feedback.selected)[parts[1]]=el.value;refreshFeedbackEditor();
        } else if(cmd==='iv-raw'){
          const iv=feedback.drafts.get(parts[1]);if(iv){iv.raw=el.value;refreshFeedbackEditor();}
        } else if (cmd === 'plan-name') {
          state.planDraft.name = el.value;
        } else if (cmd === 'plan-max') {
          state.planDraft.maxCount = el.value;
        } else if(cmd==='plan-followups'){state.planDraft.maxFollowUps=el.value;
        } else if(cmd==='plan-exclusions'){state.planDraft.exclusions=el.value;
        } else if(cmd==='plan-reply'){state.planDraft.replyRules=el.value;
        } else if(cmd==='saved-rule'){
          const key=parts[1];plansState.rulesDraft[key]=key==='exclusions'?el.value.split(/[,，\n]/).map(x=>x.trim()).filter(Boolean):key==='replyRules'?el.value.split('\n').map(x=>x.trim()).filter(Boolean):el.value;
        } else if (cmd === 'fact-val') {
          const f = state.facts.find(x => x.id === parts[1]);
          if (f) {
            f.value = el.value;
            f.confirmed = !!el.value.trim();
          }
        } else if (cmd === 'rule-max') {
          state.rules.maxBatchCount = Math.max(1, Number(el.value) || 1);
        } else if (cmd === 'rule-exclude') {
          state.rules.excludeKeywords = el.value;
        } else if (cmd === 'rule-followups') {
          state.rules.maxFollowUps = Math.max(0, Number(el.value) || 0);
        }
      });

      root.addEventListener('submit',event=>{if(event.target.id==='plan-form'){event.preventDefault();savePlan();}});
      const stopReset=ctx.on('connection/reset',()=>{reloadFeedback();loadPlans();loadResumes();loadReviews();loadTasks();});
      root.addEventListener('keydown',event=>{
        const tab=event.target.closest('[role="tab"]');if(!tab)return;
        const tabs=[...root.querySelectorAll('[role="tab"]')],index=tabs.indexOf(tab);
        const next=event.key==='ArrowRight'?(index+1)%tabs.length:event.key==='ArrowLeft'?(index+tabs.length-1)%tabs.length:event.key==='Home'?0:event.key==='End'?tabs.length-1:null;
        if(next!==null){event.preventDefault();const id=tabs[next].getAttribute('data-action').split(':')[1];state.tab=id;render();root.querySelector('#jw-tab-'+id).focus();}
      });
      render();reloadFeedback();loadPlans();loadResumes();probeBrowser();loadReviews();loadTasks();
      return ()=>{disposed=true;stopReset();if(tickTimer)clearTimeout(tickTimer);for(const request of requests)request.abort();};
    }
    return {inject:['slots','locale','layout','connection'],apply(ctx){
      function App(){
        const hostRef = R.useRef(null);
        R.useEffect(()=>{
          const host = hostRef.current;
          const shadow = host.shadowRoot || host.attachShadow({mode:'open'});
          const style = document.createElement('style');
          style.textContent = css;
          shadow.appendChild(style);
          const mount = document.createElement('div');
          mount.className = 'jw-v2-mount';
          shadow.appendChild(mount);
          const cleanup = mountWorkbench(mount, ctx);
          return ()=>{ if(typeof cleanup === 'function') cleanup(); shadow.innerHTML = ''; };
        },[ctx]);
        return h('div',{ref:hostRef,className:'jw-v2-host',style:{height:'100%',minHeight:0,minWidth:0}});
      }
      ctx.slots.inject('sidebar.panellist',()=>ctx.slots.register({name:'sidebar.panellist',id:'job-workbench',order:15,label:()=> '求职工作台'},props=>h('svg',{width:props.size||20,height:props.size||20,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:'M7 7V4h10v3M3 7h18v14H3zM3 12l9 4 9-4M12 13v5'}))));
      ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key:'job-workbench'},App));
    }};
  }
});
