import { defineConfig } from "astro/config";
import { unified } from "@astrojs/markdown-remark";
import { remarkLinks } from "./lib/manifest.mjs";
export default defineConfig({
  site: "https://shopagent-mcp-demo.xlee33333.workers.dev",
  output: "static",
  srcDir: ".",
  trailingSlash: "always",
  build: { assets: "site-assets" },
  markdown: {
    processor: unified({ remarkPlugins: [remarkLinks] }),
    shikiConfig: { theme: "github-dark" },
  },
});
