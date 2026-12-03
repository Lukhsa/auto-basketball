import {
  ATHLETES,
  PLAYER,
  STARTERS,
  random,
  type Starter,
  type Offense,
  type Defense,
  type Coach,
  type Court,
} from "./data";
export interface Piece {
  uid: string;
  id: string;
  star: number;
  slot: number | null;
}
export interface Team {
  id: number;
  name: string;
  court: Court;
  roster: Piece[];
  gold: number;
  level: number;
  xp: number;
  shop: string[];
  offense: Offense;
  defense: Defense;
  coach: Coach;
  wins: number;
  losses: number;
  diff: number;
  tie: number;
}
export interface Fixture {
  home: number;
  away: number;
}
export interface GameResult extends Fixture {
  score: [number, number];
  winner: number;
  overtime: boolean;
  stats: TeamStats[];
  events: string[];
}
export interface TeamStats {
  attempts: number;
  made: number;
  threes: number;
  passes: number;
  assists: number;
  steals: number;
  blocks: number;
  rebounds: number;
  offensiveRebounds: number;
}
export interface Tournament {
  version: 1;
  seed: number;
  rng: number;
  nextUid: number;
  round: number;
  stage: "league" | "semifinal" | "final";
  phase: "prepare" | "live" | "results" | "finished";
  teams: Team[];
  schedule: Fixture[][];
  fixtures: Fixture[];
  history: GameResult[][];
  results: GameResult[];
  seeds: number[];
  champion: number | null;
  locked: boolean;
}
export const SAVE_KEY = "court-kings-league-v1";
export const capacity = (team: Team) => team.level + 2;
export const active = (team: Team) =>
  team.roster.filter((p) => p.slot !== null).sort((a, b) => a.slot! - b.slot!);
