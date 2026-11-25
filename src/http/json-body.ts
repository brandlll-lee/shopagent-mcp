export async function readJsonBody(
  request: Request,
): Promise<{ input: unknown } | { response: Response }> {
  const invalid = () => ({
    response: Response.json(
      {
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message: "A valid JSON body is required.",
          guidance: "Send a JSON object with Content-Type: application/json.",
        },
      },
      { status: 400 },
    ),
  });
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  )
    return invalid();
  try {
    const reader = request.body?.getReader();
    const parts: Uint8Array[] = [];
    let size = 0;
    if (reader)
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 32768) {
          await reader.cancel();
          return {
            response: new Response("Request body too large", { status: 413 }),
          };
        }
        parts.push(value);
      }
    return { input: JSON.parse(await new Blob(parts).text()) };
  } catch {
    return invalid();
  }
}
