const repo = "https://github.com/brandlll-lee/shopagent-mcp";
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
const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ],
  );
let language = localStorage.getItem("shopagent-preview-language") || "en";
let explicitTheme = localStorage.getItem("shopagent-preview-theme");
let timers = [];
let current = { page: "home", tool: "search_products" };
const t = (en, zh) => (language === "zh" ? zh : en);
const link = (page, label, extra = "") =>
  `<a href="#/${page}" ${extra}>${label}</a>`;
const wordmark = (docs = false) =>
  link(
    "",
    `${mark}<span>ShopAgent${docs ? " <small>docs</small>" : ""}</span>`,
    'class="wordmark" aria-label="ShopAgent home"',
  );
const pages = [
  [
    "docs",
    "Overview",
    "概览",
    "Start with ShopAgent and choose an interface.",
    "了解 ShopAgent 并选择接入方式。",
    "README.md",
  ],
  [
    "quickstart",
    "Run your first search",
    "运行第一次搜索",
    "Start the local service and find a product.",
    "启动本地服务并查询商品。",
    "README.md",
  ],
  [
    "connect",
    "Connect an agent",
    "连接 Agent",
    "Configure an MCP client with private access.",
    "配置 MCP 客户端和私密访问凭证。",
    "docs/clients.md",
  ],
  [
    "cli",
    "Use the CLI",
    "使用 CLI",
    "Search and manage a purchase from your terminal.",
    "在终端搜索商品并管理购买流程。",
    "docs/cli.md",
  ],
  [
    "tools",
    "Tool reference",
    "工具参考",
    "Inputs, outputs, and errors for twelve tools.",
    "查询 12 个工具的输入、输出和错误。",
    "docs/tools.md",
  ],
  [
    "shopping",
    "Complete a test purchase",
    "完成测试购买",
    "Follow a cart through approval and test payment.",
    "完成购物车、确认与测试支付流程。",
    "docs/agent-guide.md",
  ],
  [
    "catalogue",
    "Product data",
    "商品数据",
    "Read product facts, package sizes, and simulated offers.",
    "查看商品事实、包装规格和模拟报价。",
    "data/README.md",
  ],
  [
    "product-extraction",
    "Extract and review products",
    "提取和审核商品",
    "Extract source facts and review them before publication.",
    "提取原始资料，审核后再发布。",
    "docs/product-extraction.md",
  ],
  [
    "tracing",
    "Trace a request",
    "追踪一次请求",
    "Follow request IDs and spans across the service.",
    "通过请求编号和 Span 查看执行过程。",
    "docs/tracing.md",
  ],
  [
    "evaluations",
    "Evaluate an agent",
    "评测 Agent",
    "Read fixed tasks, recorded calls, and scored outcomes.",
    "查看固定任务、调用记录和评分结果。",
    "evals/README.md",
  ],
  [
    "deployment",
    "Deploy the service",
    "部署服务",
    "Deploy the Worker and configure test payment events.",
    "部署 Worker 并配置测试支付通知。",
    "docs/deployment.md",
  ],
  [
    "troubleshooting",
    "Resolve an error",
    "排查错误",
    "Resolve access, version, and uncertain-result errors.",
    "排查访问权限、版本冲突和结果不确定的问题。",
    "docs/tools.md",
  ],
];
const groups = [
  ["Get started", "开始使用", ["docs", "quickstart", "connect", "cli"]],
  ["Shopping", "购物", ["tools", "shopping"]],
  ["Data", "数据", ["catalogue", "product-extraction"]],
  [
    "Operations",
    "运行与验证",
    ["tracing", "evaluations", "deployment", "troubleshooting"],
  ],
];
const tools = [
  "search_products",
  "search_products_batch",
  "get_product",
  "create_cart",
  "get_cart",
  "set_cart_item",
  "quote_cart",
  "create_checkout",
  "get_checkout",
  "set_checkout_details",
  "prepare_payment",
  "get_order",
];
const toolInfo = {
  search_products: [
    "Find purchasable product variants using keywords and exact filters.",
    "根据关键词和筛选条件查找可购买的商品规格。",
    "GET /agent/v1/products",
    "read",
  ],
  search_products_batch: [
    "Search up to ten independent shopping-list items.",
    "一次搜索最多十个独立购物清单条目。",
    "POST /agent/v1/products/batch",
    "read",
  ],
  get_product: [
    "Read a product, its variants, and its source facts.",
    "读取商品、规格及其来源信息。",
    "GET /agent/v1/products/:product",
    "read",
  ],
  create_cart: [
    "Create an independent cart owned by the current session.",
    "创建属于当前会话的独立购物车。",
    "POST /agent/v1/carts",
    "write",
  ],
  get_cart: [
    "Read current items, version, and cart state.",
    "读取当前商品、版本和购物车状态。",
    "GET /agent/v1/carts/:cart_id",
    "read",
  ],
  set_cart_item: [
    "Set the absolute quantity of a variant in an owned cart.",
    "设置当前购物车中某个规格的绝对数量。",
    "PUT /agent/v1/carts/:cart_id/items/:variant_id",
    "write",
  ],
  quote_cart: [
    "Read current prices and the delivered quote for a cart.",
    "读取当前商品价格及购物车的配送报价。",
    "GET /agent/v1/carts/:cart_id/quote",
    "read",
  ],
  create_checkout: [
    "Create an idempotent checkout proposal and lock its cart.",
    "以幂等方式创建结账草稿并锁定购物车。",
    "POST /agent/v1/carts/:cart_id/checkout",
    "write",
  ],
  get_checkout: [
    "Read a checkout proposal and its current validity.",
    "读取结账草稿及其当前有效状态。",
    "GET /agent/v1/checkouts/:checkout_id",
    "read",
  ],
  set_checkout_details: [
    "Replace delivery details before payment preparation.",
    "在准备支付前替换配送资料。",
    "PUT /agent/v1/checkouts/:checkout_id/details",
    "write",
  ],
  prepare_payment: [
    "Create or recover a Stripe Sandbox payment session after buyer approval.",
    "在买家确认后创建或恢复 Stripe Sandbox 支付会话。",
    "POST /agent/v1/checkouts/:checkout_id/payment",
    "write",
  ],
  get_order: [
    "Read the order and its verified payment status.",
    "读取订单及已验证的支付状态。",
    "GET /agent/v1/orders/:order_id",
    "read",
  ],
};
const sourceFor = (page) =>
  pages.find((item) => item[0] === page)?.[5] || "README.md";
