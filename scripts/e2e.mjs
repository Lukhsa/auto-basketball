import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createServer, preview } from "vite";
import { chromium as playwright } from "playwright";
import { createRun, initialProfile } from "../src/state.ts";
import { hash } from "../src/data.ts";

await mkdir("artifacts", { recursive: true });
const production = process.env.TEST_PRODUCTION === "1";
const server = production
  ? await preview({ preview: { host: "127.0.0.1", port: 4187 } })
  : await createServer({
      server: { host: "127.0.0.1", port: 4187, hmr: false, watch: null },
    });
if (!production) await server.listen();
let browser;
const errors = [];
const checks = [];
try {
  let options = { headless: true };
  if (process.env.CHROME_PATH) options.executablePath = process.env.CHROME_PATH;
  else if (process.platform === "linux") {
    const { default: chromium } = await import("@sparticuz/chromium");
    options = {
      ...options,
      executablePath: await chromium.executablePath(),
      args: [...chromium.args, "--enable-unsafe-swiftshader"],
    };
  }
  browser = await playwright.launch(options);
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    acceptDownloads: true,
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(20000);
  const snapshot = () => page.evaluate(() => window.__COURT_KINGS__.snapshot());
  const click = async (action, extra = "") => {
    const selector = `[data-action="${action}"]${extra}`;
    const modalTarget = page
      .locator(".modal")
      .locator(selector)
      .filter({ visible: true });
    await (
      (await modalTarget.count())
        ? modalTarget.first()
        : page.locator(selector).filter({ visible: true }).first()
    ).click();
  };
  const ready = () => page.waitForFunction(() => window.__COURT_KINGS__);
  const check = (name) => {
    checks.push(name);
    console.log("PASS", name);
  };
  await page.goto("http://127.0.0.1:4187/?mode=classic");
  await ready();
  await page.screenshot({ path: "artifacts/menu.png" });
  await click("new-run");
  await click("start", '[data-id="street"]');
  await click("help-done");
  assert.equal((await snapshot()).run.roster.length, 3);
  await click("buy", '[data-index="0"]');
  await click("buy", '[data-index="1"]');
  let s = await snapshot();
  assert.equal(s.run.roster[0].star, 2);
  assert.equal(s.run.roster.length, 3);
  check("new run, tutorial, recruitment and automatic merge");
  await click("train");
  await click("buy", '[data-index="2"]');
  s = await snapshot();
  assert.equal(s.run.level, 2);
  const bench = s.run.roster.find((u) => !u.deployed);
  await click("select", `[data-id="${bench.uid}"]`);
  let point = await page.evaluate(() => window.__COURT_KINGS__.tile(5, 5));
  await page.mouse.click(point.x, point.y);
  s = await snapshot();
  assert.equal(s.run.roster.find((u) => u.uid === bench.uid).deployed, true);
  assert.equal(s.run.roster.find((u) => u.uid === bench.uid).col, 5);
  // Keyboard placement uses the same validation and keeps a single unit per tile.
  await page.locator("#court").focus();
  await page.keyboard.press("ArrowLeft");
  s = await snapshot();
  assert.equal(s.run.roster.find((u) => u.uid === bench.uid).col, 4);
  check("real court picking and keyboard positioning");
  await click("lock");
  const locked = (await snapshot()).run.shop;
  await page.screenshot({ path: "artifacts/prepare.png", fullPage: true });
  await click("speed");
  await click("speed");
  await click("battle");
  await page.waitForFunction(
    () => window.__COURT_KINGS__.snapshot().battle?.time > 1,
  );
  await click("pause");
  const paused = (await snapshot()).battle.time;
  await page.waitForTimeout(400);
  assert.equal((await snapshot()).battle.time, paused);
  await click("pause");
  await page.waitForFunction(
    () => window.__COURT_KINGS__.snapshot().battle?.time > 8,
  );
  await page.screenshot({ path: "artifacts/battle.png", fullPage: true });
  await page.waitForFunction(
    () => window.__COURT_KINGS__.snapshot().run.phase === "result",
    null,
    { timeout: 90000 },
  );
  s = await snapshot();
  assert.ok(s.run.lastResult.stats.some((u) => u.attempts > 0));
  const coins = s.profile.coins;
  assert.ok(coins === 4 || coins === 12);
  await page.screenshot({ path: "artifacts/result.png" });
  await click("next");
  s = await snapshot();
  assert.equal(s.run.round, 2);
  assert.deepEqual(s.run.shop, locked);
  check(
    "automatic round, pause, result statistics, rewards, locked shop and next round",
  );
  await click("battle");
  await page.waitForFunction(
    () => window.__COURT_KINGS__.snapshot().battle?.time > 1,
  );
  await page.reload();
  await ready();
  await click("resume");
  assert.equal((await snapshot()).run.phase, "prepare");
  check("reload recovers unfinished battle at preparation");
  await click("settings");
  const downloadPromise = page.waitForEvent("download");
  await click("export");
  const download = await downloadPromise;
  await download.saveAs("artifacts/test-save.json");
  await click("close");
  await click("home");
  await click("daily");
  await click("confirmed-new");
  await click("start", '[data-id="hustle"]');
  assert.equal(
    (await snapshot()).run.seed,
    hash(new Date().toISOString().slice(0, 10)),
  );
  check("daily court uses UTC date seed");
  await click("home");
  await click("challenges");
  await click("challenge", '[data-id="no-rerolls"]');
  await click("start", '[data-id="street"]');
  assert.equal(await page.locator('[data-action="reroll"]').isDisabled(), true);
  check("challenge rules affect controls");
  await click("home");
  await click("practice");
  await click("confirmed-new");
  await click("start", '[data-id="showtime"]');
  await page.locator("#difficulty-select").selectOption("9");
  await page.locator("#enemy-select").selectOption("pro");
  await click("staff");
  await click("coach", '[data-id="hype"]');
  await click("support", '[data-id="mascot"]');
  await click("lab-augment", '[data-id="quick"]');
  await click("close");
  for (const def of ["nova", "nova", "nova", "maestro", "velvet"]) {
    await click("lab-roster");
    await click("lab-add", `[data-id="${def}"]`);
    await click("close");
  }
  s = await snapshot();
  assert.equal(s.run.roster.find((u) => u.def === "nova").star, 2);
  const add = s.run.roster.filter((u) => !u.deployed);
  for (let i = 0; i < add.length; i++) {
    await click("select", `[data-id="${add[i].uid}"]`);
    point = await page.evaluate(
      ([c, r]) => window.__COURT_KINGS__.tile(c, r),
      [i === 2 ? 2 : 4, [0, 4, 5][i]],
    );
    await page.mouse.click(point.x, point.y);
  }
  s = await snapshot();
  assert.equal(s.run.roster.filter((u) => u.deployed).length, 6);
  assert.equal(s.run.coach, "hype");
  assert.equal(s.run.support, "mascot");
  check(
    "practice free recruitment, six athletes, coach, support, opponent and difficulty",
  );
  await page.screenshot({ path: "artifacts/practice.png", fullPage: true });
  const before = s.profile.coins;
  await click("battle");
  await page.waitForFunction(
    () => window.__COURT_KINGS__.snapshot().battle?.time > 5,
  );
  await page.screenshot({
    path: "artifacts/practice-battle.png",
    fullPage: true,
  });
  await page.waitForFunction(
    () => window.__COURT_KINGS__.snapshot().run.phase === "result",
    null,
    { timeout: 90000 },
  );
  s = await snapshot();
  assert.equal(s.profile.coins, before);
  assert.equal(s.run.health, 100);
  assert.equal(s.run.lastResult.stats.length, 6);
  const practiceResult = s.run.lastResult;
  await click("lab-repeat");
  await page.waitForFunction(
    () => window.__COURT_KINGS__.snapshot().run.phase === "result",
    null,
    { timeout: 90000 },
  );
  assert.deepEqual((await snapshot()).run.lastResult, practiceResult);
  await click("next");
  check(
    "six versus five round finishes, repeats identically, and grants no practice rewards",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    true,
  );
  await click("inspect-mobile");
  assert.ok(await page.locator(".modal [data-athlete-picker]").isVisible());
  await click("close");
  await click("staff");
  assert.ok(await page.locator(".staff-grid").first().isVisible());
  await click("close");
  await page.screenshot({ path: "artifacts/mobile.png", fullPage: true });
  check("mobile layout and athlete/staff controls");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await click("settings");
  await click("import");
  await click("import-confirm");
  await page.locator("#import-save").setInputFiles("artifacts/test-save.json");
  await page.waitForFunction(() => !window.__COURT_KINGS__.snapshot().active);
  s = await snapshot();
  assert.equal(s.run.mode, "run");
  assert.equal(s.run.round, 2);
  assert.equal(s.profile.coins, coins);
  check("save export/import restores run and profile");
  await click("resume");
  await click("settings");
  await click("import");
  await click("import-confirm");
  await page.locator("#import-save").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"format":"wrong"}'),
  });
  assert.equal((await snapshot()).run.round, 2);
  check("malformed import leaves current run intact");
  await click("close");
  // A saved final-round fixture exercises the actual championship UI and cosmetic spending.
  const finalRun = createRun("showtime", "run", 777);
  finalRun.round = 8;
  finalRun.wins = 7;
  finalRun.level = 6;
  finalRun.coach = "hype";
  finalRun.support = "mascot";
  finalRun.augments = ["quick", "rim", "spark"];
  finalRun.roster = ["nova", "sky", "velvet", "maestro", "atlas", "spring"].map(
    (def, i) => ({
      uid: "u" + i,
      def,
      star: 3,
      col: i === 4 ? 0 : i === 2 ? 2 : 4,
      row: i,
      deployed: true,
    }),
  );
  finalRun.nextId = 6;
  const finalProfile = initialProfile();
  finalProfile.tutorial = true;
  finalProfile.coins = 200;
  finalProfile.settings = {
    sound: false,
    volume: 0,
    speed: 4,
    quality: "low",
    motion: true,
  };
  await page.evaluate(
    ({ r, p }) => {
      localStorage.setItem("court-kings.run.v1", JSON.stringify(r));
      localStorage.setItem("court-kings.profile.v1", JSON.stringify(p));
    },
    { r: finalRun, p: finalProfile },
  );
  await page.reload();
  await ready();
  await click("resume");
  await click("scout-team");
  assert.equal(await page.locator(".modal .codex-card").count(), 5);
  await click("close");
  await click("battle");
  await page.waitForFunction(
    () => window.__COURT_KINGS__.snapshot().run.phase === "finished",
    null,
    { timeout: 90000 },
  );
  s = await snapshot();
  assert.equal(s.run.wins, 8);
  assert.equal(s.profile.runs, 1);
  assert.equal(s.profile.records[0].champion, true);
  assert.equal(s.profile.coins, 272);
  check("final crown, bonus tokens and completed-run record");
  await page.screenshot({ path: "artifacts/crown.png" });
  await click("home");
  await click("locker");
  await click("cosmetic", '[data-id="violet"]');
  s = await snapshot();
  assert.equal(s.profile.coins, 212);
  assert.equal(s.profile.jersey, "violet");
  await click("cosmetic", '[data-id="violet"]');
  assert.equal((await snapshot()).profile.coins, 212);
  await click("close");
  await click("scorebook");
  assert.ok(await page.locator(".scorebook article").count());
  await click("close");
  check(
    "cosmetic unlock is charged once and scorebook retains the final result",
  );
  console.log(
    "Renderer diagnostics",
    await page.evaluate(() => window.__COURT_KINGS__.arena()),
  );
  assert.deepEqual(errors, []);
  console.log(
    `${checks.length} browser checks passed; no uncaught page errors.`,
  );
} catch (e) {
  console.error(e);
  if (browser) {
    const p = browser.contexts()[0]?.pages()[0];
    if (p) {
      await p
        .screenshot({ path: "artifacts/failure.png", fullPage: true })
        .catch(() => {});
      console.log((await p.locator("body").innerText()).slice(-6000));
    }
  }
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (production)
    await new Promise((resolve) => server.httpServer.close(resolve));
  else await server.close();
}
