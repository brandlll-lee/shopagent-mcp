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
  await db.batch([
    db
      .prepare("INSERT INTO sessions(id,token_digest) VALUES (?,?)")
      .bind(session_id, await digest(token)),
    db.prepare("INSERT INTO carts(session_id) VALUES (?)").bind(session_id),
  ]);
  return { session_id, token };
}

export async function resolveSession(
  db: D1Database,
  authorization: string | null,
): Promise<string | null> {
  if (!authorization?.startsWith("Bearer ") || authorization.length > 512)
    return null;
  return (
    (
      await db
        .prepare("SELECT id FROM sessions WHERE token_digest=?")
        .bind(await digest(authorization.slice(7)))
        .first<{ id: string }>()
    )?.id ?? null
  );
}