const pageTitle = (page) => {
  const entry = pages.find((item) => item[0] === page);
  return entry ? t(entry[1], entry[2]) : "ShopAgent";
};
const pageDescription = (page) => {
  const entry = pages.find((item) => item[0] === page);
  return entry ? t(entry[3], entry[4]) : "";
};
const exampleSearch = {
  q: "shampoo",
  max_price: 1500,
  in_stock: true,
  max_delivery_days: 4,
  limit: 5,
};
const exampleProduct = {
  name: "Garnier Whole Blends",
  variant_id: "v-0603084459384",
  price: 790,
  currency: "SGD",
  money_unit: "cents",
  quantity: {
    size: { value: 370, unit: "ml" },
    pack_quantity: 1,
    total_quantity: 370,
  },
  delivery: { min_working_days: 2, max_working_days: 4 },
};
let codeId = 0;
function codeBlock(title, code, response = false) {
  const id = `code-${++codeId}`;
  return `<div class="code-block${response ? " response" : ""}"><div class="code-title"><span>${title}</span><button data-copy="${id}" aria-label="${t("Copy code", "复制代码")}">${icon("copy")}</button></div><pre id="${id}"><code>${escapeHtml(code)}</code></pre></div>`;
}
function tabbedCode(labels, values) {
  const id = `tabs-${++codeId}`;
  return `<div class="code-block" data-tabset="${id}"><div class="code-tabs"><div role="tablist" aria-label="${t("Example format", "示例格式")}">${labels.map((label, index) => `<button role="tab" id="${id}-tab-${index}" aria-controls="${id}-panel-${index}" aria-selected="${index === 0}" tabindex="${index === 0 ? 0 : -1}" data-tab="${index}">${label}</button>`).join("")}</div><button class="tab-copy" data-copy="${id}-code-0" aria-label="${t("Copy code", "复制代码")}">${icon("copy")}</button></div>${values.map((value, index) => `<div role="tabpanel" id="${id}-panel-${index}" aria-labelledby="${id}-tab-${index}" ${index ? "hidden" : ""}><pre id="${id}-code-${index}"><code>${escapeHtml(value)}</code></pre></div>`).join("")}</div>`;
}

const section = (id, title, content) =>
  `<section class="article-section" id="${id}"><h2>${title}<a class="section-anchor" href="#/docs/${current.page === "docs" ? "" : current.page}?section=${id}" aria-label="${t("Link to section", "链接到此节")}">#</a></h2>${content}</section>`;
