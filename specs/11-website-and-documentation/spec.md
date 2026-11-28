# Spec 11: Website and documentation

## Outcome

Publish a ShopAgent website that explains the product and helps a developer complete a first connection. Provide readable documentation for MCP, CLI, REST, product extraction, and evaluation. Keep the current shopping service and its access rules intact.

Status: Implementation authorized. The user approved the reviewed interface and production deployment on 2026-11-28.

Read the [visual contract](./design.md), [content contract](./content.md), and [delivery status](./status.md) with this specification.

## Reader journeys

1. A visitor opens the home page, understands what ShopAgent does, and chooses MCP or CLI.
2. A developer opens the connection guide, obtains a private invitation from the operator, and runs a product search.
3. A developer finds a tool, reads its parameters, and understands its effects and errors.
4. A reviewer follows a recorded evaluation, checks its evidence, and sees its limits.
5. A maintainer follows the product extraction and deployment guides from the same site.

The first search does not create a cart or start payment. The website does not provision credentials.

## Requirements

### REQ-01: Deliver the home page

Serve the English home page at `/` and the Simplified Chinese home page at `/zh-cn/`. Use the desktop side navigation, large monospace headline, rectangular demonstration panels, and text-led sections defined in the visual contract.

Show two connection choices: MCP and CLI. Use the actual public endpoint and the actual repository commands. The CLI package is currently private. Do not present a public npm install command until the package exists there.

Use an original ShopAgent wordmark and mark. Demonstration panels show ShopAgent output. They do not run a purchase. Product names, sample results, and commands must come from validated project data.

Link to the repository, connection guide, CLI guide, product data, and evaluation evidence. Every visible action has a working destination or action. A credential request links to the operator-access section of the connection guide. It does not open a new registration flow.

### REQ-02: Deliver the documentation

Serve English documentation under `/docs/` and Simplified Chinese documentation under `/zh-cn/docs/`. Use the page inventory in the content contract. Keep English symbols, operation names, fields, error codes, and commands identical in both languages.

Provide a documentation landing page, grouped navigation, article pages, and a tool reference. Provide direct links to all twelve current tools. Each tool section has a stable fragment URL.

Use one content source for each locale and topic. Render English articles from the repository's Markdown guides. Add or split a guide only when its topic or writing mode requires it. Keep translations under `docs/zh-cn/`. Do not keep a separate HTML copy of the same prose.

A finite page manifest defines each slug, locale, title, navigation group, writing mode, and Markdown source. Resolve relative Markdown links through that manifest. Keep valid links to repository files as GitHub links when the file is not a site page. Fail the site build on unresolved internal page links or duplicate slugs.

The language control opens the equivalent page and preserves a fragment when that fragment exists. Each required page has both translations before release.

### REQ-03: Implement the documented interactions

Provide navigation filtering, article search, theme selection, language selection, heading links, and code copy. The reference page has MCP, REST, and CLI example tabs where all three interfaces support the operation.

Generate a local search index from published titles, headings, and article text. Search runs in the browser. Use literal, case-insensitive matches and a short excerpt. Cover Chinese text with substring matches. No external search account is required.

The search dialog supports focus entry, keyboard selection, Enter, Escape, an empty query, and no results. Selecting a result opens its article or heading. Search input remains on the device.

Code copy preserves the full command or JSON, including newlines. Show success only after clipboard success. Give a selectable fallback when clipboard access fails. Do not copy a visual shell prompt or line number.

Keep the theme and language controls functional. Remember an explicit theme choice on the device. Page content and links remain usable when JavaScript is unavailable. Search, copy, and menu controls may require JavaScript.

### REQ-04: Preserve business and credential boundaries

Documentation and home pages are public. They contain no invitation, payment capability, secret key, buyer address, or private trace.

Keep `/mcp`, `/agent/v1/*`, `/health`, `/llms.txt`, `/products.json`, `/webhooks/stripe`, `/checkout/review/*`, and `/payment/*` under their current handlers. Keep current authorization, origin checks, rate limits, status codes, and payment verification.

Use environment-variable names in examples. Never embed a usable credential in a copy button, URL, generated page, search index, or browser storage. Do not add an API console or token-entry form.

The site explains the existing independent buyer approval flow. It does not host a new approval flow. A pending payment remains pending until the signed Stripe event confirms it.

### REQ-05: Build static pages with the existing deployment

Use Astro in static output mode for Markdown and HTML. Add it as a build dependency of the existing pnpm project. Keep the current Worker entry point. Use a small custom layout and CSS. Do not add a React runtime, documentation theme, CMS, database, or separate API service.

Place the site source in `site/`. Build HTML and assets into ignored `site/dist/`. Add `site:dev`, `site:build`, and `site:check` commands. Keep generated `.astro` data and site output out of Git.

Serve the build through Cloudflare Workers Static Assets on the current origin. Use an `ASSETS` binding with `run_worker_first: true`. Run the existing host and origin check before asset dispatch. Match public site paths separately from business paths. Static page delivery does not query D1.

