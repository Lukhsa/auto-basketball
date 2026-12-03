import { PLAYER, clamp, random } from "./data";
import {
  active,
  combinations,
  type Team,
  type Piece,
  type GameResult,
  type TeamStats,
} from "./tournament";
export const DT = 0.05;
export interface Actor {
  uid: string;
  id: string;
  star: number;
  slot: number;
  side: 0 | 1;
  x: number;
  z: number;
  tx: number;
  tz: number;
  facing: number;
  action: string;
  until: number;
  shots: number;
  energy: number;
}
export interface Ball {
  phase: "held" | "pass" | "windup" | "shot" | "loose" | "inbound";
  holder: string;
  from: string;
  target: string;
  x: number;
  z: number;
  y: number;
  sx: number;
  sz: number;
  ex: number;
  ez: number;
  start: number;
  end: number;
  made: boolean;
  points: number;
  blocked: boolean;
}
export interface Event {
  time: number;
  text: string;
  side: 0 | 1;
  kind: string;
  x: number;
  z: number;
}
export interface Match {
  seed: number;
  rng: number;
  teams: [Team, Team];
  actors: Actor[];
  time: number;
  tick: number;
  duration: number;
  deadline: number;
  overtime: boolean;
  sudden: boolean;
  done: boolean;
  score: [number, number];
  possession: 0 | 1;
  shotClock: number;
  holdTime: number;
  passes: number;
  lastPass: string;
  assistUntil: number;
  putback: boolean;
  ball: Ball;
  stats: [TeamStats, TeamStats];
  events: Event[];
  winner: number | null;
  nextDecision: number;
  nextSteal: number;
}
const stats = (): TeamStats => ({
  attempts: 0,
  made: 0,
  threes: 0,
  passes: 0,
  assists: 0,
  steals: 0,
  blocks: 0,
  rebounds: 0,
  offensiveRebounds: 0,
});
export const dist = (
  a: { x: number; z: number },
  b: { x: number; z: number },
) => Math.hypot(a.x - b.x, a.z - b.z);
export const direction = (s: number) => (s === 0 ? 1 : -1);
export const basket = (s: number) => ({ x: direction(s) * 7.3, z: 0 });
function actor(p: Piece, side: 0 | 1): Actor {
  const d = direction(side),
    col = Math.floor(p.slot! / 5),
    row = p.slot! % 5;
  return {
    uid: p.uid,
    id: p.id,
    star: p.star,
    slot: p.slot!,
    side,
    x: d * (-6 + col * 1.5),
    z: (row - 2) * 1.45,
    tx: 0,
    tz: 0,
    facing: d,
    action: "idle",
    until: 0,
    shots: 0,
    energy: 0,
  };
}
function event(
  m: Match,
  text: string,
  side: 0 | 1,
  kind: string,
  a: { x: number; z: number },
) {
  m.events.push({ time: m.time, text, side, kind, x: a.x, z: a.z });
}
function owner(m: Match) {
  return m.actors.find((a) => a.uid === m.ball.holder)!;
}
function sideActors(m: Match, s: number) {
  return m.actors.filter((a) => a.side === s);
}
function getHolder(m: Match, s: 0 | 1) {
  return [...sideActors(m, s)].sort(
    (a, b) => PLAYER[b.id].passing - PLAYER[a.id].passing,
  )[0];
}
function take(m: Match, a: Actor, reset = true) {
  m.possession = a.side;
  m.ball.phase = "held";
  m.ball.holder = a.uid;
  m.holdTime = 0;
  m.ball.x = a.x;
  m.ball.z = a.z;
  m.ball.y = 0.8;
  if (reset) {
    m.shotClock = 0;
    m.passes = 0;
    m.lastPass = "";
    m.assistUntil = 0;
    m.putback = false;
  }
}
function inbound(m: Match, s: 0 | 1, delay = 0.65) {
  m.possession = s;
  m.ball.phase = "inbound";
  m.ball.end = m.time + delay;
  m.ball.holder = getHolder(m, s).uid;
  m.shotClock = 0;
  m.passes = 0;
  m.lastPass = "";
  m.assistUntil = 0;
  m.putback = false;
}
export function createMatch(
  home: Team,
  away: Team,
  seed: number,
  duration = 45,
): Match {
  if (!active(home).length || !active(away).length)
    throw Error("Both teams need a lineup");
  const teams = structuredClone([home, away]) as [Team, Team];
  const actors = [
    ...active(teams[0]).map((p) => actor(p, 0)),
    ...active(teams[1]).map((p) => actor(p, 1)),
  ];
  const m: Match = {
    seed,
    rng: seed >>> 0,
    teams,
    actors,
    time: 0,
    tick: 0,
    duration,
    deadline: duration,
    overtime: false,
    sudden: false,
    done: false,
    score: [0, 0],
    possession: 0,
    shotClock: 0,
    holdTime: 0,
    passes: 0,
    lastPass: "",
    assistUntil: 0,
    putback: false,
    ball: {
      phase: "held",
      holder: actors[0].uid,
      from: "",
      target: "",
      x: 0,
      z: 0,
      y: 0.8,
      sx: 0,
      sz: 0,
      ex: 0,
      ez: 0,
      start: 0,
      end: 0,
      made: false,
      points: 2,
      blocked: false,
    },
    stats: [stats(), stats()],
    events: [],
    winner: null,
    nextDecision: 0,
    nextSteal: 0,
  };
  m.possession = random(m) < 0.5 ? 0 : 1;
  take(m, getHolder(m, m.possession));
  event(
    m,
    `${m.teams[m.possession].name} wins the tip`,
    m.possession,
    "tip",
    owner(m),
  );
  return m;
}
function bonus(
  m: Match,
  side: number,
  key: string,
  type: "origins" | "traits",
) {
  const n = combinations(m.teams[side])[type][key] ?? 0;
  return type === "traits" ? (n >= 2 ? 1 : 0) : n >= 3 ? 2 : n >= 2 ? 1 : 0;
}
function nearestDefender(m: Match, a: Actor) {
  return [...sideActors(m, 1 - a.side)].sort(
    (x, y) => dist(a, x) - dist(a, y),
  )[0];
}
function spacing(m: Match, a: Actor) {
  return dist(a, nearestDefender(m, a));
}
function ready(m: Match, a: Actor) {
  return (
    m.holdTime >
    (PLAYER[a.id].trait === "shooter" ? (a.id === "ace" ? 0.45 : 0.8) : 1.05)
  );
}
function targets(m: Match) {
  const attack = m.possession,
    d = direction(attack),
    h = owner(m),
    t = m.teams[attack],
    friends = sideActors(m, attack),
    defenders = sideActors(m, 1 - attack);
  const rebound = m.ball.phase === "shot" || m.ball.phase === "loose";
  for (let i = 0; i < friends.length; i++) {
    const a = friends[i],
      p = PLAYER[a.id],
      lane = ((a.slot % 5) - 2) * 1.3,
      depth = Math.floor(a.slot / 5) * 0.4;
    if (rebound) {
      a.tx = d * (p.position === "Big" ? 6.5 : 4.5);
      a.tz = clamp(lane * 0.55, -2, 2);
      a.action = a.until > m.time ? a.action : "rebound";
      continue;
    }
    if (m.ball.phase === "inbound") {
      a.tx = d * (-4 + depth);
      a.tz = lane;
      continue;
    }
    if (a.uid === h.uid) {
      const drive =
        t.offense === "rim" || p.trait === "slasher" || p.position === "Big";
      a.tx =
        d *
        (drive
          ? 6.4
          : p.trait === "playmaker" && m.passes < 2
            ? 1.8
            : 3.0 + depth * 0.3);
      a.tz = drive ? lane * 0.3 : lane * 0.9;
    } else if (p.position === "Big") {
      if (
        t.offense === "motion" &&
        h.x * d > 0 &&
        PLAYER[h.id].position !== "Big"
      ) {
        const def = nearestDefender(m, h);
        a.tx = def.x;
        a.tz = def.z + Math.sign(a.z - def.z || 1) * 0.45;
        a.action = "screen";
        a.until = m.time + 0.1;
      } else {
        a.tx = d * (t.offense === "rim" ? 5.9 : 5.1);
        a.tz = lane * 0.65;
      }
    } else {
      a.tx = d * (p.trait === "shooter" ? 2.7 + depth * 0.4 : 3.6 + depth);
      a.tz = lane;
      if (t.offense === "motion") {
        const cut = Math.sin(m.time * 0.9 + i * 2);
        a.tx += d * cut * 0.9;
        a.tz = clamp(lane + Math.cos(m.time * 0.7 + i) * 0.6, -3.4, 3.4);
      }
      if (t.offense === "rim" && p.trait === "slasher") {
        a.tx = d * 6;
        a.tz = lane * 0.5;
      }
    }
  }
  const scheme = m.teams[1 - attack].defense;
  for (let i = 0; i < defenders.length; i++) {
    const a = defenders[i];
    if (rebound) {
      a.tx = d * (PLAYER[a.id].position === "Big" ? 6.8 : 5.5);
      a.tz = (i - (defenders.length - 1) / 2) * 0.8;
      continue;
    }
    if (scheme === "man" || scheme === "press") {
      const target = friends[i % friends.length];
      a.tx = target.x + d * (scheme === "press" ? 0.35 : 0.8);
      a.tz = target.z;
      if (scheme === "press" && dist(a, h) < 3) {
        a.tx = h.x + d * 0.25;
        a.tz = h.z + (i % 2 ? 0.35 : -0.35);
      }
    } else {
      const upper =
        scheme === "zone32"
          ? Math.ceil(defenders.length * 0.6)
          : Math.floor(defenders.length * 0.4);
      const high = i < upper,
        count = high ? upper : defenders.length - upper,
        j = high ? i : i - upper;
      a.tx = d * (high ? 3.4 : 6.2);
      a.tz = count === 1 ? 0 : ((j / (count - 1)) * 2 - 1) * (high ? 2.4 : 1.9);
      if (dist(a, h) < 2.5) {
        a.tx = a.tx * 0.45 + (h.x + d * 0.65) * 0.55;
        a.tz = a.tz * 0.45 + h.z * 0.55;
      }
    }
  }
}
function move(m: Match) {
  targets(m);
  for (const a of m.actors) {
    if (m.ball.phase === "windup" && a.uid === m.ball.holder) continue;
    const dx = a.tx - a.x,
      dz = a.tz - a.z,
      n = Math.hypot(dx, dz);
    let speed = PLAYER[a.id].speed * (1 + (a.star - 1) * 0.025);
    if (a.side !== m.possession) {
      const screen = sideActors(m, m.possession).find(
        (s) => s.action === "screen" && dist(s, a) < 1.15,
      );
      if (screen) speed *= screen.id === "brick" ? 0.32 : 0.48;
    }
    if (n > 0.08) {
      a.x += (dx / n) * Math.min(n, speed * DT);
      a.z += (dz / n) * Math.min(n, speed * DT);
      if (a.until <= m.time) a.action = "run";
      a.facing = Math.atan2(dx, dz);
    } else if (a.until <= m.time) a.action = "idle";
    a.x = clamp(a.x, -7.4, 7.4);
    a.z = clamp(a.z, -3.5, 3.5);
    a.energy = clamp(m.holdTime / 1.1, 0, 1);
  }
  // Soft separation is deterministic and keeps bodies from stacking on one tile.
  for (let i = 0; i < m.actors.length; i++)
    for (let j = i + 1; j < m.actors.length; j++) {
      const a = m.actors[i],
        b = m.actors[j],
        dx = a.x - b.x,
        dz = a.z - b.z,
        n = Math.hypot(dx, dz);
      if (n < 0.56 && n > 0.001) {
        const push = (0.56 - n) * 0.24;
        a.x = clamp(a.x + (dx / n) * push, -7.4, 7.4);
        a.z = clamp(a.z + (dz / n) * push, -3.5, 3.5);
        b.x = clamp(b.x - (dx / n) * push, -7.4, 7.4);
        b.z = clamp(b.z - (dz / n) * push, -3.5, 3.5);
      }
    }
}
function pass(m: Match, a: Actor, b: Actor) {
  const ball = m.ball;
  Object.assign(ball, {
    phase: "pass",
    from: a.uid,
    target: b.uid,
    start: m.time,
    end: m.time + clamp(dist(a, b) / 13, 0.22, 0.6),
    sx: a.x,
    sz: a.z,
    ex: b.x,
    ez: b.z,
  });
  a.action = "pass";
  a.until = m.time + 0.5;
  m.stats[a.side].passes++;
  m.passes++;
  event(m, `${PLAYER[a.id].name} → ${PLAYER[b.id].name}`, a.side, "pass", a);
}
function windup(m: Match, a: Actor) {
  m.ball.phase = "windup";
  m.ball.end = m.time + 0.42;
  a.action =
    dist(a, basket(a.side)) < 1.8 && PLAYER[a.id].trait === "slasher"
      ? "dunk"
      : "shoot";
  a.until = m.time + 0.95;
}
function release(m: Match, a: Actor) {
  const p = PLAYER[a.id],
    goal = basket(a.side),
    range = dist(a, goal),
    def = nearestDefender(m, a),
    gap = dist(a, def),
    side = a.side,
    three = range >= 4.6,
    assisted = m.assistUntil >= m.time && !!m.lastPass;
  let contest = clamp((2.2 - gap) / 2.2, 0, 1) * PLAYER[def.id].defense * 0.32;
  if (def.id === "lock") contest *= 1.25;
  if (m.teams[1 - side].coach === "stopper") contest *= 1.2;
  contest *= 1 + 0.12 * bonus(m, 1 - side, "defender", "traits");
  if (a.id === "nova" && range < 3) contest *= 0.55;
  let chance =
    (range < 2.5 ? p.finishing : p.shooting) - contest + (a.star - 1) * 0.07;
  if (range > 4.6)
    chance -=
      Math.max(0, range - 4.6) * (a.id === "radar" ? 0.025 : 0.055) + 0.08;
  if (assisted)
    chance +=
      0.06 +
      bonus(m, side, "academy", "origins") * 0.04 +
      bonus(m, side, "playmaker", "traits") * 0.06;
  const passer = m.actors.find((x) => x.uid === m.lastPass);
  if (assisted && passer?.id === "handle") chance += 0.05;
  if (assisted && passer?.id === "maestro" && m.passes >= 2) chance += 0.06;
  if (range < 2.5)
    chance +=
      bonus(m, side, "street", "origins") * 0.04 +
      bonus(m, side, "slasher", "traits") * 0.06;
  if (gap > 1.7) chance += bonus(m, side, "association", "origins") * 0.04;
  if (m.passes >= 2) chance += bonus(m, side, "continental", "origins") * 0.04;
  if (three) chance += bonus(m, side, "shooter", "traits") * 0.05;
  if (m.teams[side].coach === "balanced") chance += 0.03;
  if (m.teams[side].coach === "architect" && assisted) chance += 0.08;
  if (a.id === "swish" && (a.shots + 1) % 3 === 0) chance += 0.12;
  if (a.id === "rocket" && range < 1.8) chance += 0.08;
  if (m.putback) chance += a.id === "bounce" ? 0.14 : 0.06;
  const blockChance =
    gap < 1.5 && range < 3.5
      ? PLAYER[def.id].defense * 0.13 +
        (def.id === "atlas" ? 0.12 : 0) +
        bonus(m, 1 - side, "anchor", "traits") * 0.04 +
        (m.teams[1 - side].coach === "stopper" ? 0.03 : 0)
      : 0;
  const blocked = random(m) < blockChance,
    made = !blocked && random(m) < clamp(chance, 0.12, 0.93);
  a.shots++;
  m.stats[side].attempts++;
  if (blocked) {
    m.stats[def.side].blocks++;
    def.action = "block";
    def.until = m.time + 0.7;
    event(m, `${PLAYER[def.id].name} blocks ${p.name}`, def.side, "block", def);
  }
  Object.assign(m.ball, {
    phase: "shot",
    start: m.time,
    end: m.time + (blocked ? 0.45 : 0.85),
    sx: a.x,
    sz: a.z,
    ex: goal.x,
    ez: goal.z,
    made,
    points: three ? 3 : 2,
    blocked,
  });
  event(
    m,
    `${p.name} ${three ? "from three" : range < 1.8 ? "at the rim" : "pulls up"}${assisted ? " · assisted" : ""}`,
    side,
    "shot",
    a,
  );
}
function resolveShot(m: Match) {
  const b = m.ball,
    side = m.possession,
    a = owner(m);
  if (b.made) {
    m.score[side] += b.points;
    m.stats[side].made++;
    if (b.points === 3) m.stats[side].threes++;
    if (m.assistUntil >= b.start && m.lastPass) m.stats[side].assists++;
    event(m, `${PLAYER[a.id].name} +${b.points}`, side, "score", basket(side));
    if (m.sudden) {
      m.done = true;
      m.winner = m.teams[side].id;
      return;
    }
    inbound(m, (1 - side) as 0 | 1);
  } else {
    event(
      m,
      b.blocked ? "Loose ball" : "Off the rim",
      side,
      "miss",
      basket(side),
    );
    b.phase = "loose";
    b.start = m.time;
    b.end = m.time + 0.55;
    b.ex = clamp(b.ex + (random(m) - 0.65) * 1.6, -7, 7);
    b.ez = (random(m) - 0.5) * 2.6;
  }
}
function rebound(m: Match) {
  const b = m.ball;
  let best = m.actors[0],
    score = -Infinity;
  for (const a of m.actors) {
    const p = PLAYER[a.id];
    const s =
      (p.position === "Big" ? 1.5 : 0.4) +
      (a.id === "bounce" ? 0.65 : 0) +
      bonus(m, a.side, "anchor", "traits") * 0.35 +
      (a.star - 1) * 0.25 -
      dist(a, { x: b.ex, z: b.ez }) * 0.5 +
      random(m) * 1.4;
    if (s > score) {
      score = s;
      best = a;
    }
  }
  const offensive = best.side === m.possession;
  m.stats[best.side].rebounds++;
  if (offensive) m.stats[best.side].offensiveRebounds++;
  take(m, best);
  m.putback = offensive;
  best.action = "rebound";
  best.until = m.time + 0.55;
  event(
    m,
    `${PLAYER[best.id].name} · ${offensive ? "offensive board" : "rebound"}`,
    best.side,
    "rebound",
    best,
  );
}
function decide(m: Match) {
  const a = owner(m),
    team = m.teams[a.side],
    range = dist(a, basket(a.side)),
    gap = spacing(m, a);
  if (m.holdTime < 0.5 || m.time >= m.deadline) return;
  if (m.time >= m.deadline - 0.65 || m.shotClock >= 6.5) {
    windup(m, a);
    return;
  }
  const passTarget = sideActors(m, a.side)
    .filter((x) => x !== a && x.x * direction(a.side) > -0.3)
    .sort((x, y) => {
      const value = (v: Actor) =>
        spacing(m, v) * 0.35 +
        (PLAYER[v.id].trait === "shooter" ? 0.6 : 0) +
        (PLAYER[v.id].trait === "slasher" && team.offense === "rim" ? 0.7 : 0) -
        dist(v, basket(a.side)) * 0.06;
      return value(y) - value(x);
    })[0];
  const shouldPass =
    team.offense === "motion"
      ? m.passes < 2 || gap < 1.3
      : team.offense === "rim"
        ? PLAYER[a.id].position === "Guard" && m.passes === 0
        : gap < 0.9;
  if (
    shouldPass &&
    passTarget &&
    m.holdTime > 0.75 &&
    m.passes < 4 &&
    dist(a, passTarget) > 1.2
  ) {
    pass(m, a, passTarget);
    return;
  }
  const canShoot =
    range < 2 ||
    (team.offense === "shoot" && range < 6.6) ||
    (team.offense === "motion" && m.passes >= 2 && range < 6) ||
    (m.holdTime > 2.1 && range < 5.7);
  if (canShoot && ready(m, a)) windup(m, a);
}
function clock(m: Match) {
  if (
    m.time < m.deadline ||
    m.ball.phase === "shot" ||
    m.ball.phase === "windup" ||
    m.ball.phase === "loose"
  )
    return;
  if (m.score[0] !== m.score[1]) {
    m.done = true;
    m.winner = m.teams[m.score[0] > m.score[1] ? 0 : 1].id;
    return;
  }
  if (!m.overtime) {
    m.overtime = true;
    m.deadline = m.time + 10;
    event(m, "Tied at the buzzer · 10-second overtime", 0, "overtime", {
      x: 0,
      z: 0,
    });
  } else if (!m.sudden) {
    m.sudden = true;
    m.deadline = m.time + 60;
    event(m, "Golden basket · next score wins", 0, "overtime", { x: 0, z: 0 });
  } else {
    // Bounded fallback: paired free throws, equal attempts, then an advertised seeded draw.
    let winner: 0 | 1 | null = null;
    for (let i = 0; i < 12 && winner === null; i++) {
      const h = random(m) < 0.75,
        a = random(m) < 0.75;
      if (h !== a) winner = h ? 0 : 1;
    }
    winner ??= random(m) < 0.5 ? 0 : 1;
    m.score[winner]++;
    m.done = true;
    m.winner = m.teams[winner].id;
    event(
      m,
      "Golden-basket deadlock settled by equal-attempt shootout",
      winner,
      "score",
      { x: 0, z: 0 },
    );
  }
}
export function stepMatch(m: Match) {
  if (m.done) return;
  m.tick++;
  m.time = m.tick * DT;
  m.shotClock += DT;
  m.holdTime += DT;
  move(m);
  const b = m.ball;
  if (b.phase === "inbound" && m.time >= b.end)
    take(m, getHolder(m, m.possession));
  else if (b.phase === "pass") {
    const t = clamp((m.time - b.start) / (b.end - b.start), 0, 1);
    b.x = b.sx + (b.ex - b.sx) * t;
    b.z = b.sz + (b.ez - b.sz) * t;
    b.y = 0.9 + Math.sin(t * Math.PI) * 0.3;
    if (t >= 1) {
      const receiver = m.actors.find((a) => a.uid === b.target)!;
      const passer = b.from;
      take(m, receiver, false);
      m.lastPass = passer;
      m.assistUntil = m.time + 3.5;
    }
  } else if (b.phase === "windup" && m.time >= b.end) release(m, owner(m));
  else if (b.phase === "shot") {
    const t = clamp((m.time - b.start) / (b.end - b.start), 0, 1);
    b.x = b.sx + (b.ex - b.sx) * t;
    b.z = b.sz + (b.ez - b.sz) * t;
    b.y = 1.5 + t * 0.7 + Math.sin(t * Math.PI) * 2.1;
    if (t >= 1) resolveShot(m);
  } else if (b.phase === "loose") {
    b.x = b.ex;
    b.z = b.ez;
    b.y = 0.35 + Math.abs(Math.sin((m.time - b.start) * 10)) * 0.4;
    if (m.time >= b.end) rebound(m);
  }
  if (b.phase === "held" || b.phase === "windup") {
    const a = owner(m);
    b.x = a.x + direction(a.side) * 0.25;
    b.z = a.z;
    b.y =
      b.phase === "windup"
        ? 1.25
        : 0.38 + Math.abs(Math.sin(m.time * 11)) * 0.45;
  }
  if (b.phase === "held" && m.time >= m.nextDecision) {
    m.nextDecision = m.time + 0.25;
    decide(m);
  }
  if (b.phase === "held" && m.time >= m.nextSteal) {
    m.nextSteal = m.time + 0.65;
    const a = owner(m),
      def = nearestDefender(m, a),
      pressure = m.teams[def.side].defense === "press";
    if (
      dist(a, def) < 1.0 &&
      m.holdTime > 0.6 &&
      random(m) <
        (pressure ? 0.1 : 0.035) *
          PLAYER[def.id].defense *
          (1 + 0.2 * bonus(m, def.side, "defender", "traits")) +
          (dist(a, def) < 1 && def.id === "jinx" ? 0.035 : 0)
    ) {
      m.stats[def.side].steals++;
      take(m, def);
      def.action = "steal";
      def.until = m.time + 0.45;
      event(
        m,
        `${PLAYER[def.id].name} steals possession`,
        def.side,
        "steal",
        def,
      );
    }
  }
  clock(m);
}
export function playMatch(m: Match) {
  while (!m.done && m.tick < 4000) stepMatch(m);
  if (!m.done) throw Error("Match did not resolve");
  return result(m);
}
export function result(m: Match): GameResult {
  if (!m.done || m.winner === null) throw Error("Match unfinished");
  return {
    home: m.teams[0].id,
    away: m.teams[1].id,
    score: [...m.score],
    winner: m.winner,
    overtime: m.overtime,
    stats: structuredClone(m.stats),
    events: m.events
      .filter((e) => e.kind !== "pass")
      .slice(-6)
      .map((e) => e.text),
  };
}
