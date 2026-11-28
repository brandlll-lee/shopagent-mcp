import { existsSync } from "node:fs";
import { posix, relative } from "node:path";

export const repository = "https://github.com/brandlll-lee/shopagent-mcp";
export const publicEvidence = [
  "specs/10-product-extraction/status.md",
  "specs/10-product-extraction/evidence/extraction.json",
  "specs/10-product-extraction/evidence/reference-freeze.json",
  "specs/10-product-extraction/evidence/shopping.json",
  "specs/10-product-extraction/evidence/attempts.json",
  "specs/11-website-and-documentation/evidence/documentation-evals.json",
  "specs/11-website-and-documentation/evidence/attempts.json",
  "specs/11-website-and-documentation/evidence/verification.json",
].map((source) => ({ source, path: `/site-assets/evidence/${source}` }));
export const pageManifest = [
  {
    path: "/docs/",
    mode: "explanation",
    source: "docs/overview.md",
    title: "Overview",
    zh: "概览",
    group: "Get started",
  },
  {
    path: "/docs/quickstart/",
    mode: "tutorial",
    source: "docs/quickstart.md",
    title: "Run your first search",
    zh: "运行第一次搜索",
    group: "Get started",
  },
  {
    path: "/docs/connect/",
    mode: "how-to",
    source: "docs/clients.md",
    title: "Connect an agent",
    zh: "连接 Agent",
    group: "Get started",
  },
  {
    path: "/docs/cli/",
    mode: "how-to",
    source: "docs/cli.md",
    title: "Use the CLI",
    zh: "使用 CLI",
    group: "Get started",
  },
  {
    path: "/docs/tools/",
    mode: "reference",
    source: "docs/tools.md",
    title: "Tool reference",
    zh: "工具参考",
    group: "Shopping",
  },
  {
    path: "/docs/shopping/",
    mode: "how-to",
    source: "docs/agent-guide.md",
    title: "Complete a test purchase",
    zh: "完成测试购买",
    group: "Shopping",
  },
  {
    path: "/docs/catalogue/",
    mode: "reference",
    source: "data/README.md",
    title: "Product data",
    zh: "商品数据",
    group: "Data",
  },
  {
    path: "/docs/product-extraction/",
    mode: "how-to",
    source: "docs/product-extraction.md",
    title: "Extract and review products",
    zh: "提取和审核商品",
    group: "Data",
  },
  {
    path: "/docs/tracing/",
    mode: "explanation",
    source: "docs/tracing.md",
    title: "Trace a request",
    zh: "追踪一次请求",
    group: "Operations",
  },
  {
    path: "/docs/evaluations/",
    mode: "explanation",
    source: "docs/evaluations.md",
    title: "Evaluate an agent",
    zh: "评测 Agent",
    group: "Operations",
  },
  {
    path: "/docs/deployment/",
    mode: "how-to",
    source: "docs/deployment.md",
    title: "Deploy the service",
    zh: "部署服务",
    group: "Operations",
  },
  {
    path: "/docs/troubleshooting/",
    mode: "how-to",
    source: "docs/troubleshooting.md",
    title: "Resolve an error",
    zh: "排查错误",
    group: "Operations",
  },
];
export const localize = (path, locale) =>
  locale === "zh-cn" ? `/zh-cn${path}` : path;
export const sourceFor = (page, locale) =>
  locale === "zh-cn"
    ? `docs/zh-cn/${page.path.split("/").filter(Boolean).at(-1) === "docs" ? "overview" : page.path.split("/").filter(Boolean).at(-1)}.md`
    : page.source;
export function resolveLink(source, href, locale) {
  if (/^(https?:|mailto:|#)/.test(href)) return href;
  if (href.startsWith("/")) return href;
  const [file, anchor] = href.split("#");
  const target = posix.normalize(posix.join(posix.dirname(source), file));
  if (!existsSync(target))
    throw new Error(`Broken link from ${source}: ${href}`);
  const page = pageManifest.find(
    (page) => page.source === target || sourceFor(page, "zh-cn") === target,
  );
  return (
    (page
      ? localize(page.path, locale)
      : publicEvidence.find((item) => item.source === target)?.path ||
        `${repository}/blob/main/${target}`) + (anchor ? `#${anchor}` : "")
  );
}
export function remarkLinks() {
  return (tree, file) => {
    if (tree.children[0]?.type === "heading" && tree.children[0].depth === 1)
      tree.children.shift();
    const source = relative(process.cwd(), String(file.path)).replaceAll(
      "\\",
      "/",
    );
    const locale = source.includes("docs/zh-cn/") ? "zh-cn" : "en";
    function visit(node) {
      if ((node.type === "link" || node.type === "definition") && node.url)
        node.url = resolveLink(source, node.url, locale);
      for (const child of node.children || []) visit(child);
    }
    visit(tree);
  };
}
