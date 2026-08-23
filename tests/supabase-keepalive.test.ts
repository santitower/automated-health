import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { GET } from "../app/api/cron/supabase-keepalive/route.ts";

const route = "https://automated-health.vercel.app/api/cron/supabase-keepalive";
const proxyUrl = new URL("../proxy.ts", import.meta.url);
const vercelConfigUrl = new URL("../vercel.json", import.meta.url);
const originalFetch = globalThis.fetch;
const originalEnv = {
  cronSecret: process.env.CRON_SECRET,
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  supabaseKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
};

function restoreEnv(name: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}

test.afterEach(() => {
  globalThis.fetch = originalFetch;
  restoreEnv("CRON_SECRET", originalEnv.cronSecret);
  restoreEnv("NEXT_PUBLIC_SUPABASE_URL", originalEnv.supabaseUrl);
  restoreEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", originalEnv.supabaseKey);
});

test("deployment schedules the keep-alive and lets it reach its own authentication", async () => {
  const proxySource = await readFile(proxyUrl, "utf8");
  const vercelConfig = JSON.parse(await readFile(vercelConfigUrl, "utf8"));

  assert.match(proxySource, /"\/api\/cron\/supabase-keepalive"/);
  assert.deepEqual(vercelConfig.crons, [{
    path: "/api/cron/supabase-keepalive",
    schedule: "0 5 * * *",
  }]);
});

test("keep-alive route rejects requests when the cron secret is missing", async () => {
  delete process.env.CRON_SECRET;

  const response = await GET(new Request(route, {
    headers: { authorization: "Bearer undefined" },
  }));

  assert.equal(response.status, 401);
});

test("keep-alive route makes three authenticated database probes", async () => {
  process.env.CRON_SECRET = "test-secret";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "publishable-key";
  const requests: Array<{ url: string; init?: RequestInit }> = [];
  globalThis.fetch = async (input, init) => {
    requests.push({ url: input.toString(), init });
    return new Response("[]");
  };

  const response = await GET(new Request(route, {
    headers: { authorization: "Bearer test-secret" },
  }));

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, probes: 3 });
  assert.equal(requests.length, 3);
  assert.ok(requests.every(({ init }) => init?.headers && (init.headers as Record<string, string>).apikey === "publishable-key"));
});

test("keep-alive route reports a failed database probe", async () => {
  process.env.CRON_SECRET = "test-secret";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "publishable-key";
  globalThis.fetch = async () => new Response(null, { status: 503 });

  const response = await GET(new Request(route, {
    headers: { authorization: "Bearer test-secret" },
  }));

  assert.equal(response.status, 502);
});
