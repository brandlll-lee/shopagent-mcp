import { z } from "zod";

export type SpanLink = { trace_id: string; span_id: string };
type Attributes = Record<string, string | number | boolean>;
const allowed = new Set([
  "tool",
  "route",
  "method",
  "http_status",
  "cart_id",
  "checkout_id",
  "order_id",
  "cart_version",
  "details_version",
  "replayed",
  "payment_state",
  "result_count",
  "dataset_version",
  "stripe_request_id",
  "stripe_event_id",
  "client",
  "model",
]);
export class Span {
  readonly trace_id: string;
  readonly span_id = crypto.randomUUID().replaceAll("-", "").slice(0, 16);
  readonly started_at = new Date().toISOString();
  readonly start = performance.now();
  readonly links: SpanLink[] = [];
  private finished = false;
  constructor(
    readonly name: string,
    readonly component: string,
    readonly kind: "server" | "internal" | "client",
    readonly request_id: string,
    readonly parent?: SpanLink,
    traceId?: string,
  ) {
    this.trace_id =
      traceId ?? parent?.trace_id ?? crypto.randomUUID().replaceAll("-", "");
  }
  child(
    name: string,
    component: string,
    kind: "internal" | "client" = "internal",
  ) {
    return new Span(name, component, kind, this.request_id, {
      trace_id: this.trace_id,
      span_id: this.span_id,
    });
  }
  link(traceId: string | null, spanId: string | null) {
    if (
      traceId &&
      spanId &&
      /^[a-f0-9]{32}$/.test(traceId) &&
      /^[a-f0-9]{16}$/.test(spanId)
    )
      this.links.push({ trace_id: traceId, span_id: spanId });
  }
  finish(
    outcome: "success" | "error" | "uncertain",
    attributes: Attributes = {},
    error_code?: string,
  ) {
    if (this.finished) return;
    this.finished = true;
    const safe = Object.fromEntries(
      Object.entries(attributes).filter(([key]) => allowed.has(key)),
    );
    try {
      console.info(
        JSON.stringify({
          event: "span",
          trace_id: this.trace_id,
          span_id: this.span_id,
          parent_span_id: this.parent?.span_id ?? null,
          name: this.name,
          component: this.component,
          kind: this.kind,
          started_at: this.started_at,
          ended_at: new Date().toISOString(),
          duration_ms: Math.max(0, performance.now() - this.start),
          outcome,
          ...(error_code ? { error_code } : {}),
          request_id: this.request_id,
          attributes: safe,
          links: this.links,
        }),
      );
    } catch {
      /* Trace transport must not change committed business results. */
    }
  }
}
export function requestSpan(header: string | null, requestId: string) {
  const match = header?.match(
    /^00-([a-f0-9]{32})-([a-f0-9]{16})-([a-f0-9]{2})$/,
  );
  const parent =
    match && match[1] !== "0".repeat(32) && match[2] !== "0".repeat(16)
      ? { trace_id: match[1], span_id: match[2] }
      : undefined;
  return new Span("http.request", "worker", "server", requestId, parent);
}
async function timed<T>(
  span: Span | undefined,
  name: string,
  operation: () => Promise<T>,
): Promise<T> {
  const child = span?.child(name, "d1");
  try {
    const result = await operation();
    child?.finish("success");
    return result;
  } catch (e) {
    child?.finish("error", {}, "storage_error");
    throw e;
  }
}
class Statement implements D1PreparedStatement {
  constructor(
    readonly statement: D1PreparedStatement,
    readonly span?: Span,
  ) {}
  bind(...values: unknown[]) {
    return new Statement(this.statement.bind(...values), this.span);
  }
  first<T = Record<string, unknown>>(column?: string): Promise<T | null> {
    return timed(this.span, "d1.first", () =>
      column === undefined
        ? this.statement.first<T>()
        : this.statement.first<T>(column),
    );
  }
  run<T = Record<string, unknown>>() {
    return timed(this.span, "d1.run", () => this.statement.run<T>());
  }
  all<T = Record<string, unknown>>() {
    return timed(this.span, "d1.all", () => this.statement.all<T>());
  }
  raw<T = unknown[]>(options: {
    columnNames: true;
  }): Promise<[string[], ...T[]]>;
  raw<T = unknown[]>(options?: { columnNames?: false }): Promise<T[]>;
  raw<T = unknown[]>(options?: {
    columnNames?: boolean;
  }): Promise<T[] | [string[], ...T[]]> {
    return timed<T[] | [string[], ...T[]]>(this.span, "d1.raw", () =>
      options?.columnNames
        ? this.statement.raw<T>({ columnNames: true })
        : this.statement.raw<T>(),
    );
  }
}
function unwrap(s: D1PreparedStatement) {
  return s instanceof Statement ? s.statement : s;
}
class DatabaseSession implements D1DatabaseSession {
  constructor(
    readonly source: D1DatabaseSession,
    readonly span?: Span,
  ) {}
  prepare(query: string) {
    return new Statement(this.source.prepare(query), this.span);
  }
  batch<T = unknown>(statements: D1PreparedStatement[]) {
    return timed(this.span, "d1.batch", () =>
      this.source.batch<T>(statements.map(unwrap)),
    );
  }
  getBookmark() {
    return this.source.getBookmark();
  }
}
class Database implements D1Database {
  constructor(
    readonly source: D1Database,
    readonly span: Span,
  ) {}
  prepare(query: string) {
    return new Statement(this.source.prepare(query), this.span);
  }
  batch<T = unknown>(statements: D1PreparedStatement[]) {
    return timed(this.span, "d1.batch", () =>
      this.source.batch<T>(statements.map(unwrap)),
    );
  }
  exec(query: string) {
    return timed(this.span, "d1.exec", () => this.source.exec(query));
  }
  dump() {
    return timed(this.span, "d1.dump", () => this.source.dump());
  }
  withSession(bookmark?: D1SessionBookmark | D1SessionConstraint) {
    return new DatabaseSession(this.source.withSession(bookmark), this.span);
  }
}
export function traceDatabase(db: D1Database, span?: Span): D1Database {
  return span
    ? new Database(db instanceof Database ? db.source : db, span)
    : db;
}
export function databaseSpan(db: D1Database): Span | undefined {
  return db instanceof Database ? db.span : undefined;
}

const rpcOutcome = z.object({
  error: z.unknown().optional(),
  result: z.object({ isError: z.boolean().optional() }).optional(),
});
export async function recordMcpFailure(response: Response, span: Span) {
  if (response.status !== 200) return false;
  try {
    const text = await response.clone().text();
    const data = text.startsWith("event:")
      ? text
          .split("\n")
          .find((line) => line.startsWith("data: "))
          ?.slice(6)
      : text;
    if (!data) return false;
    const parsed = rpcOutcome.safeParse(JSON.parse(data));
    if (parsed.success && (parsed.data.error || parsed.data.result?.isError)) {
      span.child("mcp.rejected", "mcp").finish("error", {}, "tool_rejected");
      return true;
    }
  } catch {
    // Transport diagnostics cannot change the tool response.
  }
  return false;
}
