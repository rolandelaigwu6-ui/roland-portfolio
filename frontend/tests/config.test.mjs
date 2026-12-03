import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

test("the API rewrite targets the configured backend origin", async () => {
  const { default: config } = await import("../next.config.mjs");
  const origin = new URL(process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8000").origin;
  assert.deepEqual(await config.rewrites(), [
    { source: "/api/v1/:path*", destination: `${origin}/api/v1/:path*` },
  ]);
});

test("the API rewrite rejects credentials in the backend URL", () => {
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", 'await import("./next.config.mjs")'], {
    encoding: "utf8",
    cwd: new URL("..", import.meta.url),
    env: { ...process.env, API_INTERNAL_URL: "https://user:example@localhost" },
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /origin without credentials/);
});
