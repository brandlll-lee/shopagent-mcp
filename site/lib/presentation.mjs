import { localize, pageManifest, repository as repo } from "./manifest.mjs";

const paths = {
  arrow: '<path d="M7 17 17 7M7 7h10v10"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  moon: '<path d="M20 14a8 8 0 0 1-10-10A8.5 8.5 0 1 0 20 14Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  copy: '<rect x="8" y="7" width="12" height="14" rx="2"/><path d="M16 7V3H4v14h4"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  terminal: '<path d="m5 6 5 6-5 6m8 0h6"/>',
  plug: '<path d="M8 3v5m8-5v5M6 8h12v3a6 6 0 0 1-12 0Zm6 9v5"/>',
  book: '<path d="M12 5v15M12 5C8 2 4 3 2 4v15c4-2 7-1 10 1 3-2 6-3 10-1V4c-3-1-6-2-10 1Z"/>',
  github:
    '<path d="M9 19c-4 1-4-2-6-2m12 5v-4a4 4 0 0 0-1-3c3 0 6-1 6-6a5 5 0 0 0-1-3 5 5 0 0 0 0-4s-1 0-4 2a13 13 0 0 0-6 0C6 2 5 2 5 2a5 5 0 0 0 0 4 5 5 0 0 0-1 3c0 5 3 6 6 6a4 4 0 0 0-1 3v4"/>',
  play: '<path d="m8 4 12 8-12 8Z"/>',
  pause: '<path d="M8 4v16M16 4v16"/>',
  reset: '<path d="M3 10a9 9 0 1 1 2 9M3 4v6h6"/>',
};
const icon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.arrow}</svg>`;
const mark =
  '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M3 5h26v22H3z"/><path fill="var(--bg)" d="M8 10h16v3H11v3h13v6H8v-3h13v-1H8z"/></svg>';
const _escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ],
  );
let language = "en";
const t = (en, zh) => (language === "zh-cn" ? zh : en);
const link = (page, label, extra = "") =>
  `<a href="${localize(`/${page.replace(/\/$/, "")}${page ? "/" : ""}`, language)}" ${extra}>${label}</a>`;
const wordmark = (docs = false) =>
  link(
    "",
    `${mark}<span>ShopAgent${docs ? " <small>docs</small>" : ""}</span>`,
    'class="wordmark" aria-label="ShopAgent home"',
  );
function controls() {
  return `<button type="button" class="icon-button theme-toggle" aria-label="${t("Switch theme", "切换主题")}">${icon("moon")}</button><button type="button" class="icon-button lang-toggle" aria-label="${t("Switch to Chinese", "切换到英文")}">${language === "en" ? "中" : "EN"}</button>`;
}
function footer() {
  return `<footer class="site-footer"><a href="${localize("/", language)}">ShopAgent</a><div class="footer-links"><a href="${repo}" target="_blank" rel="noreferrer">GitHub ↗</a><a href="https://world.openbeautyfacts.org/" target="_blank" rel="noreferrer">Open Beauty Facts ↗</a><a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">ODbL</a></div></footer>`;
}
function home() {
  return `<header class="home-rail">${wordmark()}<nav class="home-nav" aria-label="Main navigation">${[
    ["docs/", "Docs", "文档"],
    ["docs/connect", "Connect", "连接"],
    ["docs/cli", "CLI", "命令行"],
    ["docs/catalogue", "Product data", "商品数据"],
    ["docs/evaluations", "Evaluations", "评测"],
  ]
    .map(([route, en, zh], index) =>
      link(route, `<span>[${index + 1}]</span>${t(en, zh)}`),
    )
    .join(
      "",
    )}</nav><div class="mobile-only control-row">${controls()}<button type="button" class="icon-button menu-toggle" aria-label="${t("Open navigation", "打开导航")}">${icon("menu")}</button></div></header><div class="home-rail-footer">${controls()}</div><a class="home-github icon-button" href="${repo}" target="_blank" rel="noreferrer" aria-label="GitHub">${icon("github")}</a><main class="home-main" id="main"><section class="home-hero"><h1>${t("Shopping tools<br>for AI agents.", "让 AI Agent<br>调用购物工具。")}</h1><p>${t("Connect your agent to product search, carts, checkout, and test payments through MCP or CLI.", "通过 MCP 或 CLI，让你的 Agent 搜索商品、管理购物车、创建结账单并完成测试支付。")}</p><div class="hero-actions">${link("docs/connect", `${t("Connect with MCP", "连接 MCP")} ${icon("arrow")}`, 'class="button"')}${link("docs/cli", `${t("Use the CLI", "使用 CLI")} ${icon("chevron")}`, 'class="button secondary"')}</div></section><div class="demo-grid"><article class="demo-card">${demoScreen("mcp")}<div class="demo-caption"><h2>${link("docs/connect", `${t("Connect an agent", "连接 Agent")} ${icon("arrow")}`, 'class="text-link"')}</h2></div></article><article class="demo-card">${demoScreen("cli")}<div class="demo-caption"><h2>${link("docs/cli", `${t("Read the CLI guide", "阅读 CLI 指南")} ${icon("arrow")}`, 'class="text-link"')}</h2></div></article></div><p class="demo-notice">${t("Prices, stock, and delivery are simulated. Payments use Stripe Sandbox.", "价格、库存和配送为模拟数据。支付使用 Stripe Sandbox。")}</p><section class="home-section"><h2>${t("What is ShopAgent?", "什么是 ShopAgent？")}</h2><div><p class="lead">${t("A shopping service for your agent. MCP and CLI share the same product facts, business rules, and order state.", "为你的 Agent 提供购物能力。MCP 与 CLI 共用同一套商品事实、业务规则和订单状态。")}</p><div class="capabilities">${[
    [
      "Twelve tools",
      "12 个工具",
      "Search, carts, checkout, and payment status.",
      "搜索、购物车、结账与支付状态。",
    ],
    [
      "One source of truth",
      "同一份业务事实",
      "Prices and totals come from the backend.",
      "价格和总金额由后端计算。",
    ],
    [
      "Buyer approval",
      "买家确认",
      "Confirm a quote before preparing payment.",
      "确认报价后再准备支付。",
    ],
    [
      "Recorded execution",
      "记录执行过程",
      "Follow calls with linked request and trace IDs.",
      "使用关联的请求编号和 Trace 查看调用。",
    ],
  ]
    .map(
      ([en, zh, text, translated]) =>
        `<div><h3>${t(en, zh)}</h3><p>${t(text, translated)}</p></div>`,
    )
    .join(
      "",
    )}</div><div class="process"><span>${t("Find", "查找")}</span><b>→</b><span>${t("Build cart", "加入购物车")}</span><b>→</b><span>${t("Review", "确认")}</span><b>→</b><span>${t("Test payment", "测试支付")}</span></div></div></section><section class="home-section"><h2>${t("Product facts<br>you can trace.", "商品信息<br>有据可查。")}</h2><div><p class="lead">${t("Read 100 Open Beauty Facts products with recorded extraction and review.", "查看 100 条 Open Beauty Facts 商品及其提取、审核记录。")}</p><p>${t("Package sizes, ingredients, and source claims stay linked to the original record. Unknown facts remain unknown.", "包装规格、成分和来源声明保留原始记录的关联。未知的信息保持未知。")}</p>${link("docs/product-extraction", `${t("Explore the data pipeline", "查看数据处理流程")} ${icon("arrow")}`, 'class="text-link"')}</div></section><section class="home-section"><h2>${t("Inspect the results.", "查看评测结果。")}</h2><div><p class="lead">${t("Check recorded calls, scored tasks, and known limits.", "查看调用记录、任务评分和已知限制。")}</p>${link("docs/evaluations", `${t("Read the evaluation", "查看评测说明")} ${icon("arrow")}`, 'class="text-link"')}</div></section><section class="home-cta"><div><h2>${t("Give your agent shopping tools.", "为你的 Agent 接入购物工具。")}</h2><p>${t("Start locally or request access to the hosted demo.", "从本地开始，或向维护者申请在线演示权限。")}</p></div><div class="control-row">${link("docs/quickstart", t("Run your first search", "运行第一次搜索"), 'class="button"')}${link("docs/", t("Documentation", "使用文档"), 'class="button secondary"')}</div></section>${footer()}</main>`;
}
function demoScreen(type) {
  const content =
    type === "mcp"
      ? `<div class="terminal-prompt">${t("Find shampoo under SGD 15.", "查找低于 15 新币的洗发水。")}</div><div class="terminal-gap"></div><div class="call-path"><span class="path-box">${icon("terminal")} Agent</span><span class="path-arrow">→</span><span class="path-box">${icon("plug")} ShopAgent</span></div><div class="terminal-gap"></div><div class="terminal-output"><span class="json-key">tool</span>  search_products<br><span class="json-key">q</span>     <span class="json-string">"shampoo"</span><br><span class="json-key">max_price</span>  1500<br><span class="json-key">in_stock</span>   true</div>`
      : `<div class="terminal-command"><span class="terminal-prompt">$</span> pnpm cli search shampoo<br>  --max-price 1500<br>  --max-delivery-days 4</div><div class="terminal-gap"></div><div class="terminal-output">{<br>  <span class="json-key">"name"</span>: <span class="json-string">"Garnier Whole Blends"</span>,<br>  <span class="json-key">"price"</span>: 790,<br>  <span class="json-key">"currency"</span>: <span class="json-string">"SGD"</span>,<br>  <span class="json-key">"money_unit"</span>: <span class="json-string">"cents"</span><br>}</div>`;
  return `<div class="demo-screen"><div class="screen-head"><span>${type === "mcp" ? "Recorded MCP call" : "CLI result excerpt"}</span><div class="dots"><i></i><i></i><i></i></div></div><div class="screen-content">${content}</div></div>`;
}

