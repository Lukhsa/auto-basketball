import {
  Augment,
  Coach,
  Support,
  Owned,
  Side,
  UNITS,
  UnitDef,
  seeded,
  synergy,
  tier,
  clamp,
  RIVALS,
  ROSTER,
  FIXED_DT,
} from "./data";
import type { Run, RoundResult } from "./state";
export interface TeamConfig {
  units: Owned[];
  coach: Coach | null;
  support: Support | null;
  supportRow: number;
  augments: Augment[];
  name: string;
}
export interface Fighter {
  id: string;
  owned: Owned;
  def: UnitDef;
  side: Side;
  x: number;
  z: number;
  charge: number;
  interval: number;
  assistTimer: number;
  stealTimer: number;
  blockReady: number;
  boost: number;
  heat: number;
  shotCount: number;
  action: string;
  actionUntil: number;
  stats: {
    points: number;
    attempts: number;
    made: number;
    blocks: number;
    rebounds: number;
    assists: number;
    steals: number;
  };
}
export interface Shot {
  id: number;
  from: string;
  side: Side;
  x: number;
  z: number;
  toX: number;
  toZ: number;
  born: number;
  arrival: number;
  accuracy: number;
  points: number;
  dunk: boolean;
  putback: boolean;
}
export interface SimEvent {
  time: number;
  type:
    | "shot"
    | "score"
    | "miss"
    | "block"
    | "rebound"
    | "assist"
    | "steal"
    | "rally"
    | "end";
  side: Side;
  actor: string;
  target?: string;
  points?: number;
  text: string;
}
export interface Battle {
  seed: number;
  time: number;
  remaining: number;
  scores: [number, number];
  fighters: Fighter[];
  shots: Shot[];
  events: SimEvent[];
  teams: [TeamConfig, TeamConfig];
  done: boolean;
  winner: Side | null;
  shotId: number;
  rng: () => number;
  hype: [number, number];
  maxTime: number;
  target: number;
  overtime: boolean;
}
export function homeTeam(run: Run): TeamConfig {
  return {
    units: run.roster.filter((u) => u.deployed).map((u) => ({ ...u })),
    coach: run.coach,
    support: run.support,
    supportRow: run.supportRow,
    augments: [...run.augments],
    name: "Your crew",
  };
}
export function enemyTeam(run: Run, archetype?: string): TeamConfig {
  const round = run.round,
    rng = seeded(run.seed + round * 379);
  const archetypes = [
    ["swish", "handle", "brick", "radar", "atlas", "maestro"],
    ["sky", "zip", "bounce", "spring", "velvet", "nova"],
    ["radar", "jinx", "bounce", "lock", "warden", "ghost"],
    ["ace", "handle", "brick", "lock", "maestro", "atlas"],
  ];
  const n = archetype
    ? ["balanced", "air", "hustle", "pro"].indexOf(archetype)
    : Math.floor(rng() * 4);
  const pool = archetypes[Math.max(0, n)];
  const size = round === 1 ? 2 : Math.min(6, 3 + Math.floor((round - 1) / 3));
  const units: Owned[] = pool.slice(0, size).map((id, i) => {
    if (round <= 2 && UNITS[id].cost > 1) {
      id = (
        {
          shooter: "swish",
          playmaker: "handle",
          center: "brick",
          rebounder: "bounce",
          thief: "jinx",
          defender: "brick",
          dunker: "sky",
        } as const
      )[UNITS[id].role];
    }
    const role = UNITS[id].role;
    const row = [1, 3, 4, 0, 2, 5][i];
    let col =
      role === "center" || role === "defender"
        ? 1
        : role === "playmaker"
          ? 3
          : role === "shooter"
            ? 2
            : 5;
    return {
      uid: "e" + i,
      def: id,
      star:
        round >= 12 && i === 0
          ? 3
          : round >= 4 && i < Math.floor(round / 2)
            ? 2
            : 1,
      col,
      row,
      deployed: true,
    };
  });
  return {
    units,
    coach:
      round >= 5
        ? (["professor", "hype", "grinder", "gambler"] as Coach[])[
            Math.max(0, n)
          ]
        : null,
    support: round >= 8 ? (n % 2 ? "mascot" : "superfan") : null,
    supportRow: 2,
    augments: round >= 7 ? ["quick"] : [],
    name: RIVALS[Math.min(7, Math.floor((round - 1) / 2))],
  };
}
export function makeBattle(
  home: TeamConfig,
  enemy: TeamConfig,
  seed: number,
): Battle {
  const rng = seeded(seed);
  const b: Battle = {
    seed,
    time: 0,
    remaining: 40,
    scores: [0, 0],
    fighters: [],
    shots: [],
    events: [],
    teams: [home, enemy],
    done: false,
    winner: null,
    shotId: 0,
    rng,
    hype: [0, 0],
    maxTime: 40,
    target: 21,
    overtime: false,
  };
  for (const side of [0, 1] as Side[]) {
    const t = b.teams[side];
    const syn = synergy(t.units);
    for (const owned of t.units) {
      const def = UNITS[owned.def];
      let speed =
        1 +
        0.06 * tier(syn.street) +
        (owned.star - 1) * 0.17 +
        (t.augments.includes("quick") ? 0.1 : 0) +
        (t.coach === "gambler" ? 0.16 : 0);
      if (def.role === "dunker")
        speed += (t.augments.includes("rim") ? 0.15 : 0) + owned.col * 0.025;
      const interval = def.interval / speed;
      const x = side === 0 ? owned.col : 11 - owned.col;
      b.fighters.push({
        id: owned.uid,
        owned: { ...owned },
        def,
        side,
        x,
        z: owned.row,
        charge:
          rng() * 0.9 +
          (t.augments.includes("spark") ? 1.2 : 0) +
          (def.id === "rocket" ? 2 : 0),
        interval,
        assistTimer: 2.4 + rng() * 0.5,
        stealTimer: 3.5 + rng(),
        blockReady: 0,
        boost: 0,
        heat: 0,
        shotCount: 0,
        action: "idle",
        actionUntil: 0,
        stats: {
          points: 0,
          attempts: 0,
          made: 0,
          blocks: 0,
          rebounds: 0,
          assists: 0,
          steals: 0,
        },
      });
    }
  }
  return b;
}
function distance(a: { x: number; z: number }, c: { x: number; z: number }) {
  return Math.hypot(a.x - c.x, a.z - c.z);
}
function team(b: Battle, u: Fighter) {
  return b.fighters.filter((v) => v.side === u.side);
}
function other(side: Side): Side {
  return side === 0 ? 1 : 0;
}
function event(b: Battle, e: Omit<SimEvent, "time">) {
  b.events.push({ ...e, time: b.time });
}
function act(b: Battle, u: Fighter, action: string, seconds = 0.5) {
  u.action = action;
  u.actionUntil = b.time + seconds;
}
function shot(b: Battle, u: Fighter, putback = false, encore = false) {
  const t = b.teams[u.side],
    syn = synergy(t.units);
  let accuracy =
    u.def.accuracy +
    (u.owned.star - 1) * 0.08 +
    0.04 * tier(syn.pro) +
    u.boost +
    u.heat -
    (t.coach === "gambler" ? 0.07 : 0);
  u.boost = 0;
  const d = Math.hypot((u.side === 0 ? 11.7 : -0.7) - u.x, 2.5 - u.z);
  const role = u.def.role;
  const dunk = role === "dunker" || (putback && u.def.id === "spring");
  if (!dunk) accuracy -= Math.max(0, d - u.def.range) * 0.025;
  if (t.augments.includes("range") && role === "shooter") accuracy += 0.09;
  if (u.def.id === "swish" && (u.shotCount + 1) % 3 === 0) accuracy += 0.18;
  const contests = b.fighters.filter(
    (v) => v.side !== u.side && v.def.role === "defender" && distance(u, v) < 3,
  ).length;
  const screens = team(b, u).filter(
    (v) =>
      v.id !== u.id &&
      (v.def.role === "center" || v.def.role === "defender") &&
      distance(u, v) < 2.5,
  ).length;
  accuracy -= Math.max(0, contests - screens) * 0.09;
  if (putback) accuracy += 0.16 + (t.coach === "grinder" ? 0.1 : 0);
  let points = role === "shooter" && u.owned.col <= 2 ? 3 : 2;
  if (u.def.id === "nova" && (u.shotCount + 1) % 3 === 0) points = 3;
  const travel = dunk ? 1.05 : Math.max(0.65, Math.min(1.35, d * 0.1));
  b.shots.push({
    id: b.shotId++,
    from: u.id,
    side: u.side,
    x: u.x,
    z: u.z,
    toX: u.side === 0 ? 11.7 : -0.7,
    toZ: 2.5,
    born: b.time + (encore ? 0.35 : 0),
    arrival: b.time + travel + (encore ? 0.35 : 0),
    accuracy: clamp(accuracy, 0.18, 0.96),
    points,
    dunk,
    putback,
  });
  u.stats.attempts++;
  if (!encore) {
    u.shotCount++;
    act(b, u, dunk ? "dunk" : "shoot", dunk ? 1.3 : 0.55);
  }
  event(b, {
    type: "shot",
    side: u.side,
    actor: u.id,
    points,
    text: putback
      ? `${u.def.name} goes for a putback.`
      : `${u.def.name} ${dunk ? "attacks the rim" : "shoots for " + points}.`,
  });
  if (u.def.id === "velvet" && u.shotCount % 4 === 0 && !encore && !putback)
    shot(b, u, false, true);
}
function resolve(b: Battle, s: Shot) {
  const u = b.fighters.find((f) => f.id === s.from)!;
  const attackers = team(b, u);
  const enemy = b.fighters.filter((v) => v.side !== s.side);
  let blocker: Fighter | undefined;
  const defense = enemy
    .filter(
      (v) =>
        v.blockReady <= b.time &&
        (v.def.role === "center" || v.def.role === "defender"),
    )
    .sort((a, c) => a.owned.col - c.owned.col);
  for (const d of defense) {
    const nearRim = 1 - d.owned.col / 7;
    const screen = attackers.some(
      (a) =>
        a.id !== u.id &&
        (a.def.role === "center" || a.def.role === "defender") &&
        distance(a, u) < 2.5,
    );
    let chance =
      d.def.block * (0.35 + 0.5 * nearRim) +
      (d.owned.star - 1) * 0.035 +
      (b.teams[d.side].augments.includes("wall") ? 0.12 : 0);
    if (screen) chance *= 0.78;
    if (s.dunk) chance *= 0.72;
    if (b.rng() < chance) {
      blocker = d;
      break;
    }
  }
  if (blocker) {
    u.heat = 0;
    const d = blocker;
    d.stats.blocks++;
    const h = tier(synergy(b.teams[d.side].units).hustle);
    d.blockReady = b.time + (d.def.id === "lock" ? 2.1 : 3) / (1 + h * 0.12);
    act(b, d, "block", 0.7);
    event(b, {
      type: "block",
      side: d.side,
      actor: d.id,
      target: u.id,
      text: `${d.def.name} blocks ${u.def.name}!`,
    });
    if (d.def.id === "warden") u.charge = Math.max(-1, u.charge - 1);
    if (d.def.id === "atlas") {
      const ally = team(b, d)
        .filter((x) => x.id !== d.id)
        .sort((a, c) => distance(a, d) - distance(c, d))[0];
      if (ally) ally.charge += 1;
    }
    miss(b, u, s, true);
    return;
  }
  if (b.rng() < s.accuracy) {
    b.scores[s.side] += s.points;
    u.stats.points += s.points;
    u.stats.made++;
    u.heat = u.def.id === "ace" ? Math.min(0.2, u.heat + 0.04) : 0;
    act(b, u, "score", 0.5);
    event(b, {
      type: "score",
      side: s.side,
      actor: u.id,
      points: s.points,
      text: `${u.def.name} +${s.points}${s.dunk ? " DUNK!" : ""}`,
    });
    const t = b.teams[s.side];
    if (s.dunk) {
      const syn = tier(synergy(t.units).showtime);
      const boost =
        (syn ? [0, 0.4, 0.7, 1][syn] : 0) +
        (t.coach === "hype" ? 0.5 : 0) +
        (u.def.id === "nova" && s.points === 3 ? 0.4 : 0);
      attackers.forEach((v) => {
        if (v.id !== u.id) v.charge += boost;
      });
    }
    if (t.support === "mascot" && ++b.hype[s.side] >= 4) {
      b.hype[s.side] = 0;
      attackers.forEach((v) => (v.charge += 1.5));
      event(b, {
        type: "rally",
        side: s.side,
        actor: "support" + s.side,
        text: "MASCOT RALLY — team charge!",
      });
    }
    if (t.support === "superfan") {
      const favorite = attackers
        .slice()
        .sort(
          (a, c) =>
            Math.abs(a.z - t.supportRow) - Math.abs(c.z - t.supportRow) ||
            c.owned.col - a.owned.col,
        )[0];
      if (favorite?.id === u.id) u.charge += 1;
    }
  } else {
    u.heat = 0;
    event(b, {
      type: "miss",
      side: s.side,
      actor: u.id,
      text: `${u.def.name} misses.`,
    });
    miss(b, u, s, false);
  }
}
function miss(b: Battle, u: Fighter, s: Shot, blocked: boolean) {
  if (s.putback) return;
  const t = b.teams[s.side];
  const syn = tier(synergy(t.units).hustle);
  const options = team(b, u)
    .filter((v) => v.def.role === "rebounder" || v.def.role === "center")
    .sort((a, c) => c.def.rebound - a.def.rebound);
  for (const r of options) {
    let chance =
      r.def.rebound * 0.55 +
      r.owned.col * 0.025 +
      (r.owned.star - 1) * 0.04 +
      [0, 0.1, 0.18, 0.26][syn] +
      (t.coach === "grinder" ? 0.15 : 0) +
      (t.augments.includes("glass") ? 0.14 : 0);
    if (blocked) chance *= 0.55;
    if (b.rng() < Math.min(0.83, chance)) {
      r.stats.rebounds++;
      act(b, r, "rebound", 0.6);
      event(b, {
        type: "rebound",
        side: s.side,
        actor: r.id,
        target: u.id,
        text: `${r.def.name} recovers — second chance!`,
      });
      shot(b, r, true);
      return;
    }
  }
}
export function step(b: Battle, dt = FIXED_DT) {
  if (b.done) return;
  b.time += dt;
  b.remaining = Math.max(0, b.maxTime - b.time);
  for (const u of b.fighters) {
    u.charge += dt;
    if (u.actionUntil < b.time) u.action = "idle";
    if (u.def.role === "playmaker") {
      u.assistTimer -= dt;
      if (u.assistTimer <= 0) {
        u.assistTimer += 3;
        const near = team(b, u)
          .filter((v) => v.id !== u.id && distance(v, u) <= 3.1)
          .sort((a, c) => c.interval - c.charge - (a.interval - a.charge));
        const targets = near.slice(0, u.def.id === "zip" ? 2 : 1);
        for (const v of targets) {
          const t = b.teams[u.side];
          const amount =
            (1.1 *
              (1 + (u.owned.star - 1) * 0.25) *
              (t.augments.includes("chemistry") ? 1.35 : 1)) /
            (u.def.id === "zip" ? 1.4 : 1);
          v.charge += amount;
          v.boost = Math.max(
            v.boost,
            (u.def.id === "maestro" ? 0.08 : 0) +
              (t.coach === "professor" ? 0.1 : 0),
          );
          u.stats.assists++;
          act(b, u, "pass");
          event(b, {
            type: "assist",
            side: u.side,
            actor: u.id,
            target: v.id,
            text: `${u.def.name} charges ${v.def.name}.`,
          });
        }
      }
    }
    if (u.def.role === "thief") {
      u.stealTimer -= dt;
      if (u.stealTimer <= 0) {
        u.stealTimer += 5;
        const rival = b.fighters
          .filter((v) => v.side !== u.side && distance(v, u) < 7)
          .sort((a, c) => distance(a, u) - distance(c, u))[0];
        if (rival) {
          const amount = 1.5 + (u.owned.star - 1) * 0.25;
          rival.charge = Math.max(-1, rival.charge - amount);
          if (u.def.id === "ghost") u.charge += amount;
          u.stats.steals++;
          act(b, u, "steal");
          act(b, rival, "stun");
          event(b, {
            type: "steal",
            side: u.side,
            actor: u.id,
            target: rival.id,
            text: `${u.def.name} steals ${rival.def.name}’s charge.`,
          });
        }
      }
    }
    if (u.charge >= u.interval) {
      u.charge -= u.interval;
      shot(b, u);
    }
  }
  const arriving = b.shots.filter((s) => s.arrival <= b.time);
  b.shots = b.shots.filter((s) => s.arrival > b.time);
  for (const s of arriving) resolve(b, s);
  if (
    b.scores[0] >= b.target ||
    b.scores[1] >= b.target ||
    b.time >= b.maxTime
  ) {
    if (b.scores[0] === b.scores[1] && !b.overtime) {
      b.maxTime = b.time + 8;
      b.overtime = true;
      b.target = 999;
    } else {
      b.done = true;
      b.winner =
        b.scores[0] === b.scores[1] ? null : b.scores[0] > b.scores[1] ? 0 : 1;
      event(b, {
        type: "end",
        side: b.winner ?? 0,
        actor: "",
        text:
          b.winner === null
            ? "Draw"
            : b.winner === 0
              ? "Round won"
              : "Round lost",
      });
    }
  }
}
export function result(b: Battle): RoundResult {
  const win = b.winner === 0,
    draw = b.winner === null;
  return {
    win,
    draw,
    home: b.scores[0],
    away: b.scores[1],
    damage: win
      ? 0
      : draw
        ? 8
        : Math.min(28, 12 + Math.max(0, b.scores[1] - b.scores[0])),
    opponent: b.teams[1].name,
    duration: b.time,
    stats: b.fighters
      .filter((u) => u.side === 0)
      .map((u) => ({ name: u.def.name, ...u.stats })),
  };
}
export function playToEnd(b: Battle) {
  let guard = 0;
  while (!b.done && guard++ < 2000) step(b);
  if (!b.done) throw Error("Battle failed to terminate");
  return result(b);
}
