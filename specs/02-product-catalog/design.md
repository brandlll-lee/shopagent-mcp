# Spec 02 Design

## Data flow

Official Open Beauty Facts TSV export -> selected source snapshot -> deterministic normalization -> versioned catalogue and simulated offers -> repeatable SQL seed -> local D1 -> shared catalogue services -> MCP and REST adapters.

Use thirty verified barcode records. Each has one product and one purchasable variant unless an explicit reviewed family mapping proves otherwise. Keep source facts separate from simulated sales conditions. Missing facts stay null. No LLM runs in ingestion or server-side search.

## Modules and test seams

- `src/catalog/normalize.ts`: deterministic mass, volume, count, and uniform multipack parsing. Tests use independent worked examples.
- `data/`: source snapshot, reviewed classification, simulated offers, manifest, and ODbL notices.
- `scripts/`: streaming source import, deterministic SQL generation, and isolated client/evaluation verification.
- `migrations/`: product, variant, provenance, metadata, and FTS5 tables.
- `src/catalog/service.ts`: parameterized D1 filters, weighted FTS5 ranking, stable sorting, page bounds, detail, and batch reads.
- `src/catalog/contracts.ts`: Zod contracts shared by REST, MCP, tests, and documentation.
- `src/mcp/server.ts`: three read-only tools, structured results, and correlated execution records.
- `src/index.ts`: local HTTP boundary, bounded REST bodies, shared service entry points, and request records.
- `evals/`: twelve fixed tasks, expected outcomes, a deterministic scorer, and reproducible execution instructions.

Tests cover public normalization and service behavior, real local D1 migrations and repeated seeding, REST/MCP equivalence, input handling, error outcomes, tracing, and scorer integrity. Keep all applicable Spec 01 transport tests. Work in vertical red/green slices.

## Search semantics

Each search result is one purchasable variant. Keyword searches use literal FTS tokens and documented aliases. All-term matching runs first; any-term fallback is reported and preserves hard filters. Category and purpose are reviewed controlled tags. Ingredient filtering matches a normalized literal substring of source ingredient text and excludes unknown text. Brand matching is case-insensitive exact membership. Delivery filtering checks the upper bound. Unit sorting excludes unknown or incompatible quantities. Ties end with stable variant ID. Pagination is stable for the immutable dataset version.

## Verification

Freeze task prompts and scoring before agent runs. Execute twelve tasks three times with an isolated Codex process and the real HTTP MCP server. Record actual calls, results, final answers, model/client versions, dataset digest, schema digest, code revision, timings, and failures. Keep raw client output ignored. Publish sanitized evidence. Preserve the user's normal Codex configuration. The proposed gate is 33/36 task passes and zero fabricated facts or hard-constraint violations. Run deterministic checks and build in GitHub Actions on main.
