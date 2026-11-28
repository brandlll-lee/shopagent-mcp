export function isSitePath(path: string): boolean {
  return (
    path === "/" ||
    path === "/zh-cn" ||
    path === "/zh-cn/" ||
    path === "/docs" ||
    path.startsWith("/docs/") ||
    path === "/zh-cn/docs" ||
    path.startsWith("/zh-cn/docs/") ||
    path.startsWith("/site-assets/")
  );
}

export async function siteResponse(
  request: Request,
  assets: Fetcher,
): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD")
    return new Response("Method not allowed", {
      status: 405,
      headers: { Allow: "GET, HEAD" },
    });
  const response = await assets.fetch(request);
  if (response.status !== 404) return new Response(response.body, response);
  if (new URL(request.url).pathname.startsWith("/site-assets/"))
    return new Response("Not found", { status: 404 });
  const page = await assets.fetch(
    new Request(new URL("/404.html", request.url)),
  );
  return new Response(request.method === "HEAD" ? null : page.body, {
    status: 404,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
