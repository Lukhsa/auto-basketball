export type Role =
  | "shooter"
  | "center"
  | "dunker"
  | "rebounder"
  | "playmaker"
  | "thief"
  | "defender";
export type Origin = "street" | "pro" | "showtime" | "hustle";
export type Coach = "professor" | "hype" | "grinder" | "gambler";
export type Support = "mascot" | "superfan";
export type Mode = "run" | "daily" | "practice" | "challenge";
export type Side = 0 | 1;
export interface UnitDef {
  id: string;
  name: string;
  number: number;
  role: Role;
  origin: Origin;
  cost: number;
  accuracy: number;
  interval: number;
  range: number;
  block: number;
  rebound: number;
  ability: string;
  description: string;
  shape: "slim" | "big" | "normal";
  color: string;
}
export const ROSTER: UnitDef[] = [
  {
    id: "swish",
    name: "Swish",
    number: 11,
    role: "shooter",
    origin: "street",
    cost: 1,
    accuracy: 0.61,
    interval: 4.8,
    range: 9,
    block: 0.04,
    rebound: 0.12,
    ability: "Clean release",
    description: "Every third shot gains +18% accuracy.",
    shape: "slim",
    color: "#f7bc68",
  },
  {
    id: "handle",
    name: "Handle",
    number: 3,
    role: "playmaker",
    origin: "street",
    cost: 1,
    accuracy: 0.48,
    interval: 6.5,
    range: 7,
    block: 0.06,
    rebound: 0.1,
    ability: "Pocket pass",
    description: "Every 3 seconds, charge a nearby teammate by 1.1 seconds.",
    shape: "normal",
    color: "#55e5c2",
  },
  {
    id: "brick",
    name: "Big Bo",
    number: 54,
    role: "center",
    origin: "street",
    cost: 1,
    accuracy: 0.47,
    interval: 6.4,
    range: 5,
    block: 0.46,
    rebound: 0.28,
    ability: "Brick wall",
    description:
      "Blocks incoming shots. Near your own basket, block chance increases.",
    shape: "big",
    color: "#79bbff",
  },
  {
    id: "jinx",
    name: "Jinx",
    number: 2,
    role: "thief",
    origin: "hustle",
    cost: 1,
    accuracy: 0.48,
    interval: 5.3,
    range: 7,
    block: 0.1,
    rebound: 0.12,
    ability: "Sticky fingers",
    description:
      "Every 5 seconds, delay the closest rival within 7 tiles by 1.5 seconds.",
    shape: "slim",
    color: "#c99cff",
  },
  {
    id: "bounce",
    name: "Bounce",
    number: 8,
    role: "rebounder",
    origin: "hustle",
    cost: 1,
    accuracy: 0.5,
    interval: 5.8,
    range: 6,
    block: 0.18,
    rebound: 0.53,
    ability: "Second chance",
    description:
      "Recover friendly misses for a quick, higher-accuracy putback.",
    shape: "big",
    color: "#86dca2",
  },
  {
    id: "sky",
    name: "Sky",
    number: 23,
    role: "dunker",
    origin: "showtime",
    cost: 2,
    accuracy: 0.72,
    interval: 6.1,
    range: 5,
    block: 0.08,
    rebound: 0.22,
    ability: "Above the rim",
    description:
      "Dash to the rim for 2 points. Nearby screens help beat defenders.",
    shape: "slim",
    color: "#ff9a85",
  },
  {
    id: "radar",
    name: "Radar",
    number: 7,
    role: "shooter",
    origin: "hustle",
    cost: 2,
    accuracy: 0.65,
    interval: 5.1,
    range: 10,
    block: 0.08,
    rebound: 0.12,
    ability: "Deep range",
    description:
      "Long-distance shots keep their accuracy. The back three columns score 3.",
    shape: "slim",
    color: "#f5d77a",
  },
  {
    id: "lock",
    name: "Lock",
    number: 4,
    role: "defender",
    origin: "pro",
    cost: 2,
    accuracy: 0.49,
    interval: 6,
    range: 7,
    block: 0.43,
    rebound: 0.16,
    ability: "No entry",
    description: "Contests rivals within 3 tiles. Blocks recover 30% faster.",
    shape: "normal",
    color: "#85b9ff",
  },
  {
    id: "zip",
    name: "Zip",
    number: 6,
    role: "playmaker",
    origin: "showtime",
    cost: 2,
    accuracy: 0.52,
    interval: 6.1,
    range: 7,
    block: 0.06,
    rebound: 0.14,
    ability: "Extra pass",
    description: "Charges two nearby allies by 0.8 seconds each.",
    shape: "slim",
    color: "#fda0cc",
  },
  {
    id: "ace",
    name: "Ace",
    number: 30,
    role: "shooter",
    origin: "pro",
    cost: 3,
    accuracy: 0.67,
    interval: 4.8,
    range: 10,
    block: 0.06,
    rebound: 0.14,
    ability: "Heat check",
    description: "Each make adds 4% accuracy, up to +20%. A miss resets it.",
    shape: "normal",
    color: "#ffd574",
  },
  {
    id: "atlas",
    name: "Atlas",
    number: 33,
    role: "center",
    origin: "pro",
    cost: 3,
    accuracy: 0.53,
    interval: 6.2,
    range: 6,
    block: 0.6,
    rebound: 0.32,
    ability: "Rim insurance",
    description: "A successful block charges the closest ally by 1 second.",
    shape: "big",
    color: "#6fb9ff",
  },
  {
    id: "spring",
    name: "Spring",
    number: 15,
    role: "rebounder",
    origin: "showtime",
    cost: 3,
    accuracy: 0.58,
    interval: 5.5,
    range: 6,
    block: 0.18,
    rebound: 0.67,
    ability: "Putback artist",
    description: "Recovered misses become powerful putback dunks.",
    shape: "big",
    color: "#d4a5ff",
  },
  {
    id: "ghost",
    name: "Ghost",
    number: 0,
    role: "thief",
    origin: "street",
    cost: 3,
    accuracy: 0.58,
    interval: 5,
    range: 8,
    block: 0.13,
    rebound: 0.17,
    ability: "Borrowed time",
    description: "Steals also charge Ghost by the amount stolen.",
    shape: "slim",
    color: "#9cd6d3",
  },
  {
    id: "rocket",
    name: "Rocket",
    number: 9,
    role: "dunker",
    origin: "hustle",
    cost: 3,
    accuracy: 0.78,
    interval: 5.8,
    range: 6,
    block: 0.12,
    rebound: 0.28,
    ability: "Launch pad",
    description: "The first dunk is ready 2 seconds sooner.",
    shape: "normal",
    color: "#ffa479",
  },
  {
    id: "maestro",
    name: "Maestro",
    number: 10,
    role: "playmaker",
    origin: "pro",
    cost: 4,
    accuracy: 0.58,
    interval: 5.8,
    range: 8,
    block: 0.1,
    rebound: 0.18,
    ability: "Orchestrator",
    description:
      "Nearby teammates gain charge and +8% accuracy on their next shot.",
    shape: "normal",
    color: "#8fc9ff",
  },
  {
    id: "velvet",
    name: "Velvet",
    number: 24,
    role: "shooter",
    origin: "showtime",
    cost: 4,
    accuracy: 0.71,
    interval: 4.6,
    range: 10,
    block: 0.08,
    rebound: 0.16,
    ability: "Encore",
    description: "Every fourth attempt fires a second shot 0.35 seconds later.",
    shape: "slim",
    color: "#d3a3ff",
  },
  {
    id: "warden",
    name: "Warden",
    number: 44,
    role: "defender",
    origin: "hustle",
    cost: 4,
    accuracy: 0.55,
    interval: 5.7,
    range: 8,
    block: 0.65,
    rebound: 0.26,
    ability: "Cold court",
    description:
      "Successful blocks slow the shooter’s next action by 1 second.",
    shape: "big",
    color: "#8bd4dd",
  },
  {
    id: "nova",
    name: "Nova",
    number: 99,
    role: "dunker",
    origin: "showtime",
    cost: 5,
    accuracy: 0.85,
    interval: 5.5,
    range: 7,
    block: 0.15,
    rebound: 0.35,
    ability: "Supernova",
    description: "Every third dunk scores 3 points and charges all teammates.",
    shape: "normal",
    color: "#ffbd6d",
  },
];
export const UNITS = Object.fromEntries(ROSTER.map((u) => [u.id, u])) as Record<
  string,
  UnitDef
