import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createRun,
  buy,
  merge,
  deploy,
  bench,
  sell,
  reroll,
  levelUp,
  nextRound,
  finishRound,
  validRun,
  initialProfile,
  chooseAugment,
  recruitStaff,
} from "../src/state.ts";
import { UNITS, synergy, ROSTER, CAPACITY } from "../src/data.ts";
import {
  makeBattle,
  homeTeam,
  enemyTeam,
  playToEnd,
  step,
} from "../src/sim.ts";
const run = () => createRun("street", "run", 12345);
test("new run has a legal deployed lineup and deterministic offers", () => {
  assert.deepEqual(run(), run());
  assert.equal(run().roster.length, 3);
  assert.equal(validRun(run()), true);
});
test("third copy merges into deployed unit and preserves tile", () => {
  const r = run();
  r.gold = 99;
  r.shop = ["handle", "handle", null, null, null];
  const original = { ...r.roster[0] };
  buy(r, 0);
  buy(r, 1);
  const u = r.roster.find((x) => x.def === "handle")!;
  assert.equal(u.star, 2);
  assert.equal(u.uid, original.uid);
  assert.equal(u.col, original.col);
  assert.equal(r.roster.filter((x) => x.def === "handle").length, 1);
  assert.equal(r.gold, 97);
});
test("nine one-star copies cascade to exactly one three-star athlete", () => {
  const r = run();
  r.roster = Array.from({ length: 9 }, (_, i) => ({
    uid: "u" + i,
    def: "swish",
    star: 1 as const,
    col: 3,
    row: 2,
    deployed: i === 0,
  }));
  merge(r);
  assert.equal(r.roster.length, 1);
  assert.equal(r.roster[0].star, 3);
  assert.equal(r.roster[0].deployed, true);
});
test("full bench purchase allowed only if it can merge", () => {
  const r = run();
  r.gold = 99;
  for (let i = 0; i < 8; i++)
    r.roster.push({
      uid: "u" + r.nextId++,
      def: i === 0 ? "handle" : "swish",
      star: 1,
      col: 0,
      row: 0,
      deployed: false,
    });
  r.shop = ["handle", "sky", null, null, null];
  assert.match(buy(r, 1), /Bench full/);
  assert.equal(r.gold, 99);
  assert.match(buy(r, 0), /Merged/);
  assert.ok(r.roster.filter((u) => !u.deployed).length <= 8);
});
test("deployment rejects enemy half and capacity overflow, swaps occupied tile", () => {
  const r = run();
  r.gold = 99;
  buy(r, 0);
  const u = r.roster.at(-1)!;
  const count = r.roster.filter((x) => x.deployed).length;
  assert.match(deploy(r, u.uid, 7, 1), /your half/);
  assert.match(deploy(r, u.uid, 5, 5), /Court full/);
  const other = r.roster[1];
  deploy(r, u.uid, other.col, other.row);
  assert.equal(u.deployed, true);
  assert.equal(other.deployed, false);
  assert.equal(r.roster.filter((x) => x.deployed).length, count);
  assert.equal(validRun(r), true);
});
test("economy cannot spend unavailable gold or act during a round", () => {
  const r = run();
  r.gold = 0;
  const before = JSON.stringify(r.roster);
  buy(r, 0);
  levelUp(r);
  reroll(r);
  assert.equal(r.gold, 0);
  assert.equal(JSON.stringify(r.roster), before);
  r.gold = 12;
  r.phase = "battle";
  buy(r, 0);
  sell(r, r.roster[0].uid);
  bench(r, r.roster[0].uid);
  assert.equal(r.gold, 12);
  assert.equal(r.roster.length, 3);
});
test("duplicate identity never inflates synergy", () => {
  const r = run();
  r.roster.push({ ...r.roster[0], uid: "u99" });
  assert.equal(synergy(r.roster).street, 3);
});
test("training unlocks capacity, coaches and support with real costs", () => {
  const r = run();
  r.gold = 99;
  levelUp(r);
  assert.equal(r.level, 2);
  assert.equal(CAPACITY[r.level], 4);
  assert.match(recruitStaff(r, "coach", "hype"), /Unlocks/);
  r.level = 5;
  const gold = r.gold;
  recruitStaff(r, "coach", "hype");
  recruitStaff(r, "support", "mascot");
  assert.equal(r.gold, gold - 12);
  assert.equal(r.coach, "hype");
  assert.equal(r.support, "mascot");
});
test("seeded simulation is reproducible and terminates", () => {
  const r = run();
  const a = playToEnd(makeBattle(homeTeam(r), enemyTeam(r), 91));
  const b = playToEnd(makeBattle(homeTeam(r), enemyTeam(r), 91));
  assert.deepEqual(a, b);
  assert.ok(a.duration <= 48.1);
  assert.ok(a.stats.some((s) => s.attempts > 0));
});
test("several balls exist simultaneously; charge passes and blocks are simulated", () => {
  const r = run();
  r.roster[0].col = 3;
  r.roster[0].row = 1;
  r.roster[2].col = 4;
  r.roster[2].row = 1;
  const b = makeBattle(homeTeam(r), enemyTeam(r), 22);
  let max = 0;
  while (!b.done) {
    step(b);
    max = Math.max(max, b.shots.length);
  }
  assert.ok(max >= 3);
  assert.ok(b.events.some((e) => e.type === "assist"));
  assert.ok(b.events.some((e) => e.type === "block"));
  assert.equal(
    b.fighters
      .filter((f) => f.side === 0)
      .reduce((n, f) => n + f.stats.points, 0),
    b.scores[0],
  );
});
test("playmaker proximity affects assists", () => {
  const near = run();
  near.roster[0].col = 3;
  near.roster[0].row = 1;
  near.roster[2].col = 4;
  near.roster[2].row = 1;
  const far = structuredClone(near);
  far.roster[0].col = 0;
  far.roster[0].row = 5;
  far.roster[1].col = 4;
  far.roster[1].row = 0;
  far.roster[2].col = 5;
  far.roster[2].row = 0;
  const a = playToEnd(makeBattle(homeTeam(near), enemyTeam(near), 34)),
    b = playToEnd(makeBattle(homeTeam(far), enemyTeam(far), 34));
  assert.ok(
    a.stats.find((s) => s.name === "Handle")!.assists >
      b.stats.find((s) => s.name === "Handle")!.assists,
  );
});
test("round completion is idempotent, income and locked shop persist", () => {
  const r = run(),
    p = initialProfile();
  r.phase = "battle";
  const res = {
    ...playToEnd(makeBattle(homeTeam(r), enemyTeam(r), 4)),
    win: true,
    draw: false,
    damage: 0,
  };
  finishRound(r, res, p);
  finishRound(r, res, p);
  assert.equal(r.wins, 1);
  assert.equal(p.totalWins, 1);
  r.locked = true;
  const old = [...r.shop];
  r.gold = 20;
  nextRound(r);
  assert.equal(r.gold, 30);
  assert.deepEqual(r.shop, old);
  assert.equal(r.round, 2);
});
test("upgrade offers arrive and only offered upgrades can be selected", () => {
  const r = run();
  r.round = 3;
  r.phase = "result";
  nextRound(r);
  assert.equal(r.pendingAugments.length, 3);
  const id = r.pendingAugments[0];
  assert.equal(chooseAugment(r, id), true);
  assert.equal(r.pendingAugments.length, 0);
  assert.equal(chooseAugment(r, id), false);
});
test("practice rounds do not affect permanent earnings or run health", () => {
  const r = createRun("hustle", "practice", 8),
    p = initialProfile();
  r.phase = "battle";
  finishRound(r, playToEnd(makeBattle(homeTeam(r), enemyTeam(r), 8)), p);
  assert.equal(p.totalWins, 0);
  assert.equal(p.coins, 0);
  assert.equal(r.health, 100);
});
test("invalid saved data is rejected", () => {
  const r = run();
  assert.equal(validRun({ ...r, level: 999 }), false);
  assert.equal(
    validRun({ ...r, shop: ["missing", null, null, null, null] }),
    false,
  );
  assert.equal(
    validRun({ ...r, roster: [{ ...r.roster[0], def: "missing" }] }),
    false,
  );
  assert.equal(validRun({ ...r, roster: [r.roster[0], r.roster[0]] }), false);
});
test("every athlete and coach produces finite bounded outcomes", () => {
  for (let i = 0; i < ROSTER.length; i++) {
    const r = run();
    r.roster[0].def = ROSTER[i].id;
    r.coach = (["professor", "grinder", "hype", "gambler"] as const)[i % 4];
    r.support = i % 2 ? "mascot" : "superfan";
    r.augments = ["quick", "chemistry", "glass", "wall"];
    const b = makeBattle(homeTeam(r), enemyTeam({ ...r, round: 9 }), i);
    const res = playToEnd(b);
    assert.ok(Number.isFinite(res.home) && Number.isFinite(res.away));
    assert.ok(b.fighters.every((f) => Number.isFinite(f.charge)));
  }
});

