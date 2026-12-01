import {
  AUGMENTS,
  CAPACITY,
  COACHES,
  Mode,
  Owned,
  ROSTER,
  STARTERS,
  Starter,
  UNITS,
  XP_NEED,
  Coach,
  Support,
  Augment,
  seeded,
  clamp,
} from "./data";
export interface Run {
  version: 1;
  mode: Mode;
  seed: number;
  round: number;
  wins: number;
  losses: number;
  health: number;
  gold: number;
  level: number;
  xp: number;
  streak: number;
  roster: Owned[];
  shop: (string | null)[];
  locked: boolean;
  coach: Coach | null;
  support: Support | null;
  supportRow: number;
  augments: Augment[];
  pendingAugments: Augment[];
  nextId: number;
  rolls: number;
  phase: "prepare" | "battle" | "result" | "finished";
  lastIncome: string;
  lastResult: RoundResult | null;
  history: RoundResult[];
  starter: Starter;
  challenge: string;
  dailyDate?: string;
  practice?: { opponent: string; difficulty: number };
}
export interface RoundResult {
  win: boolean;
  draw: boolean;
  home: number;
  away: number;
  damage: number;
  opponent: string;
  duration: number;
  stats: {
    name: string;
    points: number;
    attempts: number;
    made: number;
    blocks: number;
    rebounds: number;
    assists: number;
    steals: number;
  }[];
}
export interface Profile {
  version: 1;
  totalWins: number;
  runs: number;
  best: number;
  coins: number;
  court: string;
  jersey: string;
  unlocks: string[];
  records: {
    date: string;
    mode: Mode;
    wins: number;
    rounds: number;
    champion: boolean;
  }[];
  tutorial: boolean;
  settings: {
    sound: boolean;
    volume: number;
    speed: number;
    quality: "low" | "high";
    motion: boolean;
  };
}
export const initialProfile = (): Profile => ({
  version: 1,
  totalWins: 0,
  runs: 0,
  best: 0,
  coins: 0,
  court: "midnight",
  jersey: "teal",
  unlocks: ["midnight", "teal"],
  records: [],
  tutorial: false,
  settings: {
    sound: true,
    volume: 0.35,
    speed: 1,
    quality: "high",
    motion: true,
  },
});
export function createRun(
  starter: Starter,
  mode: Mode,
  seed: number,
  challenge = "",
): Run {
  const ids = STARTERS[starter].ids;
  const run: Run = {
    version: 1,
    mode,
    seed,
    round: 1,
    wins: 0,
    losses: 0,
    health: 100,
    gold: mode === "practice" ? 99 : 12,
    level: mode === "practice" ? 6 : 1,
    xp: 0,
    streak: 0,
    roster: [],
    shop: [],
    locked: false,
    coach: null,
    support: null,
    supportRow: 2,
    augments: [],
    pendingAugments: [],
    nextId: 0,
    rolls: 0,
    phase: "prepare",
    lastIncome: "12 gold to build your opening lineup.",
    lastResult: null,
    history: [],
    starter,
    challenge,
  };
  ids.forEach((id, i) =>
    run.roster.push({
      uid: "u" + run.nextId++,
      def: id,
      star: 1,
      col:
        UNITS[id].role === "center"
          ? 0
          : UNITS[id].role === "shooter"
            ? 2
            : UNITS[id].role === "playmaker"
              ? 3
              : 5,
      row: [2, 3, 1][i],
      deployed: true,
    }),
  );
  if (challenge === "short-handed") run.roster = run.roster.slice(0, 2);
  if (mode === "daily") run.dailyDate = new Date().toISOString().slice(0, 10);
  if (mode === "practice") {
    run.practice = { opponent: "balanced", difficulty: 5 };
    run.lastIncome =
      "Free lab recruits · Fixed battle seed for repeatable comparisons.";
  }
  refreshShop(run);
  if (mode !== "daily") {
    run.shop[0] = ids[0];
    run.shop[1] = ids[0];
    run.shop[2] = ids[2];
  }
  return run;
}
export function refreshShop(run: Run) {
  const rng = seeded(run.seed + run.rolls++ * 7919 + run.round * 139);
  const maxCost =
    run.level === 6 ? 5 : Math.min(4, Math.floor((run.level + 1) / 2) + 1);
  const pool = ROSTER.filter((x) => x.cost <= maxCost);
  run.shop = Array.from({ length: 5 }, () => {
    const weighted = pool.flatMap((x) =>
      Array(Math.max(1, 6 - x.cost)).fill(x.id),
    );
    return weighted[Math.floor(rng() * weighted.length)];
  });
}
export function canEdit(run: Run) {
  return run.phase === "prepare" && !run.pendingAugments.length;
}
export function merge(run: Run) {
  const merged: string[] = [];
  let changed = true;
  while (changed) {
    changed = false;
    for (const def of ROSTER) {
      for (const star of [1, 2] as const) {
        const group = run.roster.filter(
          (u) => u.def === def.id && u.star === star,
        );
        if (group.length < 3) continue;
        group.sort((a, b) => Number(b.deployed) - Number(a.deployed));
        const keeper = group[0];
        keeper.star = (star + 1) as 2 | 3;
        const remove = new Set(group.slice(1, 3).map((u) => u.uid));
        run.roster = run.roster.filter((u) => !remove.has(u.uid));
        merged.push(def.name + " " + "★".repeat(keeper.star));
        changed = true;
      }
    }
  }
  return merged;
}
export function buy(run: Run, index: number): string {
  if (!canEdit(run)) return "Finish the round first.";
  const id = run.shop[index];
  if (!id) return "That offer is empty.";
  const def = UNITS[id];
  if (run.gold < def.cost) return "Not enough gold.";
  const ready =
    run.roster.filter((u) => u.def === id && u.star === 1).length >= 2;
  if (run.roster.filter((u) => !u.deployed).length >= 8 && !ready)
    return "Bench full. Deploy or sell an athlete first.";
  run.gold -= def.cost;
  run.shop[index] = null;
  run.roster.push({
    uid: "u" + run.nextId++,
    def: id,
    star: 1,
    col: 0,
    row: 0,
    deployed: false,
  });
  const result = merge(run);
  return result.length
    ? "Merged " + result.join(", ")
    : "Recruited " + def.name + ".";
}
export function reroll(run: Run) {
  if (!canEdit(run)) return "Finish the round first.";
  if (run.challenge === "no-rerolls")
    return "Rerolls are disabled in this challenge.";
  if (run.gold < 2) return "Reroll costs 2 gold.";
  run.gold -= 2;
  refreshShop(run);
  return "Fresh offers.";
}
export function levelUp(run: Run) {
  if (!canEdit(run)) return "Finish the round first.";
  if (run.level >= 6) return "Maximum level reached.";
  if (run.gold < 4) return "Training costs 4 gold.";
  run.gold -= 4;
  run.xp += 4;
  applyXP(run);
  return "Training complete.";
}
export function applyXP(run: Run) {
  while (run.level < 6 && run.xp >= XP_NEED[run.level]) {
    run.xp -= XP_NEED[run.level];
    run.level++;
  }
}
export function deploy(run: Run, uid: string, col: number, row: number) {
  if (!canEdit(run)) return "Finish the round first.";
  const u = run.roster.find((x) => x.uid === uid);
  if (!u) return "Select an athlete.";
  if (
    col < 0 ||
    col > 5 ||
    row < 0 ||
    row > 5 ||
    !Number.isInteger(col) ||
    !Number.isInteger(row)
  )
    return "Choose a tile on your half.";
  const other = run.roster.find(
    (x) => x.deployed && x.col === col && x.row === row && x.uid !== uid,
  );
  if (
    !u.deployed &&
    run.roster.filter((x) => x.deployed).length >= CAPACITY[run.level] &&
    !other
  )
    return "Court full. Train to add capacity, or swap with an athlete.";
  if (other) {
    if (u.deployed) {
      other.col = u.col;
      other.row = u.row;
    } else other.deployed = false;
  }
  u.col = col;
  u.row = row;
  u.deployed = true;
  return "Position updated.";
}
export function bench(run: Run, uid: string) {
  if (!canEdit(run)) return "Finish the round first.";
  const u = run.roster.find((x) => x.uid === uid);
  if (!u || !u.deployed) return "Already on the bench.";
  if (run.roster.filter((x) => !x.deployed).length >= 8) return "Bench full.";
  u.deployed = false;
  return "Moved to bench.";
}
export function sell(run: Run, uid: string) {
  if (!canEdit(run)) return "Finish the round first.";
  const u = run.roster.find((x) => x.uid === uid);
  if (!u) return "";
  const gold = UNITS[u.def].cost * (u.star === 1 ? 1 : u.star === 2 ? 3 : 9);
  run.gold += gold;
  run.roster = run.roster.filter((x) => x.uid !== uid);
  return `Sold for ${gold} gold.`;
}
export function recruitStaff(run: Run, type: "coach" | "support", id: string) {
  if (!canEdit(run)) return "Finish the round first.";
  if (run.level < (type === "coach" ? 4 : 5))
    return `Unlocks at level ${type === "coach" ? 4 : 5}.`;
  if (run.gold < 6) return "Staff recruitment costs 6 gold.";
  if (type === "coach" && !(id in COACHES)) return "Unknown coach.";
  if (type === "support" && !["mascot", "superfan"].includes(id))
    return "Unknown support.";
  if (run[type] === id) return "Already recruited.";
  run.gold -= 6;
  if (type === "coach") run.coach = id as Coach;
  else run.support = id as Support;
  return "Courtside staff updated.";
}
export function chooseAugment(run: Run, id: Augment) {
  if (run.phase !== "prepare" || !run.pendingAugments.includes(id))
    return false;
  run.pendingAugments = [];
  if (id === "bank") run.gold += 10;
  else run.augments.push(id);
  return true;
}
export function finishRound(run: Run, result: RoundResult, profile: Profile) {
  if (run.phase !== "battle") return;
  run.lastResult = result;
  run.history.push(result);
  run.phase = "result";
  if (run.mode === "practice") return;
  if (result.win) {
    run.wins++;
    run.streak = Math.max(0, run.streak) + 1;
    profile.totalWins++;
    profile.coins += 12;
  } else {
    run.losses++;
    run.streak = Math.min(0, run.streak) - 1;
    run.health = Math.max(0, run.health - result.damage);
    profile.coins += 4;
  }
  if (run.wins >= 8 || run.health <= 0 || run.round >= 16) {
    run.phase = "finished";
    profile.runs++;
    profile.best = Math.max(profile.best, run.wins);
    if (run.wins >= 8) profile.coins += 60;
    profile.records.unshift({
      date: new Date().toISOString(),
      mode: run.mode,
      wins: run.wins,
      rounds: run.round,
      champion: run.wins >= 8,
    });
    profile.records = profile.records.slice(0, 20);
  }
}
export function nextRound(run: Run) {
  if (run.phase !== "result") return;
  run.round++;
  run.phase = "prepare";
  if (run.mode === "practice") {
    run.gold = 99;
    run.lastIncome =
      "Free lab recruits · Fixed battle seed for repeatable comparisons.";
    if (!run.locked) refreshShop(run);
    return;
  }
  const interest = Math.min(3, Math.floor(run.gold / 10));
  const streak = Math.min(2, Math.floor(Math.abs(run.streak) / 2));
  const victory = run.lastResult?.win ? 2 : 0;
  run.gold += 6 + interest + streak + victory;
  run.lastIncome = `+${6 + interest + streak + victory} gold: 6 base + ${victory} win + ${interest} interest + ${streak} streak.`;
  run.xp += 2;
  applyXP(run);
  if (!run.locked) refreshShop(run);
  if ([4, 7, 10].includes(run.round)) {
    const rng = seeded(run.seed + run.round * 113);
    run.pendingAugments = AUGMENTS.filter((a) => !run.augments.includes(a.id))
      .map((a) => ({ id: a.id, r: rng() }))
      .sort((a, b) => a.r - b.r)
      .slice(0, 3)
      .map((a) => a.id);
  }
}
const RUN_KEY = "court-kings.run.v1",
  PROFILE_KEY = "court-kings.profile.v1";
