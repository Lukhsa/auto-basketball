/** Deterministic automated playthrough policy, for regression/balance checks.
 * This is deliberately a simple buyer, not a prediction of human win rates.
 */
import {
  Run,
  buy,
  createRun,
  levelUp,
  reroll,
  sell,
  recruitStaff,
  chooseAugment,
  finishRound,
  nextRound,
  initialProfile,
  validRun,
} from "../src/state.ts";
import { CAPACITY, UNITS, Starter, Owned } from "../src/data.ts";
import { homeTeam, enemyTeam, makeBattle, playToEnd } from "../src/sim.ts";
import assert from "node:assert/strict";
function strength(u: Owned) {
  const d = UNITS[u.def];
  return (
    u.star * 4 + d.cost + (d.role === "shooter" || d.role === "dunker" ? 2 : 0)
  );
}
function field(r: Run) {
  const ranked = [...r.roster].sort((a, b) => strength(b) - strength(a));
  const used = new Set<string>();
  const court: Owned[] = [];
  // Include a playmaker and a rim protector if available; then take strong unique athletes.
  for (const role of ["playmaker", "center"]) {
    const u = ranked.find((u) => UNITS[u.def].role === role);
    if (u) {
      court.push(u);
      used.add(u.def);
    }
  }
  for (const u of ranked) {
    if (court.length >= CAPACITY[r.level]) break;
    if (!used.has(u.def)) {
      court.push(u);
      used.add(u.def);
    }
  }
  for (const u of ranked) {
    if (court.length >= CAPACITY[r.level]) break;
    if (!court.includes(u)) court.push(u);
  }
  r.roster.forEach((u) => (u.deployed = court.includes(u)));
  const taken = new Set();
  for (const u of court) {
    const role = UNITS[u.def].role;
    const c =
      role === "center" || role === "defender"
        ? 0
        : role === "shooter"
          ? 2
          : role === "playmaker"
            ? 3
            : 5;
    for (const row of [2, 3, 1, 4, 0, 5])
      if (!taken.has(c + "," + row)) {
        u.col = c;
        u.row = row;
        taken.add(c + "," + row);
        break;
      }
  }
}
export function prepare(r: Run) {
  if (r.pendingAugments.length)
    chooseAugment(
      r,
      r.pendingAugments.find((a) => a === "quick" || a === "spark") ??
        r.pendingAugments[0],
    );
  if (r.level < 6 && r.gold >= 8) levelUp(r);
  if (r.level >= 4 && !r.coach && r.gold >= 12)
    recruitStaff(r, "coach", "professor");
  if (r.level >= 5 && !r.support && r.gold >= 12)
    recruitStaff(r, "support", "mascot");
  for (let pass = 0; pass < 2; pass++) {
    const offers = r.shop
      .map((id, i) => ({ id, i }))
      .filter((o) => o.id)
      .sort((a, b) => {
        const priority = (id: string) =>
          r.roster.filter((u) => u.def === id && u.star === 1).length * 4 +
          UNITS[id].cost;
        return priority(b.id!) - priority(a.id!);
      });
    for (const { id, i } of offers)
      if (
        id &&
        r.gold >= UNITS[id].cost &&
        r.roster.filter((u) => !u.deployed).length < 7
      )
        buy(r, i);
    field(r);
    if (pass === 0 && r.gold >= 4 && r.challenge !== "no-rerolls") reroll(r);
  }
  if (r.roster.filter((u) => !u.deployed).length > 5) {
    for (const u of [...r.roster]
      .filter((u) => !u.deployed)
      .sort((a, b) => strength(a) - strength(b))
      .slice(0, 2))
      sell(r, u.uid);
  }
  field(r);
}
export function campaign(seed: number, starter: Starter) {
  const r = createRun(starter, "run", seed),
    p = initialProfile();
  let rounds = 0;
  while (r.phase !== "finished" && rounds < 16) {
    prepare(r);
    assert.ok(validRun(r), "legal prepared roster");
    r.phase = "battle";
    finishRound(
      r,
      playToEnd(makeBattle(homeTeam(r), enemyTeam(r), seed + r.round * 997)),
      p,
    );
    rounds++;
    if ((r.phase as Run["phase"]) === "result") nextRound(r);
  }
  assert.equal(r.phase, "finished");
  assert.ok(validRun(r));
  assert.equal(p.runs, 1);
  assert.equal(p.records.length, 1);
  assert.equal(r.history.length, rounds);
  return r;
}
if (process.argv[1]?.endsWith("campaign.ts"))
  for (const starter of ["street", "hustle", "showtime"] as Starter[]) {
    let crowns = 0,
      wins = 0,
      rounds = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const r = campaign(seed, starter);
      crowns += Number(r.wins === 8);
      wins += r.wins;
      rounds += r.round;
    }
    console.log(starter, {
      crowns: crowns + "/100",
      meanWins: (wins / 100).toFixed(2),
      meanRounds: (rounds / 100).toFixed(2),
    });
  }