test("save validator rejects malformed results, prototypes and colliding future identifiers", () => {
  const r = run();
  for (const change of [
    { nextId: 0 },
    { starter: "constructor" },
    { shop: ["__proto__", null, null, null, null] },
    { roster: [null] },
    { phase: "result", lastResult: null },
    { history: [{ stats: [{ name: "<img src=x>" }] }] },
    { gold: Infinity },
    { supportRow: 6 },
  ])
    assert.equal(validRun({ ...r, ...change }), false);
});
test("legendary offers are available at level six and excluded at level five", () => {
  const r = run();
  r.gold = 100000;
  r.level = 5;
  for (let i = 0; i < 100; i++) {
    reroll(r);
    assert.ok(!r.shop.includes("nova"));
  }
  r.level = 6;
  let found = false;
  for (let i = 0; i < 100; i++) {
    reroll(r);
    found ||= r.shop.includes("nova");
  }
  assert.ok(found);
});
test("simultaneous target ties receive only eight seconds of overtime", () => {
  const r = run();
  const empty = { ...homeTeam(r), units: [] };
  const b = makeBattle(empty, { ...empty, name: "Rival" }, 12);
  b.scores = [21, 21];
  b.time = 7;
  step(b);
  assert.equal(b.done, false);
  assert.equal(b.overtime, true);
  assert.ok(b.maxTime < 15.1);
  const res = playToEnd(b);
  assert.equal(res.draw, true);
  assert.equal(res.damage, 8);
  assert.ok(res.duration < 15.1);
});
test("final crown and elimination record exactly one finished run", () => {
  for (const crown of [true, false]) {
    const r = run(),
      p = initialProfile();
    r.wins = crown ? 7 : 0;
    r.health = crown ? 100 : 1;
    r.phase = "battle";
    const res = {
      ...playToEnd(makeBattle(homeTeam(r), enemyTeam(r), 4)),
      win: crown,
      draw: false,
      damage: crown ? 0 : 20,
    };
    finishRound(r, res, p);
    finishRound(r, res, p);
    assert.equal(r.phase, "finished");
    assert.equal(p.runs, 1);
    assert.equal(p.records.length, 1);
    assert.equal(p.records[0].champion, crown);
    assert.equal(p.coins, crown ? 72 : 4);
    const before = structuredClone(r);
    nextRound(r);
    assert.deepEqual(r, before);
  }
});

test("daily saves keep their original date and reject malformed date strings", () => {
  const r = createRun("street", "daily", 123);
  assert.equal(r.dailyDate, new Date().toISOString().slice(0, 10));
  assert.equal(validRun(r), true);
  assert.equal(validRun({ ...r, dailyDate: "<script>bad</script>" }), false);
});
