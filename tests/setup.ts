import { applyD1Migrations, type D1Migration } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeAll, beforeEach } from "vitest";

const bindings = env as typeof env & {
  TEST_MIGRATIONS: D1Migration[];
  TEST_SEED: string[];
};

beforeAll(async () => {
  await applyD1Migrations(env.DB, bindings.TEST_MIGRATIONS);
});

beforeEach(async () => {
  await env.DB.batch(bindings.TEST_SEED.map((query) => env.DB.prepare(query)));
});