export function save(run: Run | null, profile: Profile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    if (run) localStorage.setItem(RUN_KEY, JSON.stringify(run));
    else localStorage.removeItem(RUN_KEY);
    return true;
  } catch {
    return false;
  }
}
export function restore(): { run: Run | null; profile: Profile } {
  const profile = initialProfile();
  let run: Run | null = null;
  try {
    const p = JSON.parse(localStorage.getItem(PROFILE_KEY) || "null");
    if (p?.version === 1) {
      for (const k of ["totalWins", "runs", "best", "coins"] as const)
        if (Number.isFinite(p[k]))
          profile[k] = Math.floor(clamp(p[k], 0, 100000));
      const cosmetics = [
        "midnight",
        "sunset",
        "neon",
        "teal",
        "gold",
        "violet",
      ];
      profile.unlocks = Array.isArray(p.unlocks)
        ? Array.from(
            new Set([
              "midnight",
              "teal",
              ...p.unlocks.filter(
                (x: unknown) => typeof x === "string" && cosmetics.includes(x),
              ),
            ]),
          )
        : profile.unlocks;
      if (
        ["midnight", "sunset", "neon"].includes(p.court) &&
        profile.unlocks.includes(p.court)
      )
        profile.court = p.court;
      if (
        ["teal", "gold", "violet"].includes(p.jersey) &&
        profile.unlocks.includes(p.jersey)
      )
        profile.jersey = p.jersey;
      profile.tutorial = p.tutorial === true;
      profile.records = Array.isArray(p.records)
        ? p.records
            .filter(
              (r: any) =>
                r &&
                typeof r.date === "string" &&
                Number.isFinite(Date.parse(r.date)) &&
                ["run", "daily", "challenge"].includes(r.mode) &&
                Number.isInteger(r.wins) &&
                r.wins >= 0 &&
                r.wins <= 8 &&
                Number.isInteger(r.rounds) &&
                r.rounds >= 1 &&
                r.rounds <= 16 &&
                typeof r.champion === "boolean",
            )
            .slice(0, 20)
        : [];
      if (p.settings) {
        profile.settings.sound = p.settings.sound !== false;
        profile.settings.volume = clamp(Number(p.settings.volume) || 0, 0, 1);
        profile.settings.speed = [1, 2, 4].includes(p.settings.speed)
          ? p.settings.speed
          : 1;
        profile.settings.quality =
          p.settings.quality === "low" ? "low" : "high";
        profile.settings.motion = p.settings.motion !== false;
      }
    }
  } catch {
    /* Invalid profile data does not prevent restoring a valid run. */
  }
  try {
    const r = JSON.parse(localStorage.getItem(RUN_KEY) || "null");
    if (validRun(r)) {
      run = r;
      if (run.phase === "battle") run.phase = "prepare";
    }
  } catch {
    /* An inaccessible save never blocks a new run. */
  }
  return { run, profile };
}
function validResult(r: any): r is RoundResult {
  return (
    !!r &&
    typeof r.win === "boolean" &&
    typeof r.draw === "boolean" &&
    !(r.win && r.draw) &&
    ["home", "away", "damage"].every(
      (k) => Number.isInteger(r[k]) && r[k] >= 0 && r[k] <= 1000,
    ) &&
    typeof r.opponent === "string" &&
    r.opponent.length <= 100 &&
    Number.isFinite(r.duration) &&
    r.duration >= 0 &&
    r.duration <= 60 &&
    Array.isArray(r.stats) &&
    r.stats.length <= 6 &&
    r.stats.every(
      (s: any) =>
        s &&
        ROSTER.some((u) => u.name === s.name) &&
        [
          "points",
          "attempts",
          "made",
          "blocks",
          "rebounds",
          "assists",
          "steals",
        ].every((k) => Number.isInteger(s[k]) && s[k] >= 0 && s[k] <= 1000),
    )
  );
}
export function validRun(r: any): r is Run {
  if (
    r?.dailyDate !== undefined &&
    (typeof r.dailyDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(r.dailyDate) ||
      !Number.isFinite(Date.parse(r.dailyDate)))
  )
    return false;
  if (
    !r ||
    r.version !== 1 ||
    !["run", "daily", "practice", "challenge"].includes(r.mode) ||
    !["prepare", "battle", "result", "finished"].includes(r.phase) ||
    !Object.hasOwn(STARTERS, r.starter)
  )
    return false;
  if (
    !Number.isInteger(r.seed) ||
    r.seed < 0 ||
    r.seed > 4294967295 ||
    !Number.isInteger(r.round) ||
    r.round < 1 ||
    r.round > 1000 ||
    !Number.isInteger(r.level) ||
    r.level < 1 ||
    r.level > 6
  )
    return false;
  if (
    !["wins", "losses", "health", "gold", "xp", "nextId", "rolls"].every(
      (k) => Number.isSafeInteger(r[k]) && r[k] >= 0 && r[k] <= 1000000,
    ) ||
    r.health > 100 ||
    !Number.isSafeInteger(r.streak) ||
    Math.abs(r.streak) > 1000
  )
    return false;
  if (
    typeof r.locked !== "boolean" ||
    typeof r.lastIncome !== "string" ||
    r.lastIncome.length > 500 ||
    !["", "no-rerolls", "short-handed"].includes(r.challenge)
  )
    return false;
  if (
    !Array.isArray(r.roster) ||
    r.roster.length > 14 ||
    new Set(r.roster.map((u: any) => u?.uid)).size !== r.roster.length ||
    !r.roster.every(
      (u: any) =>
        u &&
        typeof u.uid === "string" &&
        /^u\d+$/.test(u.uid) &&
        Number(u.uid.slice(1)) < r.nextId &&
        Object.hasOwn(UNITS, u.def) &&
        [1, 2, 3].includes(u.star) &&
        Number.isInteger(u.col) &&
        u.col >= 0 &&
        u.col <= 5 &&
        Number.isInteger(u.row) &&
        u.row >= 0 &&
        u.row <= 5 &&
        typeof u.deployed === "boolean",
    )
  )
    return false;
  const onCourt = r.roster.filter((u: Owned) => u.deployed);
  if (
    onCourt.length > CAPACITY[r.level] ||
    r.roster.length - onCourt.length > 8 ||
    new Set(onCourt.map((u: Owned) => `${u.col},${u.row}`)).size !==
      onCourt.length
  )
    return false;
  if (
    !Array.isArray(r.shop) ||
    r.shop.length !== 5 ||
    !r.shop.every((s: any) => s === null || Object.hasOwn(UNITS, s))
  )
    return false;
  for (const key of ["augments", "pendingAugments"])
    if (
      !Array.isArray(r[key]) ||
      r[key].length > 8 ||
      new Set(r[key]).size !== r[key].length ||
      !r[key].every((a: any) => AUGMENTS.some((x) => x.id === a))
    )
      return false;
  if (
    !Array.isArray(r.history) ||
    r.history.length > 1000 ||
    !r.history.every(validResult) ||
    (r.lastResult !== null && !validResult(r.lastResult)) ||
    (["result", "finished"].includes(r.phase) && !r.lastResult)
  )
    return false;
  if (
    r.practice &&
    (!["balanced", "air", "hustle", "pro"].includes(r.practice.opponent) ||
      ![1, 5, 9, 13].includes(r.practice.difficulty))
  )
    return false;
  return (
    (r.coach === null || Object.hasOwn(COACHES, r.coach)) &&
    (r.support === null || ["mascot", "superfan"].includes(r.support)) &&
    Number.isInteger(r.supportRow) &&
    r.supportRow >= 0 &&
    r.supportRow <= 5
  );
}