export const copies = (p: Piece) => 3 ** (p.star - 1);
export const sellValue = (p: Piece) => PLAYER[p.id].cost * copies(p);
export function combinations(team: Team) {
  const origins: Record<string, number> = {},
    traits: Record<string, number> = {};
  for (const id of new Set(active(team).map((p) => p.id))) {
    const a = PLAYER[id];
    origins[a.origin] = (origins[a.origin] ?? 0) + 1;
    traits[a.trait] = (traits[a.trait] ?? 0) + 1;
  }
  return { origins, traits };
}
export function roundRobin(): Fixture[][] {
  const ring = [0, 1, 2, 3, 4, 5, 6, 7],
    rounds: Fixture[][] = [];
  for (let r = 0; r < 7; r++) {
    const fixtures: Fixture[] = [];
    for (let i = 0; i < 4; i++) {
      const a = ring[i],
        b = ring[7 - i];
      const flip = i === 0 ? r % 2 === 1 : i % 2 === 0;
      fixtures.push(flip ? { home: b, away: a } : { home: a, away: b });
    }
    rounds.push(fixtures);
    ring.splice(1, 0, ring.pop()!);
  }
  return rounds;
}
export function standings(t: Tournament) {
  return [...t.teams].sort(
    (a, b) => b.wins - a.wins || b.diff - a.diff || a.tie - b.tie,
  );
}
export function remaining(t: Tournament, id: string) {
  const cost = PLAYER[id]?.cost;
  if (!cost) return 0;
  const total = [0, 24, 18, 12, 9][cost];
  return Math.max(
    0,
    total -
      t.teams
        .flatMap((x) => x.roster)
        .filter((p) => p.id === id)
        .reduce((n, p) => n + copies(p), 0),
  );
}
export function roll(t: Tournament, team: Team) {
  const list = ATHLETES.filter((a) => remaining(t, a.id) > 0);
  team.shop = [];
  for (let i = 0; i < 5; i++) {
    const weights = list.map(
      (a) =>
        remaining(t, a.id) *
        [
          0,
          7,
          team.level === 1 ? 2 : 5,
          team.level === 1 ? 0.3 : 2,
          team.level === 3 ? 1 : 0.1,
        ][a.cost],
    );
    let n = random(t) * weights.reduce((a, b) => a + b, 0);
    let pick = list[0];
    for (let j = 0; j < list.length; j++) {
      n -= weights[j];
      if (n <= 0) {
        pick = list[j];
        break;
      }
    }
    if (pick) team.shop.push(pick.id);
  }
}
function add(
  t: Tournament,
  team: Team,
  id: string,
  slot: number | null = null,
) {
  team.roster.push({ uid: `p${t.nextUid++}`, id, star: 1, slot });
  merge(team, id);
}
function merge(team: Team, id: string) {
  for (let star = 1; star < 3; star++) {
    let group = team.roster.filter((p) => p.id === id && p.star === star);
    while (group.length >= 3) {
      group.sort(
        (a, b) => (a.slot === null ? 1 : 0) - (b.slot === null ? 1 : 0),
      );
      const keep = group[0],
        remove = group.slice(1, 3);
      keep.star++;
      team.roster = team.roster.filter((p) => !remove.includes(p));
      group = team.roster.filter((p) => p.id === id && p.star === star);
    }
  }
}
export function buy(t: Tournament, team: Team, index: number): boolean {
  if (t.phase !== "prepare") return false;
  const id = team.shop[index],
    a = PLAYER[id];
  if (!a || team.gold < a.cost || remaining(t, id) < 1) return false;
  const merging =
    team.roster.filter((p) => p.id === id && p.star === 1).length >= 2;
  if (team.roster.length >= 12 && !merging) return false;
  team.gold -= a.cost;
  team.shop[index] = "";
  add(t, team, id);
  return true;
}
export function reroll(t: Tournament, team: Team) {
  if (t.phase !== "prepare" || team.gold < 2) return false;
  team.gold -= 2;
  roll(t, team);
  return true;
}
export function train(t: Tournament, team: Team) {
  if (t.phase !== "prepare" || team.gold < 4 || team.level >= 3) return false;
  team.gold -= 4;
  team.xp += 4;
  const needed = team.level === 1 ? 4 : 8;
  if (team.xp >= needed) {
    team.xp -= needed;
    team.level++;
  }
  return true;
}
export function sell(t: Tournament, team: Team, uid: string) {
  if (t.phase !== "prepare") return false;
  const p = team.roster.find((p) => p.uid === uid);
  if (!p || (active(team).length === 1 && p.slot !== null)) return false;
  team.gold += sellValue(p);
  team.roster = team.roster.filter((x) => x !== p);
  return true;
}
export function place(
  t: Tournament,
  team: Team,
  uid: string,
  slot: number | null,
) {
  if (
    t.phase !== "prepare" ||
    (slot !== null && (!Number.isInteger(slot) || slot < 0 || slot >= 15))
  )
    return false;
  const p = team.roster.find((p) => p.uid === uid);
  if (!p) return false;
  const occupied = team.roster.find((x) => x.slot === slot && slot !== null);
  if (
    p.slot === null &&
    slot !== null &&
    !occupied &&
    active(team).length >= capacity(team)
  )
    return false;
  if (slot === null && p.slot !== null && active(team).length === 1)
    return false;
  const old = p.slot;
  p.slot = slot;
  if (occupied && occupied !== p) occupied.slot = old;
  return true;
}
export function createTournament(
  seed: number,
  starter: Starter = "street",
  court: Court = "beach",
): Tournament {
  const schedule = roundRobin();
  const t: Tournament = {
    version: 1,
    seed: seed >>> 0,
    rng: seed >>> 0,
    nextUid: 1,
    round: 0,
    stage: "league",
    phase: "prepare",
    teams: [],
    schedule,
    fixtures: schedule[0],
    history: [],
    results: [],
    seeds: [],
    champion: null,
    locked: false,
  };
  const names = [
    "Your crew",
    "Cage Union",
    "Pine City",
    "Skyline Five",
    "Southside",
    "Campus Club",
    "Metro Stars",
    "Old Town",
  ];
  const courts: Court[] = ["beach", "cage", "forest", "rooftop"];
  for (let i = 0; i < 8; i++) {
    const team: Team = {
      id: i,
      name: names[i],
      court: i ? courts[i % 4] : court,
      roster: [],
      gold: 10,
      level: 1,
      xp: 0,
      shop: [],
      offense: (["motion", "shoot", "rim"] as Offense[])[i % 3],
      defense: (["man", "zone23", "zone32", "press"] as Defense[])[i % 4],
      coach: (["balanced", "architect", "stopper"] as Coach[])[i % 3],
      wins: 0,
      losses: 0,
      diff: 0,
      tie: random(t),
    };
    t.teams.push(team);
    const ids =
      i === 0
        ? STARTERS[starter].ids
        : [
            ["swish", "handle", "brick"],
            ["jinx", "radar", "bounce"],
            ["swish", "rocket", "brick"],
            ["jinx", "handle", "brick"],
          ][(i - 1) % 4];
    ids.forEach((id, j) => add(t, team, id, [6, 1, 12][j]));
  }
  for (const team of t.teams) roll(t, team);
  prepareBots(t);
  return t;
}
export function prepareBots(t: Tournament) {
  for (const team of t.teams.slice(1)) {
    if (
      t.stage !== "league" &&
      !t.fixtures.some((f) => f.home === team.id || f.away === team.id)
    )
      continue;
    if (t.round >= 1 && team.level < 3 && team.gold >= 10) train(t, team);
    for (let cycle = 0; cycle < 3; cycle++) {
      const ranked = team.shop
        .map((id, index) => {
          const a = PLAYER[id];
          if (!a) return { index, value: -99 };
          const count = team.roster.filter(
            (p) => p.id === id && p.star === 1,
          ).length;
          const role =
            team.offense === "shoot"
              ? a.trait === "shooter"
              : team.offense === "rim"
                ? a.trait === "slasher"
                : a.trait === "playmaker";
          return {
            index,
            value: count * 4 + a.cost + (role ? 2 : 0) + random(t),
          };
        })
        .sort((a, b) => b.value - a.value);
      for (const x of ranked) {
        if (team.gold < 3) break;
        buy(t, team, x.index);
      }
      if (team.gold < 6) break;
      reroll(t, team);
    }
    const ranked = [...team.roster].sort(
      (a, b) =>
        b.star * 4 + PLAYER[b.id].cost - (a.star * 4 + PLAYER[a.id].cost),
    );
    team.roster.forEach((p) => (p.slot = null));
    ranked
      .slice(0, capacity(team))
      .forEach((p, j) => (p.slot = [6, 1, 12, 3, 14][j]));
    while (team.roster.length > 9) {
      const p = team.roster.find((x) => x.slot === null);
      if (!p) break;
      sell(t, team, p.uid);
    }
    const rival = t.fixtures.find(
      (f) => f.home === team.id || f.away === team.id,
    );
    if (rival && t.round > 0) {
      const other = t.teams[rival.home === team.id ? rival.away : rival.home];
      const lineup = active(other);
      team.defense =
        lineup.filter((p) => PLAYER[p.id].trait === "shooter").length >= 2
          ? "zone32"
          : lineup.filter((p) => PLAYER[p.id].position === "Big").length >= 2
            ? "zone23"
            : team.id % 2
              ? "press"
              : "man";
    }
  }
}
export function startRound(t: Tournament) {
  if (t.phase !== "prepare" || active(t.teams[0]).length === 0) return false;
  t.phase = "live";
  return true;
}
export function finishRound(t: Tournament, results: GameResult[]) {
  if (t.phase !== "live" || results.length !== t.fixtures.length) return false;
  if (
    !t.fixtures.every(
      (f) =>
        results.filter(
          (r) =>
            r.home === f.home &&
            r.away === f.away &&
            r.score.every((x) => Number.isInteger(x) && x >= 0) &&
            r.score[0] !== r.score[1] &&
            r.winner === (r.score[0] > r.score[1] ? r.home : r.away),
        ).length === 1,
    )
  )
    return false;
  t.results = results;
  t.history.push(results);
  if (t.stage === "league")
    for (const r of results) {
      const h = t.teams[r.home],
        a = t.teams[r.away];
      const d = Math.max(-5, Math.min(5, r.score[0] - r.score[1]));
      h.diff += d;
      a.diff -= d;
      const winner = t.teams[r.winner],
        loser = t.teams[r.winner === r.home ? r.away : r.home];
      winner.wins++;
      loser.losses++;
    }
  t.phase = "results";
  if (t.stage === "final") {
    t.champion = results[0].winner;
    t.phase = "finished";
  }
  return true;
}
export function nextRound(t: Tournament) {
  if (t.phase !== "results") return false;
  if (t.stage === "league" && t.round < 6) {
    t.round++;
    t.fixtures = t.schedule[t.round];
  } else if (t.stage === "league") {
    t.seeds = standings(t).map((x) => x.id);
    t.stage = "semifinal";
    t.round = 7;
    t.fixtures = [
      { home: t.seeds[0], away: t.seeds[3] },
      { home: t.seeds[1], away: t.seeds[2] },
    ];
  } else {
    const winners = t.results
      .map((r) => r.winner)
      .sort((a, b) => t.seeds.indexOf(a) - t.seeds.indexOf(b));
    t.stage = "final";
    t.round = 8;
    t.fixtures = [{ home: winners[0], away: winners[1] }];
  }
  t.results = [];
  t.phase = "prepare";
  for (const team of t.teams) {
    if (
      t.stage !== "league" &&
      !t.fixtures.some((f) => f.home === team.id || f.away === team.id)
    )
      continue;
    team.gold += 8 + Math.min(3, Math.floor(team.gold / 10));
    if (!(team.id === 0 && t.locked)) roll(t, team);
  }
  t.locked = false;
  prepareBots(t);
  return true;
}
export function roundLabel(t: Tournament) {
  return t.stage === "league"
    ? `LEAGUE · ROUND ${t.round + 1} / 7`
    : t.stage === "semifinal"
      ? "PLAYOFF SEMIFINALS"
      : "CHAMPIONSHIP FINAL";
}
export function saveTournament(t: Tournament) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(t));
    return true;
  } catch {
    return false;
  }
}
export function validateTournament(x: unknown): x is Tournament {
  if (!x || typeof x !== "object") return false;
  const t = x as Tournament;
  if (
    t.version !== 1 ||
    !Number.isInteger(t.seed) ||
    !Number.isInteger(t.rng) ||
    !Number.isInteger(t.nextUid) ||
    !Number.isInteger(t.round) ||
    t.round < 0 ||
    t.round > 8 ||
    !["league", "semifinal", "final"].includes(t.stage) ||
    !["prepare", "live", "results", "finished"].includes(t.phase) ||
    !Array.isArray(t.teams) ||
    t.teams.length !== 8
  )
    return false;
  const uids = new Set<string>();
  for (let i = 0; i < 8; i++) {
    const a = t.teams[i];
    if (
      !a ||
      a.id !== i ||
      typeof a.name !== "string" ||
      !["beach", "cage", "forest", "rooftop"].includes(a.court) ||
      !["motion", "shoot", "rim"].includes(a.offense) ||
      !["man", "zone23", "zone32", "press"].includes(a.defense) ||
      !["balanced", "architect", "stopper"].includes(a.coach) ||
      !Number.isInteger(a.gold) ||
      a.gold < 0 ||
      a.gold > 10000 ||
      ![1, 2, 3].includes(a.level) ||
      !Number.isFinite(a.xp) ||
      !Number.isFinite(a.tie) ||
      !Number.isFinite(a.wins) ||
      !Number.isFinite(a.losses) ||
      !Number.isFinite(a.diff) ||
      !Array.isArray(a.shop) ||
      a.shop.length > 5 ||
      !a.shop.every((id) => id === "" || Object.hasOwn(PLAYER, id)) ||
      !Array.isArray(a.roster) ||
      a.roster.length > 12
    )
      return false;
    const slots = new Set<number>();
    for (const p of a.roster) {
      if (
        !p ||
        !Object.hasOwn(PLAYER, p.id) ||
        typeof p.uid !== "string" ||
        uids.has(p.uid) ||
        !/^p[1-9][0-9]*$/.test(p.uid) ||
        Number(p.uid.slice(1)) >= t.nextUid ||
        ![1, 2, 3].includes(p.star) ||
        (p.slot !== null &&
          (!Number.isInteger(p.slot) ||
            p.slot < 0 ||
            p.slot >= 15 ||
            slots.has(p.slot)))
      )
        return false;
      uids.add(p.uid);
      if (p.slot !== null) slots.add(p.slot);
    }
    if (slots.size < 1 || slots.size > capacity(a)) return false;
  }
  const validFixtures = (fs: Fixture[]) =>
    Array.isArray(fs) &&
    fs.length > 0 &&
    fs.length <= 4 &&
    fs.every(
      (f) =>
        f &&
        Number.isInteger(f.home) &&
        Number.isInteger(f.away) &&
        f.home >= 0 &&
        f.home < 8 &&
        f.away >= 0 &&
        f.away < 8 &&
        f.home !== f.away,
    ) &&
    new Set(fs.flatMap((f) => [f.home, f.away])).size === fs.length * 2;
  if (
    !Array.isArray(t.schedule) ||
    t.schedule.length !== 7 ||
    !t.schedule.every(validFixtures) ||
    !validFixtures(t.fixtures) ||
    !Array.isArray(t.seeds) ||
    !t.seeds.every((id) => Number.isInteger(id) && id >= 0 && id < 8) ||
    !Array.isArray(t.history) ||
    !Array.isArray(t.results) ||
    typeof t.locked !== "boolean"
  )
    return false;
  const validResults = (rs: GameResult[]) =>
    Array.isArray(rs) &&
    rs.every(
      (r) =>
        r &&
        Number.isInteger(r.home) &&
        r.home >= 0 &&
        r.home < 8 &&
        Number.isInteger(r.away) &&
        r.away >= 0 &&
        r.away < 8 &&
        [r.home, r.away].includes(r.winner) &&
        Array.isArray(r.score) &&
        r.score.length === 2 &&
        r.score.every((n) => Number.isInteger(n) && n >= 0) &&
        r.home !== r.away &&
        r.score[0] !== r.score[1] &&
        r.winner === (r.score[0] > r.score[1] ? r.home : r.away) &&
        Array.isArray(r.stats) &&
        r.stats.length === 2 &&
        r.stats.every(
          (s) =>
            s &&
            [
              "attempts",
              "made",
              "threes",
              "passes",
              "assists",
              "steals",
              "blocks",
              "rebounds",
              "offensiveRebounds",
            ].every(
              (k) =>
                Number.isInteger(s[k as keyof TeamStats]) &&
                s[k as keyof TeamStats] >= 0,
            ),
        ) &&
        Array.isArray(r.events) &&
        r.events.every((e) => typeof e === "string"),
    );
  return (
    (t.stage === "league"
      ? t.round < 7
      : t.stage === "semifinal"
        ? t.round === 7
        : t.round === 8) &&
    (t.phase !== "finished" || t.stage === "final") &&
    t.history.length ===
      t.round + (t.phase === "results" || t.phase === "finished" ? 1 : 0) &&
    (t.phase === "prepare" || t.phase === "live"
      ? t.results.length === 0
      : t.results.length === t.fixtures.length) &&
    t.history.every(validResults) &&
    validResults(t.results) &&
    (t.stage === "league" ||
      (t.seeds.length === 8 && new Set(t.seeds).size === 8)) &&
    (t.phase !== "finished" ||
      (t.champion !== null && t.champion >= 0 && t.champion < 8))
  );
}
export function restoreTournament(): Tournament | null {
  try {
    const x = JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null");
    if (!validateTournament(x)) return null;
    if (x.phase === "live") x.phase = "prepare";
    return x;
  } catch {
    return null;
  }
}
