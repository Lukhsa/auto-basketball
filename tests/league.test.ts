import test from "node:test";
import assert from "node:assert/strict";
import {
  createTournament,
  roundRobin,
  active,
  capacity,
  buy,
  place,
  sell,
  train,
  remaining,
  combinations,
  startRound,
  finishRound,
  nextRound,
  validateTournament,
  standings,
} from "../src/league/tournament";
import { createMatch, playMatch, stepMatch, result } from "../src/league/match";

test("league schedule pairs every crew once with balanced home courts", () => {
  const rounds = roundRobin(),
    pairs = new Set<string>(),
    homes = Array(8).fill(0);
  assert.equal(rounds.length, 7);
  for (const fixtures of rounds) {
    assert.equal(new Set(fixtures.flatMap((f) => [f.home, f.away])).size, 8);
    for (const f of fixtures) {
      const key = [f.home, f.away].sort().join("-");
      assert(!pairs.has(key));
      pairs.add(key);
      homes[f.home]++;
    }
  }
  assert.equal(pairs.size, 28);
  assert(
    homes.every((n) => n === 3 || n === 4),
    String(homes),
  );
});
test("three recruits merge, preserve deployment, conserve pool copies and sell back", () => {
  const t = createTournament(42),
    team = t.teams[0],
    p = team.roster.find((p) => p.id === "swish")!,
    pool = remaining(t, "swish");
  team.gold = 100;
  team.shop = ["swish", "swish"];
  assert(buy(t, team, 0));
  assert(buy(t, team, 1));
  assert.equal(team.roster.filter((x) => x.id === "swish").length, 1);
  assert.equal(p.star, 2);
  assert.notEqual(p.slot, null);
  assert.equal(remaining(t, "swish"), pool - 2);
  assert(sell(t, team, p.uid));
  assert.equal(remaining(t, "swish"), pool + 1);
  assert.equal(team.gold, 101);
});
test("capacity, swapping, last-player protection, unique synergies and live locks", () => {
  const t = createTournament(17),
    team = t.teams[0];
  team.gold = 100;
  team.shop = ["swish"];
  assert(buy(t, team, 0));
  const reserve = team.roster.at(-1)!;
  assert(!place(t, team, reserve.uid, 4));
  const occupied = active(team)[0];
  assert(place(t, team, reserve.uid, occupied.slot));
  assert.equal(occupied.slot, null);
  assert.equal(active(team).length, 3);
  assert.equal(combinations(team).origins.street, 2);
  assert(train(t, team));
  assert.equal(capacity(team), 4);
  assert(place(t, team, occupied.uid, 4));
  assert(train(t, team));
  assert.equal(capacity(team), 4);
  assert(train(t, team));
  assert.equal(capacity(team), 5);
  for (const p of active(team).slice(1)) assert(place(t, team, p.uid, null));
  assert(!place(t, team, active(team)[0].uid, null));
  assert(!sell(t, team, active(team)[0].uid));
  assert(startRound(t));
  assert(!train(t, team));
  assert(!buy(t, team, 0));
  assert(!place(t, team, reserve.uid, 2));
  assert(!sell(t, team, reserve.uid));
});
test("seeded match replay is exact, one ball stays finite, stats reconcile", () => {
  for (let seed = 1; seed <= 12; seed++) {
    const t = createTournament(seed),
      a = createMatch(t.teams[0], t.teams[1], seed),
      b = createMatch(t.teams[0], t.teams[1], seed);
    while (!a.done) {
      stepMatch(a);
      assert(a.tick < 4000);
      assert(Number.isFinite(a.ball.x) && Number.isFinite(a.ball.y));
      assert(
        a.actors.every((p) => Math.abs(p.x) <= 7.4 && Math.abs(p.z) <= 3.5),
      );
    }
    assert.deepEqual(result(a), playMatch(b));
    assert(a.score[0] !== a.score[1]);
    assert(a.time < 120);
    for (let i = 0; i < 2; i++) {
      const s = a.stats[i];
      assert(s.made <= s.attempts);
      assert(s.assists <= s.made);
      assert.equal(a.score[i], s.made * 2 + s.threes);
    }
  }
});
test("in-flight buzzer shots finish; no new shot begins after deadline", () => {
  const t = createTournament(3),
    m = createMatch(t.teams[0], t.teams[1], 9);
  m.tick = 899;
  m.time = 44.95;
  m.score = [2, 0];
  m.ball.phase = "held";
  m.holdTime = 3;
  m.nextDecision = 0;
  stepMatch(m);
  assert(m.done);
  assert.equal(m.stats[0].attempts + m.stats[1].attempts, 0);
  const flight = createMatch(t.teams[0], t.teams[1], 9);
  flight.tick = 899;
  flight.time = 44.95;
  flight.possession = 0;
  flight.ball.holder = flight.actors.find((a) => a.side === 0)!.uid;
  Object.assign(flight.ball, {
    phase: "shot",
    made: true,
    start: 44.8,
    end: 45.2,
    points: 3,
  });
  stepMatch(flight);
  assert(!flight.done);
  for (let i = 0; i < 6; i++) stepMatch(flight);
  assert(flight.done);
  assert.deepEqual(flight.score, [3, 0]);
});
test("tie enters overtime and golden basket ends on the next made shot", () => {
  const t = createTournament(3),
    m = createMatch(t.teams[0], t.teams[1], 9);
  m.tick = 900;
  m.time = 45;
  m.nextDecision = 100;
  m.nextSteal = 100;
  stepMatch(m);
  assert(m.overtime);
  assert(!m.done);
  m.tick = 1102;
  m.time = 55.1;
  stepMatch(m);
  assert(m.sudden);
  m.possession = 0;
  m.ball.holder = m.actors.find((a) => a.side === 0)!.uid;
  Object.assign(m.ball, {
    phase: "shot",
    made: true,
    start: m.time - 0.5,
    end: m.time,
    points: 2,
  });
  stepMatch(m);
  assert(m.done);
  assert.equal(m.winner, 0);
});
test("eight-team campaigns finish with persistent bots, valid economies and a champion", () => {
  for (let seed = 1; seed <= 8; seed++) {
    const t = createTournament(seed);
    const initial = t.teams.slice(1).map((a) => JSON.stringify(a.roster));
    let games = 0;
    while (t.phase !== "finished") {
      assert(validateTournament(t));
      assert(startRound(t));
      const results = t.fixtures.map((f) =>
        playMatch(
          createMatch(
            t.teams[f.home],
            t.teams[f.away],
            seed + t.round * 7919 + f.home * 101 + f.away,
          ),
        ),
      );
      games += results.length;
      assert(finishRound(t, results));
      assert(!finishRound(t, results));
      if (String(t.phase) !== "finished") assert(nextRound(t));
    }
    assert.equal(games, 31);
    assert.equal(t.history.length, 9);
    assert(t.champion !== null);
    assert(t.seeds.slice(0, 4).includes(t.champion));
    assert(t.teams.every((team) => team.wins + team.losses === 7));
    assert.equal(
      t.teams.reduce((n, a) => n + a.diff, 0),
      0,
    );
    assert(
      t.teams.slice(1).every((a, i) => JSON.stringify(a.roster) !== initial[i]),
    );
    assert(t.teams.every((a) => a.gold >= 0));
    assert(validateTournament(t));
    assert.equal(standings(t)[0].id, t.seeds[0]);
  }
});
test("invalid results and malformed saves are rejected without advancing", () => {
  const t = createTournament(8);
  assert(!finishRound(t, []));
  assert(startRound(t));
  const rs = t.fixtures.map((f) =>
    playMatch(createMatch(t.teams[f.home], t.teams[f.away], 10)),
  );
  rs[0].score = [4, 4];
  assert(!finishRound(t, rs));
  assert.equal(t.history.length, 0);
  const bad = structuredClone(t);
  bad.teams[0].roster[0].id = "missing";
  assert.equal(validateTournament(bad), false);
  assert(!validateTournament(null));
});
test("tactics change outcomes for an identical seeded roster", () => {
  const t = createTournament(23);
  const scores = new Set<string>();
  for (const offense of ["motion", "shoot", "rim"] as const) {
    t.teams[0].offense = offense;
    scores.add(
      JSON.stringify(playMatch(createMatch(t.teams[0], t.teams[1], 77)).stats),
    );
  }
  assert(scores.size > 1);
});

test("saved live rounds recover without a second income or bot recruitment", async () => {
  const { SAVE_KEY, saveTournament, restoreTournament } =
    await import("../src/league/tournament");
  const memory = new Map<string, string>();
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => memory.set(key, value),
    },
  });
  try {
    const t = createTournament(42);
    startRound(t);
    assert(saveTournament(t));
    const recovered = restoreTournament();
    assert(recovered);
    assert.equal(recovered.phase, "prepare");
    assert.deepEqual(recovered.teams, t.teams);
    assert.equal(recovered.rng, t.rng);
    const bad = structuredClone(t);
    bad.nextUid = 1;
    assert.equal(validateTournament(bad), false);
    bad.nextUid = t.nextUid;
    bad.teams[0].shop = ["__proto__"];
    assert.equal(validateTournament(bad), false);
    memory.set(SAVE_KEY, "{broken");
    assert.equal(restoreTournament(), null);
  } finally {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});
