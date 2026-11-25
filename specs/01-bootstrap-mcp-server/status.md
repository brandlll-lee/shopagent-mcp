# Spec 01 Status

| Field                   | Current value                              |
| ----------------------- | ------------------------------------------ |
| Status                  | Done                                       |
| Updated                 | 2026-11-25                                 |
| Delivery branch         | `main`                                     |
| Implementation revision | `1dee3e222cef01f9e48fce507f2cf6f57997fea5` |
| Acceptance integration  | `ec18cf5fc2c04b74b801c4acf3adb9bdbe8ca423` |
| Blockers                | None                                       |

Requirements: [spec.md](./spec.md). Technical design: [design.md](./design.md). Verification details: [evidence/verification.md](./evidence/verification.md).

The implementation and acceptance records are on `main`. Hosted CI and client checks pass. [PR #1](https://github.com/brandlll-lee/shopagent-mcp/pull/1) is merged. Approved follow-up changes use direct commits to `main`.

## Tasks

- [x] T-01: Check published dependency versions and compatibility. Record fixed versions and actual client protocols.
- [x] T-02: Initialize Git and the Node.js project. Commit the lockfile, environment versions, and ignore rules.
- [x] T-03: Configure TypeScript, Wrangler, Biome, and the Workers test environment.
- [x] T-04: Run routing, log, and HTTP source tests first. Observe failures caused by missing target behavior.
- [x] T-05: Implement Worker routing and HTTP logs with an explicit field allowlist.
- [x] T-06: Implement the MCP server factory and official HTTP handler. Pass initialization, ping, and empty tool list checks.
- [x] T-07: Verify error recovery, concurrent client isolation, Host checks, and Origin checks.
- [x] T-08: Configure unified checks and dry-run bundling. Pass both in a clean checkout.
- [x] T-09: Complete English and Chinese READMEs and client instructions.
- [x] T-10: Connect Inspector and isolated Codex. Save screenshots and protocol evidence.
- [x] T-11: Configure Actions and validate the workflow with actionlint. Verify real hosted CI runs.
- [x] T-12: Complete local and hosted evidence. Link the Spec, checked commits, and delivery records.

## Verification

Verification date: 2026-11-25. Application revision: `1dee3e2`. Commands and results are in the [verification report](./evidence/verification.md).

| ID     | Check                                | Result | Evidence                                                                                                                                                                     |
| ------ | ------------------------------------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-001 | Clean frozen installation            | PASS   | [Clean checkout report](./evidence/clean-validation.json). The lockfile stayed unchanged.                                                                                    |
| AC-002 | Local startup, shutdown, and restart | PASS   | [Local operation record](./evidence/verification.md#local-startup-and-shutdown)                                                                                              |
| AC-003 | MCP initialization and identity      | PASS   | Official client test and [Codex transcript](./evidence/codex-connection.json)                                                                                                |
| AC-004 | Ping and empty tool list             | PASS   | Official client test and [Inspector CLI result](./evidence/inspector-cli.json)                                                                                               |
| AC-005 | Unknown tool                         | PASS   | Client test returns `-32602`. A subsequent list request succeeds.                                                                                                            |
| AC-006 | Concurrent request isolation         | PASS   | Two clients request concurrently. One can still ping after the other closes.                                                                                                 |
| AC-007 | Malformed JSON and recovery          | PASS   | HTTP 400 with `-32700`. A subsequent valid connection succeeds.                                                                                                              |
| AC-008 | Invalid request and unknown method   | PASS   | Errors `-32600` and `-32601`. The unknown method response preserves its ID.                                                                                                  |
| AC-009 | Unknown path                         | PASS   | Route test returns HTTP 404.                                                                                                                                                 |
| AC-010 | Origin validation                    | PASS   | Local and CLI requests succeed. A malicious Origin receives HTTP 403.                                                                                                        |
| AC-011 | Host validation                      | PASS   | A local host succeeds. A malicious host receives HTTP 403.                                                                                                                   |
| AC-012 | Secrets and ignore rules             | PASS   | Git ignore checks and tracked file scans                                                                                                                                     |
| AC-013 | Log fields and sensitive data        | PASS   | Success and failure tests pass. Credential, body, and query markers stay out of logs.                                                                                        |
| AC-014 | Unified checks                       | PASS   | [Clean checkout output](./evidence/clean-validation.txt). All 13 tests pass.                                                                                                 |
| AC-015 | Worker dry-run bundle                | PASS   | [Clean checkout output](./evidence/clean-validation.txt). Exit code 0.                                                                                                       |
| AC-016 | Hosted GitHub Actions                | PASS   | [Main push CI](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/45610085379). Installation, checks, and bundling pass.                                             |
| AC-017 | Inspector connection                 | PASS   | [Screenshot](./evidence/inspector-tools.png) and [CLI result](./evidence/inspector-cli.json)                                                                                 |
| AC-018 | Codex connection                     | PASS   | [Protocol transcript](./evidence/codex-connection.json). User configuration hashes match.                                                                                    |
| AC-019 | Spec, commits, and delivery evidence | PASS   | [Merged PR #1](https://github.com/brandlll-lee/shopagent-mcp/pull/1), [push CI evidence](./evidence/github-push-ci.json), and [PR CI evidence](./evidence/github-pr-ci.json) |

Model task evaluations do not apply to this bootstrap. The tool list is empty. Define tasks, scoring, and pass conditions in the first business tool Spec.
