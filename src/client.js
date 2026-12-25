window.__ModuleLoader__.load({
  id: 'dsh-in-transition',
  factory(require) {
    const R = require('react'), h = R.createElement;
    const css = `
    :host {
      --jw-warn-ink: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 55%, var(--dsw-alias-label-primary));
      --jw-success-ink: color-mix(in srgb, var(--dsw-alias-state-success-primary) 55%, var(--dsw-alias-label-primary));
      --jw-error-ink: color-mix(in srgb, var(--dsw-alias-state-error-primary) 55%, var(--dsw-alias-label-primary));
      --jw-r-surface: 10px;
      --jw-r-control: 6px;
      --jw-r-pill: 999px;
      --jw-canvas-bg: color-mix(in srgb, var(--dsw-alias-label-primary) 2.6%, var(--dsw-alias-bg-base));
      --jw-border-card: color-mix(in srgb, var(--dsw-alias-label-primary) 13%, var(--dsw-alias-bg-layer-1));
      --jw-border-divider: color-mix(in srgb, var(--dsw-alias-label-primary) 9%, var(--dsw-alias-bg-layer-1));
      --jw-border-control: color-mix(in srgb, var(--dsw-alias-label-primary) 18%, var(--dsw-alias-bg-layer-1));
      --jw-border-control-hover: color-mix(in srgb, var(--dsw-alias-label-primary) 26%, var(--dsw-alias-bg-layer-1));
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
    button:disabled, select:disabled, input:disabled, textarea:disabled {
      cursor: not-allowed;
      opacity: 0.48;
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
    .jw-scroll a { color: var(--dsw-alias-brand-primary); text-underline-offset: 3px; }
    .source-text { max-height:240px; overflow:auto; white-space:pre-wrap; overflow-wrap:anywhere; font:inherit; }
    .sync-entry { padding-top:12px; border-top:1px solid var(--dsw-alias-border-l1); }
    .sync-value { min-width:150px; max-width:320px; white-space:pre-wrap; overflow-wrap:anywhere; }
    #sec-sync .textarea { min-height:68px; }
    #sec-sync .select { max-width:100%; }
    #sec-sync th:first-child, #sec-sync td:first-child { min-width:120px; }
    #sec-sync .row-wrap>strong { min-width:0; overflow-wrap:anywhere; }
    #application-confirm { margin-top: 20px; }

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
      border-bottom: 1px solid var(--jw-border-card);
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
      gap: 8px;
      min-width: 0;
    }
    .jw-brand-mark {
      color: var(--dsw-alias-label-primary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .jw-brand h1 {
      font-size: 15px;
      font-weight: 650;
      letter-spacing: -0.01em;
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
      margin-top: 8px;
      padding: 4px 0;
      background: transparent;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: nowrap;
      font-size: 12.5px;
    }
    .jw-status-group {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .jw-status-item {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12.5px;
      color: var(--dsw-alias-label-primary);
    }
    .jw-status-item + .jw-status-item::before {
      content: '';
      width: 1px;
      height: 12px;
      background: var(--dsw-alias-border-l2);
      margin-right: 8px;
      flex-shrink: 0;
    }
    .jw-status-name { font-weight: 620; color: var(--dsw-alias-label-primary); }
    button.badge {
      cursor: pointer;
    }
    button.badge:hover {
      background: var(--dsw-alias-bg-layer-2);
      border-color: var(--jw-border-control-hover);
    }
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
      background: var(--jw-canvas-bg);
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
      border-radius: var(--jw-r-control);
      border: 1px solid var(--dsw-alias-border-l2);
      background: var(--dsw-alias-bg-layer-1);
      color: var(--dsw-alias-label-primary);
      font-size: 13px;
      font-weight: 500;
      white-space: nowrap;
    }
    .btn:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); border-color: var(--jw-border-control-hover); }
    .btn-primary {
      background: var(--dsw-alias-brand-primary);
      border-color: var(--dsw-alias-brand-primary);
      color: #ffffff;
      font-weight: 600;
    }
    .btn-primary:hover:not(:disabled) { filter: brightness(0.92); background: var(--dsw-alias-brand-primary); border-color: var(--dsw-alias-brand-primary); }
    .btn-soft {
      background: var(--dsw-alias-brand-soft);
      border-color: transparent;
      color: var(--dsw-alias-brand-primary);
      font-weight: 600;
    }
    .btn-soft:hover:not(:disabled) { filter: brightness(0.96); border-color: transparent; }
    .btn-ghost {
      border-color: transparent;
      background: transparent;
      color: var(--dsw-alias-label-secondary);
      padding: 6px 8px;
    }
    .btn-ghost:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); border-color: transparent; }
    .btn-danger-ghost {
      border-color: transparent;
      background: transparent;
      color: var(--jw-error-ink);
      padding: 6px 8px;
    }
    .btn-danger-ghost:hover:not(:disabled) { background: var(--dsw-alias-state-error-soft); border-color: transparent; }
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
      line-height: 1.4;
      padding: 2px 8px;
      border-radius: 999px;
      border: 1px solid var(--dsw-alias-border-l2);
      background: transparent;
      color: var(--dsw-alias-label-primary);
      font-weight: 500;
      white-space: nowrap;
    }
    .badge::before {
      content: '';
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--dsw-alias-label-muted);
      flex-shrink: 0;
    }
    .badge.muted {
      border-color: var(--dsw-alias-border-l1);
      color: var(--dsw-alias-label-secondary);
    }
    .badge.muted::before { background: var(--dsw-alias-label-muted); }
    .badge.brand::before { background: var(--dsw-alias-brand-primary); }
    .badge.ok::before { background: var(--dsw-alias-state-success-primary); }
    .badge.warn::before { background: var(--dsw-alias-state-warn-primary); }
    .badge.err::before { background: var(--dsw-alias-state-error-primary); }

    /* 平台名称标签（无彩色干扰，靠字重与结构边框与状态徽章区分）与核心实体阶梯 */
    .platform-tag {
      display: inline-flex;
      align-items: center;
      font-size: 11.5px;
      line-height: 1.4;
      padding: 2px 7px;
      border-radius: 5px;
      border: 1px solid var(--dsw-alias-border-l2);
      background: transparent;
      color: var(--dsw-alias-label-primary);
      font-weight: 630;
      letter-spacing: 0.01em;
      white-space: nowrap;
    }
    .entity-company {
      font-size: 14.5px;
      font-weight: 650;
      color: var(--dsw-alias-label-primary);
      letter-spacing: -0.01em;
    }
    .entity-role {
      font-size: 13.5px;
      font-weight: 560;
      color: var(--dsw-alias-label-primary);
    }
    .entity-sep {
      color: var(--dsw-alias-label-muted);
      font-weight: 400;
    }
    .job-salary {
      font-size: 13.5px;
      font-weight: 640;
      color: var(--dsw-alias-brand-primary);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .surface {
      background: var(--dsw-alias-bg-layer-1);
      border: 1px solid var(--jw-border-card);
      border-radius: var(--jw-r-surface);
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
    .stack > .btn, .stack-sm > .btn, .chat-thread > .btn { align-self: flex-start; }
    .divider { border: 0; border-top: 1px solid var(--dsw-alias-border-l1); margin: 14px 0; }

    .section-title {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 18px;
      flex-wrap: wrap;
    }
    .section-title h2 {
      font-size: 20px;
      font-weight: 650;
      letter-spacing: -0.02em;
      line-height: 1.3;
    }

    /* 表单输入 */
    .input, .select, .textarea {
      border: 1px solid var(--dsw-alias-border-l2);
      border-radius: var(--jw-r-control);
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
    .field-compact { max-width: 440px; }
    .field-inline-action {
      display: flex;
      align-items: flex-end;
      gap: 10px;
      flex-wrap: wrap;
    }
    .field-inline-action .field {
      min-width: 240px;
      max-width: 380px;
      flex: 0 1 320px;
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

    /* 状态提示条（中性底面 + 左侧语义圆点，避免整块同色浅底） */
    .banner {
      padding: 11px 14px;
      border-radius: var(--jw-r-surface);
      border: 1px solid var(--jw-border-card);
      background: var(--dsw-alias-bg-layer-1);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      font-size: 13px;
      margin-bottom: 16px;
    }
    .banner-main {
      display: inline-flex;
      align-items: center;
      gap: 9px;
      min-width: 0;
      flex-wrap: wrap;
    }
    .banner.warn .banner-dot { background: var(--dsw-alias-state-warn-primary); }
    .banner.info .banner-dot { background: var(--dsw-alias-brand-primary); }
    .banner.ok .banner-dot { background: var(--dsw-alias-state-success-primary); }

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

    /* 岗位与投递：左列选岗位，右列做决定；两列各自滚动，窄容器改为单列 */
    .jobs-view .jw-scroll { container:jobs / size; padding-bottom:20px; }
    .jobs-head { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px 20px; margin-bottom:16px; }
    .jobs-title { display:flex; align-items:baseline; flex-wrap:wrap; gap:4px 12px; min-width:0; }
    .jobs-title h2 { margin:0; font-size:17px; font-weight:650; letter-spacing:-.015em; }
    .jobs-split { display:grid; grid-template-columns:minmax(320px,5fr) minmax(0,8fr); gap:16px; height:max(460px, calc(100cqh - 100px)); }
    .jobs-split > * { min-width:0; min-height:0; overflow-wrap:anywhere; }
    .jobs-pane { display:flex; flex-direction:column; }
    .jobs-tools { display:flex; flex-direction:column; gap:12px; padding:12px 16px; border-bottom:1px solid var(--jw-border-divider); }
    .job-stages { display:flex; gap:4px; overflow-x:auto; margin:0 -8px; scrollbar-width:none; }
    .job-stages button { flex:none; min-height:32px; padding:4px 8px; border:0; border-radius:var(--jw-r-control); background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; font-size:13px; cursor:pointer; }
    .job-stages button:hover { background:var(--dsw-alias-bg-layer-2); }
    .job-stages button[aria-pressed="true"] { background:var(--dsw-alias-bg-layer-2); color:var(--dsw-alias-label-primary); font-weight:620; }
    .job-stages .num { margin-left:4px; font-size:12px; font-weight:400; }
    .job-search { display:flex; gap:8px; }
    .job-search .input { flex:1; min-width:0; }
    .job-search .btn { flex:none; }
    .job-search .btn[aria-expanded="true"] { background:var(--dsw-alias-bg-layer-2); }
    .job-filter-fields { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; }
    .job-filter-fields .select { width:100%; }
    .job-list { flex:1; min-height:0; overflow:auto; margin:0; padding:0; list-style:none; scrollbar-color:var(--dsw-alias-border-l2) transparent; }
    .job-row { display:flex; border-bottom:1px solid var(--jw-border-divider); }
    .job-row:hover { background:var(--dsw-alias-bg-base); }
    .job-row.selected { background:var(--dsw-alias-brand-soft); }
    .job-check { flex:none; padding:15px 4px 12px 16px; cursor:pointer; }
    .job-check input { display:block; margin:0; }
    .job-open { flex:1; min-width:0; display:flex; flex-direction:column; gap:4px; padding:12px 16px 12px 8px; border:0; background:transparent; color:inherit; font:inherit; text-align:left; cursor:pointer; }
    .job-open:focus-visible { outline-offset:-2px; }
    .job-line { display:flex; align-items:baseline; justify-content:space-between; gap:12px; }
    .job-line > :first-child { min-width:0; }
    .job-line .job-salary { flex:none; }
    .job-row .job-line strong { font-size:14px; font-weight:620; line-height:1.4; }
    .job-sub { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:12.5px; color:var(--dsw-alias-label-secondary); }
    .job-badges { display:flex; flex-wrap:wrap; gap:4px; }
    .job-badges:empty { display:none; }
    .job-empty { padding:32px 20px; color:var(--dsw-alias-label-secondary); text-align:center; }
    .job-bulk { display:flex; align-items:center; flex-wrap:wrap; gap:8px; padding:12px 16px; border-top:1px solid var(--jw-border-card); }
    .job-bulk strong { margin-right:auto; font-size:13px; }
    .job-detail { overflow:auto; scrollbar-color:var(--dsw-alias-border-l2) transparent; }
    .job-detail-head { padding:20px 24px 16px; }
    .job-detail .job-detail-head h3 { margin:0; font-size:17px; font-weight:650; letter-spacing:-.015em; line-height:1.35; }
    .job-detail-head .job-salary { font-size:16px; }
    .job-block { padding:16px 24px; border-top:1px solid var(--jw-border-divider); }
    .job-block h4 { margin:0; font-size:14px; font-weight:620; }
    .job-decision { position:sticky; top:0; z-index:1; display:flex; flex-direction:column; gap:12px; padding-block:12px; background:var(--dsw-alias-bg-layer-1); }
    .job-mark { display:flex; align-items:center; gap:8px; font-size:13px; color:var(--dsw-alias-label-secondary); }
    .job-note { display:flex; align-items:center; gap:12px; font-size:13px; color:var(--dsw-alias-label-secondary); white-space:nowrap; }
    .job-note .input { flex:1; min-width:0; }
    [data-opening-editor] .select { max-width:240px; }
    [data-opening-editor] .textarea { width:100%; }
    .job-confirm { padding:12px 16px; border-radius:8px; background:var(--dsw-alias-bg-layer-2); }
    .job-confirm p { margin:0 0 8px; }
    .job-verdict { max-width:68ch; }
    .job-verdict p { margin:0; }
    .job-verdict .sub { margin-top:4px; }
    .job-compare { display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:20px 28px; }
    .job-compare ul { margin:8px 0 0; padding-left:16px; }
    .job-compare li + li { margin-top:8px; }
    .job-compare .sub { margin:2px 0 0; font-size:12.5px; }
    .job-description { max-width:68ch; white-space:pre-wrap; }
    .jobs-extra { display:flex; flex-wrap:wrap; gap:4px 24px; margin-top:8px; }
    .jobs-extra > details[open] { flex:1 1 100%; }
    .jobs-extra > details > summary { display:inline-block; min-height:28px; padding:4px 0; color:var(--dsw-alias-label-secondary); font-size:13px; cursor:pointer; }
    .jobs-extra > details > .surface { margin-top:8px; }
    @container jobs (max-width: 840px) {
      .jobs-split { grid-template-columns:minmax(0,1fr); height:auto; }
      .jobs-pane { max-height:max(320px, 56cqh); }
      .job-detail { overflow:visible; }
      .job-decision { position:static; }
      .job-detail-head, .job-block { padding-inline:16px; }
    }
    @container jobs (max-width: 480px) {
      .jobs-head > .row-wrap, .jobs-head > .row-wrap .btn-primary { flex:1 1 100%; }
      .job-filter-fields { grid-template-columns:minmax(0,1fr) minmax(0,1fr); }
      [data-opening-editor] .select { max-width:100%; }
    }
    .inbox-layout > * { min-width: 0; overflow-wrap: anywhere; }
    .inbox-layout .select { max-width: 100%; }
    .chat-list-btn .muted { overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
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
      border-radius: var(--jw-r-control);
      background: var(--dsw-alias-bg-base);
      border: 1px solid var(--dsw-alias-border-l1);
      font-size: 12px;
    }
    .receipt-cell strong { display: block; margin-top: 2px; font-size: 12.5px; }

    .reply-queue {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .reply-card {
      background: var(--dsw-alias-bg-layer-1);
      border: 1px solid var(--jw-border-card);
      border-radius: var(--jw-r-surface);
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      transition: border-color 140ms ease-out;
    }
    .reply-card.done {
      padding: 12px 18px;
    }
    .reply-card.highlight {
      border-color: var(--dsw-alias-brand-primary);
    }
    .reply-incoming {
      padding: 9px 12px;
      border-radius: var(--jw-r-control);
      background: var(--dsw-alias-bg-layer-2);
      font-size: 13px;
      line-height: 1.55;
      color: var(--dsw-alias-label-primary);
      display: flex;
      gap: 8px;
      align-items: baseline;
    }
    .reply-composer {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 12px;
      align-items: end;
    }
    .reply-composer.empty {
      display: flex;
      justify-content: flex-end;
      align-items: center;
      gap: 8px;
    }
    .reply-composer.empty .reply-actions {
      display: flex;
      flex-direction: row;
      align-items: center;
      min-width: 0;
    }
    .reply-composer .textarea {
      min-height: 76px;
      line-height: 1.6;
      padding: 9px 11px;
    }
    .reply-actions {
      display: grid;
      grid-template-columns: repeat(2, max-content);
      gap: 6px;
      align-items: stretch;
      min-width: 96px;
    }
    .reply-actions > .btn:not(.btn-sm) { grid-column: 1 / -1; }
    .reply-drawer {
      margin-top: 4px;
      padding-top: 12px;
      border-top: 1px solid var(--dsw-alias-border-l1);
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) minmax(220px, 0.8fr);
      gap: 16px;
    }
    .reply-card .decision-box .textarea { min-height: 76px; }
    .reply-asks .textarea { width:100%; min-height:38px; }
    .reply-asks .muted { font-size:13px; }
    .reply-asks .field > span:first-child { color:var(--dsw-alias-label-primary); }
    .queue-filters { gap: 6px; margin-bottom: 14px; }
    .reply-card > *, .reply-drawer > * { min-width: 0; overflow-wrap: anywhere; }
    .reply-card .row-wrap { gap: 8px; }
    .queue-error { color: var(--jw-warn-ink); font-size: 13px; }
    .queue-empty { display: grid; justify-items: center; gap: 12px; padding: 32px 20px; }
    .reply-drawer blockquote { margin: 8px 0; padding: 0 10px; border-left: 1px solid var(--dsw-alias-border-l2); font-size: 13px; }
    @media(max-width:760px){ .reply-composer, .reply-drawer { grid-template-columns: 1fr; } .reply-actions { display: flex; flex-direction: row; flex-wrap: wrap; } .reply-actions > .btn-primary { flex: 1; } }

    .chat-thread {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 16px 0;
    }
    .bubble {
      max-width: 88%;
      padding: 10px 14px;
      border-radius: var(--jw-r-control);
      background: var(--dsw-alias-bg-layer-2);
      font-size: 13px;
      line-height: 1.65;
      white-space: pre-wrap;
    }
    .bubble.mine {
      margin-left: auto;
      background: var(--dsw-alias-bg-base);
      border: 1px solid var(--dsw-alias-border-l2);
    }
    .decision-box {
      padding: 14px;
      border-radius: var(--jw-r-control);
      background: var(--dsw-alias-bg-base);
      border: 1px solid var(--dsw-alias-border-l2);
    }

    /* 面试与复盘：左右对照 */
    .interview-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
      gap: 20px;
      align-items: start;
    }
    .action-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 9px 0;
    }
    .action-row + .action-row { border-top: 1px solid var(--dsw-alias-border-l1); }
    .cue-chip {
      border: 1px solid var(--dsw-alias-border-l2);
      background: var(--dsw-alias-bg-base);
      color: var(--dsw-alias-label-secondary);
      border-radius: var(--jw-r-pill);
      padding: 3px 10px;
      font-size: 12px;
    }
    .cue-chip:hover { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-brand-primary); }

    /* 设置页字段差异预览 */
    .diff-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12.5px;
      margin-top: 10px;
      border: 1px solid var(--dsw-alias-border-l1);
      border-radius: var(--jw-r-control);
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

    /* 响应式断点 */
    @media (max-width: 960px) {
      .grid-main-aside, .interview-grid { grid-template-columns: 1fr; }
      .jw-header { padding: 12px 16px 0; }
      .jw-scroll { padding: 16px 16px 32px; }
    }
    @media (max-width: 700px) {
      .field-grid { grid-template-columns: 1fr; }
      .receipt-grid { grid-template-columns: 1fr; }
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation: none !important; transition: none !important; }
    }

:host{display:block;height:100%;min-height:0;min-width:0;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base);font:14px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;--dsw-alias-border-l1:var(--jw-border-divider);--dsw-alias-border-l2:var(--jw-border-control);--jw-brand-soft:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,var(--dsw-alias-bg-layer-1));--dsw-alias-brand-soft:var(--jw-brand-soft);--dsw-alias-label-muted:var(--dsw-alias-label-secondary);--dsw-alias-state-warn-soft:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 10%,var(--dsw-alias-bg-layer-1));--dsw-alias-state-success-soft:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,var(--dsw-alias-bg-layer-1));--dsw-alias-state-error-soft:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,var(--dsw-alias-bg-layer-1))}
.jw-v2-mount{height:100%;display:flex;flex-direction:column;min-height:0;overflow:hidden}.jw-scroll{min-height:0;scrollbar-color:var(--dsw-alias-border-l2) transparent}.jw-container>*{min-width:0}.btn-primary{color:var(--dsw-alias-bg-base)}.session-picker{max-width:100%;display:flex;gap:6px;flex-wrap:wrap}.interview-meta{display:grid;grid-template-columns:1fr 1.2fr .8fr;gap:8px}.interview-meta .input{width:100%}.interview-review{min-height:420px}.save-scope{font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary)}.review-section{padding-top:14px;border-top:1px solid var(--dsw-alias-border-l1)}.review-section ul{padding-left:18px;margin:8px 0 0}.review-section li{margin:6px 0}.cue-chip{min-height:28px}.cue-chip:focus-visible{outline-offset:2px}.btn[aria-pressed=true]{background:var(--dsw-alias-brand-soft);color:var(--dsw-alias-brand-primary)}.field-error{color:var(--jw-warn-ink);font-size:13px}.sub,.muted,.save-scope{overflow-wrap:anywhere}.jw-live-bar .muted{max-width:68ch}.list-row{min-width:0}.receipt-cell strong{overflow-wrap:anywhere}.list-row>.btn{white-space:normal}.jw-header{max-height:48%;overflow:auto}.jw-tabs{min-height:44px}.section-title{align-items:flex-start}.surface-pad{min-width:0}
@media(max-width:700px){.interview-meta{grid-template-columns:1fr 1fr}.interview-meta .field:last-child{grid-column:1/-1}.jw-header-top{gap:8px}.jw-header-actions{margin-left:auto}.jw-live-bar{padding:0;gap:6px}.jw-status-group{gap:8px}.jw-brand h1{font-size:15px}.list-row{flex-wrap:wrap}.field-grid{min-width:0}.session-picker .btn{white-space:normal;text-align:left}.jw-header{max-height:44%}.jw-header-actions .btn-ghost{display:none}.row-wrap>.input{max-width:100%!important}.interview-review{min-height:320px}}

    .sr-only { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; border:0; }
    .info-help { color:var(--dsw-alias-label-secondary); font-size:13px; min-width:0; flex-shrink:0; align-self:flex-start; }
    .info-help > summary { display:inline-flex; align-items:center; justify-content:center; gap:8px; min-width:28px; min-height:28px; padding:4px; border-radius:var(--jw-r-control); cursor:pointer; list-style:none; }
    .info-help > summary::-webkit-details-marker { display:none; }
    .info-help > summary:hover { background:var(--dsw-alias-bg-layer-2); color:var(--dsw-alias-label-primary); }
    .info-help[open] { width:100%; flex-basis:100%; }
    .info-help[open] > summary .sr-only { position:static; width:auto; height:auto; margin:0; overflow:visible; clip-path:none; white-space:normal; }
    .help-copy { max-width:68ch; margin-top:6px; padding:12px; background:var(--dsw-alias-bg-base); border-radius:var(--jw-r-control); overflow-wrap:anywhere; }
    .content-disclosure { min-width:0; }
    summary { cursor:pointer; }
    .content-disclosure > summary { min-height:32px; padding:5px 0; color:var(--dsw-alias-label-secondary); font-size:13px; }
    .content-disclosure[open] > summary { color:var(--dsw-alias-label-primary); }
    .content-disclosure > :not(summary) { margin-top:10px; }
    .surface-head > div:has(> .info-help) { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
    .account-check { padding:20px; border-top:1px solid var(--dsw-alias-border-l1); }
    .task-record > summary { min-height:32px; cursor:pointer; list-style:none; }
    .task-record > summary::-webkit-details-marker { display:none; }
    .task-summary-meta { display:inline-flex; align-items:center; gap:10px; flex-shrink:0; }
    .task-summary-meta::after { content:''; width:7px; height:7px; border:solid var(--dsw-alias-label-secondary); border-width:0 1.7px 1.7px 0; transform:rotate(45deg); margin:0 2px; transition:transform 150ms ease-out; }
    .task-record[open] .task-summary-meta::after { transform:rotate(225deg); }
    .task-record > .stack { margin-top:14px; }
    .today-actions { flex-shrink:0; }
    .today-actions > :last-child { border-color:transparent; background:transparent; color:var(--dsw-alias-label-secondary); }
    .jw-live-bar > .row-wrap { flex-shrink:0; }
    .jw-live-bar:has(.info-help[open]) { flex-wrap:wrap; }
    .jw-live-bar > .row-wrap:has(.info-help[open]) { width:100%; }
    .interview-grid > .surface { align-self:start; }
    .field-error:empty { display:none; }
    .sub-nav a { text-decoration:none; }
    .section-title .row-wrap { min-width:0; }
    .input, .select, .field { max-width:100%; }
    .surface h3 { font-size:15px; }
    .surface h4 { font-size:14px; }
    @media(max-width:700px) {
      .jw-live-bar { padding:0; }
      .jw-status-group { gap:8px; }
      .jw-status-item { font-size:12px; }
      .jw-status-item + .jw-status-item::before { display:none; }
      .jw-tab { padding:10px; }
      .surface-pad, .account-check, .reply-card { padding:16px; }
      .surface-head, .list-row { padding:14px 16px; }
      .section-title { gap:14px; }
      .section-title > .row-wrap { width:100%; }
      .section-title > .row-wrap > .btn-primary { flex:1; }
      .section-title .select { flex:1; min-width:100px; width:auto; }
      .section-title > .row-wrap:has([data-change="queue-environment"]) { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr) 28px; gap:8px; }
      .section-title [data-change="queue-environment"], .section-title [data-change="queue-platform"] { min-width:0; width:100%; }
      .section-title [data-change="queue-mode"], .section-title [data-action="queue-sync"], .section-title [data-action="queue-cancel"] { grid-column:1/-1; width:100%; }
      .info-help > summary { min-width:36px; min-height:36px; }
      .jw-live-bar .info-help > summary { min-width:28px; min-height:32px; }
      .session-picker { width:100%; }
      .today-actions { width:100%; justify-content:flex-end; }
      .today-actions .btn { min-height:36px; }
      #sec-resumes .between > .grow, .list-row > .grow { flex-basis:100%; }
      .field-grid { width:100%; }
      .field-grid .input, .field-grid .select { width:100%; }
      .sub-nav { gap:6px; }
      .sub-nav .btn { flex:1 0 40%; }
      .interview-meta { grid-template-columns:1fr; }
      .interview-meta .field:last-child { grid-column:auto; }
      .diff-table { display:block; overflow-x:auto; }
      .info-help, .help-copy { max-width:100%; }
    }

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
        browser: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/>',
        file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
        chat: '<path d="M21 11a8 8 0 0 1-8 8H5l-3 3V11a9 9 0 0 1 19 0z"/>',
        external: '<path d="M14 3h7v7M10 14L21 3M19 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"/>',
        info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>'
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

      // Native disclosure works with pointer, keyboard and touch without changing task state.
      function helpInfo(label, content) {
        return `<details class="info-help"><summary aria-label="${esc(label)}" title="${esc(label)}">${icon('info',16)}<span class="sr-only">${esc(label)}</span></summary><div class="help-copy">${content}</div></details>`;
      }

      function scrollToContent(target) {
        const scroll = root.querySelector('#main-scroll');
        if (!target || !scroll) return;
        const taskDetails = target.querySelector('.task-record');
        if (taskDetails) taskDetails.open = true;
        // scrollIntoView also scrolls hidden flex ancestors and can displace the header.
        scroll.scrollTop += target.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 16;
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
          jobs: [],
          messages: [],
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
      const materialsState={loaded:false,busy:false,error:'',message:'',materials:[],facts:[],reusable:[],editor:null,label:'',value:'',purpose:'reply',platform:'all',context:'',confirmed:false,supersedes:[]};
      const bossState={loaded:false,busy:false,error:'',records:[],selected:null,intentKey:'',confirmed:false};
      const todayState={loaded:false,error:'',items:[]};
      const latestBoss=()=>bossState.records.find(item=>item.id===bossState.selected)||[...bossState.records].sort((left,right)=>(right.observedAt||'').localeCompare(left.observedAt||''))[0];
      const intentLabel=value=>({read:'已读取',missing:'确认缺失',unknown:'状态未知',failed:'读取失败'}[value]||'状态未知');
      const intentBadgeTone=value=>value==='read'?'ok':['missing','failed'].includes(value)?'warn':'';
      const platformTag=name=>{const cls=/BOSS/i.test(name)?'boss':/智联/.test(name)?'zhaopin':/受控/.test(name)?'controlled':'';return `<span class="platform-tag ${cls}">${esc(name)}</span>`;};
      async function loadToday(){try{const items=await callHost('today/list',{});if(!disposed){todayState.items=items;todayState.error='';todayState.loaded=true;render();}}catch(error){if(!disposed){todayState.error=error.message;render();}}}
      async function loadMaterials(){try{const value=await callHost('materials/list',{});if(!disposed){Object.assign(materialsState,value,{loaded:true});render();}}catch(error){if(!disposed){materialsState.error=error.message;render();}}}
      async function loadBoss(){try{const records=await callHost('boss/list',{});if(!disposed){bossState.records=records;bossState.loaded=true;render();}}catch(error){if(!disposed){bossState.error=error.message;render();}}}
      function selectMaterial(id,version){const value=materialsState.materials.find(item=>item.id===id&&item.version===Number(version));if(value)materialsState.editor={...value};materialsState.confirmed=false;materialsState.supersedes=[];render();}
      async function materialOperation(operation,payload){
        if(materialsState.busy)return;materialsState.busy=true;materialsState.error='';materialsState.message='';render();
        try{
          const value=await callHost('materials/'+operation,payload);
          if(!disposed){if(['save','parse'].includes(operation)){materialsState.editor={...value};materialsState.confirmed=false;}materialsState.message=operation==='confirm'?'已显式确认个人事实；未修改平台意向，也未发送。':operation==='withdraw'?'已撤回后续引用；历史事实版本仍保留。':operation==='parse'?(value.error||'已提取正文草稿；尚未确认任何事实。'):'已另存资料版本；历史引用与原附件保留。';await loadMaterials();await loadToday();}
        }catch(error){if(!disposed)materialsState.error=error.message;}
        finally{if(!disposed){materialsState.busy=false;render();}}
      }
      async function bossOperation(operation){
        if(bossState.busy)return;bossState.busy=true;bossState.error='';render();
        const current=latestBoss();
        try{
          const payload=operation==='open'?{id:crypto.randomUUID(),permittedScope:'identity-intents-attachment-names-read-only'}:operation==='read'?{id:current.id,expectedRevision:current.revision,permittedScope:'identity-intents-attachment-names-read-only'}:{id:current.id,expectedRevision:current.revision,confirmedIdentity:true,intentKey:bossState.intentKey||null};
          const value=await callHost('boss/'+operation,payload);
          if(!disposed){bossState.selected=value.id;bossState.confirmed=false;bossState.intentKey='';await loadBoss();await loadToday();}
        }catch(error){if(!disposed)bossState.error=error.message;}
        finally{if(!disposed){bossState.busy=false;render();}}
      }
      const formatIntentText=item=>item?([item.role,item.salary,item.city].filter(Boolean).join(' · ')||item.text||''):'';
      function renderBossAccount(){
        const current=latestBoss(),value=current?.observation;
        const savedIntent=current?.selectedIntent!==null&&current?.selectedIntent!==undefined?value?.intents.find(item=>item.key===current.selectedIntent):null;
        return `<div class="account-check stack" aria-label="BOSS 只读账号核对"><div class="between row-wrap"><div class="row-wrap">${platformTag('BOSS 直聘')}<strong>只读账号核对</strong>${helpInfo('账号核对说明','本人在官方页面完成扫码／验证，再返回读取身份、已有求职意向及附件名称。此处只读，不发送、不投递。显示名不代表稳定账号 ID；重新读取会清除本次选择。补齐意向请在官方页面进入「我的简历 → 期望职位」，修改后返回读取。')}</div><span class="badge ${current?.error?'warn':intentBadgeTone(value?.intentState)}">${current?.error?'读取失败':intentLabel(value?.intentState)}</span></div>
          <div class="row-wrap"><button class="btn btn-sm btn-primary" data-action="boss-open" ${bossState.busy?'disabled':''}>打开 BOSS 官方登录</button><button class="btn btn-sm" data-action="boss-read" ${!current||bossState.busy?'disabled':''}>读取当前页面</button><button class="btn btn-sm" data-action="reload-boss">载入核对记录</button></div>
          ${bossState.busy?'<p class="sub" role="status">正在打开或读取本次可见 Ego 页面…</p>':''}${bossState.error||current?.error?`<p class="field-error" role="alert">${esc(bossState.error||current.error)}</p>`:''}
          ${current?`<div class="row-wrap"><span class="badge ${current.identityConfirmedAt?'ok':'warn'}">${current.identityConfirmedAt?'身份已核对':'身份待核对'}</span>${helpInfo('最近观察',esc(value?.reason||'完成官方登录后返回读取。')+'<br>'+ (current.observedAt?esc(new Date(current.observedAt).toLocaleString()):'尚未读取'))}</div>`:''}
          ${value?.login==='observed'?`<div class="stack-sm"><strong>当前页面身份：${esc(value.displayName)}</strong><label class="check-label"><input type="checkbox" data-change="boss-confirm" ${bossState.confirmed?'checked':''}/><span>我确认这是本次账号</span></label><div class="field-inline-action"><label class="field">本次求职意向<select class="select" data-change="boss-intent" ${!bossState.confirmed||bossState.busy?'disabled':''}><option value="">请选择求职意向</option>${value.intents.map(item=>`<option value="${esc(item.key)}" ${bossState.intentKey===item.key?'selected':''}>${esc(formatIntentText(item))}</option>`).join('')}</select></label><button class="btn" data-action="boss-select" ${!bossState.confirmed||bossState.busy?'disabled':''}>确认本次身份与意向选择</button></div>${savedIntent?`<p class="sub">已保存明确选择：${esc(formatIntentText(savedIntent))}</p>`:''}<div class="sub">平台附件：${value.attachmentState==='identified'?value.attachments.map(item=>esc(item.name)+'（正文未读取）').join('；'):value.attachmentState==='missing'?'页面确认暂无附件':'状态未知，不能推断不存在'}</div></div>`:''}
        </div><div class="list-row between">${platformTag('智联招聘')}<span class="badge muted">尚未接入</span></div>`;
      }
      function renderReusableFacts(platform,context){
        const values=materialsState.reusable.filter(item=>item.scope.purpose==='reply'&&(item.scope.platform==='all'||item.scope.platform===platform)&&(item.scope.context==='*'||item.scope.context===context));
        return values.length?values.map(item=>`<div class="list-row" style="padding:10px 0;display:block"><strong>${esc(item.label)}</strong><p class="sub">${esc(item.value)}</p><p class="muted">本人确认 · 事实 v${item.version} / 资料 v${item.materialVersion} · ${esc(item.source.kind==='attachment'?item.source.name:item.source.label)} · ${esc(item.scope.context)}</p></div>`).join(''):'<p class="sub">本次范围尚无已确认事实；未确认草稿、其他平台或其他对话资料不会出现在这里。</p>';
      }
      function renderMaterials(){
        const editor=materialsState.editor,versions=[...materialsState.materials].sort((left,right)=>right.createdAt.localeCompare(left.createdAt));
        const conflicts=materialsState.reusable.filter(item=>item.label===materialsState.label);
        const editorDirty=!!editor&&editor.text!==materialsState.materials.find(item=>item.id===editor.id&&item.version===editor.version)?.text;
        return `<div class="stack" aria-label="资料草稿与已确认事实"><div class="between row-wrap"><strong>资料与事实</strong><div class="row-wrap"><button class="btn btn-sm" data-action="material-new">手工补充资料</button><button class="btn btn-sm" data-action="reload-materials">重新载入资料</button></div>${helpInfo('正文与事实','文字型 PDF / DOCX 可本地解析；旧 DOC、扫描、加密或损坏文件请手工补充。修正另存资料版本，原附件保留。事实须逐条确认后才能引用。')}</div>
          ${materialsState.error?`<p class="field-error" role="alert">${esc(materialsState.error)}</p>`:''}${materialsState.message?`<p class="sub" role="status">${esc(materialsState.message)}</p>`:''}
          <label class="field field-compact">已保存的资料版本<select class="select" data-change="material-select"><option value="">选择查看，或手工补充</option>${versions.map(item=>`<option value="${item.id}:${item.version}" ${editor?.id===item.id&&editor.version===item.version?'selected':''}>${esc(item.source.kind==='attachment'?item.source.name:item.source.label)} · 资料 v${item.version}${item.state==='unreadable'?' · 未读出正文':''}</option>`).join('')}</select></label>
          ${editor?`<div class="stack-sm">${helpInfo('资料保存范围','当前 DSH 配置内跨工作空间共享，其他配置隔离。'+(editor.source?.kind==='attachment'?`固定原件 v${editor.source.reference.version}；原始解析与历史确认保留。`:'本人补充资料。'))}${editor.source?.kind!=='attachment'?`<label class="field field-compact">来源说明<input class="input" data-input="material-source" value="${esc(editor.sourceLabel||editor.source?.label||'')}" maxlength="240" placeholder="例如：本人核对的项目记录"/></label>`:''}<label class="field">正文草稿（修正不会改写原附件）<textarea class="textarea" data-input="material-text" maxlength="200000" style="min-height:220px">${esc(editor.text)}</textarea></label><div><button class="btn btn-sm btn-primary" data-action="material-save" ${materialsState.busy?'disabled':''}>${materialsState.busy?'处理中…':'另存资料草稿版本'}</button></div>
          <div class="review-section stack-sm"><div class="row-wrap"><strong>确认个人事实</strong>${helpInfo('事实确认要求','内容须逐字来自已保存草稿。先保存修正，再核对用途与范围；未勾选确认不引用。')}</div><div class="field-grid"><label class="field">事实名称<input class="input" data-input="material-label" value="${esc(materialsState.label)}" maxlength="120" placeholder="例如：项目经历"/></label><label class="field">用途<select class="input" data-change="material-purpose"><option value="reply" ${materialsState.purpose==='reply'?'selected':''}>辅助回复</option><option value="preparation" ${materialsState.purpose==='preparation'?'selected':''}>本人面试准备</option></select></label></div><label class="field">事实内容<textarea class="textarea" data-input="material-value" maxlength="4000" style="min-height:85px">${esc(materialsState.value)}</textarea></label><div class="field-grid"><label class="field">适用平台<select class="input" data-change="material-platform">${[['all','跨平台'],['boss','BOSS 直聘'],['zhaopin','智联招聘']].map(([key,label])=>`<option value="${key}" ${materialsState.platform===key?'selected':''}>${label}</option>`).join('')}</select></label><label class="field">适用范围<input class="input" data-input="material-context" value="${esc(materialsState.context)}" maxlength="240" placeholder="* 表示全部对话；或 conversation:42"/></label></div>
          ${conflicts.length?`<div class="stack-sm"><p class="sub">同名既有事实如下；存在重叠冲突时须明确选择替代，不自动拼接：</p>${conflicts.map(item=>`<label class="check-label"><input type="checkbox" data-change="material-replace:${item.id}:${item.version}" ${materialsState.supersedes.some(ref=>ref.id===item.id)?'checked':''}/><span>替代「${esc(item.value)}」· ${esc(item.scope.platform)} / ${esc(item.scope.context)}；旧版本保留</span></label>`).join('')}</div>`:''}
          <label class="check-label"><input type="checkbox" data-change="material-confirm" ${materialsState.confirmed?'checked':''}/><span>我确认该内容真实，并同意仅按上述用途、平台与范围引用</span></label><div><button class="btn btn-sm btn-primary" data-action="material-confirm" ${!materialsState.confirmed||!editor.version||editorDirty||materialsState.busy?'disabled':''}>确认并保存这条个人事实</button></div></div></div>`:'<p class="sub">选择资料版本，或手工补充</p>'}
          <div class="review-section stack-sm"><strong>当前可复用事实（${materialsState.reusable.length}）</strong>${materialsState.reusable.map(item=>`<div class="list-row" style="padding:12px 0"><div class="grow"><strong>${esc(item.label)}</strong><p class="sub">${esc(item.value)}</p><details class="content-disclosure"><summary class="muted">来源与范围</summary><p class="muted">事实 v${item.version} · 资料 v${item.materialVersion} · ${esc(item.source.kind==='attachment'?item.source.name:item.source.label)} · ${esc(item.scope.purpose)} / ${esc(item.scope.platform)} / ${esc(item.scope.context)}</p></details></div><button class="btn btn-sm" data-action="material-withdraw:${item.id}:${item.version}" ${materialsState.busy?'disabled':''}>撤回后续引用</button></div>`).join('')||'<p class="sub">暂无已确认事实</p>'}<details class="content-disclosure"><summary>历史事实与来源 · ${materialsState.facts.length}</summary><p class="muted">撤回与换版不改变历史执行依据。</p>${materialsState.facts.map(item=>`<div class="review-section"><strong>${esc(item.label)} · 事实 v${item.version}</strong><p class="sub">${esc(item.value)}</p><p class="muted">${esc(item.source.kind==='attachment'?item.source.name:item.source.label)} · 资料 v${item.materialVersion} · ${esc(item.scope.purpose)} / ${esc(item.scope.platform)} / ${esc(item.scope.context)} · ${esc(new Date(item.confirmedAt).toLocaleString())} · ${item.status==='withdrawn'?'已撤回':materialsState.reusable.some(current=>current.id===item.id&&current.version===item.version)?'当前可引用':'历史版本 / 已被替代'}</p><button class="btn btn-sm" data-action="material-basis:${item.materialId}:${item.materialVersion}">查看该版本资料依据</button></div>`).join('')||'<p class="sub">暂无历史事实。</p>'}</details></div>
        </div>`;
      }
      function renderRealToday(){
        const current=latestBoss(),ready=!!current?.prerequisite?.ready,initial=!bossState.records.length;
        const rows=items=>items.map(item=>`<article class="list-row"><div class="grow"><div class="row-wrap">${/BOSS/i.test(item.source)?platformTag('BOSS 直聘'):/受控/.test(item.source)?platformTag('受控合成'):''}<strong class="entity-company">${esc(item.title)}</strong>${helpInfo('事项来源',esc(item.source))}</div><p class="sub">${esc(item.description)}</p></div><div class="row-wrap today-actions"><button class="btn btn-sm" data-action="today-go:${item.key}">去处理</button>${item.kind!=='unknown'?`<button class="btn btn-sm" data-action="today-defer:${item.key}">${item.deferred?'恢复提醒':'稍后'}</button>`:'<span class="badge warn">待核对</span>'}</div></article>`).join('');
        return `<div class="section-title"><div><h2>今日推进</h2></div><div class="row-wrap"><button class="btn btn-sm" data-action="goto-tab:interviews">记录面试</button><button class="btn btn-sm" data-action="goto-tab:tasks">查看任务</button><button class="btn btn-sm btn-ghost" data-action="reload-today">${icon('refresh',14)} 刷新事项</button></div></div>
          <div class="banner ${initial?'info':ready?'ok':'warn'}"><div class="banner-main"><span class="dot banner-dot"></span>${platformTag('BOSS 直聘')}<strong>${initial?'先准备简历与平台账号':ready?'账号与求职意向已核对':'身份或求职意向待核对'}</strong></div><button class="btn btn-sm" data-action="goto-tab:settings">${initial?'准备资料与账号':'检查平台前提'}</button></div>
          ${todayState.error?`<p class="field-error" role="alert">${esc(todayState.error)}</p>`:''}<section class="surface"><div class="surface-head"><h3>待本人处理</h3><span class="badge brand">${todayState.items.filter(item=>!item.deferred).length} 项</span></div>${!todayState.loaded?'<p class="surface-pad sub">正在载入真实记录…</p>':rows(todayState.items.filter(item=>!item.deferred))||'<p class="surface-pad sub">暂无待处理事项</p>'}${todayState.items.some(item=>item.deferred)?`<details class="surface-pad"><summary>稍后查看</summary>${rows(todayState.items.filter(item=>item.deferred))}</details>`:''}</section>`;
      }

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
        try{const record=await callHost('tasks/create',{id:crypto.randomUUID(),mode:tasksState.mode,...(tasksState.planId?{planId:tasksState.planId}:{}),...(previousId?{previousId}:{})});if(!disposed){tasksState.records=[record,...tasksState.records];tasksState.error='';loadToday();}}
        catch(error){if(!disposed)tasksState.error=error.message;}
        finally{if(!disposed)render();}
      }
      async function taskOperation(operation,id,index){
        if(['run','reconcile'].includes(operation)){if(tasksState.running)return;tasksState.running=id;}
        tasksState.error='';render();
        try{const record=await callHost('tasks/'+operation,{id,...(index===undefined?{}:{index})});if(!disposed)tasksState.records=tasksState.records.map(item=>item.id===id?record:item);}
        catch(error){if(!disposed)tasksState.error=error.message;}
        finally{if(!disposed){if(['run','reconcile'].includes(operation))tasksState.running=null;loadToday();render();}}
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
        return {ready:'连接已验证','not-installed':'未安装',incompatible:'版本不兼容',disconnected:'连接未就绪',error:result.version?'已安装 · 待验证':'检测失败'}[result.status];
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
          if(state.tab==='jobs'){applicationState.attachment=record.id+':'+record.version;applicationState.confirm=null;applicationState.approved=false;}
          // The original is already saved: a parsing problem must not read as a failed import.
          try{
            const material=await callHost('materials/parse',{id:crypto.randomUUID(),reference:{id:record.id,version:record.version}});if(disposed)return;
            resumesState.message=material.state==='draft'?`已导入「${record.name}」并读出正文。`:`已导入「${record.name}」，但正文未读出：${material.error}`;
          }catch(error){if(!disposed)resumesState.message=`已导入「${record.name}」，但正文未读出：${error.message}`;}
          if(!disposed)await loadMaterials();
        }catch(error){if(!disposed)resumesState.error='附件导入未确认。已有版本保留，请重新载入核对。'+error.message;}
        finally{if(!disposed){resumesState.importing=false;render();}}
      }
      async function loadModel(){
        try{const model=await callHost('rules/model',{});if(disposed)return;plansState.model=model;}
        catch{if(!disposed)plansState.model=null;}
        if(!disposed)render();
      }
      function effortOptions(){
        const names={off:'关闭',low:'低',medium:'中',high:'高',max:'最高'},label=item=>names[item.id]||item.name||item.id;
        const model=plansState.model,efforts=model?.efforts||[],current=plansState.rulesDraft.reasoningEffort||'';
        const inherited=model?.inherited&&label(efforts.find(item=>item.id===model.inherited)||{id:model.inherited});
        const options=[['','跟随 DSH'+(inherited?`（${inherited}）`:'')],...efforts.map(item=>[item.id,label(item)])];
        if(current&&!efforts.some(item=>item.id===current))options.push([current,label({id:current})+(model?'（当前模型不支持）':'')]);
        return options.map(([value,text])=>`<option value="${esc(value)}" ${current===value?'selected':''}>${esc(text)}</option>`).join('');
      }
      async function loadPlans(){
        loadModel();
        if(plansState.loading && plansState.loaded)return;
        plansState.loading=true;plansState.error='';
        try{
          const result=await callHost('plans/list',{});if(disposed)return;
          plansState.scope=result.scope;plansState.rules=result.rules;plansState.records=result.plans;plansState.principles=result.principles;
          if(!plansState.rulesDraft)plansState.rulesDraft={...structuredClone(result.rules),aiPreferences:structuredClone(result.rules.aiPreferences||{tone:'natural',openingLength:'short',supplements:{screening:'',opening:'',reply:'',review:'',resume:''}})};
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
        if(d.greetings?.some(item=>!item.fit.trim()||!item.text.trim())){plansState.error='请填写每条招呼语的适用岗位和正文，或移除空白项。';render();return;}
        plansState.saving=true;plansState.error='';render();
        try{
          const record=await callHost('rules/save',{rules:{actionScope:d.actionScope,maxBatch:Number(d.maxBatch),maxFollowUps:Number(d.maxFollowUps),exclusions:[...d.exclusions],replyRules:[...d.replyRules],aiPreferences:d.aiPreferences,...(d.greetings?.length?{greetings:d.greetings}:{}),...(d.reasoningEffort?{reasoningEffort:d.reasoningEffort}:{})},expectedRevision:plansState.rules.revision,scopeConfirmed:true});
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
        const issues = ['招聘平台投递尚未接入'];
        if(platform==='BOSS 直聘'&&!latestBoss()?.prerequisite?.ready)issues.push('BOSS 账号或意向未完成真实核对');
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
        const bossIntent=latestBoss()?.observation?.intentState,bossTone=intentBadgeTone(bossIntent);
        return `<div class="jw-live-bar" role="region" aria-label="前台执行与平台状态"><div class="jw-status-group">
          <span class="jw-status-item"><span class="jw-status-name">Ego</span><button type="button" class="badge ${browserState.result?.status==='ready'?'ok':'warn'}" data-action="goto-tab:settings" title="查看 Ego 检测结果与重新检测">${esc(browserLabel())}</button></span>
          ${PLATFORMS.map(platform=>platform==='BOSS 直聘'
            ? `<span class="jw-status-item"><span class="jw-status-name">BOSS 直聘</span><button type="button" class="badge ${bossTone}" data-action="goto-tab:settings" title="核对 BOSS 直聘账号与求职意向">${esc(intentLabel(bossIntent))}</button></span>`
            : `<span class="jw-status-item"><span class="jw-status-name">智联招聘</span><button type="button" class="badge muted" data-action="goto-tab:settings" title="查看平台接入状态">尚未接入</button></span>`
          ).join('')}
        </div><div class="row-wrap">${tasksState.running?`<span class="badge brand" role="status">受控任务执行中</span><button type="button" class="btn btn-sm" data-action="task-op:pause:${tasksState.running}">暂停派发</button><button type="button" class="btn btn-sm" data-action="goto-tab:tasks">查看任务</button>`:helpInfo('前台操作边界','岗位与对话保存至 DSH。对外动作须核对具体对象、内容与范围；检测、重连与保存不会自动执行。离开前台会停止新派发，已发动作无法撤回。')}</div></div>`;
      }

      /* -------------------- Tab 1: 今日推进 -------------------- */
      function renderToday() { return renderRealToday(); }

      /* -------------------- Tab 2: 岗位与投递 -------------------- */
      const applicationState={loaded:false,busy:false,error:'',environment:'live',jobs:[],runs:[],selected:[],active:null,actions:['contact'],attachment:'',confirm:null,approved:false,mode:'none',view:'current',scopeKey:'',filters:{education:'',experience:'',keyword:''}};
      const controlledAccountId='c0000000-0000-4000-8000-000000000001';
      const openingState={drafts:[],generations:[],running:null,sending:null,confirm:null,error:'',edits:new Map()};
      const openingDispatched=jobId=>openingState.drafts.find(item=>item.jobId===jobId&&['sending','sent','unknown'].includes(item.state));
      const jobSalary=value=>/[\p{Co}\uFFFD\u25A1]/u.test(value||'')||!value?'薪资待核对':value;
      async function loadOpenings(){try{const value=await callHost('openings/list',{});if(!disposed)Object.assign(openingState,value);}catch(error){if(!disposed)openingState.error=error.message;}}
      async function openingOperation(operation,payload){
        if((openingState.running||openingState.sending)&&operation!=='cancel')return;
        openingState.error='';openingState.confirm=null;if(operation==='generate')openingState.running=payload.id;if(operation==='send')openingState.sending=payload.id;render();
        try{
          const result=await callHost('openings/'+operation,payload);if(disposed)return;await loadOpenings();await loadApplications();
          const unread=operation==='generate'?(result.rows||[]).filter(row=>row.state==='failed'&&!row.draftId).length:0;
          if(unread)openingState.error=unread+' 个岗位未能读取。请在「平台与规则」重新打开 BOSS 并核对账号后重试。';
        }
        catch(error){if(!disposed)openingState.error=error.message;}
        finally{if(!disposed){if(operation==='generate')openingState.running=null;if(operation==='send'){openingState.sending=null;await loadOpenings();}render();}}
      }
      const fitState={running:null,assessments:[],decisions:[],error:'',message:'',notes:new Map()};
      const fitLabel={contact:'沟通',saved:'收藏',skipped:'跳过'};
      const fitDecided={contact:'准备沟通',saved:'已收藏',skipped:'已跳过'};
      const fitOf=job=>fitState.assessments.find(item=>item.jobId===job.id);
      const fitDecision=job=>fitState.decisions.find(item=>item.jobId===job.id&&item.choice);
      const fitChoice=job=>fitDecision(job)?.choice||fitOf(job)?.suggestion||'';
      async function loadFit(){try{const value=await callHost('fit/list',{});if(!disposed)Object.assign(fitState,{assessments:value.assessments,decisions:value.decisions});}catch(error){if(!disposed)fitState.error=error.message;}}
      async function assessFit(jobIds){
        if(fitState.running||openingState.running||applicationState.busy||!jobIds.length)return;
        const id=crypto.randomUUID();Object.assign(fitState,{running:id,error:'',message:''});render();
        // Rows appear as each position finishes; the timer only reads local records.
        const timer=setInterval(async()=>{await loadFit();if(!disposed&&fitState.running===id)render();},3000);
        try{const value=await callHost('fit/assess',{id,jobIds});if(!disposed){fitState.message=[value.notice,value.stopped||(value.failed?value.failed+' 个岗位未完成，可单独重试。':'')].filter(Boolean).join(' ');}}
        catch(error){if(!disposed)fitState.error=error.message;}
        finally{clearInterval(timer);if(!disposed){fitState.running=null;await loadApplications();}}
      }
      let fitWrites=Promise.resolve();
      const decideFit=(jobId,choice,noteOnly)=>fitWrites=fitWrites.then(()=>writeFitDecision(jobId,choice,noteOnly));
      async function writeFitDecision(jobId,choice,noteOnly=false){
        const previous=fitState.decisions.find(item=>item.jobId===jobId),next=noteOnly?previous?.choice:previous?.choice===choice?null:choice;fitState.error='';
        if(noteOnly&&!next)return;
        try{
          await callHost('fit/decide',{jobId,expectedRevision:previous?.revision||0,choice:next,note:fitState.notes.get(jobId)??previous?.note??''});if(disposed)return;
          if(noteOnly){await loadFit();return;}
          const s=applicationState;s.confirm=null;s.approved=false;if(next==='skipped')s.selected=s.selected.filter(id=>id!==jobId);
        }catch(error){if(!disposed)fitState.error=error.message;}
        await loadFit();if(!disposed)render();
      }
      // Skipped rows leave the default list; suggestions alone never hide a position.
      function arrangeFitJobs(jobs,filter){
        const shown=jobs.filter(job=>filter?filter==='unread'?!fitChoice(job):fitChoice(job)===filter:fitDecision(job)?.choice!=='skipped');
        const order={contact:0,'':100,saved:200,skipped:300},score=job=>order[fitChoice(job)]+(fitOf(job)?.rank||0);
        return shown.map((job,index)=>({job,index})).sort((a,b)=>score(a.job)-score(b.job)||a.index-b.index).map(item=>item.job);
      }
      function fitTargets(jobs,selected){
        const limit=Math.min(20,plansState.rules?.maxBatch||10);
        return selected.length?selected:jobs.filter(job=>!job.ended&&!fitDecision(job)&&fitOf(job)?.state!=='ready').slice(0,limit).map(job=>job.id);
      }
      function fitBadges(job){
        const sent=openingDispatched(job.id);if(sent)return `<span class="badge ${sent.state==='sent'?'ok':'warn'}">${{sending:'正在发送',sent:'已发送',unknown:'发送待核对'}[sent.state]}</span>`;
        const record=fitOf(job),decision=fitDecision(job),choice=fitChoice(job),tone={contact:'ok',saved:'brand',skipped:'muted'}[choice];
        return (record?.state==='running'?'<span class="badge muted">判断中</span>':choice?`<span class="badge ${tone}">${decision?fitDecided[choice]:'建议'+fitLabel[choice]}</span>`:record?.state==='failed'?'<span class="badge warn">判断未完成</span>':'')+(['possible','high'].includes(record?.outsourcing?.level)?'<span class="badge warn">疑似外包</span>':'')+(record?.degree?`<span class="badge warn">要求${esc(record.degree.level)}</span>`:'')+(record?.better?.length?'<span class="badge warn">有更合适的</span>':'');
      }
      function renderFitDecision(job){
        const record=fitOf(job),decision=fitDecision(job),result=record?.result,busy=fitState.running||openingState.running||applicationState.busy,undecided=!decision&&!record?.suggestion;
        return `<div class="job-block job-decision">${fitState.error?`<p class="field-error" role="alert">${esc(fitState.error)}</p>`:''}
          <div class="between row-wrap"><div class="row-wrap">${fitBadges(job)}<label class="job-mark">标记<select class="select" aria-label="标记此岗位" data-change="fit-mark:${job.id}" ${busy?'disabled':''}>${[['','未标记'],['contact','想沟通'],['saved','先收藏'],['skipped','不考虑']].map(([value,label])=>`<option value="${value}" ${(decision?.choice||'')===value?'selected':''}>${label}</option>`).join('')}</select></label></div><button type="button" class="btn ${undecided?'btn-primary':'btn-ghost'}" data-action="fit-assess:${job.id}" ${busy||job.ended?'disabled':''}>${result?'重新判断':'判断合适度'}</button></div>
          ${decision?`<label class="job-note">备注<input class="input" maxlength="400" aria-label="岗位决定备注" value="${esc(fitState.notes.get(job.id)??decision.note??'')}" data-input="fit-note:${job.id}" data-change="fit-note:${job.id}"></label>`:''}</div>`;
      }
      function renderFit(job){
        const record=fitOf(job),result=record?.result;
        const siblings=applicationState.jobs.filter(item=>item.id!==job.id&&item.environment===job.environment&&item.accountRecordId===job.accountRecordId&&item.company&&item.company===job.company&&!item.ended),better=(record?.better||[]).map(id=>applicationState.jobs.find(item=>item.id===id)).filter(Boolean);
        const list=(title,items)=>items.length?`<div><h4>${title}</h4><ul>${items.map(item=>'<li>'+item+'</li>').join('')}</ul></div>`:'';
        const links=(title,items)=>items.length?`<div class="row-wrap"><strong>${title}</strong>${items.slice(0,5).map(item=>`<button class="btn-link" data-action="application-select:${item.id}">${esc(item.title)} · ${esc(jobSalary(item.salary))}</button>`).join('')}</div>`:'';
        const direction={primary:'主攻方向',adjacent:'可衔接主攻',fallback:'备选方向',unrelated:'方向无关'};
        const body=(result?`<div class="job-verdict"><p>${esc(result.summary)}</p><p class="sub">${esc(result.reason)}</p></div>
          <div class="job-compare">${list('对得上',result.matches.map(item=>esc(item.requirement)+'<p class="sub">'+esc(item.evidence)+'</p>'))}${list('有差距',result.gaps.map(item=>esc(item.requirement)+(item.level==='plus'?' <span class="badge muted">加分项</span>':'')))}${list('要留意',[...(record.degree?['学历要求：'+esc(record.degree.quote)]:[]),...result.cautions.map(item=>esc(item.text)+'<p class="sub">'+esc(item.quote)+'</p>'),...(['possible','high'].includes(record.outsourcing.level)?['疑似外包：'+esc(record.outsourcing.clues.join('、'))]:[])])}</div>
          ${record.basis.resume?`<p class="muted">对照：${esc(record.basis.resume.name)}${record.basis.resume.at?' · '+esc(new Date(record.basis.resume.at).toLocaleDateString()):''}${result.omitted?` · ${result.omitted} 条缺少原文依据，已略去`:''}</p>`:''}${record.basis.resume||record.basis.facts?.length?'':'<div class="row-wrap"><p class="field-error">没有可读的简历正文，未比较经历。</p><button class="btn btn-sm" data-action="real-import">导入本地简历</button></div>'}${record.stale?'<p class="field-error">岗位描述已变化，请重新判断。</p>':''}`:record?.reason?`<p class="field-error">${esc(record.reason)}</p>`:'')+links('更合适的',better)+links('同公司',siblings);
        return body?`<div class="job-block stack" data-job-fit>${result?`<div class="row-wrap"><h4>为什么</h4><span class="badge muted">${direction[result.direction]}</span></div>`:''}${body}</div>`:'';
      }
      function renderOpeningDrafts(job){
        const records=openingState.drafts.filter(item=>item.jobId===job.id),done=openingDispatched(job.id),draft=done||records[0],busy=openingState.running||openingState.sending||fitState.running||applicationState.busy;
        if(done)return `<div class="job-block stack-sm" data-opening-editor><div class="row-wrap"><h4>招呼语</h4><span class="muted num">${esc(new Date(done.updatedAt).toLocaleString())}</span></div><p class="job-description">${esc(done.text)}</p>${done.state==='sending'?'<p class="sub" role="status">正在 Ego 中发送，请保持页面可见</p>':done.reason?`<p class="${done.state==='unknown'?'field-error':'sub'}">${esc(done.reason)}</p>`:''}${done.state==='unknown'?`<div class="row-wrap"><a class="btn" href="https://www.zhipin.com/web/geek/chat" target="_blank" rel="noreferrer">打开 BOSS 聊天</a><button class="btn" data-action="opening-resolve:${done.id}:true">已发出</button><button class="btn" data-action="opening-resolve:${done.id}:false">没有发出</button></div>`:''}</div>${renderJobReply(job)}`;
        // Once both sides have a chat, a first greeting no longer applies.
        const chatted=conversationState.records.some(item=>item.environment===job.environment&&item.jobUrl===job.url&&item.thread?.messages.some(message=>message.direction!=='system'));
        if(chatted||!draft&&fitChoice(job)!=='contact'||job.ended)return renderJobReply(job);
        const greetings=plansState.rules?.greetings||[],writing=draft?.state==='generating';
        return `<div class="job-block stack-sm" data-opening-editor><div class="between row-wrap"><div class="row-wrap"><h4>招呼语</h4>${draft&&draft.state!=='prepared'?`<span class="badge ${writing?'muted':'warn'}">${esc({generating:'正在准备',decision:'待本人补充',failed:'未完成',cancelled:'已停止'}[draft.state])}</span>`:''}</div>${greetings.length>1&&draft&&!writing?`<select class="select" aria-label="换用招呼语" data-change="opening-greeting:${draft.id}">${[['','换一条'],...greetings.map(item=>[item.id,item.fit])].map(([value,label])=>`<option value="${value}">${esc(label)}</option>`).join('')}</select>`:''}</div>
          ${openingState.error?`<p class="field-error" role="alert">${esc(openingState.error)}</p>`:''}
          ${draft?`${draft.questions.length?`<ul>${draft.questions.map(question=>`<li>${esc(question)}</li>`).join('')}</ul>`:''}${draft.reason?`<p class="field-error">${esc(draft.reason)}</p>`:''}<textarea class="textarea" rows="6" maxlength="5000" aria-label="招呼语正文" data-input="opening-text:${draft.id}">${esc(openingState.edits.get(draft.id)??draft.text)}</textarea>${openingState.confirm===draft.id?`<div class="job-confirm" role="group" aria-label="确认发送"><p>发给 <strong>${esc([job.company,job.recruiter?.name].filter(Boolean).join(' · '))}</strong>，以上全文发出后无法撤回。</p><div class="row-wrap"><button class="btn btn-primary" data-action="opening-send:${draft.id}" ${busy?'disabled':''}>确认发送</button><button class="btn" data-action="opening-confirm:">取消</button></div></div>`:''}<div class="row-wrap">${openingState.confirm===draft.id?'':`<button class="btn btn-primary" data-action="opening-confirm:${draft.id}" ${busy||writing?'disabled':''}>发送…</button>`}<button class="btn" data-action="opening-go:${draft.id}" title="复制这段文字并打开岗位页，由你在 BOSS 发送" ${writing?'disabled':''}>复制并前往 BOSS ${icon('external',14)}</button><button class="btn" data-action="opening-save:${draft.id}" ${busy||writing?'disabled':''}>保存编辑</button><button class="btn btn-ghost" data-action="opening-rewrite:${draft.id}" ${busy?'disabled':''}>重新生成</button></div><details class="content-disclosure" data-keep="opening:${job.id}"><summary>生成依据与历史 · ${records.length}</summary><p class="muted" style="overflow-wrap:anywhere">${draft.author==='user'?'本人编辑':'AI 草稿'} · ${esc(draft.basis.model.provider+' / '+draft.basis.model.model)} · ${esc(draft.basis.principles.digest)} · JD ${esc(draft.basis.jdDigest)}</p>${draft.basis.facts.map(fact=>`<p class="sub">${esc(fact.label)} · v${fact.version}：${esc(fact.value)}</p>`).join('')}${records.slice(1).map(item=>`<details><summary>${esc(new Date(item.createdAt).toLocaleString())}</summary><p class="sub">${esc(item.text||item.questions.join('；')||item.reason)}</p></details>`).join('')}</details>`:`<button class="btn btn-primary" data-action="opening-one:${job.id}" ${busy?'disabled':''}>准备招呼语</button>`}</div>`;
      }
      function jobSourceForScope(job,account,intent){
        return account&&intent&&job.accountRecordId===account.id?[...(job.querySources||[])].reverse().find(source=>source.query.accountRecordId===account.id&&source.query.accountObservationId===(account.accountObservationId||null)&&['key','role','city','salary'].every(key=>source.query.intent[key]===intent[key])):undefined;
      }
      function jobMatchesScope(job,account,intent){
        return !!jobSourceForScope(job,account,intent);
      }
      const actionLabel=kind=>({contact:'发起沟通',online:'发送在线简历',attachment:'发送附件'}[kind]);
      const outcomeLabel=status=>({'not-requested':'未请求',pending:'待执行',existing:'已有记录 · 未重发',success:'已核实',unknown:'结果未知',blocked:'未完成',prepared:'待本人确认',running:'正在执行',paused:'已暂停',finished:'已完成',cancelled:'已取消'}[status]||status);
      async function loadApplications(){try{const value=await callHost('applications/list',{});await loadOpenings();await loadFit();if(!disposed){Object.assign(applicationState,value,{loaded:true});render();}}catch(error){applicationState.error=error.message;render();}}
      async function applicationOperation(operation,payload){
        if((applicationState.busy||openingState.running)&&!['stop'].includes(operation))return;
        const current=latestBoss(),s=applicationState;
        const selectionKey=JSON.stringify([s.scopeKey,s.view,s.filters,s.selected]);
        s.busy=true;s.error='';render();
        try{
          if(operation==='collect'||operation==='attachments'){
            if(s.environment==='controlled')await callHost('applications/controlled',{mode:s.mode});
            if(s.environment==='live'&&!current)throw Error('先在平台与规则打开并读取 BOSS 账号。');
            payload={accountRecordId:s.environment==='controlled'?controlledAccountId:current.id,environment:s.environment};
          }
          const value=await callHost('applications/'+operation,payload||{});
          if(disposed)return;
          if(operation==='prepare'){s.confirm=selectionKey===JSON.stringify([s.scopeKey,s.view,s.filters,s.selected])?value.id:null;s.approved=false;}
          if(operation==='run')s.approved=false;
          await loadApplications();loadConversations();if(operation==='attachments')await loadResumes();await loadToday();
        }catch(error){if(!disposed)s.error=error.message;}
        finally{if(!disposed){s.busy=false;render();}}
      }
      function filterLocalJobs(jobs,filters={}){
        const terms=(filters.keyword||'').trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
        return jobs.filter(job=>(!filters.education||job.education===filters.education)&&(!filters.experience||job.experience===filters.experience)&&terms.every(term=>[job.title,job.company,job.location,...(job.tags||[])].filter(Boolean).join(' ').toLocaleLowerCase().includes(term)));
      }
      function updateLocalJobFilters(key,value){
        const s=applicationState;
        if(key==='reset')s.filters={fit:'',education:'',experience:'',keyword:''};else (s.filters??={education:'',experience:'',keyword:''})[key]=value;
        s.confirm=null;s.approved=false;s.active=null;
        // renderJobs prunes selection to visible, current-intent rows before actions.
        render();
      }
      function renderJobMetadata(job){
        const meta=job.companyMeta,person=job.recruiter,line=values=>values.filter(Boolean).map(esc).join(' · ');
        return `<div data-job-metadata><p class="sub"><strong class="entity-company">${esc(job.company||'公司未读出')}</strong> · ${line([job.location,job.experience,job.education])}</p><p class="muted">${line([meta?.industry,meta?.size,meta?.funding,...(job.tags||[])])}</p><p class="muted">${line([person?.name,person?.title,job.activity])}${person||job.activity?' · ':''}<a href="${esc(job.url)}" target="_blank" rel="noreferrer">BOSS 岗位页</a></p></div>`;
      }
      function renderJobs(){
        const s=applicationState,account=s.environment==='controlled'?{id:controlledAccountId,accountObservationId:controlledAccountId}:latestBoss(),intent=s.environment==='controlled'?{key:'fixture-intent',role:'合成职位',city:'合成城市',salary:'面议'}:account?.observation?.intents.find(item=>item.key===account.selectedIntent);
        const scopeKey=JSON.stringify([s.environment,account?.id,account?.accountObservationId,intent]);
        if(s.scopeKey!==scopeKey){s.scopeKey=scopeKey;s.selected=[];s.confirm=null;s.approved=false;s.active=null;s.view='current';s.filters={education:'',experience:'',keyword:''};}
        const past=s.view==='history',scoped=s.jobs.filter(item=>item.environment===s.environment),current=scoped.filter(item=>jobMatchesScope(item,account,intent)),history=scoped.filter(item=>!jobMatchesScope(item,account,intent)),allJobs=past?history:current,filters=s.filters||{},matched=filterLocalJobs(allJobs,filters),jobs=arrangeFitJobs(matched,filters.fit),job=jobs.find(item=>item.id===s.active)||jobs[0];
        const selection=past?[]:s.selected.filter(id=>jobs.some(item=>item.id===id&&!item.ended));
        if(selection.length!==s.selected.length){s.confirm=null;s.approved=false;}s.selected=selection;
        const working=!!(fitState.running||openingState.running||openingState.sending||s.busy),unread=past?[]:fitTargets(jobs,[]),targets=past?[]:fitTargets(jobs,s.selected);
        const narrowed=[filters.education,filters.experience,past].filter(Boolean).length,filterActive=!!(filters.fit||filters.education||filters.experience||filters.keyword?.trim());
        const filterOptions=key=>[...new Set(allJobs.map(item=>item[key]).filter(Boolean).concat(filters[key]?[filters[key]]:[]))].sort((a,b)=>a.localeCompare(b,'zh-CN'));
        const sources=resumesState.records.filter(item=>item.origin==='workbench-upload'||item.origin==='platform-attachment'&&item.accountId===(s.environment==='controlled'?controlledAccountId:account?.id));
        const runs=s.runs.filter(item=>item.environment===s.environment),proposal=runs.find(item=>item.id===s.confirm&&item.accountRecordId===account?.id),source=proposal&&resumesState.records.find(item=>item.id===proposal.basis.attachment?.id&&item.version===proposal.basis.attachment?.version);
        const row=item=>{
          const querySource=past?item.querySources?.at(-1):jobSourceForScope(item,account,intent),active=item.id===job?.id;
          return `<li class="job-row ${active?'selected':''}"><label class="job-check"><input type="checkbox" aria-label="选择 ${esc(item.title)}" data-change="application-target:${item.id}" ${s.selected.includes(item.id)?'checked':''} ${item.ended||past?'disabled':''}></label><button type="button" class="job-open" data-action="application-select:${item.id}" aria-current="${active}"${querySource?.salary?.status==='not-applied'?' title="平台未按薪资筛选此岗位"':''}><span class="job-line"><strong>${esc(item.title)}</strong><span class="job-salary">${esc(jobSalary(item.salary))}</span></span><span class="job-sub">${esc([item.company||'公司未读出',item.location].filter(Boolean).join(' · '))}</span><span class="job-badges">${fitBadges(item)}${item.ended?'<span class="badge muted">机会已结束</span>':''}</span></button></li>`;
        };
        const receipts=job?runs.filter(run=>run.targets.some(target=>target.jobId===job.id)):[];
        const stages=[['','全部'],['contact','沟通'],['saved','收藏'],['unread','未判断'],['skipped','跳过']];
        return `<div class="jobs-head"><div class="jobs-title"><h2>岗位与投递</h2><button type="button" class="btn-link" data-action="goto-tab:settings" title="在平台与规则中更改">${s.environment==='controlled'?'合成职位 · 合成城市 · 面议':esc(intent?[intent.role,intent.city,intent.salary].filter(Boolean).join(' · '):'选择求职意向')}</button>${s.environment==='controlled'?'<span class="badge warn">合成环境</span>':account?.identityConfirmedAt?'':'<span class="badge warn">身份待本人核对</span>'}</div>
          <div class="row-wrap">${fitState.running?'<span class="sub" role="status">正在逐个判断岗位</span><button class="btn" data-action="fit-cancel">停止判断</button>':openingState.running?'<span class="sub" role="status">正在准备招呼语</span><button class="btn" data-action="opening-cancel">停止</button>':openingState.sending?'<span class="sub" role="status">正在 Ego 中发送，请保持页面可见</span>':s.busy?'<span class="sub" role="status">正在处理，请保持 Ego 页面可见</span>':''}<button class="btn btn-ghost" data-action="application-reload">刷新记录</button><button class="btn ${unread.length?'':'btn-primary'}" data-action="application-collect" ${s.busy?'disabled':''}>读取 BOSS 岗位</button>${unread.length?`<button class="btn btn-primary" data-action="fit-unread" ${working?'disabled':''}>判断未看岗位 · ${unread.length}</button>`:''}</div></div>
        ${s.error?`<div class="banner warn" role="alert"><span class="banner-main"><span class="dot banner-dot"></span><span>${esc(s.error)}</span></span></div>`:''}${fitState.message?`<div class="banner warn" role="status"><span class="banner-main">${esc(fitState.message)}</span></div>`:''}
        <div class="jobs-split"><section class="surface jobs-pane" aria-label="岗位列表"><div class="jobs-tools">
          <div class="job-stages" role="group" aria-label="按决定查看">${stages.map(([value,label])=>`<button type="button" data-action="job-stage:${value}" aria-pressed="${(filters.fit||'')===value}">${label}<span class="num">${arrangeFitJobs(matched,value).length}</span></button>`).join('')}</div>
          <div class="job-search"><input class="input" type="search" maxlength="160" aria-label="本地关键词筛选" placeholder="搜索职位、公司、技能、地点" value="${esc(filters.keyword||'')}" data-input="job-local-filter:keyword"><button type="button" class="btn" data-action="job-filter-toggle" aria-expanded="${!!s.filterOpen}">筛选${narrowed?' · '+narrowed:''}</button></div>
          ${s.filterOpen?`<div class="job-filter-fields">${[['education','学历'],['experience','经验']].map(([key,label])=>`<label class="field">${label}<select class="select" aria-label="本地${label}筛选" data-change="job-local-filter:${key}"><option value="">全部${label}</option>${filterOptions(key).map(value=>`<option value="${esc(value)}" ${filters[key]===value?'selected':''}>${esc(value)}</option>`).join('')}</select></label>`).join('')}<label class="field">范围<select class="select" aria-label="岗位范围" data-change="application-view"><option value="current" ${past?'':'selected'}>当前意向 · ${current.length}</option><option value="history" ${past?'selected':''}>历史 · ${history.length}</option></select></label></div>`:''}
          ${filterActive||past?`<div class="between"><span class="sub"><span data-local-job-count>${jobs.length} / ${allJobs.length}</span>${past?' · 历史岗位':''}</span>${filterActive?'<button class="btn-link" data-action="job-local-reset">清除筛选</button>':''}</div>`:''}</div>
          <ul class="job-list" data-scroll-keep="jobs">${jobs.map(row).join('')||`<li class="job-empty">${!s.loaded?'正在载入…':filterActive?'没有符合本地筛选的岗位':'暂无岗位，先读取 BOSS 岗位'}</li>`}</ul>
          ${s.selected.length?`<div class="job-bulk" role="group" aria-label="批量操作"><strong>已选 ${s.selected.length}</strong><button class="btn btn-sm" data-action="fit-batch" ${working||!targets.length?'disabled':''}>判断</button><button class="btn btn-sm" data-action="opening-batch" ${working?'disabled':''}>准备招呼语</button><button class="btn btn-sm btn-ghost" data-action="application-clear">取消选择</button></div>`:''}</section>
        <section class="surface job-detail" aria-label="岗位详情" data-scroll-keep="job:${job?.id||''}">${job?`<header class="job-detail-head"><div class="job-line"><h3>${esc(job.title)}</h3><span class="job-salary">${esc(jobSalary(job.salary))}</span></div>${renderJobMetadata(job)}${job.ended?`<p class="field-error">${esc(job.ended.reason)}</p>`:''}</header>
          ${renderFitDecision(job)}${renderOpeningDrafts(job)}${renderFit(job)}
          <div class="job-block"><details class="content-disclosure" data-keep="jd:${job.id}"><summary>岗位描述</summary><p class="job-description">${esc(job.detail?.description||'详情尚未读取')}</p></details></div>
          ${receipts.length?`<div class="job-block stack-sm"><h4>执行记录</h4>${receipts.map(run=>`<div id="application-${run.id}" class="stack-sm"><div class="row-wrap"><span class="badge ${run.state==='finished'?'ok':['unknown','blocked','paused'].includes(run.state)?'warn':run.state==='running'?'brand':''}">${esc(outcomeLabel(run.state))}</span><span class="muted num">${esc(new Date(run.createdAt).toLocaleString())}</span></div><div class="receipt-grid">${Object.entries(run.targets.find(target=>target.jobId===job.id).receipts).map(([kind,result])=>`<div class="receipt-cell"><strong>${actionLabel(kind)}</strong><div style="margin-top:4px"><span class="badge ${result.status==='success'?'ok':['unknown','blocked'].includes(result.status)?'warn':result.status==='existing'?'brand':'muted'}">${esc(outcomeLabel(result.status))}</span></div><p class="muted" style="margin-top:4px">${esc(result.reason)}</p></div>`).join('')}</div><p class="sub">${esc(run.reason)}</p><div class="row-wrap">${run.state==='unknown'?`<button class="btn btn-sm" data-action="application-reconcile:${run.id}">只读核对未知结果</button>`:''}${['prepared','paused'].includes(run.state)?`<button class="btn btn-sm" data-action="application-review:${run.id}">核对后继续</button>`:''}${!['finished','cancelled'].includes(run.state)?`<button class="btn btn-sm" data-action="application-stop:${run.id}:false">暂停</button><button class="btn btn-sm" data-action="application-stop:${run.id}:true">取消后续动作</button>`:''}</div></div>`).join('')}</div>`:''}
          <div class="job-block row-wrap"><button class="btn btn-sm" data-action="application-detail:${job.id}" ${s.busy?'disabled':''}>重新读取岗位</button><button class="btn btn-sm" data-action="application-end:${job.id}:${job.ended?'false':'true'}">${job.ended?'恢复此机会':'结束此机会'}</button></div>`:`<p class="job-empty">${allJobs.length?'此分类下没有岗位':'读取岗位后，在这里查看判断并准备招呼语'}</p>`}</section></div>
        <div class="jobs-extra"><details data-keep="job-batch" ${proposal?'open':''}><summary>附件与批量投递</summary><div class="surface surface-pad stack"><div class="stack-sm"><h3>本次投递 · ${s.selected.length} 个岗位</h3><div class="row-wrap">${['contact','online','attachment'].map(kind=>`<label class="check-label"><input type="checkbox" data-change="application-action:${kind}" ${s.actions.includes(kind)?'checked':''}> ${actionLabel(kind)}</label>`).join('')}</div><label class="field field-compact">附件版本<select class="select" data-change="application-source"><option value="">请选择，不自动替换</option>${sources.map(item=>`<option value="${item.id}:${item.version}" ${s.attachment===item.id+':'+item.version?'selected':''}>${esc((item.origin==='workbench-upload'?'工作台':'BOSS 账号')+' · '+item.name+' · v'+item.version+(item.selection?' · '+item.selection.description:''))}</option>`).join('')}</select></label><div class="row-wrap"><button class="btn" data-action="real-import" ${resumesState.importing||!resumesState.loaded?'disabled':''}>${resumesState.importing?'正在导入…':'导入本地简历'}</button><input type="file" id="real-resume-input" accept=".pdf,.doc,.docx" hidden /><button class="btn" data-action="application-attachments" ${s.busy?'disabled':''}>读取 BOSS 附件</button><button class="btn" data-action="application-prepare" ${s.busy||!s.selected.length||!s.actions.length?'disabled':''}>核对本次投递范围</button></div>${resumesState.error?`<p class="field-error" role="alert">${esc(resumesState.error)}</p>`:resumesState.message?`<p class="sub" role="status">${esc(resumesState.message)}</p>`:''}${s.environment==='live'?'<p class="field-error">真实 BOSS 暂不支持批量投递，请在岗位右侧逐条发送招呼语。</p>':''}</div>
          ${proposal?`<div class="stack-sm" id="application-confirm"><h3>确认本次具体岗位与动作</h3><p>${proposal.environment==='controlled'?'受控合成环境':'真实 BOSS 招聘方'} · ${proposal.targets.length} 个岗位</p><ul>${proposal.targets.map(target=>{const item=s.jobs.find(value=>value.id===target.jobId);return `<li>${esc(item?.company)} · ${esc(item?.title)} · ${esc(item?.salary)}</li>`;}).join('')}</ul><p>允许动作：${esc(proposal.basis.actions.map(actionLabel).join('、')||'仅收集，不发送')}</p><p>附件：${source?esc(source.name+' · v'+source.version+' · '+(source.origin==='workbench-upload'?'工作台':'BOSS 账号')):'未请求附件'}</p><label class="check-label"><input type="checkbox" data-change="application-approved" ${s.approved?'checked':''}> 我已核对以上具体目标、动作与来源，同意本次在线执行</label><div class="row-wrap"><button class="btn btn-primary" data-action="application-run:${proposal.id}" ${!s.approved||s.busy||!['prepared','paused'].includes(proposal.state)?'disabled':''}>确认并执行本次范围</button></div><p class="field-error">确认后将向以上岗位执行所选动作；已发送内容无法撤回。</p></div>`:''}</div></details>
        <details data-keep="job-environment" ${s.environment==='controlled'?'open':''}><summary>测试环境</summary><div class="surface surface-pad row-wrap"><label class="field">数据环境<select class="select" data-change="application-environment"><option value="live" ${s.environment==='live'?'selected':''}>真实 BOSS</option><option value="controlled" ${s.environment==='controlled'?'selected':''}>受控合成页面</option></select></label><label class="field">受控故障<select class="select" data-change="application-mode">${[['none','正常'],['lost-ack','回执丢失'],['lost-ack-no-save','未保存且回执丢失'],['failure','动作失败'],['account-change','账号变化']].map(([key,label])=>`<option value="${key}" ${s.mode===key?'selected':''}>${label}</option>`).join('')}</select></label></div></details></div>`;
      }

      /* -------------------- Tab 3: 沟通收件箱 -------------------- */
      const conversationState={loaded:false,busy:false,error:'',environment:'live',records:[],drafts:[],generations:[],filter:'todo',platform:'all',open:new Set(),edits:new Map(),notes:new Map(),answers:new Map(),runningId:null,mode:'none'};
      const rowDraft=key=>conversationState.drafts.find(item=>item.conversationId===key&&['unknown','sending'].includes(item.state))||conversationState.drafts.find(item=>item.conversationId===key);
      const rowNote=key=>{if(!conversationState.notes.has(key))conversationState.notes.set(key,{answer:'',retain:false,label:''});return conversationState.notes.get(key);};
      const fitQueueEditor=el=>{el.style.height='auto';el.style.height=Math.min(420,Math.max(el.rows===1?38:76,el.scrollHeight+2))+'px';};
      function rowState(record){
        const draft=rowDraft(record.id),last=record.thread?.messages.at(-1)?.text||'',newPreview=record.previewChanged||record.preview&&last&&!last.startsWith(record.preview)&&!record.preview.startsWith(last);
        if(['unknown','sending'].includes(draft?.state))return draft.state;
        if(record.ended)return 'ended';
        if(record.disposition?.skipped&&record.disposition.contextDigest===record.contextDigest&&!newPreview)return 'skipped';
        if(newPreview)return 'pending';
        if(record.thread?.messages.at(-1)?.direction==='outgoing'&&!['decision','success'].includes(draft?.state))return 'waiting';
        if(draft?.state==='prepared'&&draft.contextDigest!==record.contextDigest)return 'stale';
        if(draft?.state==='success'&&record.thread?.messages.at(-1)?.direction==='incoming'&&JSON.stringify(record.thread.messages.filter(item=>item.direction==='incoming').at(-1))!==JSON.stringify(draft.basis.messages.filter(item=>item.direction==='incoming').at(-1)))return 'pending';
        return draft?.state||'pending';
      }
      async function loadConversations(){try{const value=await callHost('conversations/list',{});if(!disposed){Object.assign(conversationState,value,{loaded:true});render();}}catch(error){if(!disposed){conversationState.error=error.message;render();}}}
      async function conversationOperation(operation,payload={}){
        const s=conversationState;if(s.busy)return false;s.busy=true;s.error='';render();
        try{
          const environment=payload.environment||s.records.find(item=>item.id===payload.conversationId)?.environment||s.environment;
          if(['syncDrafts','generate'].includes(operation)){
            if(environment==='controlled')await callHost('applications/controlled',{mode:s.mode});
            const current=latestBoss();if(environment==='live'&&!current)throw Error('请先核对 BOSS 账号。');
            if(operation==='syncDrafts')payload={id:crypto.randomUUID(),accountRecordId:environment==='controlled'?controlledAccountId:current.id,environment,...(payload.jobId?{jobId:payload.jobId}:{})};
            if(disposed)return false;s.runningId=payload.id;render();
          }
          const value=await callHost('conversations/'+operation,payload);if(disposed)return false;
          if(['generate','syncDrafts'].includes(operation))s.error=(value.rows||[]).find(row=>row.state==='failed')?.reason||value.reason||(value.state==='finished'?'':'本次起草未完成。');
          if(['send','decide','edit'].includes(operation)){s.edits.delete(value.id);if(operation==='decide')s.notes.delete(value.conversationId);}
          if(operation==='supplement')for(const {index} of payload.answers)s.answers.delete(payload.id+':'+index);
          await loadConversations();await loadToday();if(['decide','supplement'].includes(operation))await loadMaterials();
          return true;
        }catch(error){if(!disposed)s.error=error.message;return false;}
        finally{if(!disposed){s.busy=false;s.runningId=null;render();}}
      }
      /** Draft, owner decision and missing facts for one conversation; shared by the inbox and the position detail. */
      function renderReplyBody(record){
        const s=conversationState,draft=rowDraft(record.id),status=rowState(record),done=['success','skipped','ended'].includes(status),note=rowNote(record.id),editor=s.edits.has(draft?.id)?s.edits.get(draft.id):draft?.text||'';
        const ready=status==='prepared',needsAccount=record.environment==='live'&&!latestBoss()?.prerequisite?.ready,name=esc(record.descriptor.name);
        const asks=(draft?.basis.asks||[]).map((ask,index)=>({...ask,index})).filter(ask=>!ask.answered),owner=status==='decision'?draft.required.filter(item=>!asks.some(ask=>item.startsWith(ask.question))):[];
        const skip=`<button class="btn btn-sm btn-ghost" data-action="queue-skip:${record.id}" ${s.busy?'disabled':''}>跳过</button>`;
        const questions=(ready||status==='decision')&&!owner.length&&asks.length?`<div class="reply-asks stack-sm" role="group" aria-label="${ready?'可补充':'需要你补充'}"><div class="row-wrap"><strong>${ready?'可补充':'需要你补充'}</strong><span class="muted" tabindex="0" role="img" aria-label="回答会记入个人资料，其他岗位也会用到" title="回答会记入个人资料，其他岗位也会用到">${icon('info',14)}</span></div>${asks.map(ask=>`<label class="field"><span>${esc(ask.question)}</span>${ask.quote?`<span class="muted">「${esc(ask.quote)}」</span>`:''}<textarea class="textarea" rows="1" maxlength="2000" data-input="reply-answer:${draft.id}:${ask.index}" ${s.busy?'disabled':''}>${esc(s.answers.get(draft.id+':'+ask.index)||'')}</textarea></label>`).join('')}<div class="row-wrap"><button class="btn ${ready?'':'btn-primary'}" data-action="reply-supplement:${record.id}" ${s.busy?'disabled':''}>保存并重写回复</button>${ready?'':skip}</div></div>`:'';
        return `${owner.length?`<div class="decision-box stack-sm"><label class="field">${esc(draft.required.join('、'))}<textarea class="textarea" aria-label="给 ${name} 的本次决定" data-input="queue-answer:${record.id}" maxlength="4000">${esc(note.answer)}</textarea></label><div class="between row-wrap"><label class="check-label"><input type="checkbox" data-change="queue-retain:${record.id}" ${note.retain?'checked':''}> 存为个人事实</label><div class="row-wrap">${skip}<button class="btn btn-primary" data-action="queue-decide:${record.id}" ${s.busy?'disabled':''}>按此写回复</button></div></div>${note.retain?`<label class="field">事实名称<input class="input" data-input="queue-label:${record.id}" value="${esc(note.label)}" maxlength="120" title="仅适用于 BOSS 当前对话，不修改平台意向"></label>`:''}</div>`:
          !done&&status!=='decision'?`<div class="reply-composer ${draft?'':'empty'}">${draft?`<textarea class="textarea" aria-label="给 ${name} 的回复草稿" data-input="queue-text:${draft.id}" maxlength="5000" ${!ready||s.busy?'disabled':''}>${esc(editor)}</textarea>`:''}<div class="reply-actions">${ready?`<button class="btn btn-primary" aria-description="向此接收方发送上方完整草稿，发出后无法撤回" title="向此接收方发送上方完整草稿，发出后无法撤回" data-action="queue-send:${record.id}" ${s.busy||!editor.trim()||needsAccount?'disabled':''}>发送</button>`:''}${status==='unknown'?`<button class="btn" data-action="queue-reconcile:${record.id}" ${s.busy?'disabled':''}>核对结果</button>`:`<button class="btn ${draft?'btn-sm btn-ghost':'btn-sm btn-soft'}" data-action="queue-generate:${record.id}" ${s.busy||status==='sending'?'disabled':''}>${draft?'重写':'生成草稿'}</button>`}${!['unknown','sending'].includes(status)?skip:''}</div></div>`:status==='skipped'?`<div><button class="btn btn-sm" data-action="queue-restore:${record.id}" ${s.busy?'disabled':''}>恢复到待处理</button></div>`:''}
          ${questions}
          ${(ready||status==='decision')&&draft.basis.jobUnread?'<p class="queue-error" role="status">岗位页已打不开，本次没有参考 JD</p>':''}
          ${ready&&needsAccount?'<div><button class="btn-link" data-action="goto-tab:settings">核对账号与意向后发送</button></div>':''}
          ${['unknown','stale','failed','blocked'].includes(status)&&draft?`<p class="queue-error" role="status">${esc(draft.receipt)}</p>`:''}`;
      }
      /** The recruiter's side of a contacted position, without leaving the position. */
      function renderJobReply(job){
        const s=conversationState,record=s.records.find(item=>item.environment===job.environment&&item.jobUrl===job.url);
        if(!record&&!openingDispatched(job.id))return '';
        const last=record?.thread?.messages.at(-1),incoming=record?.thread?.messages.filter(item=>item.direction==='incoming').at(-1),reading=s.busy&&s.runningId;
        return `<div class="job-block stack-sm"><div class="between row-wrap"><h4>对方回复</h4><div class="row-wrap">${record?`<button class="btn btn-sm btn-ghost" data-action="reply-open:${record.id}">完整对话</button>`:''}<button class="btn btn-sm" data-action="reply-sync:${job.id}" ${s.busy||applicationState.busy||openingState.sending?'disabled':''}>${reading?'正在读取…':'检查回复'}</button></div></div>
          ${s.error?`<p class="field-error" role="alert">${esc(s.error)}</p>`:''}
          ${incoming?`<div class="reply-incoming"><span>${esc(incoming.text)}</span></div>`:record?'<p class="sub">对方还没有回复</p>':''}
          ${incoming&&(last.direction!=='outgoing'||['unknown','sending'].includes(rowState(record)))?renderReplyBody(record):incoming?`<p class="sub">已回复${last.time?' · '+esc(last.time):''}</p>`:''}</div>`;
      }
      function renderInbox(){
        const s=conversationState,records=s.records.filter(record=>record.environment===s.environment),statusLabels={pending:'待起草',waiting:'等待对方',generating:'正在起草',prepared:'草稿就绪',decision:'需本人决定',stale:'消息已变化',failed:'起草失败',success:'已发送',skipped:'已跳过',ended:'机会已结束',unknown:'结果未知',sending:'发送中',blocked:'待处理'};
        const filters=[['todo','待处理'],['ready','草稿就绪'],['decision','需决定'],['done','已发送 / 跳过'],['all','全部']];
        const inFilter=(record,key)=>{const status=rowState(record);return key==='all'||key==='todo'&&!['success','skipped','ended','waiting'].includes(status)||key==='ready'&&status==='prepared'||key==='decision'&&status==='decision'||key==='done'&&['success','skipped','ended'].includes(status);};
        const list=records.filter(record=>inFilter(record,s.filter));
        return `<div class="section-title"><h2>沟通收件箱</h2><div class="row-wrap"><select class="select" aria-label="对话数据环境" data-change="queue-environment" ${s.busy?'disabled':''}><option value="live" ${s.environment==='live'?'selected':''}>真实账号</option><option value="controlled" ${s.environment==='controlled'?'selected':''}>受控合成</option></select><select class="select" aria-label="按平台筛选对话" data-change="queue-platform"><option value="all" ${s.platform==='all'?'selected':''}>全部平台</option><option value="boss" ${s.platform==='boss'?'selected':''}>BOSS 直聘</option></select>${s.environment==='controlled'?`<select class="select" aria-label="受控测试情形" data-change="queue-mode" ${s.busy?'disabled':''}>${[['none','正常'],['fresh-questions','新一轮问题'],['lost-ack','回执丢失'],['stale-message','新消息'],['failure','发送失败']].map(([key,label])=>`<option value="${key}" ${s.mode===key?'selected':''}>${label}</option>`).join('')}</select>`:''}<button class="btn btn-sm btn-ghost" aria-label="刷新已保存队列" title="刷新已保存队列" data-action="queue-reload">${icon('refresh',14)}</button><button class="btn btn-primary" data-action="queue-sync" ${s.busy?'disabled':''}>${s.runningId?'正在批量起草…':'同步并批量起草'}</button>${s.runningId?'<button class="btn" data-action="queue-cancel">停止起草</button>':''}</div></div>
        <div class="row-wrap queue-filters" role="group" aria-label="按回复状态筛选">${filters.map(([key,label])=>`<button class="btn btn-sm ${s.filter===key?'btn-soft':''}" aria-pressed="${s.filter===key}" data-action="queue-filter:${key}">${label}${['todo','ready','decision'].includes(key)?` <span class="num">${records.filter(record=>inFilter(record,key)).length}</span>`:''}</button>`).join('')}</div>
        ${s.error?`<div class="banner warn" role="alert"><span class="banner-main"><span class="dot banner-dot"></span><span>${esc(s.error)}</span></span></div>`:''}
        <div class="reply-queue" aria-label="待回复审核队列">${list.map(record=>{
          const draft=rowDraft(record.id),status=rowState(record),done=['success','skipped','ended'].includes(status),incoming=record.thread?.messages.filter(item=>item.direction==='incoming').at(-1),expanded=s.open.has(record.id);
          return `<article class="reply-card ${done?'done':''}" id="conversation-${record.id}" data-conversation="${record.id}"><div class="between row-wrap"><div class="row-wrap">${platformTag(s.environment==='controlled'?'受控合成':'BOSS 直聘')}<strong class="entity-company">${esc(record.descriptor.company)}</strong><span class="entity-sep">·</span><span class="entity-role">${esc(record.thread?.positionTitle||'岗位待同步')}</span><span class="muted">${esc(record.descriptor.name)}${record.descriptor.title?' · '+esc(record.descriptor.title):''}</span></div><div class="row-wrap"><span class="badge ${status==='prepared'?'brand':['decision','unknown','stale','failed'].includes(status)?'warn':status==='success'?'ok':['skipped','ended','waiting'].includes(status)?'muted':''}">${esc(statusLabels[status]||status)}</span><button class="btn btn-sm btn-ghost" aria-expanded="${expanded}" aria-controls="queue-drawer-${record.id}" data-action="queue-drawer:${record.id}">${expanded?'收起':'对话与依据'}</button></div></div>
          ${!done?`<div class="reply-incoming"><span class="sr-only">最新消息：</span><span>${esc((status==='waiting'?record.thread.messages.at(-1).text:incoming?.text)||record.preview||'暂无消息')}</span></div>`:''}
          ${renderReplyBody(record)}
          ${expanded?renderQueueDrawer(record,draft):''}</article>`;
        }).join('')||`<div class="surface surface-pad queue-empty"><h3>${s.loaded?'当前筛选下没有对话':'正在载入…'}</h3>${s.loaded?'<button class="btn btn-sm" data-action="queue-filter:all">查看全部</button>':''}</div>`}</div>`;
      }
      function renderQueueDrawer(record,draft){
        const citations=draft?.basis.citations||[],highlights=draft?.basis.resumeHighlights||[];
        return `<div class="reply-drawer" id="queue-drawer-${record.id}"><div class="chat-thread">${record.thread?.messages.map(message=>`<div class="bubble ${message.direction==='outgoing'?'mine':''}"><div class="muted">${message.direction==='incoming'?'对方':message.direction==='outgoing'?'本人':'系统'} · ${esc(message.time)}</div><div>${esc(message.text)}</div></div>`).join('')||'<button class="btn btn-sm" data-action="queue-read:'+record.id+'">读取近期对话</button>'}</div><div class="stack-sm"><h3>本次引用依据</h3>${(draft?.facts||[]).filter(fact=>fact.materialId||fact.ephemeral||citations.some(item=>item.factId===fact.id)).map(fact=>`<div><strong>${esc(fact.label)}${fact.materialId?' · v'+fact.version:''}</strong>${fact.materialId||fact.ephemeral?`<p class="sub">${esc(fact.value)}</p>`:''}${citations.filter(item=>item.factId===fact.id).map(item=>`<blockquote>${esc(item.quote)}</blockquote>`).join('')}</div>`).join('')||'<p class="sub">尚无引用</p>'}${highlights.map(item=>`<div><strong>简历解析要点 · v${item.version}</strong><p class="sub">${esc(item.text)}</p></div>`).join('')}${record.jobUrl?`<a href="${esc(record.jobUrl)}" target="_blank" rel="noreferrer">查看关联岗位</a>`:''}${draft?.basis.job?.description?`<p class="sub">${esc(draft.basis.job.description)}</p>`:''}${draft?.basis.model?`<p class="muted">DSH 默认模型 · ${esc(draft.basis.model.model)}</p>`:''}<button class="btn btn-sm" data-action="goto-tab:settings">管理个人资料</button></div></div>`;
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
            <div><h2>面试与复盘</h2></div>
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
              <details class="content-disclosure"><summary>插入回忆线索</summary><div class="row-wrap" style="gap:6px">${cues.map((cue,i)=>`<button type="button" class="cue-chip" data-action="insert-cue:${iv.id}:${i}">+ ${esc(cue.slice(0,-1))}</button>`).join('')}</div></details>
              <label class="field">原始记录<textarea class="textarea" aria-label="我的原始面试手记" maxlength="200000" style="min-height:280px" data-input="iv-raw:${iv.id}" placeholder="写下被问到的问题、自己的回答、哪里卡住了，以及对团队的真实感受……">${esc(iv.raw)}</textarea></label>
              ${feedback.error?`<div class="field-error" role="alert">${esc(feedback.error)}</div>`:''}
              ${outdated?'<div class="field-error" role="alert">发现另一页面保存的新版本。草稿仍保留，请先核对，或恢复已保存版本。</div>':''}
              ${feedback.message?`<div class="sub" role="status">${esc(feedback.message)}</div>`:''}
              <div class="between row-wrap"><div class="row-wrap"><button type="button" class="btn btn-primary" data-action="save-iv:${iv.id}" ${!feedback.loaded||feedback.saving||!iv.raw.trim()||!dirtyNote(iv)||outdated?'disabled':''}>${feedback.saving?'正在保存…':'保存原始手记'}</button>${helpInfo('手记保存范围',feedback.scope?'保存至当前 DSH 配置「'+esc(feedback.scope.name)+'」，本配置内跨工作空间共享，其他配置隔离。点击保存即按此范围保存；未保存编辑仅保留在当前页面。':'正在确认保存范围；可先填写，载入后保存。')}${latest?`<button type="button" class="btn btn-sm btn-ghost" data-action="revert-iv:${iv.id}" ${feedback.saving||(!dirtyNote(iv)&&!outdated)?'disabled':''}>恢复已保存版本</button>`:''}</div>${iv.saved?`<span class="muted num">最近保存 ${esc(new Date(iv.saved.updatedAt).toLocaleString())}</span>`:''}</div>
            </section>
            <section class="surface surface-pad stack interview-review" aria-label="AI 辅助复盘区">
              <div class="between row-wrap"><h3>AI 面试复盘</h3>${helpInfo('复盘依据与保存范围','基于已保存手记，使用发起时的 DSH 默认模型。原文与 AI 分析独立保存，不改写手记。复盘及原文依据在当前配置内跨工作空间共享，其他配置隔离。点击生成即按此范围保存。')}</div>

              <div class="row-wrap"><button type="button" class="btn btn-primary" data-action="gen-iv-review:${iv.id}" ${!iv.saved||dirtyNote(iv)||reviewsState.running?'disabled':''}>${reviewsState.running?'正在生成复盘…':review?'重新生成复盘':'生成面试复盘'}</button>${reviewsState.running?`<button type="button" class="btn" data-action="cancel-review">停止生成</button>`:''}<button type="button" class="btn btn-ghost" data-action="reload-reviews">重新载入复盘</button></div>
              ${!iv.saved?'<p class="sub">先保存原始手记，再生成复盘</p>':''}
              <p class="field-error" data-review-stale role="status">${dirtyNote(iv)?'当前有未保存编辑；已有复盘仍基于生成时的原文。':review&&review.basis.revision!==iv.saved?.revision?'手记版本已变化，以下保留上次生成依据；不会自动重新生成。':''}</p>
              ${reviewsState.error||latestReview?.error?`<p class="field-error" role="alert">${esc(reviewsState.error||latestReview.error)}</p>`:''}
              ${reviewsState.loading?'<p class="sub" role="status">正在载入已保存复盘…</p>':''}
              ${review?`
                <details class="content-disclosure"><summary>生成依据 · 原文 v${review.basis.revision}</summary><p class="muted">${esc(review.model.provider)} / ${esc(review.model.model)} · ${esc(new Date(review.createdAt).toLocaleString())}</p><p class="sub" style="white-space:pre-wrap;margin-top:8px">${esc(review.basis.raw)}</p></details>
                ${[['原文事实引用','facts'],['个人感受原文','feelings'],['AI 分析与建议','analysis'],['针对性追问','questions']].map(([label,key])=>`<details class="review-section content-disclosure" ${key==='analysis'?'open':''}><summary>${label}</summary>${review.content[key].length?`<ul class="sub">${review.content[key].map(item=>`<li>${esc(item)}</li>`).join('')}</ul>`:'<p class="sub">原文信息不足，保持未知。</p>'}</details>`).join('')}
                <div class="review-section stack-sm"><div class="row-wrap"><strong>准备行动</strong>${helpInfo('采纳范围','采纳只保存为准备清单，不创建任务、不修改平台意向、不对外跟进。')}</div>${review.content.actions.map((action,index)=>`<div class="action-row"><span class="sub grow">${esc(action)}</span><button type="button" class="btn btn-sm" style="flex-shrink:0" aria-pressed="${review.adoptedActions.includes(index)}" data-action="adopt-review:${review.id}:${index}">${review.adoptedActions.includes(index)?'已采纳':'采纳'}</button></div>`).join('')}</div>
              `:'<div class="sub" style="padding:24px 0">暂无复盘</div>'}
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

            </div>
            <button type="button" class="btn btn-primary" data-action="toggle-plan-form">${icon('plus', 14)} 新建求职计划</button>
          </div>

          ${plansState.error?`<div class="banner warn" role="alert"><span class="banner-main"><span class="dot banner-dot"></span><span>${esc(plansState.error)}</span></span><button type="button" class="btn btn-sm" data-action="reload-plans">重新载入核对</button></div>`:''}
          ${plansState.message?`<div class="banner info" role="status"><span class="banner-main"><span class="dot banner-dot"></span><span>${esc(plansState.message)}</span></span></div>`:''}
          ${state.planFormOpen?`
            <form class="surface surface-pad stack" style="margin-bottom:20px" id="plan-form">
              <div class="between row-wrap"><h3>${plansState.editing?'编辑':'新建'}可复用求职计划</h3>${helpInfo('计划保存范围','前提不完整也可保存草稿。平台意向从平台读取，不在此填写。计划保存至当前配置，跨工作空间共享；保存不会执行。')}</div>
              <label class="field field-compact">计划名称<input class="input" aria-label="计划名称" maxlength="160" value="${esc(state.planDraft.name)}" data-input="plan-name" /></label>
              <div class="field"><span>目标平台</span><div class="row-wrap">${PLATFORMS.map(p=>`<label class="check-label"><input type="checkbox" ${state.planDraft.platforms.includes(p)?'checked':''} data-change="plan-plat:${p}" />${esc(p)}</label>`).join('')}</div></div>
              <label class="check-label"><input type="checkbox" data-change="plan-overrides" ${state.planDraft.useOverrides?'checked':''}/>仅此计划覆盖全局规则</label>
              ${state.planDraft.useOverrides?`<div class="field-grid">
                <label class="field">本计划动作范围<select class="select" aria-label="本计划动作范围" data-change="plan-scope">${['collect','confirm','scoped'].map(value=>`<option value="${value}" ${state.planDraft.actionScope===value?'selected':''}>${actionScopeText(value)}</option>`).join('')}</select></label>
                <label class="field">本计划单次处理上限<input class="input" aria-label="本计划单次处理上限" type="number" min="1" max="100" value="${state.planDraft.maxCount}" data-input="plan-max" /></label>
                <label class="field">本计划同岗跟进上限<input class="input" aria-label="本计划同岗跟进上限" type="number" min="0" max="10" value="${state.planDraft.maxFollowUps}" data-input="plan-followups" /></label>
                <label class="field">本计划排除条件<input class="input" aria-label="本计划排除条件" value="${esc(state.planDraft.exclusions)}" data-input="plan-exclusions" placeholder="逗号分隔" /></label>
                <label class="field field-wide">本计划回复规则<textarea class="textarea" aria-label="本计划回复规则" data-input="plan-reply">${esc(state.planDraft.replyRules)}</textarea></label>
              </div>`: '<p class="muted">使用全局规则</p>'}

              <div class="field"><span>固定资料版本</span><div class="stack-sm">${resumesState.records.filter(x=>x.origin==='workbench-upload').map(record=>`<label class="check-label"><input type="checkbox" data-change="plan-material:${record.id}:${record.version}" ${state.planDraft.materialReferences?.some(ref=>ref.id===record.id&&String(ref.version)===String(record.version))?'checked':''} />${esc(record.name)} · v${record.version}</label>`).join('')||'<span class="muted">暂无附件，可稍后关联</span>'}</div></div>

              <div class="row-wrap"><button type="submit" class="btn btn-primary" ${!plansState.loaded||plansState.saving?'disabled':''}>${plansState.saving?'正在保存…':'保存可复用计划'}</button><button type="button" class="btn" data-action="toggle-plan-form">取消</button></div>
            </form>`:''}

          <div class="grid-main-aside">
            <section class="surface">
              <div class="surface-head"><div><h3>前台执行任务 <span class="badge">受控环境</span></h3></div><button type="button" class="btn btn-sm" data-action="reload-tasks">刷新记录</button></div>
              <details class="surface-pad content-disclosure" ${tasksState.error?'open':''}><summary>新建受控任务</summary><div class="stack">
                <div class="field-grid">
                  <label class="field">受控验证情形<select class="select" aria-label="受控验证情形" data-change="controlled-mode">${[['normal','正常保存与核对'],['local-blocker','一个目标等待本人处理'],['prerequisite-blocked','一个目标前提阻塞'],['lost-ack','写入后确认响应丢失'],['failure','一个目标明确保存失败']].map(([value,label])=>`<option value="${value}" ${tasksState.mode===value?'selected':''}>${label}</option>`).join('')}</select></label>
                  <label class="field">固定规则依据<select class="select" aria-label="受控任务规则依据" data-change="controlled-plan"><option value="">当前全局规则</option>${plansState.records.map(plan=>`<option value="${plan.id}" ${tasksState.planId===plan.id?'selected':''}>${esc(plan.name)}（含本计划覆盖）</option>`).join('')}</select></label>
                </div>
                <div class="row-wrap"><button type="button" class="btn" data-action="create-controlled-task">创建任务</button>${helpInfo('任务保存与执行','仅操作本机受控页面，不连接招聘平台。记录在当前配置内跨工作空间共享。新建只保存依据，另点「在线发起 / 继续」才执行；离开前台停止新派发。')}</div>
                ${tasksState.error?`<p class="field-error" role="alert">${esc(tasksState.error)}</p>`:''}
              </div></details>
              ${tasksState.loading?'<p class="surface-pad sub">正在读取已保存任务…</p>':''}
              ${!tasksState.records.length?'<div class="surface-pad sub">暂无任务</div>':tasksState.records.map(task=>`<article id="task-${task.id}" class="surface-pad" style="border-top:1px solid var(--dsw-alias-border-l1)"><details class="task-record" ${!['success','cancelled'].includes(task.status)?'open':''}>
                <summary class="between row-wrap"><strong>受控任务 · ${esc(task.id.slice(0,8))}</strong><span class="task-summary-meta"><span class="badge ${task.status==='success'?'ok':task.status==='running'?'brand':task.status==='cancelled'?'muted':'warn'}">${controlledStatus(tasksState.running===task.id?'running':task.status)}</span></span></summary><div class="stack">
                <p class="sub">${esc(task.reason)}</p><details class="content-disclosure"><summary>执行依据</summary><p class="muted">创建于 ${esc(new Date(task.createdAt).toLocaleString())} · 固定单次上限 ${task.basis.rules.maxBatch} · 来源 ${esc(task.basis.source.id)} v${esc(task.basis.source.version)}${task.previousId?' · 关联旧尝试 '+esc(task.previousId.slice(0,8)):''}</p></details>
                ${task.targets.map((target,index)=>`<div class="stack-sm" style="padding:10px 0"><div class="between row-wrap"><strong>${esc(target.id)}</strong><span class="badge ${target.status==='success'?'ok':target.status==='running'?'brand':['waiting-for-user','prerequisite-blocked','unknown','failure'].includes(target.status)?'warn':'muted'}">${controlledStatus(target.status)}</span></div>${['waiting-for-user','prerequisite-blocked','failure'].includes(target.status)?`<div class="row-wrap"><button type="button" class="btn btn-sm" data-action="task-op:resolve:${task.id}:${index}" ${tasksState.running?'disabled':''}>处理此受控阻塞（不执行）</button></div>`:''}<details><summary class="muted">动作证据 · ${target.evidence.length}</summary><p class="muted">${esc(target.account)}</p>${target.evidence.map(item=>`<p class="muted">${esc(item.phase)} · ${esc(new Date(item.at).toLocaleString())}${item.observation?' · '+esc(item.observation.target)+' · 回执 '+(item.observation.applied?'已保存':'未观察到保存'):''}</p>`).join('')||'<p class="muted">尚未派发动作。</p>'}</details></div>`).join('')}
                <div class="row-wrap"><button type="button" class="btn btn-primary btn-sm" data-action="task-op:run:${task.id}" ${tasksState.running||['success','cancelled'].includes(task.status)||task.targets.some(target=>target.status==='unknown')?'disabled':''}>在线发起 / 继续</button><button type="button" class="btn btn-sm" data-action="task-op:pause:${task.id}" ${tasksState.running!==task.id?'disabled':''}>暂停</button><button type="button" class="btn btn-sm" data-action="task-op:cancel:${task.id}" ${['success','cancelled'].includes(task.status)?'disabled':''} title="仅停止后续动作，已发动作无法撤回">取消剩余动作</button>${task.targets.some(target=>target.status==='unknown')?`<button type="button" class="btn btn-sm" data-action="task-op:reconcile:${task.id}" ${tasksState.running?'disabled':''}>只核对未知结果</button>`:''}<button type="button" class="btn btn-ghost btn-sm" data-action="new-controlled-attempt:${task.id}" ${tasksState.running?'disabled':''} title="按当前规则与来源建立新尝试，旧记录保留">新建关联尝试</button></div>
              </div></details></article>`).join('')}
            </section>

            <!-- 右：可复用求职计划模板 -->
            <aside class="surface">
              <div class="surface-head">
                <div>
                  <h3>可复用求职计划</h3>

                </div>
              </div>
              <div>
                ${plansState.loading?'<div class="surface-pad sub" role="status">正在载入已保存计划…</div>':plansState.records.length?plansState.records.map(plan=>{
                  const rules=rulesFor(plan);
                  return `<article class="list-row" style="flex-direction:column;gap:10px"><div class="between row-wrap" style="width:100%"><div class="row-wrap"><strong class="entity-company">${esc(plan.name)}</strong>${helpInfo('计划规则',plan.overrides?'含本计划专属规则；执行前须核对账号、意向与资料。':'跟随全局规则；执行前须核对账号、意向与资料。')}</div><span class="badge warn">前提待完善</span></div><div class="row-wrap" style="gap:6px">${plan.platformReferences.length?plan.platformReferences.map(x=>platformTag(x.platform)).join(''):'<span class="muted">待选择目标平台</span>'}</div><div class="sub">${actionScopeText(rules.actionScope)} · 单次 ${rules.maxBatch} · 同岗跟进 ${rules.maxFollowUps} 次</div><div class="row-wrap"><button type="button" class="btn btn-sm" data-action="edit-plan:${plan.id}">编辑计划</button><button type="button" class="btn btn-sm btn-primary" disabled title="招聘平台执行尚未接入">在线发起本次执行</button></div></article>`;
                }).join(''):'<div class="surface-pad sub">暂无计划</div>'}

              </div>
            </aside>
          </div>
        `;
      }

      /* -------------------- Tab 6: 平台、简历与规则 -------------------- */
      const onlineState={loaded:false,busy:false,error:'',environment:'live',preferences:{},tasks:[],mappings:[],draft:null,source:null,mapping:null,observed:null,deletions:[],selected:null,confirmed:false,configured:false,mode:'normal',running:null};
      const onlineScope=()=>({environment:onlineState.environment,accountRecordId:onlineState.environment==='controlled'?controlledAccountId:latestBoss()?.id});
      async function loadOnline(){try{const value=await callHost('online/list',{});if(!disposed){Object.assign(onlineState,value,{loaded:true});if(!onlineState.draft)onlineState.draft=structuredClone(value.preferences[onlineState.environment]);render();}}catch(error){if(!disposed){onlineState.error=error.message;render();}}}
      async function onlineOperation(operation,payload){
        const s=onlineState;if(s.busy)return;s.busy=true;s.error='';s.confirmed=false;if(operation==='run')s.running=payload.id;render();
        try{
          if(s.environment==='controlled'&&!s.configured&&operation!=='configure'){await callHost('online/configure',{mode:'normal'});s.configured=true;}
          if(disposed)return;
          if(['source','catalog','inspect','prepare'].includes(operation)){
            if(!onlineScope().accountRecordId)throw Error('请先读取 BOSS 账号。');
            if(operation==='source'){const saved=await callHost('online/savePreferences',{environment:s.environment,expectedRevision:s.preferences[s.environment].revision,value:{preferWorkbench:s.draft.preferWorkbench,bossOverride:s.draft.bossOverride,workbench:s.draft.workbench,platform:s.draft.platform}});s.preferences[s.environment]=saved;s.draft=structuredClone(saved);}
            payload=operation==='prepare'?{id:crypto.randomUUID(),...onlineScope(),deletions:s.deletions,...(s.observed?{observationId:s.observed.id}:{})}:onlineScope();
          }
          const result=await callHost('online/'+operation,payload||{});if(disposed)return;
          if(operation==='configure'){s.configured=true;s.observed=null;}
          if(operation==='source'){s.source=result;s.mapping=structuredClone(result.mapping);}
          if(operation==='mapping'&&s.mapping)s.mapping=result;
          if(operation==='inspect'){s.observed=result;s.deletions=[];}
          if(['prepare','decide','run','reconcile','resolveUnknown','recompare'].includes(operation))s.selected=result.id;
          if(operation==='catalog')await loadResumes();await loadOnline();await loadToday();
        }catch(error){if(!disposed)s.error=error.message;}
        finally{if(!disposed){s.busy=false;s.running=null;render();}}
      }
      const onlineGroup=group=>({fields:'基本字段',work:'工作经历',projects:'项目经历'}[group]);
      const onlineField=key=>({name:'姓名',advantage:'个人优势',organization:'组织 / 公司',title:'职位 / 项目名称',start:'开始时间',end:'结束时间',description:'内容'}[key]||key);
      const onlineValue=value=>typeof value==='string'?value:value?Object.entries(value).filter(([key])=>!['id','sourceId'].includes(key)).map(([,value])=>value).join(' · '):'未核实 / 无匹配条目';
      function onlineSourceLabel(source){if(source.kind==='workbench'){const material=materialsState.materials.find(item=>item.id===source.reference.id&&item.version===source.reference.version);return '资料 v'+source.reference.version+' / 原附件 v'+source.attachment.version+(material?.source.observedAt?' · '+new Date(material.source.observedAt).toLocaleString():'');}const record=resumesState.records.find(item=>item.id===source.reference.id&&item.version===source.reference.version);return 'BOSS 引用 v'+source.reference.version+(record?.selection?.description?' · '+record.selection.description:'');}
      const onlineTone=value=>['finished','success','existing'].includes(value)?'ok':['unknown','partial','blocked','sending'].includes(value)?'warn':['running','prepared','pending'].includes(value)?'brand':['cancelled','kept'].includes(value)?'muted':'';
      function renderOnlineSync(){
        const s=onlineState,p=s.draft,kind=p&&(p.bossOverride==='default'?(p.preferWorkbench?'workbench':'platform'):p.bossOverride),task=s.tasks.find(item=>item.id===s.selected)||s.tasks.find(item=>item.environment===s.environment),sources=materialsState.materials.filter(item=>item.source.kind==='attachment'),platforms=resumesState.records.filter(item=>item.origin==='platform-attachment'&&item.accountId===onlineScope().accountRecordId),status=value=>({prepared:'待确认',running:'同步中',finished:'已核对',partial:'部分保存',paused:'已暂停',cancelled:'已取消',unknown:'结果未知',pending:'待保存',sending:'派发中',success:'已核对',existing:'已符合',kept:'保留平台',blocked:'待处理'}[value]||value);
        return `<section class="surface" id="sec-sync"><div class="surface-head"><div class="row-wrap"><h3>在线简历同步</h3>${helpInfo('在线同步边界','仅更新本次确认的在线字段与条目；不替换附件、改意向或向招聘方发送。来源与映射变更仅用于新尝试，已有任务按其快照保存。')}</div><div class="row-wrap"><select class="select" aria-label="在线同步验收环境" data-change="online-environment" ${s.busy?'disabled':''}><option value="live" ${s.environment==='live'?'selected':''}>BOSS 实号只读</option><option value="controlled" ${s.environment==='controlled'?'selected':''}>受控合成</option></select><button class="btn btn-sm btn-ghost" aria-label="重新载入在线同步记录" title="重新载入在线同步记录" data-action="online-reload">${icon('refresh',14)}</button></div></div><div class="surface-pad stack-sm">
        ${s.error?`<p class="field-error" role="alert">${esc(s.error)}</p>`:''}
        ${p?`<div class="row-wrap" style="gap:20px;align-items:flex-end"><label class="check-label" style="min-height:32px"><input type="checkbox" data-change="online-prefer" ${p.preferWorkbench?'checked':''}> 优先使用工作台简历</label><label class="field">BOSS 来源<select class="select" data-change="online-override">${[['default','跟随默认'],['workbench','工作台附件'],['platform','BOSS 已有附件']].map(([value,label])=>`<option value="${value}" ${p.bossOverride===value?'selected':''}>${label}</option>`).join('')}</select></label></div>
        <label class="field field-compact">${kind==='workbench'?'工作台正文版本':'BOSS 附件版本'}<select class="select" aria-label="在线同步来源版本" data-change="online-reference"><option value="">请选择确切版本</option>${(kind==='workbench'?sources:platforms).map(item=>`<option value="${item.id}:${item.version}" ${(kind==='workbench'?p.workbench:p.platform)?.id===item.id&&(kind==='workbench'?p.workbench:p.platform)?.version===item.version?'selected':''}>${esc((item.source?.name||item.name)+' · '+(kind==='workbench'?'资料':'附件')+' v'+item.version+(kind==='workbench'?' / 原附件 v'+item.source.reference.version+' · '+new Date(item.source.observedAt).toLocaleString():'')+(item.selection?' · '+item.selection.description:''))}</option>`).join('')}</select></label><div class="row-wrap"><button class="btn" data-action="online-source" ${s.busy?'disabled':''}>读取来源正文</button><button class="btn btn-sm" data-action="online-catalog" ${s.busy?'disabled':''}>读取 BOSS 附件引用</button><button class="btn btn-sm" data-action="online-inspect" ${s.busy?'disabled':''}>只读查看平台现状</button></div>`:'<p class="sub">正在载入…</p>'}
        ${s.environment==='controlled'?`<details class="content-disclosure"><summary>受控情形</summary><div class="row-wrap"><select class="select" aria-label="在线同步受控情形" data-change="online-mode">${[['normal','正常'],['reset','重置合成平台'],['lost-ack','回执丢失'],['fail-next','首项保存失败'],['partial-failure','第二项保存失败'],['external-edit','本人改动平台'],['duplicate','重复经历'],['missing-required','缺少必填项'],['verification','平台验证']].map(([value,label])=>`<option value="${value}" ${s.mode===value?'selected':''}>${label}</option>`).join('')}</select><button class="btn btn-sm" data-action="online-configure" ${s.busy?'disabled':''}>应用受控情形</button></div></details>`:'<p class="field-error">实际 BOSS 保存入口待核实；当前仅支持只读比较。</p>'}
        ${s.source&&s.mapping?`<div class="row-wrap"><strong class="entity-company">${esc(s.source.name)}</strong><span class="badge muted">${esc(onlineSourceLabel(s.source))}</span><span class="badge ${s.mapping.reviewed?'ok':'warn'}">${s.mapping.reviewed?'映射已核对':'映射待核对'}</span></div><details class="content-disclosure"><summary>来源正文与字段映射</summary><div class="stack-sm"><pre class="source-text">${esc(s.source.text)}</pre><div class="field-grid">${['name','advantage'].map(key=>`<label class="field">${onlineField(key)}<textarea class="textarea" aria-label="同步来源${onlineField(key)}" data-input="online-field:${key}" maxlength="6000">${esc(s.mapping.content.fields[key]||'')}</textarea></label>`).join('')}</div>${['work','projects'].map(group=>`<section class="stack-sm"><div class="between row-wrap"><h4>${onlineGroup(group)}</h4><button class="btn btn-sm" data-action="online-add:${group}">添加映射</button></div>${s.mapping.content[group].map(item=>`<div class="sync-entry"><div class="field-grid">${['organization','title','start','end','description'].map(key=>`<label class="field">${onlineField(key)}<textarea class="textarea" data-input="online-entry:${group}:${item.sourceId}:${key}" maxlength="6000">${esc(item[key])}</textarea></label>`).join('')}</div><button class="btn btn-sm btn-ghost" data-action="online-remove:${group}:${item.sourceId}" title="仅移除本次来源映射，不删除平台经历">移除此映射</button></div>`).join('')}</section>`).join('')}<div class="row-wrap"><button class="btn" data-action="online-mapping" ${s.busy?'disabled':''}>核对并保存映射</button></div></div></details><div class="row-wrap"><button class="btn btn-primary" data-action="online-prepare" ${s.busy||!s.mapping.reviewed?'disabled':''}>读取平台并比较</button></div>`:''}
        ${s.observed?`<details class="content-disclosure"><summary>平台当前内容 ${s.observed.snapshot.readable?'':'· 部分未核实'}</summary><div class="stack-sm">${Object.entries(s.observed.snapshot.fields).map(([key,value])=>`<p><strong>${esc(onlineField(key))}</strong> ${esc(value)}</p>`).join('')}${['work','projects'].map(group=>s.observed.snapshot[group].map(entry=>`<div><strong>${onlineGroup(group)}</strong><p>${esc(onlineValue(entry))}</p><label class="check-label"><input type="checkbox" data-change="online-delete:${group}:${entry.id}" ${s.deletions.some(item=>item.group===group&&item.targetId===entry.id)?'checked':''}> 请求移除此平台条目</label></div>`).join('')).join('')}</div></details>`:''}
        ${s.tasks.some(item=>item.environment===s.environment)?`<label class="field field-compact">同步记录<select class="select" aria-label="在线同步记录" data-change="online-task">${s.tasks.filter(item=>item.environment===s.environment).map(item=>`<option value="${item.id}" ${task?.id===item.id?'selected':''}>${new Date(item.createdAt).toLocaleString()} · ${status(item.state)} · ${esc(item.basis.source.name)}</option>`).join('')}</select></label>`:''}
        ${task&&task.environment===s.environment?renderOnlineTask(task,status):''}</div></section>`;
      }
      function renderOnlineTask(task,status){const s=onlineState,unresolved=task.operations.some(op=>op.decision&&!op.decision.resolved),unknown=task.operations.some(op=>['unknown','sending'].includes(op.status));return `<div class="stack-sm" id="online-${task.id}"><div class="between row-wrap"><div class="row-wrap"><h4>本次同步</h4><span class="badge ${onlineTone(task.state)}">${esc(status(task.state))}</span><span class="sub">${esc(task.basis.source.name)} · ${esc(onlineSourceLabel(task.basis.source))} · 映射 v${task.basis.mapping.revision}</span></div>${s.running===task.id?`<button class="btn btn-sm" data-action="online-stop:${task.id}">停止后续保存</button>`:''}</div>
        <div class="table-wrap" role="region" aria-label="在线简历差异，可横向滚动查看全部列" tabindex="0"><table><thead><tr><th>字段 / 条目</th><th>当前平台</th><th>所选来源</th><th>回执 / 决定</th></tr></thead><tbody>${task.operations.map(op=>{const needsDecision=op.decision&&!op.decision.resolved;return `<tr><td>${esc(op.group==='fields'?'':onlineGroup(op.group))} ${esc(op.key?onlineField(op.key):op.value?.title||op.before?.title||'区域')} ${op.action==='delete'?'<strong>请求删除</strong>':''}</td><td class="sync-value">${esc(op.decision?.kind==='ambiguous'&&!op.targetId?op.candidates.length+' 条候选，待选择':onlineValue(op.before))}</td><td class="sync-value">${esc(op.action==='delete'?'移除此条目':onlineValue(op.value))}</td><td><span class="badge ${needsDecision?'warn':onlineTone(op.status)}" title="${esc(op.receipt)}">${esc(needsDecision?(op.decision.kind==='required'?'待补齐':op.decision.kind==='unreadable'?'未核实':'待决定'):status(op.status))}</span>${op.receipt&&['unknown','blocked'].includes(op.status)?`<p class="field-error">${esc(op.receipt)}</p>`:''}${op.readbackBefore&&['unknown','sending'].includes(op.status)?`<button class="btn btn-sm" data-action="online-absent:${task.id}:${op.id}" title="仅标记待继续，不立即保存" ${s.busy?'disabled':''}>本人确认未保存</button>`:''}${needsDecision&&op.decision.kind!=='required'?`<div class="row-wrap">${(op.decision.kind==='ambiguous'||op.decision.kind==='new-entry'&&op.candidates.length)?`<select class="select" aria-label="匹配的确切平台条目" data-change="online-target:${op.id}"><option value="">请选择平台条目</option>${op.candidates.map(item=>`<option value="${esc(item.id)}">${esc(onlineValue(item))}</option>`).join('')}</select>`:''}<button class="btn btn-sm" data-action="online-decide:${task.id}:${op.id}:keep" ${s.busy?'disabled':''}>保留平台</button>${op.decision.kind==='new-entry'&&op.candidates.length?`<button class="btn btn-sm" data-action="online-decide:${task.id}:${op.id}:overwrite" ${s.busy?'disabled':''}>匹配所选条目并覆盖</button>`:''}${op.decision.kind!=='unreadable'?`<button class="btn btn-sm" data-action="online-decide:${task.id}:${op.id}:${op.decision.kind==='delete'?'delete':op.decision.kind==='new-entry'?'add':'overwrite'}" ${s.busy?'disabled':''}>${op.decision.kind==='delete'?'确认移除此条':op.decision.kind==='new-entry'?'新增此条':'按所选来源覆盖'}</button>`:''}</div>`:''}</td></tr>`;}).join('')}</tbody></table></div>
        <div class="row-wrap">${unknown?`<button class="btn" data-action="online-reconcile:${task.id}" ${s.busy?'disabled':''}>只读核对未知结果</button>`:''}<button class="btn btn-sm" data-action="online-recompare:${task.id}" ${s.busy||unknown?'disabled':''}>重新比较并建立新尝试</button>${!['finished','cancelled'].includes(task.state)?`<button class="btn btn-sm" data-action="online-cancel:${task.id}">取消后续保存</button>`:''}</div>
        ${!['finished','cancelled'].includes(task.state)&&!unknown&&!unresolved?`<label class="check-label"><input type="checkbox" data-change="online-confirm" ${s.confirmed?'checked':''}> 确认以上条目将保存到在线简历${task.operations.some(op=>op.action==='delete')?'，已确认删除的条目将被移除，工作台无法撤回':''}</label><div class="row-wrap"><button class="btn btn-primary" data-action="online-run:${task.id}" ${s.busy||!s.confirmed||task.environment==='live'?'disabled':''}>确认同步本次范围</button></div>`:''}</div>`;}

      function renderSettings() {
        const wb = getWorkbenchResume();
        const busy = !!getActiveRunningTask();
        const syncReadyList = state.syncSelectedPlatforms.filter(p => !resolveOnlineSyncSource(p).issue);

        return `
          <div class="section-title">
            <div>
              <h2>平台、简历与规则</h2>

            </div>
          </div>

          <div class="sub-nav">
            <a class="btn btn-sm" href="#sec-accounts">Ego 与账号</a>
            <a class="btn btn-sm" href="#sec-resumes">简历与事实</a>
            <a class="btn btn-sm" href="#sec-sync">在线同步</a>
            <a class="btn btn-sm" href="#sec-rules">执行规则</a>
          </div>

          <div class="stack-lg">
            <!-- 区块 1：Ego 与平台账号 -->
            <section class="surface" id="sec-accounts">
              <div class="surface-head">
                <div>
                  <h3>Ego 与账号</h3>
                  ${helpInfo('浏览器与账号','Ego 状态与平台登录分别核对；检测、登录和重连不会启动任务。')}
                </div>
              </div>
              <div class="surface-pad stack">
                <div class="between row-wrap"><div class="row-wrap"><strong class="entity-company">Ego 浏览器</strong><span class="badge ${browserState.result?.status==='ready'?'ok':'warn'}">${esc(browserLabel())}</span>${helpInfo('Ego 检测说明',(browserState.result?.version?'本机版本 '+esc(browserState.result.version.cli)+'。':'自动检测本机安装。')+'不会自动安装或启动浏览器；执行前另行核对可见窗口与账号。未就绪时打开 Ego 并完成首次引导，再重新检测。')}</div><button type="button" class="btn btn-sm" data-action="probe-browser" ${browserState.loading?'disabled':''}>${browserState.loading?'正在检测…':'重新检测浏览器'}</button></div>
                ${browserState.error||browserState.result?.error?`<p role="status" class="sub">${esc(browserState.error||(browserState.result.error.code==='EGO_PROBE_HEALTH_UNVERIFIED'?'执行前将核对实际窗口与连接。':browserState.result.error.message))}</p>`:''}
                <div class="row-wrap"><a class="btn btn-sm" href="https://lite.ego.app/" target="_blank" rel="noopener noreferrer">Ego 官方安装入口 ${icon('external',12)}</a><a class="btn btn-sm" href="https://github.com/citrolabs/ego-lite/blob/main/skills/ego-browser/references/install.md" target="_blank" rel="noopener noreferrer">官方启动与首次引导</a></div>

              </div>
              ${renderBossAccount()}
            </section>

            <!-- 区块 2：附件库与已确认个人事实 -->
            <section class="surface" id="sec-resumes">
              <div class="surface-head">
                <div>
                  <h3>简历与个人事实</h3>
                  ${helpInfo('简历用途','附件投递无需解析；在线同步需要正文；辅助回复仅使用已确认事实。平台附件可直接作为对应账号的来源，使用前须核对账号与版本。')}
                </div>
                <div class="row-wrap">
                  <button type="button" class="btn btn-sm btn-primary" data-action="real-import" ${resumesState.importing||!resumesState.loaded?'disabled':''}>${icon('file',13)} ${resumesState.importing?'正在导入…':'导入本地 PDF / Word'}</button>${helpInfo('附件保存范围','PDF / DOC / DOCX，最多 10 MiB。原件保存至当前 DSH 配置，跨工作空间共享，其他配置隔离；导入不会发送到招聘平台。')}
                  <button type="button" class="btn btn-sm" data-action="reload-resumes">重新载入附件</button>
                  <input type="file" id="real-resume-input" accept=".pdf,.doc,.docx" hidden />
                </div>
              </div>
              <div class="surface-pad stack">
                ${resumesState.error?`<div role="alert" class="field-error">${esc(resumesState.error)}</div>`:''}
                ${resumesState.message?`<div role="status" class="sub">${esc(resumesState.message)}</div>`:''}
                ${resumesState.appendTo?`<div class="banner info"><span class="banner-main"><span class="dot banner-dot"></span><span>正在为「${esc(resumesState.appendTo.name)}」导入下一版本；旧 v${resumesState.appendTo.version} 引用继续保留。</span></span></div>`:''}
                <div class="stack-sm">
                  ${resumesState.loading?'<div class="sub">正在载入附件元数据…</div>':resumesState.records.filter(x=>x.origin==='workbench-upload').map(record=>`<div class="between row-wrap" style="padding:12px 0;border-bottom:1px solid var(--dsw-alias-border-l1)"><div class="grow"><strong>${esc(record.name)} · v${record.version}</strong><div class="muted">工作台原件 · ${record.bytes} 字节 · ${esc(new Date(record.createdAt).toLocaleString())}</div><details class="content-disclosure"><summary class="muted">原件校验</summary><p class="muted">原文件已保存 · 正文与事实独立核对</p><p class="muted">SHA-256 ${esc(record.contentDigest.replace('sha256:',''))}</p></details></div><button type="button" class="btn btn-sm" data-action="parse-resume:${record.id}:${record.version}" ${materialsState.busy?'disabled':''}>重新解析正文</button><button type="button" class="btn btn-sm" data-action="append-resume:${record.id}:${record.version}" ${resumesState.importing?'disabled':''}>导入新版本</button></div>`).join('')||'<p class="sub">暂无工作台简历</p>'}
                </div>

                <hr class="divider" style="margin:2px 0" />

                ${renderMaterials()}
              </div>
            </section>

            ${renderOnlineSync()}

            <section class="surface surface-pad stack" id="sec-rules">
              <div class="between row-wrap"><div><h3>工作台执行规则</h3></div>${helpInfo('规则保存范围','独立于平台意向，保存后用于后续计划，不会执行。保存至当前 DSH 配置，跨工作空间共享，其他配置隔离。薪资、到岗和面试时间的新承诺始终由本人决定。')}</div>
              ${plansState.error?`<div role="alert" class="field-error">${esc(plansState.error)}</div>`:''}
              ${plansState.message?`<div role="status" class="sub">${esc(plansState.message)}</div>`:''}
              ${plansState.rulesDraft?`<div class="field-grid" style="max-width:760px">
                <label class="field">默认对外动作范围<select class="select" aria-label="默认对外动作范围" data-change="saved-rule:actionScope">${['collect','confirm','scoped'].map(value=>`<option value="${value}" ${plansState.rulesDraft.actionScope===value?'selected':''}>${actionScopeText(value)}</option>`).join('')}</select></label>
                <label class="field">单次处理上限<input class="input" aria-label="单次处理上限" type="number" min="1" max="100" value="${plansState.rulesDraft.maxBatch}" data-input="saved-rule:maxBatch" /></label>
                <label class="field">同一岗位主动跟进上限<input class="input" aria-label="同一岗位主动跟进上限" type="number" min="0" max="10" value="${plansState.rulesDraft.maxFollowUps}" data-input="saved-rule:maxFollowUps" /></label>
                <label class="field">排除条件（逗号分隔）<input class="input" aria-label="排除条件" value="${esc(plansState.rulesDraft.exclusions.join(', '))}" data-input="saved-rule:exclusions" /></label>
                <label class="field">沟通语气<select class="select" aria-label="沟通语气" data-change="ai-preference:tone">${[['natural','自然友好'],['direct','直接简练'],['formal','礼貌正式']].map(([value,label])=>`<option value="${value}" ${plansState.rulesDraft.aiPreferences.tone===value?'selected':''}>${label}</option>`).join('')}</select></label>
                <label class="field">开场白篇幅<select class="select" aria-label="开场白篇幅" data-change="ai-preference:openingLength">${[['short','一至两句'],['standard','两至三句']].map(([value,label])=>`<option value="${value}" ${plansState.rulesDraft.aiPreferences.openingLength===value?'selected':''}>${label}</option>`).join('')}</select></label>
                <label class="field">思考强度<select class="select" aria-label="思考强度" data-change="saved-rule:reasoningEffort">${effortOptions()}</select></label>
                <div class="field-wide stack-sm" role="group" aria-label="招呼语"><div class="between row-wrap"><strong>招呼语</strong><button type="button" class="btn btn-sm" data-action="greeting-add" ${(plansState.rulesDraft.greetings||[]).length>=10?'disabled':''}>添加招呼语</button></div>
                  ${(plansState.rulesDraft.greetings||[]).map((item,index)=>`<div class="stack-sm" style="padding-bottom:12px;border-bottom:1px solid var(--dsw-alias-border-l1)"><div class="row-wrap" style="align-items:flex-end"><label class="field grow">适用岗位<input class="input" maxlength="80" aria-label="招呼语 ${index+1} 适用岗位" value="${esc(item.fit)}" data-input="greeting:${item.id}:fit" /></label><button type="button" class="btn btn-sm" aria-label="移除招呼语 ${index+1}" data-action="greeting-remove:${item.id}">移除</button></div><label class="field">正文<textarea class="textarea" rows="5" maxlength="500" aria-label="招呼语 ${index+1} 正文" data-input="greeting:${item.id}:text">${esc(item.text)}</textarea></label></div>`).join('')}</div>
                <label class="field field-wide">全局补充原则（每行一条）<textarea class="textarea" aria-label="全局补充原则" data-input="saved-rule:replyRules">${esc(plansState.rulesDraft.replyRules.join('\n'))}</textarea></label>
                <details class="content-disclosure field-wide"><summary>场景补充原则</summary><div class="stack-sm">${[['screening','岗位筛选与解读'],['opening','首次沟通开场白'],['reply','收件箱多轮回复'],['review','面试复盘分析'],['resume','在线简历映射与同步辅助']].map(([key,label])=>`<label class="field">${label}<textarea class="textarea" maxlength="800" aria-label="${label}补充原则" data-input="ai-supplement:${key}">${esc(plansState.rulesDraft.aiPreferences.supplements[key]||'')}</textarea></label>`).join('')}</div></details>
                <details class="content-disclosure field-wide"><summary>内置工作原则 · 只读</summary><pre style="white-space:pre-wrap;font:inherit;max-height:360px;overflow:auto">${esc(plansState.principles?.source||'原则暂不可用，请重新载入。')}</pre></details>
              </div>`:'<p class="sub">正在载入规则…</p>'}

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
        root.classList.toggle('queue-view',state.tab==='inbox');
        root.classList.toggle('jobs-view',state.tab==='jobs');
        state.interviews=[...feedback.drafts.values()].map(item=>({...item,date:item.saved?new Date(item.saved.updatedAt).toLocaleDateString():'未保存',savedRaw:item.saved?.raw||''}));
        state.activeInterviewId=feedback.selected;
        const focused=root.getRootNode().activeElement;
        const focusKey=focused?.getAttribute('data-input');
        const focusAction=focused?.getAttribute('data-action');
        const focusChange=focused?.getAttribute('data-change');
        const selection=focusKey&&typeof focused.selectionStart==='number'?[focused.selectionStart,focused.selectionEnd]:null;
        const scroll=root.querySelector('#main-scroll')?.scrollTop||0;
        const paneScroll=new Map([...root.querySelectorAll('[data-scroll-keep]')].map(el=>[el.dataset.scrollKeep,el.scrollTop]));
        const opened=new Set([...root.querySelectorAll('details[data-keep][open]')].map(el=>el.dataset.keep));
        const tabScroll=root.querySelector('.jw-tabs')?.scrollLeft||0;
        const pendingCount = todayState.items.filter(item=>!item.deferred).length;
        const tabs = [
          { id: 'today', label: '今日推进', icon: 'today', count: pendingCount },
          { id: 'jobs', label: '岗位与投递', icon: 'jobs', count: applicationState.jobs.filter(j=>j.environment==='live'&&!j.ended).length },
          { id: 'inbox', label: '沟通收件箱', icon: 'inbox', count: conversationState.records.filter(item=>item.environment==='live').length },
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

            </div>

            ${renderLiveBar()}

            <nav class="jw-tabs" role="tablist" aria-label="工作台分区">
              ${tabs.map(t => `
                <button type="button" id="jw-tab-${t.id}" class="jw-tab" role="tab" aria-controls="jw-panel" tabindex="${state.tab===t.id?0:-1}" aria-selected="${state.tab === t.id}" data-action="goto-tab:${t.id}">
                  ${icon(t.icon, 15)}
                  <span>${t.label}</span>
                  ${t.count > 0 ? `<span class="jw-tab-count">${t.count}</span>` : ''}
                </button>
              `).join('')}
            </nav>
          </header>

          <main class="jw-scroll" id="main-scroll"><div id="jw-panel" role="tabpanel" aria-labelledby="jw-tab-${state.tab}" class="jw-container">
            ${state.toast ? `
                <div class="banner ${state.toast.tone}" role="status">
                  <span class="banner-main"><span class="dot banner-dot"></span><span>${esc(state.toast.text)}</span></span>
                  <button type="button" class="btn btn-sm btn-ghost" data-action="close-toast" aria-label="关闭提示">${icon('close', 14)}</button>
                </div>
              ` : ''}
              ${viewHtml}
            </div>
          </main>

        `;

        // Keep the live search node so typing/IME and accessibility focus survive filtering.
        if(focusKey==='job-local-filter:keyword'){
          const replacement=root.querySelector('[data-input="job-local-filter:keyword"]');
          if(replacement){focused.value=applicationState.filters?.keyword||'';replacement.replaceWith(focused);}
        }
        for(const editor of root.querySelectorAll('.reply-card textarea,.job-block :is(.reply-composer,.reply-asks,.decision-box) textarea'))fitQueueEditor(editor);
        if(focusKey){const next=[...root.querySelectorAll('[data-input]')].find(el=>el.getAttribute('data-input')===focusKey);if(next){next.focus({preventScroll:true});if(selection)next.setSelectionRange(...selection);}}
        if(!focusKey&&focusChange?.startsWith('job-local-filter:'))root.querySelector('[data-change="'+focusChange+'"]').focus({preventScroll:true});
        if(!focusKey&&focusAction){const next=[...root.querySelectorAll('[data-action]')].find(el=>el.getAttribute('data-action')===focusAction);next?.focus({preventScroll:true});}
        for(const el of root.querySelectorAll('details[data-keep]'))if(opened.has(el.dataset.keep))el.open=true;
        const sc=root.querySelector('#main-scroll');if(sc)sc.scrollTop=scroll;
        for(const el of root.querySelectorAll('[data-scroll-keep]'))el.scrollTop=paneScroll.get(el.dataset.scrollKeep)||0;
        const nav=root.querySelector('.jw-tabs'),selectedTab=nav.querySelector('[aria-selected="true"]');
        nav.scrollLeft=tabScroll;
        const navBox=nav.getBoundingClientRect(),tabBox=selectedTab.getBoundingClientRect();
        if(tabBox.right>navBox.right)nav.scrollLeft+=tabBox.right-navBox.right;
        else if(tabBox.left<navBox.left)nav.scrollLeft-=navBox.left-tabBox.left;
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
        const anchor=e.target.closest('a[href^="#sec-"]');if(anchor){e.preventDefault();scrollToContent(root.querySelector(anchor.getAttribute('href')));return;}
        if (e.target.closest('[data-stop-click]')) return;
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const raw = btn.getAttribute('data-action');
        const parts = raw.split(':');
        const cmd = parts[0];
        if(cmd==='online-reload'){onlineState.confirmed=false;loadOnline();loadToday();return;}
        if(cmd==='online-source'||cmd==='online-catalog'||cmd==='online-inspect'||cmd==='online-prepare'){onlineOperation(cmd.split('-')[1]);return;}
        if(cmd==='online-configure'){onlineOperation('configure',{mode:onlineState.mode});return;}
        if(cmd==='online-add'){onlineState.mapping.content[parts[1]].push({sourceId:crypto.randomUUID(),organization:'',title:'',start:'',end:'',description:''});onlineState.mapping.reviewed=false;onlineState.confirmed=false;render();return;}
        if(cmd==='online-remove'){onlineState.mapping.content[parts[1]]=onlineState.mapping.content[parts[1]].filter(item=>item.sourceId!==parts[2]);onlineState.mapping.reviewed=false;render();return;}
        if(cmd==='online-mapping'){onlineOperation('mapping',{key:onlineState.source.key,expectedRevision:onlineState.mapping.revision,content:onlineState.mapping.content,confirmed:true});return;}
        if(cmd==='online-decide'){const task=onlineState.tasks.find(item=>item.id===parts[1]);if(task)onlineOperation('decide',{id:task.id,expectedRevision:task.revision,operationId:parts[2],choice:parts[3],...(onlineState.targets?.[parts[2]]?{targetId:onlineState.targets[parts[2]]}:{})});return;}
        if(cmd==='online-absent'){const task=onlineState.tasks.find(item=>item.id===parts[1]);if(task)onlineOperation('resolveUnknown',{id:task.id,expectedRevision:task.revision,operationId:parts[2],confirmedAbsent:true});return;}
        if(cmd==='online-run'){const task=onlineState.tasks.find(item=>item.id===parts[1]);if(task&&onlineState.confirmed)onlineOperation('run',{id:task.id,expectedRevision:task.revision,confirmed:true});return;}
        if(cmd==='online-reconcile'||cmd==='online-recompare'){onlineOperation(cmd.split('-')[1],{id:parts[1],...(cmd==='online-recompare'?{newId:crypto.randomUUID()}:{})});return;}
        if(cmd==='online-stop'||cmd==='online-cancel'){callHost('online/stop',{id:parts[1],cancel:cmd==='online-cancel'}).then(()=>{loadOnline();loadToday();}).catch(error=>{onlineState.error=error.message;render();});return;}
        if(cmd==='queue-reload'){loadConversations();return;}
        if(cmd==='queue-filter'){conversationState.filter=parts[1];render();return;}
        if(cmd==='queue-drawer'){if(conversationState.open.has(parts[1]))conversationState.open.delete(parts[1]);else conversationState.open.add(parts[1]);render();return;}
        if(cmd==='queue-sync'){conversationOperation('syncDrafts');return;}
        if(cmd==='queue-cancel'){if(conversationState.runningId)callHost('conversations/cancelDrafting',{id:conversationState.runningId}).catch(()=>{});return;}
        if(cmd==='queue-read'){conversationOperation('read',{id:parts[1]});return;}
        if(cmd==='queue-generate'){conversationOperation('generate',{id:crypto.randomUUID(),conversationId:parts[1]});return;}
        if(cmd==='queue-skip'||cmd==='queue-restore'){const record=conversationState.records.find(item=>item.id===parts[1]);if(record)conversationOperation('skip',{id:record.id,expectedRevision:record.revision,skipped:cmd==='queue-skip'});return;}
        if(cmd==='queue-decide'){const draft=rowDraft(parts[1]),note=rowNote(parts[1]);if(draft)conversationOperation('decide',{id:draft.id,expectedRevision:draft.revision,answer:note.answer,retain:note.retain,...(note.retain?{label:note.label}:{}),confirmed:true}).then(saved=>{if(saved)conversationOperation('generate',{id:crypto.randomUUID(),conversationId:draft.conversationId});});return;}
        if(cmd==='reply-supplement'){const draft=rowDraft(parts[1]);if(!draft)return;const answers=(draft.basis.asks||[]).map((_ask,index)=>({index,answer:(conversationState.answers.get(draft.id+':'+index)||'').trim()})).filter(item=>item.answer);if(!answers.length){conversationState.error='请至少回答一项。';render();return;}conversationOperation('supplement',{id:draft.id,expectedRevision:draft.revision,answers,confirmed:true}).then(saved=>{if(saved)conversationOperation('generate',{id:crypto.randomUUID(),conversationId:draft.conversationId});});return;}
        if(cmd==='reply-sync'){const job=applicationState.jobs.find(item=>item.id===parts[1]);if(job)conversationOperation('syncDrafts',{environment:job.environment,jobId:job.id});return;}
        if(cmd==='reply-open'){const record=conversationState.records.find(item=>item.id===parts[1]);if(record){conversationState.environment=record.environment;conversationState.filter='all';conversationState.open.add(record.id);state.tab='inbox';render();root.querySelector('#conversation-'+record.id)?.scrollIntoView({block:'nearest'});}return;}
        if(cmd==='queue-send'){const draft=rowDraft(parts[1]);if(draft)conversationOperation('send',{id:draft.id,expectedRevision:draft.revision,text:conversationState.edits.get(draft.id)??draft.text,confirmed:true});return;}
        if(cmd==='queue-reconcile'){const draft=rowDraft(parts[1]);if(draft)conversationOperation('reconcile',{id:draft.id});return;}
        if(cmd==='job-filter-toggle'){applicationState.filterOpen=!applicationState.filterOpen;render();return;}
        if(cmd==='job-stage'){updateLocalJobFilters('fit',parts[1]);return;}
        if(cmd==='application-clear'){Object.assign(applicationState,{selected:[],confirm:null,approved:false});render();return;}
        if(cmd==='job-local-reset'){updateLocalJobFilters('reset');return;}
        if(cmd==='application-reload'){loadApplications();loadConversations();return;}
        if(cmd==='fit-batch'){const jobs=[...root.querySelectorAll('[data-change^="application-target:"]')].map(node=>applicationState.jobs.find(job=>job.id===node.dataset.change.split(':')[1])).filter(Boolean);assessFit(fitTargets(jobs,[...applicationState.selected]));return;}
        if(cmd==='fit-unread'){const jobs=[...root.querySelectorAll('[data-change^="application-target:"]')].map(node=>applicationState.jobs.find(job=>job.id===node.dataset.change.split(':')[1])).filter(Boolean);assessFit(fitTargets(jobs,[]));return;}
        if(cmd==='fit-assess'){applicationState.active=parts[1];assessFit([parts[1]]);return;}
        if(cmd==='fit-cancel'){if(fitState.running)callHost('fit/cancel',{id:fitState.running}).catch(error=>{fitState.error=error.message;render();});return;}
        if(cmd==='greeting-add'){(plansState.rulesDraft.greetings??=[]).push({id:crypto.randomUUID(),fit:'',text:''});render();return;}
        if(cmd==='greeting-remove'){plansState.rulesDraft.greetings=plansState.rulesDraft.greetings.filter(item=>item.id!==parts[1]);render();return;}
        if(cmd==='opening-batch'){openingOperation('generate',{id:crypto.randomUUID(),jobIds:[...applicationState.selected]});return;}
        if(cmd==='opening-confirm'){openingState.confirm=parts[1]||null;openingState.error='';render();return;}
        if(cmd==='opening-send'){const draft=openingState.drafts.find(item=>item.id===parts[1]),text=(openingState.edits.get(parts[1])??draft?.text??'').trim();if(!draft||openingState.confirm!==draft.id)return;if(!text||text.length>500){openingState.error='招呼语需为 1 至 500 字。';render();return;}openingOperation('send',{id:draft.id,expectedRevision:draft.revision,text,confirmed:true});return;}
        if(cmd==='opening-resolve'){const draft=openingState.drafts.find(item=>item.id===parts[1]);if(draft)openingOperation('resolve',{id:draft.id,expectedRevision:draft.revision,sent:parts[2]==='true'});return;}
        if(cmd==='opening-one'){openingOperation('generate',{id:crypto.randomUUID(),jobIds:[parts[1]]});return;}
        if(cmd==='opening-go'){
          const draft=openingState.drafts.find(item=>item.id===parts[1]),job=applicationState.jobs.find(item=>item.id===draft?.jobId);if(!job)return;
          // Only copies and opens the page; the owner sends it on BOSS.
          navigator.clipboard.writeText(openingState.edits.get(draft.id)??draft.text).then(()=>{openingState.error='';window.open(job.url,'_blank','noopener');showToast('招呼语已复制，请在 BOSS 岗位页粘贴发送。','ok');},()=>{openingState.error='未能复制，请手动选中文字复制。';}).then(()=>{if(!disposed)render();});return;
        }
        if(cmd==='opening-cancel'){if(openingState.running)callHost('openings/cancel',{id:openingState.running}).catch(()=>{});return;}
        if(cmd==='opening-save'){const draft=openingState.drafts.find(item=>item.id===parts[1]);if(draft)openingOperation('edit',{id:draft.id,expectedRevision:draft.revision,text:openingState.edits.get(draft.id)??draft.text});return;}
        if(cmd==='opening-rewrite'){const draft=openingState.drafts.find(item=>item.id===parts[1]);if(draft)openingOperation('generate',{id:crypto.randomUUID(),jobIds:[draft.jobId],rewriteId:draft.id});return;}
        if(cmd==='application-collect'||cmd==='application-attachments'){applicationOperation(cmd.split('-')[1]);return;}
        if(cmd==='application-select'){
          applicationState.active=parts[1];render();
          // In the single-column layout the detail sits below the list.
          const detail=root.querySelector('.job-detail'),list=root.querySelector('.jobs-pane');if(detail&&detail.offsetTop>list.offsetTop)scrollToContent(detail);
          return;
        }
        if(cmd==='application-detail'){applicationOperation('detail',{jobId:parts[1]});return;}
        if(cmd==='application-end'){applicationOperation('end',{jobId:parts[1],ended:parts[2]==='true'});return;}
        if(cmd==='application-review'){applicationState.confirm=parts[1];applicationState.approved=false;render();scrollToContent(root.querySelector('#application-confirm'));return;}
        if(cmd==='application-prepare'){const [id,version]=applicationState.attachment.split(':');applicationOperation('prepare',{id:crypto.randomUUID(),jobIds:applicationState.selected,actions:applicationState.actions,...(id?{attachment:{id,version:Number(version)}}:{})});return;}
        if(cmd==='application-run'){const record=applicationState.runs.find(item=>item.id===parts[1]);if(record&&applicationState.approved)applicationOperation('run',{id:record.id,expectedRevision:record.revision,confirmed:true});return;}
        if(cmd==='application-reconcile'){applicationOperation('reconcile',{id:parts[1]});return;}
        if(cmd==='application-stop'){applicationOperation('stop',{id:parts[1],cancel:parts[2]==='true'});return;}
        if(cmd==='reload-materials'){loadMaterials();return;}
        if(cmd==='reload-boss'){loadBoss();return;}
        if(cmd==='reload-today'){loadToday();return;}
        if(cmd==='boss-open'){bossOperation('open');return;}
        if(cmd==='boss-read'){bossOperation('read');return;}
        if(cmd==='boss-select'){bossOperation('select');return;}
        if(cmd==='material-basis'){selectMaterial(parts[1],parts[2]);scrollToContent(root.querySelector('[data-input="material-text"]'));return;}
        if(cmd==='material-new'){materialsState.editor={id:crypto.randomUUID(),version:0,text:'',sourceLabel:''};materialsState.error='';materialsState.confirmed=false;render();return;}
        if(cmd==='parse-resume'){materialOperation('parse',{id:crypto.randomUUID(),reference:{id:parts[1],version:Number(parts[2])}});return;}
        if(cmd==='material-save'){const editor=materialsState.editor;if(editor)materialOperation('save',{id:editor.id,expectedVersion:editor.version,text:editor.text,...(!editor.version?{sourceLabel:editor.sourceLabel}:{})});return;}
        if(cmd==='material-confirm'){const editor=materialsState.editor;if(editor&&materialsState.confirmed)materialOperation('confirm',{id:crypto.randomUUID(),expectedVersion:0,material:{id:editor.id,version:editor.version},label:materialsState.label,value:materialsState.value,scope:{purpose:materialsState.purpose,platform:materialsState.platform,context:materialsState.context},supersedes:materialsState.supersedes,confirmed:true});return;}
        if(cmd==='material-withdraw'){materialOperation('withdraw',{id:parts[1],expectedVersion:Number(parts[2])});return;}
        if(cmd==='today-go'){const item=todayState.items.find(item=>item.key===parts.slice(1).join(':'));if(item){state.tab=item.tab;if(item.onlineId){onlineState.environment=item.environment;onlineState.draft=structuredClone(onlineState.preferences[item.environment]);onlineState.source=null;onlineState.mapping=null;onlineState.observed=null;onlineState.deletions=[];onlineState.selected=item.onlineId;onlineState.confirmed=false;}if(item.runId){applicationState.environment=item.environment;applicationState.confirm=item.runId;applicationState.approved=false;applicationState.active=applicationState.runs.find(run=>run.id===item.runId)?.targets[0]?.jobId;}if(item.conversationId){conversationState.environment=item.environment;conversationState.filter='all';conversationState.open.add(item.conversationId);}if(item.materialId){const versions=materialsState.materials.filter(value=>value.id===item.materialId).sort((left,right)=>right.version-left.version);if(versions[0])materialsState.editor={...versions[0]};}render();scrollToContent(root.querySelector('#'+item.anchor));}return;}
        if(cmd==='today-defer'){const item=todayState.items.find(item=>item.key===parts.slice(1).join(':'));if(item)callHost('today/remind',{key:item.key,basis:item.basis,deferred:!item.deferred}).then(items=>{if(!disposed){todayState.items=items;render();}}).catch(error=>{if(!disposed){todayState.error=error.message;render();}});return;}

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
            materialsState.editor={id:crypto.randomUUID(),version:0,text:'期望薪资：'+sal+'\n到岗答复：'+onb,sourceLabel:'本人在演示对话 '+msg.id+' 中补充'};
            materialsState.platform=msg.platform==='BOSS 直聘'?'boss':'zhaopin';materialsState.context='conversation:'+msg.id;materialsState.confirmed=false;state.tab='settings';
            showToast('已带到资料草稿；请保存、核对范围并逐条确认，尚未成为可引用事实。','info');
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
            showToast('已填入固定演示草稿，未读取真实个人事实，也未调用模型。', 'info');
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
        if(cmd==='online-environment'){onlineState.environment=el.value;onlineState.draft=structuredClone(onlineState.preferences[el.value]);onlineState.source=null;onlineState.mapping=null;onlineState.observed=null;onlineState.deletions=[];onlineState.selected=null;onlineState.confirmed=false;render();return;}
        if(cmd==='online-mode'){onlineState.mode=el.value;return;}
        if(cmd==='online-prefer'||cmd==='online-override'||cmd==='online-reference'){const s=onlineState;if(cmd==='online-prefer')s.draft.preferWorkbench=el.checked;else if(cmd==='online-override')s.draft.bossOverride=el.value;else{const[id,version]=el.value.split(':'),kind=s.draft.bossOverride==='default'?(s.draft.preferWorkbench?'workbench':'platform'):s.draft.bossOverride;s.draft[kind]=id?{id,version:Number(version)}:null;}s.source=null;s.mapping=null;s.confirmed=false;render();return;}
        if(cmd==='online-target'){onlineState.targets??={};onlineState.targets[parts[1]]=el.value;return;}
        if(cmd==='online-confirm'){onlineState.confirmed=el.checked;render();return;}
        if(cmd==='online-task'){onlineState.selected=el.value;onlineState.confirmed=false;render();return;}
        if(cmd==='online-delete'){onlineState.deletions=onlineState.deletions.filter(item=>item.group!==parts[1]||item.targetId!==parts[2]);if(el.checked)onlineState.deletions.push({group:parts[1],targetId:parts[2]});return;}
        if(cmd==='queue-environment'){conversationState.environment=el.value;conversationState.error='';render();return;}
        if(cmd==='queue-platform'){conversationState.platform=el.value;render();return;}
        if(cmd==='queue-mode'){conversationState.mode=el.value;return;}
        if(cmd==='queue-retain'){rowNote(parts[1]).retain=el.checked;render();return;}
        if(cmd==='fit-mark'){
          applicationState.active=parts[1];
          // Choosing the saved mark again clears it, so an empty value repeats the current one.
          const choice=el.value||fitDecision({id:parts[1]})?.choice;if(choice)decideFit(parts[1],choice);return;
        }
        if(cmd==='fit-note'){decideFit(parts[1],null,true);return;}
        if(cmd==='job-local-filter'){updateLocalJobFilters(parts[1],el.value);return;}
        if(cmd==='application-environment'){applicationState.environment=el.value;applicationState.selected=[];applicationState.confirm=null;applicationState.approved=false;render();return;}
        if(cmd==='application-view'){Object.assign(applicationState,{view:el.value,active:null});render();return;}
        if(cmd==='application-mode'){applicationState.mode=el.value;return;}
        if(cmd==='application-source'){applicationState.attachment=el.value;applicationState.approved=false;return;}
        if(cmd==='application-target'){applicationState.confirm=null;applicationState.approved=false;applicationState.selected=applicationState.selected.filter(id=>id!==parts[1]);if(el.checked)applicationState.selected.push(parts[1]);render();return;}
        if(cmd==='application-action'){applicationState.actions=applicationState.actions.filter(id=>id!==parts[1]);if(el.checked)applicationState.actions.push(parts[1]);render();return;}
        if(cmd==='application-approved'){applicationState.approved=el.checked;render();return;}
        if(cmd==='material-select'){const [id,version]=el.value.split(':');selectMaterial(id,version);return;}
        if(cmd==='material-purpose'||cmd==='material-platform'){materialsState[cmd.split('-')[1]]=el.value;materialsState.confirmed=false;render();return;}
        if(cmd==='material-confirm'){materialsState.confirmed=el.checked;render();return;}
        if(cmd==='material-replace'){materialsState.supersedes=materialsState.supersedes.filter(item=>item.id!==parts[1]);if(el.checked)materialsState.supersedes.push({id:parts[1],version:Number(parts[2])});return;}
        if(cmd==='boss-confirm'){bossState.confirmed=el.checked;if(!el.checked)bossState.intentKey='';render();return;}
        if(cmd==='boss-intent'){bossState.intentKey=el.value;return;}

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
        } else if(cmd==='opening-greeting'){
          const item=plansState.rules.greetings.find(item=>item.id===el.value);if(item){openingState.edits.set(parts[1],item.text);render();}
        } else if(cmd==='ai-preference'){
          plansState.rulesDraft.aiPreferences[parts[1]]=el.value;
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
        if(cmd==='online-field'){onlineState.mapping.content.fields[parts[1]]=el.value;onlineState.mapping.reviewed=false;onlineState.confirmed=false;const button=root.querySelector('[data-action="online-prepare"]');if(button)button.disabled=true;const run=root.querySelector('[data-action^="online-run:"]');if(run)run.disabled=true;const confirm=root.querySelector('[data-change="online-confirm"]');if(confirm)confirm.checked=false;return;}
        if(cmd==='online-entry'){onlineState.mapping.content[parts[1]].find(item=>item.sourceId===parts[2])[parts[3]]=el.value;onlineState.mapping.reviewed=false;const button=root.querySelector('[data-action="online-prepare"]');if(button)button.disabled=true;return;}
        if(cmd==='queue-text'){conversationState.edits.set(parts[1],el.value);fitQueueEditor(el);const draft=conversationState.drafts.find(item=>item.id===parts[1]),button=draft&&root.querySelector('[data-action="queue-send:'+draft.conversationId+'"]');if(button)button.disabled=conversationState.busy||!el.value.trim()||conversationState.environment==='live'&&!latestBoss()?.prerequisite?.ready;return;}
        if(cmd==='reply-answer'){conversationState.answers.set(parts[1]+':'+parts[2],el.value);fitQueueEditor(el);return;}
        if(cmd==='queue-answer'){rowNote(parts[1]).answer=el.value;fitQueueEditor(el);return;}
        if(cmd==='queue-label'){rowNote(parts[1]).label=el.value;return;}
        if(cmd==='material-text'){if(materialsState.editor)materialsState.editor.text=el.value;materialsState.confirmed=false;const button=root.querySelector('[data-action="material-confirm"]');if(button)button.disabled=true;return;}
        if(cmd==='material-source'){if(materialsState.editor)materialsState.editor.sourceLabel=el.value;return;}
        if(['material-label','material-value','material-context'].includes(cmd)){materialsState[cmd.split('-')[1]]=el.value;materialsState.confirmed=false;const button=root.querySelector('[data-action="material-confirm"]');if(button)button.disabled=true;return;}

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
        } else if(cmd==='job-local-filter'){if(!e.isComposing)updateLocalJobFilters(parts[1],el.value);
        } else if(cmd==='fit-note'){fitState.notes.set(parts[1],el.value);
        } else if(cmd==='greeting'){const item=plansState.rulesDraft.greetings.find(item=>item.id===parts[1]);if(item)item[parts[2]]=el.value;
        } else if(cmd==='opening-text'){openingState.edits.set(parts[1],el.value);
        } else if(cmd==='ai-supplement'){plansState.rulesDraft.aiPreferences.supplements[parts[1]]=el.value;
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
      const stopReset=ctx.on('connection/reset',()=>{onlineState.configured=false;reloadFeedback();loadPlans();loadResumes();loadReviews();loadTasks();loadMaterials();loadBoss();loadToday();loadApplications();loadConversations();loadOnline();});
      root.addEventListener('keydown',event=>{
        const tab=event.target.closest('[role="tab"]');if(!tab)return;
        const tabs=[...root.querySelectorAll('[role="tab"]')],index=tabs.indexOf(tab);
        const next=event.key==='ArrowRight'?(index+1)%tabs.length:event.key==='ArrowLeft'?(index+tabs.length-1)%tabs.length:event.key==='Home'?0:event.key==='End'?tabs.length-1:null;
        if(next!==null){event.preventDefault();const id=tabs[next].getAttribute('data-action').split(':')[1];state.tab=id;render();root.querySelector('#jw-tab-'+id).focus();}
      });
      root.addEventListener('compositionend',e=>{if(e.target.getAttribute('data-input')==='job-local-filter:keyword')updateLocalJobFilters('keyword',e.target.value);});
      let queueWidth=0;const resizeObserver=new ResizeObserver(()=>{if(disposed||root.clientWidth===queueWidth)return;queueWidth=root.clientWidth;for(const editor of root.querySelectorAll('.reply-card textarea,.job-block :is(.reply-composer,.reply-asks,.decision-box) textarea'))fitQueueEditor(editor);});resizeObserver.observe(root);
      render();reloadFeedback();loadPlans();loadResumes();probeBrowser();loadReviews();loadTasks();loadMaterials();loadBoss();loadToday();loadApplications();loadConversations();loadOnline();
      return ()=>{disposed=true;resizeObserver.disconnect();stopReset();if(tickTimer)clearTimeout(tickTimer);for(const request of requests)request.abort();};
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
