import { spawn } from "node:child_process";
import assert from "node:assert/strict";
const child = spawn(
  process.execPath,
  [
    "node_modules/wrangler/bin/wrangler.js",
    "dev",
    "--local",
    "--ip",
    "127.0.0.1",
    "--port",
    "8787",
    "--show-interactive-dev-session=false",
    "--log-level",
    "error",
  ],
  {
    env: { ...process.env, WRANGLER_SEND_METRICS: "false" },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
let logs = "";
child.stdout.on("data", (d) => (logs += d));
child.stderr.on("data", (d) => (logs += d));
try {
  let response;
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) throw Error("Local Worker exited: " + logs);
    try {
      response = await fetch("http://127.0.0.1:8787/", {
        signal: AbortSignal.timeout(500),
      });
      if (response.ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  assert.ok(response?.ok, "local Worker must serve index");
  const html = await response.text();
  assert.match(html, /Court Kings/);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  const path = html.match(/src="(\/assets\/[^\"]+\.js)"/)[1];
  const script = await fetch("http://127.0.0.1:8787" + path);
  assert.equal(script.status, 200);
  assert.match(script.headers.get("cache-control"), /immutable/);
  assert.ok((await script.arrayBuffer()).byteLength > 1000);
  const fallback = await fetch("http://127.0.0.1:8787/play", {
    headers: { accept: "text/html" },
  });
  assert.equal(fallback.status, 200);
  assert.match(await fallback.text(), /Court Kings/);
  console.log(
    "PASS local Cloudflare Worker: index, JavaScript assets, headers, immutable caching, SPA fallback.",
  );
} catch (e) {
  console.error(e);
  if (logs) console.error(logs);
  process.exitCode = 1;
} finally {
  child.kill("SIGTERM");
  setTimeout(() => child.kill("SIGKILL"), 1000).unref();
}
