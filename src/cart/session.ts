export async function digest(value: string): Promise<string> {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

export async function provisionSession(db: D1Database) {
  const token = `${crypto.randomUUID()}${crypto.randomUUID()}`;
  const session_id = crypto.randomUUID();
  const expires_at = Math.floor(Date.now() / 1000) + 86400;
  await db.batch([
    db
      .prepare(
        "INSERT INTO sessions(id,token_digest,expires_at) VALUES (?,?,?)",
      )
      .bind(session_id, await digest(token), expires_at),
    db.prepare("INSERT INTO carts(session_id) VALUES (?)").bind(session_id),
  ]);
  return { session_id, token, expires_at };
}

export async function resolveSession(
  db: D1Database,
  authorization: string | null,
  remote = false,
): Promise<string | null> {
  if (!authorization?.startsWith("Bearer ") || authorization.length > 512)
    return null;
  return (
    (
      await db
        .prepare(
          "SELECT id FROM sessions WHERE token_digest=? AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at>?) AND (?=0 OR expires_at IS NOT NULL)",
        )
        .bind(
          await digest(authorization.slice(7)),
          Math.floor(Date.now() / 1000),
          remote ? 1 : 0,
        )
        .first<{ id: string }>()
    )?.id ?? null
  );
}

export async function revokeSession(db: D1Database, sessionId: string) {
  const result = await db
    .prepare("UPDATE sessions SET revoked_at=COALESCE(revoked_at,?) WHERE id=?")
    .bind(Math.floor(Date.now() / 1000), sessionId)
    .run();
  return result.meta.changes > 0;
}
