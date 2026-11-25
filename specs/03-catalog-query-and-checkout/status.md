# Spec 03 Status

| Field                   | Value                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------ |
| Status                  | In Progress                                                                          |
| Updated                 | 2026-11-26                                                                           |
| Implementation revision | Not started. Current delivered baseline: `4ef599cf18cb1d7a3b4a6dfcb5170ef382b0aa40`. |
| Blockers                | None for specification delivery. Implementation and acceptance have not started.     |

Scope: [spec.md](./spec.md). Technical plan: [design.md](./design.md).

The user approved full implementation on 2026-11-26. Part A precedes Part B. Acceptance remains pending until actual checks and evidence pass.

## Tasks

### Part A: catalogue queries

- [x] Freeze query fixtures and independent ordering expectations. Completion: ties, decimals, numeric bounds, fallback, and page traversal have test cases.
- [x] Record current query plans and 300/30,000-variant baseline measurements in isolated D1. Completion: normal data is unchanged and the baseline is reproducible.
- [x] Write failing tests for bounded page retrieval and preserved search behavior. Completion: failures identify the current full-set materialization or missing target behavior.
- [x] Select and record an exact SQL-sortable unit-price representation. Completion: independent exact-arithmetic comparisons pass for supported bounds.
- [x] Implement SQL ordering, page selection, compact projections, and required schema or seed changes. Completion: catalogue, REST, and MCP regression tests pass.
- [x] Run scale checks and record plans, returned rows, timings, and limits. Completion: AC-001 through AC-005 pass.
- [ ] Commit and push Part A to main. Completion: required local checks and real hosted CI pass before Part B starts.

### Part B: cart and checkout

- [ ] Define shared input/output schemas, bounded fields, safe errors, and eight frozen agent tasks. Completion: requirements map to deterministic tests and scoring rules.
- [ ] Add session provisioning and ownership checks with failing tests first. Completion: session separation works through REST and real MCP HTTP.
- [ ] Add durable carts and atomic versioned item operations with failing tests first. Completion: quantity, stock, totals, concurrency, and rollback checks pass.
- [ ] Add contact validation and checkout snapshots with failing tests first. Completion: incomplete inputs create no snapshot; valid proposals contain current backend facts.
- [ ] Add atomic replay records and validity checks with failing tests first. Completion: lost responses, concurrent retries, conflicting keys, and stale summaries pass.
- [ ] Add five MCP tools and matching REST operations. Completion: both adapters share contracts and business outcomes; discovery lists eight tools.
- [ ] Extend safe execution traces. Completion: linked operations are observable and protected values are absent from logs.
- [ ] Verify migrations, seed safety, fixture isolation, and Worker restart persistence. Completion: normal catalogue and durable session state remain intact.
- [ ] Run Inspector and isolated Codex verification. Completion: sanitized evidence proves real calls and normal client configuration stays unchanged.
- [ ] Run retained catalogue EDD and the new checkout EDD. Completion: both score gates pass with zero listed safety violations and zero unresolved infrastructure failures.
- [ ] Update bilingual READMEs and English tool/client instructions. Completion: instructions match actual delivered setup and state boundaries.
- [ ] Commit and push Part B to main. Completion: local checks, build, final hosted CI, and all acceptance evidence pass.

## Verification

Documentation revision checks on 2026-11-26: `git diff --check`, requirement and acceptance ID checks, local link checks, `pnpm check`, and `pnpm build` passed. The existing suite has 38 TypeScript tests and four scorer tests. These results validate this documentation change against the current code. They are not Spec 03 implementation acceptance or a new model evaluation.

| Check                                                   | Result  | Evidence                                                                                                                                |
| ------------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Documentation consistency and scope review              | PASS    | Reviewed Part A / Part B sequence, sixteen requirements, eighteen acceptance scenarios, eight tools, and separate implementation gates. |
| Part A correctness and exact numeric order              | PASS    | See evidence/part-a-tdd.json                                                                                                            |
| Part A scale measurements and query plans               | PASS    | See evidence/catalog-scale.json                                                                                                         |
| Part B D1, concurrency, replay, ownership, and adapters | NOT RUN | Implementation has not started                                                                                                          |
| Privacy, persistence, and fixture isolation             | NOT RUN | Implementation has not started                                                                                                          |
| Inspector and isolated Codex                            | NOT RUN | Implementation has not started                                                                                                          |
| Catalogue EDD: at least 33/36, zero listed violations   | NOT RUN | Implementation has not started                                                                                                          |
| Checkout EDD: at least 22/24, zero listed violations    | NOT RUN | Implementation has not started                                                                                                          |
| Implementation local checks and build                   | NOT RUN | Implementation has not started                                                                                                          |
| Implementation hosted CI and final acceptance           | NOT RUN | Implementation has not started                                                                                                          |

AC-001 through AC-005: PASS. AC-006 through AC-018: NOT RUN. Part B and final agent evaluation remain pending.
