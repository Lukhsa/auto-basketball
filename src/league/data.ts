export type Origin = "street" | "academy" | "association" | "continental";
export type Trait = "shooter" | "playmaker" | "slasher" | "defender" | "anchor";
export type Position = "Guard" | "Wing" | "Big";
export type Offense = "motion" | "shoot" | "rim";
export type Defense = "man" | "zone23" | "zone32" | "press";
export type Coach = "balanced" | "architect" | "stopper";
export type Court = "beach" | "cage" | "forest" | "rooftop";
export interface Athlete {
  id: string;
  name: string;
  number: number;
  origin: Origin;
  trait: Trait;
  position: Position;
  cost: number;
  shooting: number;
  finishing: number;
  defense: number;
  passing: number;
  speed: number;
  ability: string;
  detail: string;
}
export const ATHLETES: Athlete[] = [
  {
    id: "swish",
    name: "Swish",
    number: 7,
    origin: "street",
    trait: "shooter",
    position: "Guard",
    cost: 1,
    shooting: 0.65,
    finishing: 0.45,
    defense: 0.3,
    passing: 0.55,
    speed: 2.6,
    ability: "Clean release",
    detail: "Every third shot gains 12% accuracy.",
  },
  {
    id: "handle",
    name: "Handle",
    number: 3,
    origin: "street",
    trait: "playmaker",
    position: "Guard",
    cost: 1,
    shooting: 0.46,
    finishing: 0.54,
    defense: 0.36,
    passing: 0.9,
    speed: 2.9,
    ability: "Pocket pass",
    detail: "Passes create a stronger assisted-shot bonus.",
  },
  {
    id: "brick",
    name: "Big Bo",
    number: 34,
    origin: "street",
    trait: "anchor",
    position: "Big",
    cost: 1,
    shooting: 0.28,
    finishing: 0.7,
    defense: 0.74,
    passing: 0.4,
    speed: 1.9,
    ability: "Brick wall",
    detail: "Sets stronger screens in motion offense.",
  },
  {
    id: "jinx",
    name: "Jinx",
    number: 2,
    origin: "academy",
    trait: "defender",
    position: "Guard",
    cost: 1,
    shooting: 0.48,
    finishing: 0.49,
    defense: 0.75,
    passing: 0.55,
    speed: 2.8,
    ability: "Quick hands",
    detail: "Extra steal pressure when guarding the ball.",
  },
  {
    id: "radar",
    name: "Radar",
    number: 8,
    origin: "academy",
    trait: "shooter",
    position: "Wing",
    cost: 2,
    shooting: 0.72,
    finishing: 0.47,
    defense: 0.4,
    passing: 0.55,
    speed: 2.4,
    ability: "Deep range",
    detail: "Reduced accuracy penalty on long three-pointers.",
  },
  {
    id: "bounce",
    name: "Bounce",
    number: 22,
    origin: "academy",
    trait: "anchor",
    position: "Big",
    cost: 2,
    shooting: 0.31,
    finishing: 0.72,
    defense: 0.69,
    passing: 0.46,
    speed: 2.1,
    ability: "Second chance",
    detail: "Stronger rebound positioning; putbacks gain accuracy.",
  },
  {
    id: "rocket",
    name: "Rocket",
    number: 23,
    origin: "association",
    trait: "slasher",
    position: "Wing",
    cost: 2,
    shooting: 0.44,
    finishing: 0.84,
    defense: 0.38,
    passing: 0.46,
    speed: 3.15,
    ability: "Lift off",
    detail: "Dunks receive a finishing bonus near the basket.",
  },
  {
    id: "lock",
    name: "Lock",
    number: 4,
    origin: "association",
    trait: "defender",
    position: "Wing",
    cost: 2,
    shooting: 0.51,
    finishing: 0.58,
    defense: 0.88,
    passing: 0.5,
    speed: 2.65,
    ability: "No daylight",
    detail: "His shot contests are 25% stronger.",
  },
  {
    id: "ace",
    name: "Ace",
    number: 30,
    origin: "association",
    trait: "shooter",
    position: "Guard",
    cost: 3,
    shooting: 0.82,
    finishing: 0.55,
    defense: 0.38,
    passing: 0.67,
    speed: 2.65,
    ability: "Quick trigger",
    detail: "Gets a shot ready sooner after receiving the ball.",
  },
  {
    id: "maestro",
    name: "Maestro",
    number: 10,
    origin: "continental",
    trait: "playmaker",
    position: "Guard",
    cost: 2,
    shooting: 0.56,
    finishing: 0.53,
    defense: 0.48,
    passing: 0.95,
    speed: 2.55,
    ability: "One more",
    detail: "Assisted shots gain extra accuracy after two team passes.",
  },
  {
    id: "atlas",
    name: "Atlas",
    number: 55,
    origin: "continental",
    trait: "anchor",
    position: "Big",
    cost: 3,
    shooting: 0.35,
    finishing: 0.8,
    defense: 0.94,
    passing: 0.56,
    speed: 1.95,
    ability: "Rim guardian",
    detail: "Extra block chance inside the paint.",
  },
  {
    id: "nova",
    name: "Nova",
    number: 12,
    origin: "continental",
    trait: "slasher",
    position: "Wing",
    cost: 4,
    shooting: 0.65,
    finishing: 0.9,
    defense: 0.62,
    passing: 0.65,
    speed: 3.05,
    ability: "Euro step",
    detail: "Reduced contest penalty on close-range drives.",
  },
];
export const PLAYER = Object.fromEntries(
  ATHLETES.map((a) => [a.id, a]),
) as Record<string, Athlete>;
export const ORIGINS: Record<Origin, { name: string; effect: string }> = {
  street: {
    name: "Street",
    effect: "2 / 3 unique: +4% / +8% close finishing.",
  },
  academy: {
    name: "Academy",
    effect: "2 / 3 unique: +4% / +8% assisted-shot accuracy.",
  },
  association: {
    name: "Association",
    effect: "2 / 3 unique: +4% / +8% open-shot accuracy.",
  },
  continental: {
    name: "Continental",
    effect: "2 / 3 unique: +4% / +8% accuracy after two passes.",
  },
};
export const TRAITS: Record<Trait, { name: string; effect: string }> = {
  shooter: {
    name: "Sharpshooter",
    effect: "2 unique: +5% three-point accuracy.",
  },
  playmaker: {
    name: "Playmaker",
    effect: "2 unique: +6% assisted-shot accuracy.",
  },
  slasher: { name: "Slasher", effect: "2 unique: +6% close finishing." },
  defender: {
    name: "Defender",
    effect: "2 unique: stronger contests and steal pressure.",
  },
  anchor: {
    name: "Anchor",
    effect: "2 unique: stronger rebounding and blocks.",
  },
};
export const OFFENSES: Record<Offense, { name: string; detail: string }> = {
  motion: {
    name: "Motion offense",
    detail:
      "Cuts, screens and extra passes. Better assisted shots; takes time.",
  },
  shoot: {
    name: "Shoot at will",
    detail:
      "Wide spacing and earlier shots. More attempts, fewer assisted openings.",
  },
  rim: {
    name: "Attack the rim",
    detail:
      "Slashers drive and bigs establish inside position. Crowded paint can stop you.",
  },
};
export const DEFENSES: Record<Defense, { name: string; detail: string }> = {
  man: {
    name: "Match up",
    detail:
      "Each defender follows an assignment. Screens can create separation.",
  },
  zone23: {
    name: "2–3 zone",
    detail:
      "Three deeper defenders protect the paint; outside shooters find more space.",
  },
  zone32: {
    name: "3–2 zone",
    detail:
      "Three high defenders pressure the arc; the baseline is more exposed.",
  },
  press: {
    name: "Half-court press",
    detail:
      "Aggressive ball pressure threatens steals, but opens passing lanes.",
  },
};
export const COACHES: Record<Coach, { name: string; detail: string }> = {
  balanced: {
    name: "Captain",
    detail: "+3% accuracy on all shots. A flexible starting point.",
  },
  architect: {
    name: "Architect",
    detail: "+8% assisted-shot accuracy; no unassisted bonus.",
  },
  stopper: {
    name: "Stopper",
    detail: "Stronger shot contests and blocks; no scoring bonus.",
  },
};
export const COURTS: Record<
  Court,
  { name: string; wood: string; paint: string; edge: string }
> = {
  beach: {
    name: "Sunset Beach",
    wood: "#b98858",
    paint: "#327f7c",
    edge: "#d3b085",
  },
  cage: {
    name: "The Cage",
    wood: "#6b7778",
    paint: "#496955",
    edge: "#263a3b",
  },
  forest: {
    name: "Forest Court",
    wood: "#9f7955",
    paint: "#4b7553",
    edge: "#213b32",
  },
  rooftop: {
    name: "Skyline Rooftop",
    wood: "#a48669",
    paint: "#4d6684",
    edge: "#243246",
  },
};
export const STARTERS = {
  street: {
    name: "Street chemistry",
    ids: ["swish", "handle", "brick"],
    detail: "A shooter, a passer and a screen-setting big.",
  },
  academy: {
    name: "Academy defense",
    ids: ["jinx", "radar", "bounce"],
    detail: "Outside shooting, steals and second chances.",
  },
  mixed: {
    name: "Inside out",
    ids: ["swish", "rocket", "brick"],
    detail: "Space the court, then attack the basket.",
  },
};
export type Starter = keyof typeof STARTERS;
export function random(state: { rng: number }) {
  let t = (state.rng += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  state.rng >>>= 0;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}