Use directory-style page URLs. Return a site 404 page with HTTP 404 for missing site routes. Preserve business errors for missing API routes. Never return home-page HTML for an API error or an unknown asset.

Do not add a custom domain requirement. Preserve the current `workers.dev` address. Build the site before Worker packaging in local checks and CI. Deploy the Worker and its assets as one release.

Static assets use a dedicated path such as `/site-assets/`. Validate the generated file manifest against reserved business paths. Source Markdown never creates a route inside a business namespace.

Update public discovery links to the published guide pages. Keep `/llms.txt` readable as plain text and `/products.json` unchanged. Update existing discovery tests and evaluation readers for the new public guide URLs.

### REQ-06: Publish evidence with accurate limits

Show the existing source count, operation count, evaluation method, model, date, denominator, and evidence link beside a reported result. Do not merge separate evaluation runs into one success rate.

Label recorded demonstrations as recorded. Label prices, stock, delivery, and payments with their actual demo conditions. Distinguish AI-assisted review from independent human review.

Do not copy `.local/` into the site. Publish only an explicit list of already public evidence files. Link to GitHub when a rendered explanation is unnecessary. Keep private raw traces local.

### REQ-07: Verify the site before release

Add focused TDD coverage for route dispatch, reserved paths, content links, locale mapping, search results, code copy, and static 404 responses. Keep existing protocol and business tests.

Run browser checks against the built site. Check navigation, tabs, search, theme, language, keyboard focus, article anchors, and code overflow. Save screenshots at the viewports in the visual contract. Inspect screenshots and console errors.

For documentation EDD, run the two tasks below through MCP and CLI once each. Start each of the four executions with the published guide URL and the user's task. Load private credentials through the existing isolated process configuration. Do not supply a hidden tool sequence or reference answer.

1. Find an in-stock shampoo within SGD 15 and four working days. Report the source, package size, price, and demo conditions.
2. Find the current product-extraction result and identify the dataset size, model, review method, package score, and strict record score. Then read a product detail through the chosen interface and identify its source and package fields.

Use the existing OpenCode evaluation runner and configured provider. Expose the existing public-document reader from `scripts/discovery-reader.mjs` in each isolated run. Permit reads of the published site and its public evidence links. Record document URLs, response status, content hashes, and correlated business calls. The reader sends no invitation credential. Do not depend on a model's memory of a page.

Record the actual model identifier. Keep the main client configuration unchanged. Score reported facts against the published evidence and observed tool results. Keep failed and invalid runs in the report with separate reasons.

All four accepted runs must complete with the required facts and recorded calls. Keep earlier failures in the report. These runs test whether a reader can use the documentation. They do not establish general Agent reliability. No payment or production credential is needed for these tasks.

Run full existing checks, site checks, a Worker build, and hosted smoke tests. The hosted checks include the website, the public feed, authenticated tool access, checkout replay, and cart locking.

## Acceptance

| ID    | Required result                                                                                                     |
| ----- | ------------------------------------------------------------------------------------------------------------------- |
| AC-01 | Both home pages and every required translated article have stable, working URLs.                                    |
| AC-02 | Home, documentation, and reference layouts meet `design.md` at every required viewport.                             |
| AC-03 | Search, filtering, copy, tabs, themes, language links, and mobile navigation pass browser checks.                   |
| AC-04 | All twelve tools have accurate parameters, defaults, effects, errors, and verified interface examples.              |
| AC-05 | Page builds reject broken internal links, duplicate slugs, and reserved-path collisions.                            |
| AC-06 | Site assets and search data contain no private credentials, records, or local traces.                               |
| AC-07 | Existing business routes keep their authorization and response behavior. Missing API routes never return site HTML. |
| AC-08 | Every published metric has its run, model, denominator, review method, and source.                                  |
| AC-09 | Four documentation-led executions are recorded and scored. Failed executions have a reason and a disposition.       |
| AC-10 | The latest implementation commit passes main CI, deployment, and hosted checks.                                     |

## Delivery sequence after approval

Review the isolated [interface preview](./prototype/README.md) first. Refine its layout and interactions until the user accepts them. Use the accepted layout and assets for the production implementation below. The preview lives inside this specification and runs on a separate local server.

1. Add the static site build and route tests. Keep the site separate from business services.
2. Build the home layout, documentation layout, and reference components against the visual contract.
3. Publish the English and Chinese guides from verified project content.
4. Verify browser behavior, accessibility, layouts, and documentation-led tasks.
5. Update discovery links and deployment checks. Commit in bounded changes, push to main, and verify CI.

The approved delivery includes production integration, publication, deployment, and verification.

## Technical references

- [Static assets with a Worker](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/)
- [Asset binding and route configuration](https://developers.cloudflare.com/workers/static-assets/binding/)
- [Static Astro deployment](https://developers.cloudflare.com/workers/framework-guides/web-apps/astro/)