>;
export const ROLES: Record<Role, { name: string; icon: string; tip: string }> =
  {
    shooter: {
      name: "Shooter",
      icon: "◎",
      tip: "Scores 3 from your back half. Likes charge support.",
    },
    center: {
      name: "Center",
      icon: "▣",
      tip: "Protect your own basket; also screens nearby shooters.",
    },
    dunker: {
      name: "Dunker",
      icon: "↗",
      tip: "Reliable 2-point attacks; front tiles shorten the cooldown.",
    },
    rebounder: {
      name: "Rebounder",
      icon: "↻",
      tip: "Recovers friendly misses. Front tiles improve recovery.",
    },
    playmaker: {
      name: "Playmaker",
      icon: "⌁",
      tip: "Charges teammates within 3 tiles; keep your scorer nearby.",
    },
    thief: {
      name: "Thief",
      icon: "ϟ",
      tip: "Delays nearby rivals. Move forward to reach them.",
    },
    defender: {
      name: "Defender",
      icon: "◇",
      tip: "Blocks shots and contests nearby opponents.",
    },
  };
export const ORIGINS: Record<
  Origin,
  { name: string; description: string; thresholds: number[] }
> = {
  street: {
    name: "Street",
    description:
      "2/3/4 unique Street athletes: all teammates act 6/12/18% faster.",
    thresholds: [2, 3, 4],
  },
  pro: {
    name: "Pro",
    description:
      "2/3/4 unique Pro athletes: all teammates gain 4/8/12% accuracy.",
    thresholds: [2, 3, 4],
  },
  showtime: {
    name: "Showtime",
    description:
      "2/3/4 unique Showtime athletes: dunks generate a 0.4/0.7/1 second team charge.",
    thresholds: [2, 3, 4],
  },
  hustle: {
    name: "Hustle",
    description:
      "2/3/4 unique Hustle athletes: +10/18/26% rebound chance and faster block recovery.",
    thresholds: [2, 3, 4],
  },
};
export const COACHES: Record<
  Coach,
  { name: string; icon: string; description: string }
