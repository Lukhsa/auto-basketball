import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium as pw } from "playwright";
import chromium from "@sparticuz/chromium";
const temp = await mkdtemp(join(tmpdir(), "court-package-"));
const unzip = spawn("python", [
  "-m",
  "zipfile",
  "-e",
  "playtest/Court-Kings-Local.zip",
  temp,
]);
assert.equal((await once(unzip, "exit"))[0], 0);
const child = spawn(process.execPath, ["scripts/serve.mjs"], {
  cwd: join(temp, "Court-Kings"),
  env: { ...process.env, PORT: "4193" },
  stdio: ["ignore", "pipe", "pipe"],
});
let browser;
try {
  await once(child.stdout, "data");
  const res = await fetch("http://127.0.0.1:4193");
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Court Kings/);
  browser = await pw.launch({
    executablePath: await chromium.executablePath(),
    args: [...chromium.args, "--enable-unsafe-swiftshader"],
    headless: true,
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:4193");
  await page.waitForFunction(() => window.__COURT_KINGS__);
  await page.locator('[data-action="new-run"]').click();
  await page.locator('[data-action="start"][data-id="street"]').click();
  await page.locator('[data-action="help-done"]').click();
  assert.equal(
    await page.evaluate(
      () => window.__COURT_KINGS__.snapshot().run.roster.length,
    ),
    3,
  );
  await page.screenshot({
    path: "docs/screenshots/opening.png",
    fullPage: true,
  });
  assert.deepEqual(errors, []);
  console.log(
    "PASS extracted ZIP: standalone server, bundled WebGL game, playable new run, no npm install or uncaught browser errors.",
  );
} finally {
  await browser?.close();
  child.kill("SIGTERM");
  await once(child, "exit");
  await rm(temp, { recursive: true, force: true });
}