const notice = (text) => `<div class="notice"><p>${text}</p></div>`;
function controls() {
  return `<button class="icon-button theme-toggle" aria-label="${t("Switch theme", "切换主题")}">${icon(document.documentElement.dataset.theme === "dark" ? "sun" : "moon")}</button><button class="icon-button lang-toggle" aria-label="${t("Switch to Chinese", "切换到英文")}">${language === "en" ? "中" : "EN"}</button>`;
}
function sidebar() {
  return `<div class="sidebar-head"><div class="filter-wrap">${icon("search")}<input class="nav-filter" placeholder="${t("Filter navigation", "筛选导航")}" aria-label="${t("Filter navigation", "筛选导航")}"></div></div><nav aria-label="${t("Documentation navigation", "文档导航")}">${groups.map(([en, zh, entries]) => `<div class="sidebar-group"><h2>${t(en, zh)}</h2>${entries.map((page) => `<a class="sidebar-link" href="#/docs/${page === "docs" ? "" : page}" ${current.page === page ? 'aria-current="page"' : ""}>${page === "tools" ? icon("chevron") : ""}${pageTitle(page)}</a>${page === "tools" && current.page === "tools" ? `<div class="sidebar-sub">${tools.map((name) => `<a href="#/docs/tools/${name}" class="${current.tool === name ? "selected" : ""}">${name}</a>`).join("")}</div>` : ""}`).join("")}</div>`).join("")}</nav>`;
}
function footer() {
  return `<footer class="site-footer"><a href="#/">ShopAgent</a><div class="footer-links"><a href="${repo}" target="_blank" rel="noreferrer">GitHub ↗</a><a href="https://world.openbeautyfacts.org/" target="_blank" rel="noreferrer">Open Beauty Facts ↗</a><a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">ODbL</a></div></footer>`;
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
    )}</nav><div class="mobile-only control-row">${controls()}<button class="icon-button menu-toggle" aria-label="${t("Open navigation", "打开导航")}">${icon("menu")}</button></div></header><div class="home-rail-footer">${controls()}</div><a class="home-github icon-button" href="${repo}" target="_blank" rel="noreferrer" aria-label="GitHub">${icon("github")}</a><main class="home-main" id="main"><section class="home-hero"><h1>${t("Shopping tools<br>for AI agents.", "让 AI Agent<br>调用购物工具。")}</h1><p>${t("Connect your agent to product search, carts, checkout, and test payments through MCP or CLI.", "通过 MCP 或 CLI，让你的 Agent 搜索商品、管理购物车、创建结账单并完成测试支付。")}</p><div class="hero-actions">${link("docs/connect", `${t("Connect with MCP", "连接 MCP")} ${icon("arrow")}`, 'class="button"')}${link("docs/cli", `${t("Use the CLI", "使用 CLI")} ${icon("chevron")}`, 'class="button secondary"')}</div></section><div class="demo-grid"><article class="demo-card">${demoScreen("mcp")}<div class="demo-caption"><h2>${link("docs/connect", `${t("Connect an agent", "连接 Agent")} ${icon("arrow")}`, 'class="text-link"')}</h2></div></article><article class="demo-card">${demoScreen("cli")}<div class="demo-caption"><h2>${link("docs/cli", `${t("Read the CLI guide", "阅读 CLI 指南")} ${icon("arrow")}`, 'class="text-link"')}</h2></div></article></div><p class="demo-notice">${t("Prices, stock, and delivery are simulated. Payments use Stripe Sandbox.", "价格、库存和配送为模拟数据。支付使用 Stripe Sandbox。")}</p><section class="home-section"><h2>${t("What is ShopAgent?", "什么是 ShopAgent？")}</h2><div><p class="lead">${t("A shopping service for your agent. MCP and CLI share the same product facts, business rules, and order state.", "为你的 Agent 提供购物能力。MCP 与 CLI 共用同一套商品事实、业务规则和订单状态。")}</p><div class="capabilities">${[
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
  return `<div class="demo-screen"><div class="screen-head"><span>${type === "mcp" ? "MCP client" : "Terminal"}</span><div class="dots"><i></i><i></i><i></i></div></div><div class="screen-content">${content}</div></div>`;
}
function articleHead(title, page = current.page) {
  return `<div class="article-head"><h1${page === "tools" ? ' class="tool-title"' : ""}>${title}</h1><div class="article-actions"><a href="${repo}/blob/main/${sourceFor(page)}" target="_blank" rel="noreferrer">${icon("arrow")}${t("View source", "查看源码")}</a><button data-copy-page>${icon("copy")}${t("Copy page", "复制页面")}</button></div></div>`;
}
const card = (page, symbol = "book") =>
  link(
    `docs/${page === "docs" ? "" : page}`,
    `${icon(symbol)}<h3>${pageTitle(page)}${icon("arrow")}</h3><p>${pageDescription(page)}</p>`,
    'class="entry-card"',
  );
function overview() {
  return `${articleHead(t("Build shopping into your agent", "为你的 Agent 接入购物能力"))}<p class="article-lead">${t("Connect an MCP client or use the CLI to search products, create carts, and complete a test purchase. Both interfaces use the same backend.", "连接 MCP 客户端或使用 CLI，即可搜索商品、创建购物车并完成测试购买。两种接口使用同一个后端。")}</p><div class="entry-grid">${card("connect", "plug")}${card("cli", "terminal")}</div>${section("start", t("Start with a product search", "从搜索商品开始"), `<div class="split"><div><p>${t("Run ShopAgent locally and make your first query. You can read the public product feed before requesting hosted access.", "在本地运行 ShopAgent 并发起第一次查询。申请在线访问权限之前，你也可以先阅读公开商品 feed。")}</p><p>${t("Requires Node.js 22.23.4 and pnpm 10.20.0.", "需要 Node.js 22.23.4 和 pnpm 10.20.0。")}</p>${link("docs/quickstart", t("Run your first search →", "运行第一次搜索 →"))}</div><div>${codeBlock("Terminal", "pnpm install --frozen-lockfile\npnpm db:setup\npnpm dev")}</div></div>`)}${section(
    "capabilities",
    t("What your agent can do", "Agent 可以做什么"),
    `<div class="table-wrap"><table class="data-table"><thead><tr><th>${t("Capability", "能力")}</th><th>${t("Operations", "操作")}</th><th>${t("Result", "结果")}</th></tr></thead><tbody>${[
      [
        "Search products",
        "搜索商品",
        "search_products",
        "Current catalogue facts",
        "当前商品资料",
      ],
      [
        "Manage a cart",
        "管理购物车",
        "create_cart",
        "A session-owned cart",
        "属于会话的购物车",
      ],
      [
        "Prepare checkout",
        "准备结账",
        "create_checkout",
        "A proposal for buyer review",
        "供买家确认的草稿",
      ],
      [
        "Test payment",
        "测试支付",
        "prepare_payment",
        "A pending Sandbox payment",
        "待支付的 Sandbox 会话",
      ],
    ]
      .map(
        ([a, b, name, c, d]) =>
          `<tr><td>${t(a, b)}</td><td>${link(`docs/tools/${name}`, `<code>${name}</code>`)}</td><td>${t(c, d)}</td></tr>`,
      )
      .join("")}</tbody></table></div>`,
  )}${section("explore", t("Explore the service", "了解服务"), `<div class="topic-list">${["catalogue", "product-extraction", "tracing", "evaluations", "deployment", "troubleshooting"].map((page) => link(`docs/${page}`, `${pageTitle(page)}${icon("arrow")}`)).join("")}</div>`)}`;
}
function connect() {
  const codex = `codex exec --ignore-user-config --ephemeral \\\n  --sandbox read-only \\\n  -c 'mcp_servers={shopagent={url="http://127.0.0.1:8787/mcp"}}' \\\n  'Use shopagent to search for shampoo.'`;
  const opencode = JSON.stringify(
    {
      mcp: {
        shopagent: {
          type: "remote",
          url: "http://127.0.0.1:8787/mcp",
          enabled: true,
        },
      },
    },
    null,
    2,
  );
  return `${articleHead(pageTitle("connect"))}<p class="article-lead">${t("Connect your MCP client to ShopAgent.", "将 MCP 客户端连接到 ShopAgent。")}</p>${section("endpoint", t("Choose an endpoint", "选择服务地址"), `<div class="table-wrap"><table class="data-table"><thead><tr><th>${t("Environment", "环境")}</th><th>URL</th><th>${t("Access", "访问方式")}</th></tr></thead><tbody><tr><td>${t("Local", "本地")}</td><td><code>http://127.0.0.1:8787/mcp</code></td><td>${t("Start the local Worker.", "启动本地 Worker。")}</td></tr><tr><td>${t("Hosted demo", "在线演示")}</td><td><code>https://shopagent-mcp-demo.xlee33333.workers.dev/mcp</code></td><td>${t("Invitation · 24 hours", "邀请凭证 · 24 小时")}</td></tr></tbody></table></div><p>${t("Ask the maintainer for an invitation. Store it in the client environment, not in the conversation.", "向维护者申请邀请凭证，并保存到客户端环境中，不要放入对话。")}</p>`)}${section("configure", t("Configure your client", "配置客户端"), `<div class="split"><div><p>${t("Keep the local service running in a separate terminal. Use a per-process configuration when testing Codex so your normal MCP settings stay unchanged.", "让本地服务在独立终端持续运行。测试 Codex 时使用进程级配置，保留你日常使用的 MCP 设置。")}</p><p>${t("Local purchase tools also require a session credential.", "本地购买工具也需要会话凭证。")}</p>${link("docs/cli", t("Prefer a terminal command? Use the CLI. →", "更习惯终端命令？使用 CLI。→"))}</div><div>${tabbedCode(["Codex", "OpenCode"], [codex, opencode])}</div></div>`)}${section("verify", t("Verify the connection", "确认连接"), `<p>${t("List the twelve tools, then run a product search.", "列出 12 个工具，再发起商品搜索。")}</p>${codeBlock("MCP Inspector", "pnpm inspect --cli http://127.0.0.1:8787/mcp \\\n  --method tools/list --quiet")}${codeBlock(t("Example user request", "用户请求示例"), t("Find an in-stock shampoo under SGD 15 that arrives within four working days. Show the package size and source.", "查找一款有库存、价格不超过 15 新币、四个工作日内可送达的洗发水。请列出包装规格和资料来源。"), true)}`)}`;
}
function fieldsFor(name) {
  if (name === "search_products")
    return [
      [
        "q",
        "string",
        "Optional",
        "Search keywords. An empty query lists the catalogue.",
        '""',
      ],
      [
        "max_price",
        "integer",
        "Optional",
        "Maximum price per sales package in SGD cents. SGD 15 is 1500.",
        "",
      ],
      [
        "in_stock",
        "boolean",
        "Optional",
        "Return only variants with available stock.",
        "false",
      ],
      [
        "max_delivery_days",
        "integer",
        "Optional",
        "Check the maximum delivery time in working days. Range: 1–30.",
        "",
      ],
      [
        "sort",
        "enum",
        "Optional",
        "relevance, price, price_desc, or unit_price.",
        '"relevance"',
      ],
      [
        "unit_basis",
        "enum",
        "Conditional",
        "Required for unit_price. Use ml, g, or piece.",
        "",
      ],
      ["page", "integer", "Optional", "Page number. Range: 1–1000.", "1"],
      ["limit", "integer", "Optional", "Results per page. Range: 1–20.", "5"],
    ];
  if (name === "search_products_batch")
    return [
      [
        "queries",
        "array",
        "Required",
        "One to ten product queries. Each uses the search filters without page.",
        "",
      ],
    ];
  if (name === "get_product")
    return [
      [
        "product",
        "string",
        "Required",
        "A product ID, slug, variant slug, or SKU from a search result.",
        "",
      ],
    ];
  if (name === "create_cart")
    return [
      [
        "items",
        "array",
        "Optional",
        "Variant IDs and sales-package quantities. The server returns a new cart ID.",
        "[]",
      ],
    ];
  if (name === "get_order")
    return [
      [
        "order_id",
        "UUID",
        "Required",
        "The order ID returned by payment preparation.",
        "",
      ],
    ];
  if (["get_cart", "quote_cart"].includes(name))
    return [
      [
        "cart_id",
        "UUID",
        "Required",
        "An owned cart ID returned by create_cart.",
        "",
      ],
    ];
  if (name === "get_checkout")
    return [
      [
        "checkout_id",
        "UUID",
        "Required",
        "An owned checkout ID returned by create_checkout.",
        "",
      ],
    ];
  if (name === "set_cart_item")
    return [
      ["cart_id", "UUID", "Required", "The cart to update.", ""],
      ["version", "integer", "Required", "The current cart version.", ""],
      [
        "variant_id",
        "string",
        "Required",
        "A variant ID from a product result.",
        "",
      ],
      [
        "quantity",
        "integer",
        "Required",
        "Absolute package count, 0–99. Zero removes the line.",
        "",
      ],
    ];
  if (name === "create_checkout")
    return [
      ["cart_id", "UUID", "Required", "The cart to check out.", ""],
      ["version", "integer", "Required", "The current cart version.", ""],
      [
        "expected_total",
        "integer",
        "Required",
        "The total from quote_cart in SGD cents.",
        "",
      ],
      [
        "idempotency_key",
        "string",
        "Required",
        "Keep the same key and payload for an uncertain retry.",
        "",
      ],
      [
        "details",
        "object",
        "Optional",
        "Contact and supported Singapore delivery details.",
        "",
      ],
    ];
  return [
    ["checkout_id", "UUID", "Required", "An owned checkout ID.", ""],
    [
      "details_version",
      "integer",
      "Required",
      "The current delivery-details version.",
      "",
    ],
    ...(name === "prepare_payment"
      ? [
          [
            "expected_total",
            "integer",
            "Required",
            "The approved payable total in SGD cents.",
            "",
          ],
          [
            "idempotency_key",
            "string",
            "Required",
            "Keep the same key and payload for an uncertain retry.",
            "",
          ],
        ]
      : [
          [
            "details",
            "object",
            "Required",
            "Complete contact and delivery details.",
            "",
          ],
        ]),
  ];
}
function toolPage() {
  const name = current.tool;
  const info = toolInfo[name];
  const fields = fieldsFor(name);
  const input =
    name === "search_products"
      ? exampleSearch
      : Object.fromEntries(
          fields
            .filter((field) => field[2] === "Required")
            .map(([field, type]) => [
              field,
              type === "integer"
                ? 1
                : type === "array"
                  ? []
                  : type === "object"
                    ? {}
                    : `RETURNED_${field.toUpperCase()}`,
            ]),
        );
  const request = JSON.stringify({ name, arguments: input }, null, 2);
  const response =
    name === "search_products"
      ? JSON.stringify(
          { ok: true, products: [exampleProduct], page: 1, next_page: null },
          null,
          2,
        )
      : "";
  const cli =
    name === "search_products"
      ? "pnpm cli search shampoo \\\n  --max-price 1500 \\\n  --in-stock true \\\n  --max-delivery-days 4"
      : `pnpm cli call ${name} --file .local/input.json`;
  const rest =
    name === "search_products"
      ? "GET /agent/v1/products?q=shampoo\n    &max_price=1500\n    &in_stock=true\n    &max_delivery_days=4\n\nAuthorization: Bearer <private-environment-value>"
      : info[2];
  return `<div class="tool-layout"><div>${articleHead(`${name}<span class="tool-kind">${info[3]}</span>`, "tools")}<p class="article-lead">${t(info[0], info[1])}</p><h2 style="font-size:21px">${t("Selected arguments", "主要参数")}</h2><div class="field-list">${fields.map(([field, type, required, description, value]) => `<section class="field-row"><div class="field-header"><code>${field}</code><span class="field-type">${type}</span><span class="field-required">${required}</span></div><p>${description}</p>${value ? `<div class="field-default">${t("Default", "默认值")}: ${escapeHtml(value)}</div>` : ""}</section>`).join("")}</div>${name === "search_products" ? `<section class="article-section"><h2>${t("Behavior", "执行效果")}</h2><p>${t("D1 filters, sorts, and pages results. Prices are integer SGD cents per sales package. Missing facts remain unknown.", "D1 完成筛选、排序和分页。价格为每个销售包装的整数新币分值。缺失的信息保持未知。")}</p></section>` : ""}</div><aside class="tool-examples" aria-label="${t("Request examples", "请求示例")}"><h2>${t("Request template", "请求模板")}</h2>${tabbedCode(["MCP", "REST", "CLI"], [request, rest, cli])}${response ? codeBlock(t("Response excerpt", "响应节选"), response, true) : ""}</aside></div>`;
}
function quickstart() {
  return `${articleHead(pageTitle("quickstart"))}<p class="article-lead">${pageDescription("quickstart")}</p>${section("requirements", t("Requirements", "前置条件"), `<p>Node.js <code>22.23.4</code> · pnpm <code>10.20.0</code></p><p>${t("Local catalogue setup needs no Cloudflare account, model key, or payment credential.", "本地商品查询不需要 Cloudflare 账户、模型密钥或支付凭证。")}</p>`)}${section("run", t("Start the service", "启动服务"), codeBlock("Terminal", "git clone https://github.com/brandlll-lee/shopagent-mcp.git\ncd shopagent-mcp\npnpm install --frozen-lockfile\npnpm db:setup\npnpm dev"))}${section("search", t("Run a query", "发起查询"), `<p>${t("Keep the service running. Open a second terminal in the repository.", "保持服务运行，在仓库目录打开第二个终端。")}</p>${tabbedCode(["Bash", "PowerShell"], ["export SHOPAGENT_API_URL=http://127.0.0.1:8787\npnpm cli search shampoo --max-price 1500", '$env:SHOPAGENT_API_URL="http://127.0.0.1:8787"\npnpm cli search shampoo --max-price 1500'])}${codeBlock(t("Example product", "商品示例"), JSON.stringify(exampleProduct, null, 2), true)}`)}`;
}
function basicArticle() {
  let body = "";
  if (current.page === "cli")
    body =
      section(
        "run",
        t("Run from the repository", "从仓库运行"),
        `<p>${t("The CLI calls the same business services as MCP through REST. The package is currently distributed from this repository.", "CLI 通过 REST 调用与 MCP 相同的业务服务。目前从此仓库分发 CLI 包。")}</p>${codeBlock("Terminal", "pnpm cli --help\npnpm cli tools\npnpm cli search shampoo --max-price 1500")}`,
      ) +
      section(
        "input",
        t("Use structured input", "使用结构化输入"),
        `<p>${t("JSON commands accept one input source: a file, standard input, or inline JSON. Use a file when shell quoting would change the input.", "JSON 命令接受文件、标准输入或内联 JSON 中的一种。Shell 转义可能改变内容时，使用文件。")}</p>${codeBlock("Terminal", "pnpm cli call search_products --file .local/input.json")}`,
      ) +
      section(
        "errors",
        t("Handle the result", "处理结果"),
        `<p>${t("Success writes JSON to stdout. Failure writes structured JSON to stderr and returns exit code 1. An uncertain network result is not proof that the server did not commit a write.", "成功时向 stdout 输出 JSON。失败时向 stderr 输出结构化 JSON，并返回退出码 1。网络结果不确定，不代表服务端没有完成写入。")}</p>`,
      );
  if (current.page === "catalogue")
    body =
      section(
        "facts",
        t("Product facts and offers", "商品事实与报价"),
        `<p>${t("The catalogue contains 100 real Open Beauty Facts products. Names, ingredients, quantities, and source references come from public records. Prices, stock, and delivery are simulated.", "商品目录包含 100 条真实 Open Beauty Facts 商品。名称、成分、规格和来源取自公开记录。价格、库存和配送为模拟数据。")}</p>${codeBlock(t("Package example", "包装示例"), JSON.stringify(exampleProduct.quantity, null, 2), true)}`,
      ) +
      section(
        "package",
        t(
          "Separate package size from purchase count",
          "区分包装规格与购买数量",
        ),
        `<p>${t("A pack of two 50-piece sheets has size 50 pieces, pack_quantity 2, and total_quantity 100. Buying three of those packs means a cart quantity of 3, not 300.", "两包、每包 50 片的商品，其 size 为 50 片、pack_quantity 为 2、total_quantity 为 100。购买三份这种包装时，购物车 quantity 为 3，不是 300。")}</p>`,
      );
  if (current.page === "product-extraction")
    body =
      section(
        "pipeline",
        t("Extract, check, and review", "提取、校验与审核"),
        `<p>${t("DeepSeek Flash reads the original public record and returns structured product facts with source evidence. Zod checks the shape and field rules. A failed content check permits up to two corrections.", "DeepSeek Flash 读取公开原文，返回结构化商品事实及来源证据。Zod 检查结构和字段规则。内容校验失败后，最多允许两次纠正。")}</p>${codeBlock("Terminal", "pnpm catalog:extract development\npnpm catalog:review reference\npnpm catalog:review freeze\npnpm catalog:extract holdout\npnpm eval:extraction")}`,
      ) +
      section(
        "review",
        t("Review before publication", "审核后发布"),
        `<p>${t("Reference labels and publication decisions are separate records. The current release uses user-authorized AI-assisted review, not an independent human audit.", "参考答案和发布决定是两份独立记录。当前版本采用用户授权的 AI 辅助审核，不是独立真人审计。")}</p>${codeBlock("Terminal", "pnpm catalog:review publication\npnpm catalog:publish")}`,
      );
  if (current.page === "evaluations")
    body =
      section(
        "results",
        t("Read the extraction results", "查看提取结果"),
        `<p>${t("The fixed source set contains 60 development records and 40 holdout records. The holdout ran after the extraction rules were fixed.", "固定数据包含 60 条开发集记录和 40 条保留集记录。提取规则固定后再运行保留集。")}</p><div class="table-wrap"><table class="data-table"><thead><tr><th>${t("Measure", "指标")}</th><th>${t("Result", "结果")}</th></tr></thead><tbody><tr><td>${t("Package match", "包装字段匹配")}</td><td>98 / 100</td></tr><tr><td>${t("Exact six-field match", "六类字段完整匹配")}</td><td>66 / 100</td></tr><tr><td>${t("Final shopping regressions", "最终购物回归")}</td><td>4 / 4</td></tr></tbody></table></div>${notice(t("Extraction scores use frozen AI-assisted references. Strict wording affects exact matching. Four shopping trials are a separate result and do not establish production reliability.", "提取分数使用冻结的 AI 辅助参考答案。严格文字匹配会影响完整匹配分数。四次购物测试是独立结果，不代表生产可靠性。"))}`,
      ) +
      section(
        "evidence",
        t("Inspect the evidence", "查看证据"),
        `<p>DeepSeek Flash · 2026-11-28 · 102 API requests</p><a href="${repo}/blob/main/specs/10-product-extraction/status.md" target="_blank" rel="noreferrer">${t("Open the full result and limitations →", "查看完整结果和限制 →")}</a>`,
      );
  if (current.page === "tracing")
    body =
      section(
        "flow",
        t("Follow one request", "跟踪一次请求"),
        `<p>${t("A trace groups a task. A span records one observed step. The evaluation proxy passes trace context into the Worker so HTTP requests, business operations, and D1 work can be linked.", "Trace 关联一次任务，Span 记录一个可观察步骤。评测代理把追踪上下文传给 Worker，使 HTTP 请求、业务操作和 D1 执行可以关联。")}</p>${codeBlock("Request path", "Agent runtime\n  MCP request\n    Worker request\n      Session lookup\n      Business operation\n        D1 query or atomic batch", true)}`,
      ) +
      section(
        "privacy",
        t("Keep private data out of traces", "追踪记录排除私密数据"),
        `<p>${t("The recorded attributes exclude credentials, private payment links, delivery details, and full request bodies. Trace context does not grant permission.", "记录属性排除凭证、私密支付链接、配送资料和完整请求正文。追踪上下文不授予访问权限。")}</p>`,
      );
  if (current.page === "shopping")
    body = section(
      "steps",
      t("Follow the purchase state", "理解购买状态"),
      `<div class="table-wrap"><table class="data-table"><thead><tr><th>${t("Step", "步骤")}</th><th>${t("Operation", "操作")}</th><th>${t("Meaning", "含义")}</th></tr></thead><tbody>${[
        [
          "1",
          "create_cart",
          t("Create an independent cart.", "创建独立购物车。"),
        ],
        ["2", "quote_cart", t("Read the current total.", "读取当前报价。")],
        [
          "3",
          "create_checkout",
          t("Create a proposal and lock the cart.", "创建草稿并锁定购物车。"),
        ],
        [
          "4",
          t("Buyer review", "买家确认"),
          t(
            "Approve the exact quote in the private review page.",
            "在私密确认页批准准确报价。",
          ),
        ],
        [
          "5",
          "prepare_payment",
          t("Receive a pending test payment link.", "获取待付款测试链接。"),
        ],
        [
          "6",
          "get_order",
          t(
            "Read PAID only after a verified webhook.",
            "验证支付回调后才能读取 PAID。",
          ),
        ],
      ]
        .map(([a, b, c]) => `<tr><td>${a}</td><td>${b}</td><td>${c}</td></tr>`)
        .join(
          "",
        )}</tbody></table></div>${notice(t("The Agent cannot replace buyer approval with a boolean input. A return URL is not payment proof.", "Agent 不能通过布尔参数代替买家确认。返回网址不是付款凭证。"))}`,
    );
  if (current.page === "deployment")
    body =
      section(
        "cloud",
        t("Deploy to Cloudflare", "部署到 Cloudflare"),
        `<p>${t("The hosted service uses a Worker and a separate D1 database. Keep the local and hosted data separate. Store Cloudflare and Stripe credentials in the appropriate secret store.", "在线服务使用 Worker 和独立 D1 数据库。本地与在线数据分开。Cloudflare 与 Stripe 凭证存放在对应的密钥管理位置。")}</p>${codeBlock("Terminal", "pnpm check\npnpm build")}`,
      ) +
      section(
        "release",
        t("Verify the release", "验证发布"),
        `<p>${t("The main-branch pipeline checks code, applies the reviewed migration and catalogue release, deploys the Worker, and verifies the hosted service. Sandbox webhooks use the hosted endpoint's signing secret.", "主分支流水线检查代码、执行迁移与审核后的商品发布、部署 Worker，并验证在线服务。Sandbox 回调使用在线端点对应的签名密钥。")}</p>`,
      );
  if (current.page === "troubleshooting")
    body = section(
      "errors",
      t("Read the error before retrying", "重试前先阅读错误"),
      `<div class="table-wrap"><table class="data-table"><thead><tr><th>${t("Condition", "情况")}</th><th>${t("Action", "处理方式")}</th></tr></thead><tbody><tr><td>401</td><td>${t("Check the invitation and expiry.", "检查邀请凭证及其有效期。")}</td></tr><tr><td>cart_changed</td><td>${t("Read the current cart before another write.", "再次写入前读取当前购物车。")}</td></tr><tr><td>transport_uncertain</td><td>${t("Query state or retry the exact idempotent action.", "查询状态，或重试完全相同的幂等动作。")}</td></tr><tr><td>PENDING_PAYMENT</td><td>${t("Check the signed event. Do not infer payment from a link.", "检查签名通知，不根据链接推断付款成功。")}</td></tr></tbody></table></div>`,
    );
  return `${articleHead(pageTitle(current.page))}${body}`;
}
function docs() {
  const activePage = current.page;
  const body =
    activePage === "docs"
      ? overview()
      : activePage === "connect"
        ? connect()
        : activePage === "tools"
          ? toolPage()
          : activePage === "quickstart"
            ? quickstart()
            : basicArticle();
  return `<header class="docs-header"><button class="icon-button mobile-only menu-toggle" aria-label="${t("Open navigation", "打开导航")}">${icon("menu")}</button>${wordmark(true)}<nav class="docs-top-nav" aria-label="${t("Main navigation", "主导航")}">${link("docs/", t("Guides", "指南"), `class="${activePage !== "tools" && activePage !== "cli" ? "active" : ""}"`)}${link("docs/tools", t("Tools", "工具"), `class="${activePage === "tools" ? "active" : ""}"`)}${link("docs/cli", "CLI", `class="${activePage === "cli" ? "active" : ""}"`)}</nav><div class="control-row"><button class="docs-search" aria-label="${t("Search documentation", "搜索文档")}">${icon("search")}<span>${t("Search docs", "搜索文档")}</span><kbd class="key">/</kbd></button>${controls()}<a class="icon-button desktop-github" href="${repo}" target="_blank" rel="noreferrer" aria-label="GitHub">${icon("github")}</a></div></header><aside class="docs-sidebar">${sidebar()}</aside><main id="main" class="docs-main">${body}${footer()}</main>`;
}
function render() {
  timers.forEach(clearTimeout);
  timers = [];
  codeId = 0;
  const route = location.hash
    .replace(/^#\/?/, "")
    .split("?")[0]
    .split("/")
    .filter(Boolean);
  current =
    route[0] === "docs"
      ? {
          page: route[1] || "docs",
          tool: tools.includes(route[2]) ? route[2] : "search_products",
        }
      : { page: "home", tool: "search_products" };
  if (
    current.page !== "home" &&
    !pages.some((page) => page[0] === current.page)
  )
    current.page = "docs";
  document.documentElement.dataset.theme =
    explicitTheme || (current.page === "home" ? "dark" : "light");
  document.documentElement.lang = language === "en" ? "en" : "zh-CN";
  document.title = `${current.page === "home" ? t("Shopping tools for AI agents", "AI Agent 购物工具") : pageTitle(current.page)} | ShopAgent`;
  document.getElementById("app").innerHTML =
    current.page === "home" ? home() : docs();
  document.getElementById("search-icon").innerHTML = icon("search");
  document.getElementById("mobile-dialog").innerHTML =
    `<div class="mobile-dialog-head">${wordmark(true)}<button class="icon-button close-menu" aria-label="${t("Close navigation", "关闭导航")}">${icon("close")}</button></div>${sidebar()}`;
  bind();
  const target = new URLSearchParams(location.hash.split("?")[1] || "").get(
    "section",
  );
  if (target) document.getElementById(target)?.scrollIntoView();
  else window.scrollTo(0, 0);
}
let toastTimer;
function toast(text) {
  const element = document.getElementById("toast");
  element.textContent = text;
  element.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove("visible"), 1800);
}
async function copyText(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    const previous = button.innerHTML;
    button.innerHTML = `${icon("check")}<span>${t("Copied", "已复制")}</span>`;
    timers.push(
      setTimeout(() => {
        if (button.isConnected) button.innerHTML = previous;
      }, 1500),
    );
  } catch {
    toast(
      t(
        "Select the code and copy it with your keyboard.",
        "请选择代码，再用键盘复制。",
      ),
    );
  }
}
function updateSearch() {
  const query = document
    .getElementById("search-input")
    .value.trim()
    .toLowerCase();
  const found = pages.filter((entry) =>
    [...entry.slice(1, 5), entry[0]].join(" ").toLowerCase().includes(query),
  );
  document.getElementById("search-results").innerHTML = found.length
    ? found
        .map(([page]) =>
          link(
            `docs/${page === "docs" ? "" : page}`,
            `<strong>${escapeHtml(pageTitle(page))}</strong><p>${escapeHtml(pageDescription(page))}</p>`,
            'class="search-result"',
          ),
        )
        .join("")
    : `<div class="search-empty">${t("No matching pages. Try “cart”, “CLI”, or “products”.", "没有匹配页面。试试“购物”、“CLI”或“商品”。")}</div>`;
  document.querySelectorAll(".search-result").forEach((item) => {
    item.addEventListener("click", () =>
      document.getElementById("search-dialog").close(),
    );
  });
}
function openSearch() {
  const dialog = document.getElementById("search-dialog");
  document.getElementById("search-input").value = "";
  updateSearch();
  dialog.showModal();
  document.getElementById("search-input").focus();
}
function bind() {
  for (const button of document.querySelectorAll(".theme-toggle")) {
    button.addEventListener("click", () => {
      explicitTheme =
        document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      localStorage.setItem("shopagent-preview-theme", explicitTheme);
      const y = scrollY;
      render();
      scrollTo(0, y);
    });
  }
  for (const button of document.querySelectorAll(".lang-toggle")) {
    button.addEventListener("click", () => {
      language = language === "en" ? "zh" : "en";
      localStorage.setItem("shopagent-preview-language", language);
      const y = scrollY;
      render();
      scrollTo(0, y);
    });
  }
  for (const button of document.querySelectorAll(".docs-search")) {
    button.addEventListener("click", openSearch);
  }
  for (const button of document.querySelectorAll("[data-copy]")) {
    button.addEventListener("click", () =>
      copyText(
        document.getElementById(button.dataset.copy).textContent,
        button,
      ),
    );
  }
  for (const button of document.querySelectorAll("[data-copy-page]")) {
    button.addEventListener("click", () => {
      const text = [
        ...document.querySelectorAll(
          "#main h1, #main h2, #main h3, #main p, #main pre, #main li, #main th, #main td",
        ),
      ]
        .filter((node) => node.getClientRects().length)
        .map((node) => node.textContent.trim())
        .join("\n\n");
      copyText(text, button);
    });
  }
  for (const button of document.querySelectorAll(".menu-toggle")) {
    button.addEventListener("click", () =>
      document.getElementById("mobile-dialog").showModal(),
    );
  }
  document
    .querySelector(".close-menu")
    ?.addEventListener("click", () =>
      document.getElementById("mobile-dialog").close(),
    );
  for (const item of document.querySelectorAll("#mobile-dialog a")) {
    item.addEventListener("click", () =>
      document.getElementById("mobile-dialog").close(),
    );
  }
  for (const input of document.querySelectorAll(".nav-filter")) {
    input.addEventListener("input", () => {
      const scope = input.closest("aside,dialog");
      scope.querySelectorAll(".sidebar-group a").forEach((item) => {
        item.hidden = !item.textContent
          .toLowerCase()
          .includes(input.value.toLowerCase());
      });
      scope.querySelectorAll(".sidebar-group").forEach((group) => {
        group.hidden = [...group.querySelectorAll("a")].every(
          (item) => item.hidden,
        );
      });
    });
  }
  document.querySelectorAll("[data-tabset]").forEach((group) => {
    const tabs = [...group.querySelectorAll('[role="tab"]')];
    tabs.forEach((tab, index) => {
      tab.addEventListener("click", () => {
        group.querySelector(".tab-copy").dataset.copy =
          `${group.dataset.tabset}-code-${index}`;
        tabs.forEach((item, i) => {
          item.setAttribute("aria-selected", String(index === i));
          item.tabIndex = index === i ? 0 : -1;
        });
        group.querySelectorAll('[role="tabpanel"]').forEach((panel, i) => {
          panel.hidden = i !== index;
        });
      });
      tab.addEventListener("keydown", (event) => {
        if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
          event.preventDefault();
          const next =
            event.key === "Home"
              ? 0
              : event.key === "End"
                ? tabs.length - 1
                : (index +
                    (event.key === "ArrowRight" ? 1 : -1) +
                    tabs.length) %
                  tabs.length;
          tabs[next].focus();
          tabs[next].click();
        }
      });
    });
  });
}
document.getElementById("search-input").addEventListener("input", updateSearch);
document
  .getElementById("search-dialog")
  .addEventListener("keydown", (event) => {
    if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    const results = [...document.querySelectorAll(".search-result")];
    if (!results.length) return;
    const index = results.indexOf(document.activeElement);
    results[
      (index + (event.key === "ArrowDown" ? 1 : -1) + results.length) %
        results.length
    ].focus();
  });
document.getElementById("search-input").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    document.querySelector(".search-result")?.click();
  }
});
document.addEventListener("keydown", (event) => {
  if (
    (event.key === "/" ||
      ((event.metaKey || event.ctrlKey) && event.key === "k")) &&
    !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)
  ) {
    event.preventDefault();
    if (!document.getElementById("search-dialog").open) openSearch();
  }
});
window.addEventListener("hashchange", render);
render();