export function homeHtml(locale) {
  language = locale;
  return home();
}
export function chromeHtml(locale, path, toolNames) {
  language = locale;
  const page =
    pageManifest.find((item) => item.path === path) ||
    (path.startsWith("/docs/tools/")
      ? pageManifest.find((item) => item.path === "/docs/tools/")
      : pageManifest[0]);
  const groups = [
    ["Get started", "开始使用"],
    ["Shopping", "购物"],
    ["Data", "数据"],
    ["Operations", "运行与验证"],
  ];
  const sidebar = `<div class="sidebar-head"><div class="filter-wrap">${icon("search")}<input class="nav-filter" placeholder="${t("Filter navigation", "筛选导航")}" aria-label="${t("Filter navigation", "筛选导航")}"></div></div><nav aria-label="${t("Documentation navigation", "文档导航")}">${groups
    .map(
      ([name, zh]) =>
        `<div class="sidebar-group"><h2>${t(name, zh)}</h2>${pageManifest
          .filter((item) => item.group === name)
          .map(
            (item) =>
              `<a class="sidebar-link" href="${localize(item.path, locale)}" ${item === page ? 'aria-current="page"' : ""}>${t(item.title, item.zh)}</a>${item.path === "/docs/tools/" && path.startsWith("/docs/tools") ? `<div class="sidebar-sub">${toolNames.map((name) => `<a href="${localize(`/docs/tools/${name}/`, locale)}">${name}</a>`).join("")}</div>` : ""}`,
          )
          .join("")}</div>`,
    )
    .join("")}</nav>`;
  return {
    header: `<header class="docs-header"><button type="button" class="icon-button mobile-only menu-toggle" aria-label="${t("Open navigation", "打开导航")}">${icon("menu")}</button>${wordmark(true)}<nav class="docs-top-nav"><a href="${localize("/docs/", locale)}">${t("Guides", "指南")}</a><a href="${localize("/docs/tools/", locale)}">${t("Tools", "工具")}</a><a href="${localize("/docs/cli/", locale)}">CLI</a></nav><div class="control-row"><button type="button" class="docs-search" aria-label="${t("Search documentation", "搜索文档")}">${icon("search")}<span>${t("Search docs", "搜索文档")}</span><kbd class="key">/</kbd></button>${controls()}<a class="icon-button desktop-github" href="${repo}" aria-label="GitHub">${icon("github")}</a></div></header>`,
    sidebar,
    footer: footer(),
    close: icon("close"),
    copy: icon("copy"),
    source: icon("arrow"),
    controls: controls(),
  };
}
