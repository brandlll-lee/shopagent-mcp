# Spec 11 status

Implemented, deployed, and pushed to main on 2026-11-28. Local acceptance and hosted checks passed. Main CI verification is blocked by a GitHub account restriction.

## Delivery

- Static bilingual home pages and twelve guides per language.
- Twelve tool reference pages per language with source-derived schemas.
- Local article search, navigation filtering, theme, language, code tabs, and copy.
- Existing Worker asset binding and preserved business handlers.
- Public discovery links to the website.

## Verification

`pnpm check` passed: 109 TypeScript integration tests, 68 Python tests, five site tests, five operator tests, 18 CLI tests, nine extraction tests, and CLI package isolation. `pnpm build` passed. Browser checks passed for 20 page and viewport combinations and 11 interaction checks. All 50 hosted pages matched the build. Four missing-route checks passed. See [verification](./evidence/verification.json).

Two documentation tasks ran through MCP and CLI with isolated OpenCode 1.19.0 and `openai/gpt-6.1-sol`. Four executions passed after correcting an unintended intermediate-page requirement in the scorer. The original 2/4 result, unchanged responses, fetched sources, call identifiers, and corrected 4/4 result are retained in [evaluation evidence](./evidence/documentation-evals.json). Earlier provider and transport attempts remain in the [attempt inventory](./evidence/attempts.json). These tasks do not estimate general reliability or test payment.

The implementation and evidence are committed as `7950f46` and `805ae19` on main. GitHub authentication and push succeeded. GitHub rejected a CI dispatch with HTTP 422: `Actions has been disabled for this user.` The repository workflow is active, but the account restriction must be resolved before [main CI](https://github.com/brandlll-lee/shopagent-mcp/actions/workflows/ci.yml) can run. No successful main CI result is claimed for this release.

The site is available at [the public origin](https://shopagent-mcp-demo.xlee33333.workers.dev/) and [the Chinese documentation](https://shopagent-mcp-demo.xlee33333.workers.dev/zh-cn/docs/). The current Worker serves the site and the existing protected shopping interfaces. No paid plan or quota increase was enabled.