> = {
  professor: {
    name: "The Professor",
    icon: "⌘",
    description: "Playmaker assists add +10% accuracy to the next shot.",
  },
  hype: {
    name: "Hype Coach",
    icon: "✦",
    description: "Each dunk charges every teammate by 0.5 seconds.",
  },
  grinder: {
    name: "The Grinder",
    icon: "↻",
    description: "Team rebound chance +15%; putbacks gain +10% accuracy.",
  },
  gambler: {
    name: "The Gambler",
    icon: "⚡",
    description: "All actions 16% faster, but shot accuracy −7%.",
  },
};
export const SUPPORTS: Record<
  Support,
  { name: string; icon: string; description: string }
> = {
  mascot: {
    name: "Mascot",
    icon: "✦",
    description: "Every 4 team baskets, rally: charge everyone by 1.5 seconds.",
  },
  superfan: {
    name: "Superfan",
    icon: "♥",
    description:
      "Cheer the athlete closest to your support tile: each make charges their next shot by 1 second.",
  },
};
export const AUGMENTS = [
  {
    id: "quick",
    name: "Quick release",
    icon: "ϟ",
    description: "All athletes act 10% faster.",
  },
  {
    id: "range",
    name: "Downtown",
    icon: "◎",
    description: "Shooters gain +9% accuracy.",
  },
  {
    id: "glass",
    name: "Crash the glass",
    icon: "↻",
    description: "Team rebound chance +14%.",
  },
  {
    id: "wall",
    name: "Paint patrol",
    icon: "▣",
    description: "Centers and defenders gain +12% block chance.",
  },
  {
    id: "chemistry",
    name: "Extra practice",
    icon: "⌁",
    description: "Playmaker charging is 35% stronger.",
  },
  {
    id: "rim",
    name: "Air time",
    icon: "↗",
    description: "Dunkers act 15% faster.",
  },
  {
    id: "bank",
    name: "Signing bonus",
    icon: "●",
    description: "Receive 10 gold immediately.",
  },
  {
    id: "spark",
    name: "Opening burst",
    icon: "✦",
    description:
      "Every athlete starts the round with 1.2 extra seconds of charge.",
  },
] as const;
export type Augment = (typeof AUGMENTS)[number]["id"];
export interface Owned {
  uid: string;
  def: string;
  star: 1 | 2 | 3;
  col: number;
  row: number;
  deployed: boolean;
}
export const CAPACITY = [0, 3, 4, 5, 5, 5, 6];
export const XP_NEED = [0, 4, 6, 8, 10, 12, 999];
export const STARTERS = {
  street: {
    name: "Street Chemistry",
    description: "Pass, protect, shoot. An approachable all-round team.",
    ids: ["handle", "brick", "swish"],
  },
  hustle: {
    name: "Second Chances",
    description: "Steal time, recover misses, and shoot from deep.",
    ids: ["jinx", "bounce", "radar"],
  },
  showtime: {
    name: "Above the Rim",
    description: "Build charge, leap to the rim, and feed the crowd.",
    ids: ["sky", "zip", "spring"],
  },
};
export type Starter = keyof typeof STARTERS;
export const RIVALS = [
  "Chain Nets",
  "Night Shift",
  "Backboard Bandits",
  "Skyline Club",
  "Concrete Royals",
  "Velvet Court",
  "Midnight Union",
  "Final Possession",
];
export const FIXED_DT = 1 / 30;
export const BOARD_COLS = 12,
  BOARD_ROWS = 6;
export function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(s: string) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
export function synergy(team: Owned[]) {
  const ids = new Set(team.filter((u) => u.deployed).map((u) => u.def));
  const count = { street: 0, pro: 0, showtime: 0, hustle: 0 };
  for (const id of ids) count[UNITS[id].origin]++;
  return count;
}
export function tier(count: number) {
  return count >= 4 ? 3 : count >= 3 ? 2 : count >= 2 ? 1 : 0;
}
