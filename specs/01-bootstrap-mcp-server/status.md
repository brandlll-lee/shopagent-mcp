# Spec 01 Status

| 字段 | 当前值 |
| --- | --- |
| Status | In Progress |
| Updated | 2026-11-25 |
| PR | 尚未建立 |
| Implementation revision | 尚无实现提交 |
| Blockers | 真实 Actions 运行需要 GitHub 远程仓库；本地实施已批准 |

需求与验收见 [spec.md](./spec.md)。技术方案见 [design.md](./design.md)。

## Tasks

以下任务按实际实施更新。复选框只表示实现任务进度。

- [ ] T-01：核对已发布依赖、Node.js 和 pnpm 兼容性。记录选用版本及目标 MCP 协议。完成条件：版本明确，可安装。对应 AC-001、AC-003。
- [ ] T-02：初始化本地 Git 与 Node.js 项目。配置环境版本、锁文件与忽略规则。完成条件：冻结安装成功，环境文件被忽略。对应 AC-001、AC-012。
- [ ] T-03：配置 TypeScript、Wrangler、Biome 和 Workers 测试环境。完成条件：各检查命令可运行。对应 AC-014、AC-015。
- [ ] T-04：先编写路由、日志和来源校验测试。完成条件：测试因目标行为缺失而失败，并记录失败原因。对应 AC-009 至 AC-013。
- [ ] T-05：实现 Worker 路由和最小 HTTP 日志。完成条件：相关行为测试通过。对应 AC-009、AC-013。
- [ ] T-06：实现 MCP Server 工厂，接入官方处理器。完成条件：初始化、服务信息、ping 和空工具列表通过官方客户端测试。对应 AC-003、AC-004。
- [ ] T-07：完成错误恢复、并发隔离及信任边界检查。完成条件：相关 HTTP 与协议测试全部通过。对应 AC-005 至 AC-011。
- [ ] T-08：配置统一检查与 dry-run 打包入口。完成条件：`pnpm check` 与 `pnpm build` 成功。对应 AC-014、AC-015。
- [ ] T-09：编写 README 与客户端连接文档。完成条件：按文档可安装、启停、检查和连接。对应 AC-001、AC-002、AC-017、AC-018。
- [ ] T-10：用 MCP Inspector 与 Codex 实际连接。完成条件：保存客户端版本、命令和连接结果。对应 AC-017、AC-018。
- [ ] T-11：配置 GitHub Actions。完成条件：真实 PR 检查通过。对应 AC-016。
- [ ] T-12：逐项核验验收条件，补齐状态与 PR 证据。完成条件：所有 AC 均有通过证据，范围与文档一致。对应 AC-019。

## Verification

当前只编写了草案文档。以下是实现阶段需要执行的检查。

| 验收项 | 内容 | 当前结果 | 证据 |
| --- | --- | --- | --- |
| AC-001 | 干净冻结安装 | NOT RUN | 尚未实现 |
| AC-002 | 本地启动、停止、再次启动 | NOT RUN | 尚未实现 |
| AC-003 | MCP 初始化与身份 | NOT RUN | 尚未实现 |
| AC-004 | ping 与空工具列表 | NOT RUN | 尚未实现 |
| AC-005 | 未知工具 | NOT RUN | 尚未实现 |
| AC-006 | 并发请求隔离 | NOT RUN | 尚未实现 |
| AC-007 | 错误 JSON 与恢复 | NOT RUN | 尚未实现 |
| AC-008 | 非法协议请求与未知方法 | NOT RUN | 尚未实现 |
| AC-009 | 未知路径 | NOT RUN | 尚未实现 |
| AC-010 | Origin 校验 | NOT RUN | 尚未实现 |
| AC-011 | Host 校验 | NOT RUN | 尚未实现 |
| AC-012 | 密钥与忽略规则 | NOT RUN | 尚未实现 |
| AC-013 | HTTP 日志字段与脱敏 | NOT RUN | 尚未实现 |
| AC-014 | 统一检查 | NOT RUN | 尚未实现 |
| AC-015 | Worker dry-run 打包 | NOT RUN | 尚未实现 |
| AC-016 | GitHub Actions | NOT RUN | 远程仓库尚未建立 |
| AC-017 | MCP Inspector 连接 | NOT RUN | 尚未实现 |
| AC-018 | Codex 连接 | NOT RUN | 尚未实现 |
| AC-019 | Spec、实现提交与 PR 对应 | NOT RUN | 尚无实现提交或 PR |

模型任务 Evals 本次不适用。原因见 Spec 的 EDD 部分。

实现时为每项实际检查记录：时间、命令或操作、版本、结果及证据链接。失败项同时记录待解决问题。
