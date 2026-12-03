import { env } from "cloudflare:workers";
import { expect, it, vi } from "vitest";
import worker from "../src/index";

const origin = "https://shopagent-demo.example";

it("serves the English home page regardless of browser language", async () => {
  const config = { ...env, APP_URL: origin };
  const response = await worker.fetch(
    new Request(`${origin}/`, {
      headers: { "Accept-Language": "zh-CN,zh;q=0.9" },
    }),
    config,
  );
  expect(response.status).toBe(200);
  expect(await response.text()).toContain('lang="en"');

  const chinese = await worker.fetch(new Request(`${origin}/zh-cn/`), config);
  expect(chinese.status).toBe(200);
  expect(await chinese.text()).toContain('lang="zh-cn"');
});

it("serves public pages without consulting session storage", async () => {
  const prepare = vi.spyOn(env.DB, "prepare").mockImplementation(() => {
    throw new Error("database unavailable");
  });
  try {
    const response = await worker.fetch(new Request(`${origin}/docs/`), {
      ...env,
      APP_URL: origin,
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(await response.text()).toContain("ShopAgent");
    expect(prepare).not.toHaveBeenCalled();
  } finally {
    prepare.mockRestore();
  }
});

it("checks origins and methods before asset dispatch", async () => {
  const config = { ...env, APP_URL: origin };
  expect(
    (
      await worker.fetch(
        new Request(`${origin}/docs/`, {
          headers: { Origin: "https://foreign.example" },
        }),
        config,
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await worker.fetch(
        new Request(`${origin}/docs/`, { method: "POST" }),
        config,
      )
    ).status,
  ).toBe(405);
  const head = await worker.fetch(
    new Request(`${origin}/docs/`, { method: "HEAD" }),
    config,
  );
  expect(head.status).toBe(200);
  expect(await head.text()).toBe("");
});

it("keeps site errors apart from API and asset errors", async () => {
  const config = { ...env, APP_URL: origin };
  const missing = await worker.fetch(
    new Request(`${origin}/docs/missing/`),
    config,
  );
  expect(missing.status).toBe(404);
  expect(await missing.text()).toContain("Page not found");
  for (const path of [
    "/agent/v1/missing",
    "/site-assets/missing.js",
    "/.dev.vars",
    "/specs/11-website-and-documentation/prototype/",
  ]) {
    const response = await worker.fetch(new Request(origin + path), config);
    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain("<html");
  }
});
