import "./style.css";
import {
  PLAYER,
  STARTERS,
  COURTS,
  ORIGINS,
  TRAITS,
  OFFENSES,
  DEFENSES,
  COACHES,
  type Starter,
  type Court,
  type Offense,
  type Defense,
  type Coach,
} from "./data";
import {
  createTournament,
  restoreTournament,
  saveTournament,
  roundLabel,
  standings,
  active,
  capacity,
  combinations,
  remaining,
  buy,
  reroll,
  train,
  sell,
  sellValue,
  place,
  startRound,
  finishRound,
  nextRound,
  type Tournament,
  type Team,
} from "./tournament";
import {
  createMatch,
  stepMatch,
  playMatch,
  result,
  DT,
  type Match,
} from "./match";
import { CourtView } from "./view";
const app = document.querySelector<HTMLDivElement>("#app")!;
const esc = (value: unknown) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
let t: Tournament | null = restoreTournament(),
  view: CourtView | undefined,
  matches: Match[] = [],
  preview: Match | undefined,
  selected = "",
  watch = 0,
  scout = 1,
  speed = 1,
  paused = false,
  flat = false,
  last = performance.now(),
  accumulator = 0,
  lastHud = 0,
  saved = true;
const $ = (id: string) => document.getElementById(id)!;
function persist() {
  if (t) saved = saveTournament(t);
}
function status(message: string) {
  $("notice").textContent = message;
}
function shell() {
  view?.dispose();
  app.innerHTML = `<header class="topbar"><a class="brand" href="?">COURT <strong>KINGS</strong><span>TOURNAMENT PROTOTYPE</span></a><nav><button data-action="rules">How to play</button><button data-action="lobby">New tournament</button><a href="?mode=classic">Original prototype ↗</a></nav></header><div id="notice" class="notice" role="status" aria-live="polite"></div><main id="content"></main><dialog id="rules"><button class="close" data-action="close-rules">Close ✕</button><p class="eyebrow">THE COURT IS YOUR CHESSBOARD</p><h2>Draft. Position. Let them play.</h2><ol><li>Choose a crew. Recruit athletes with gold; three matching copies combine into a stronger ★★ athlete. Three ★★ combine into ★★★.</li><li>Select an athlete, then a formation tile. Upgrade capacity to field four or five players. Bench and sell extras.</li><li>Scout your opponent and choose offense, defense and coach. Origins activate at 2 / 3 unique athletes; traits at 2. Duplicate names do not add synergy.</li><li>Press Play round. Teams act automatically around one shared ball. Shots score 2 or 3; no damage or health bars. Watch another game, pause or change speed.</li><li>Seven league rounds, then the top four enter semifinals and a final. Win count comes first; score difference is capped at ±5 per game. Exact ties use the seeded preseason draw.</li></ol><p>45-second rounds. Ties get 10 seconds of overtime, then a golden basket. Extremely long deadlocks use an equal-attempt shootout, then a seeded draw. Prep is untimed for testing.</p><p>Each next round gives 8 gold + 1 interest per 10 saved (maximum 3). Shop refresh costs 2. Upgrade costs 4 per 4 XP: 4 XP unlocks four players; 8 more unlocks five. All teams recruit from one limited athlete pool.</p><p class="muted">Offline prototype: you + seven persistent AI crews. Court skins are cosmetic. All characters are procedural stand-ins. No purchases, account or server needed. Progress saves in this browser; reloading a live round returns to its preparation.</p></dialog>`;
}
function lobby() {
  shell();
  $("content").innerHTML =
    `<section class="lobby"><div><p class="eyebrow">8 CREWS. ONE CHAMPION.</p><h1>Build your five.<br><em>Own the court.</em></h1><p class="lede">Recruit athletes. Stack chemistry. Read your opponent.<br>A scoring auto-battler with a seven-round league and playoffs.</p><div class="pills"><span>One shared ball</span><span>45-second rounds</span><span>12 athletes</span><span>Local + 7 AI</span></div></div><form id="new-game" class="panel setup"><h2>Your starting crew</h2>${Object.entries(
      STARTERS,
    )
      .map(
        ([id, s], i) =>
          `<label class="starter"><input type="radio" name="starter" value="${id}" ${i === 0 ? "checked" : ""}><span><strong>${s.name}</strong><small>${s.detail}</small></span></label>`,
      )
      .join(
        "",
      )}<label class="field">Home court<select name="court">${Object.entries(
      COURTS,
    )
      .map(([id, c]) => `<option value="${id}">${c.name}</option>`)
      .join(
        "",
      )}</select></label><label class="field">Tournament seed <small>Same seed, same starting market</small><input name="seed" type="number" min="0" max="4294967295" value="${Math.floor(Math.random() * 1000000)}" required></label><button class="primary" type="submit">Start tournament →</button>${t ? '<button type="button" data-action="continue">Continue saved tournament</button>' : ""}<small class="muted">Starting replaces the saved tournament. Target playtime: 15–25 minutes, depending on preparation.</small></form></section><div class="lobby-notes"><div><b>01 / Draft</b><p>Buy, merge and build a roster. Gold you save earns interest.</p></div><div><b>02 / Read the matchup</b><p>Choose placement, spacing, defensive coverage and a coach.</p></div><div><b>03 / Watch it unfold</b><p>Passes, screens, steals, rebounds and a championship to chase.</p></div></div>`;
}
function game() {
  shell();
  $("content").innerHTML =
    `<div class="game-heading"><div><p class="eyebrow" id="round-label"></p><h1 id="phase-title"></h1></div><div id="economy" class="economy"></div></div><div class="game-layout"><aside id="standings" class="panel standings"></aside><section class="court-column"><div id="matchbar" class="matchbar"></div><div class="court-frame"><div id="scoreboard" class="scoreboard"></div><div id="court"></div><div id="court-foot" class="court-foot"></div></div><div id="broadcast" class="broadcast"></div><div id="fixture-list" class="fixtures"></div><div id="results"></div></section><aside id="prep" class="panel prep"></aside></div><section id="roster-panel" class="panel roster-panel"></section><section id="shop-panel" class="panel shop-panel"></section><footer>Prototype build · 8 crews / 12 athletes · local autosave · <span id="save-status"></span></footer>`;
  view = new CourtView($("court"), flat);
  render();
}
function humanFixture() {
  return t!.fixtures.findIndex((f) => f.home === 0 || f.away === 0);
}
function liveMatch() {
  return matches[watch] ?? preview;
}
function rebuildPreview() {
  if (!t) return;
  const f = t.fixtures[watch] ?? t.fixtures[0];
  preview = createMatch(
    t.teams[f.home],
    t.teams[f.away],
    t.seed + t.round * 7919 + f.home * 101 + f.away,
  );
}
function lineup(team: Team) {
  return active(team)
    .map(
      (p) =>
        `<span class="mini-player">${esc(PLAYER[p.id].name)} <b>${"★".repeat(p.star)}</b></span>`,
    )
    .join("");
}
function options<T extends string>(
  dict: Record<T, { name: string }>,
  chosen: T,
) {
  return Object.entries(dict)
    .map(
      ([k, v]) =>
        `<option value="${k}" ${k === chosen ? "selected" : ""}>${esc((v as { name: string }).name)}</option>`,
    )
    .join("");
}
function render() {
  if (!t || !document.getElementById("court")) return;
  const me = t.teams[0],
    pre = t.phase === "prepare",
    involved = humanFixture() >= 0,
    editable = pre && involved;
  $("round-label").textContent = roundLabel(t);
  $("phase-title").textContent =
    t.phase === "live"
      ? "The ball is live."
      : t.phase === "finished"
        ? `${t.teams[t.champion!].name} are champions!`
        : t.phase === "results"
          ? "Final whistles."
          : involved
            ? "Build your next win."
            : "Playoffs · spectator seat";
  $("economy").innerHTML =
    `<span><strong>${me.gold}</strong> GOLD</span><span><strong>${active(me).length}/${capacity(me)}</strong> ON COURT</span><span><strong>${me.wins}–${me.losses}</strong> RECORD</span>`;
  $("standings").innerHTML =
    `<div class="section-title"><h2>League table</h2><span>TOP 4 ADVANCE</span></div><div class="table-head"><span>CREW</span><span>W–L</span><span>±</span></div>${standings(
      t,
    )
      .map(
        (a, i) =>
          `<button class="standing ${a.id === 0 ? "you" : ""} ${i === 3 ? "cutoff" : ""}" data-action="scout" data-id="${a.id}"><span><i>${i + 1}</i>${esc(a.name)}${a.id === 0 ? " <small>YOU</small>" : ""}</span><b>${a.wins}–${a.losses}</b><small>${a.diff > 0 ? "+" : ""}${a.diff}</small></button>`,
      )
      .join(
        "",
      )}<p class="muted tiny">Score difference capped at ±5 per round. Click a crew to scout.</p><div class="scout"><p class="eyebrow">SCOUTING · ${esc(t.teams[scout].name)}</p><p>${lineup(t.teams[scout])}</p><small>${OFFENSES[t.teams[scout].offense].name}<br>${DEFENSES[t.teams[scout].defense].name} · ${COACHES[t.teams[scout].coach].name}</small></div>`;
  $("matchbar").innerHTML =
    `<label>Watch court <select id="watch">${t.fixtures.map((f, i) => `<option value="${i}" ${watch === i ? "selected" : ""}>${esc(t!.teams[f.home].name)} vs ${esc(t!.teams[f.away].name)}</option>`).join("")}</select></label><button data-action="view">${flat ? "3D view" : "Tactical view"}</button>`;
  const f = t.fixtures[watch] ?? t.fixtures[0];
  $("court-foot").innerHTML =
    `<span>${COURTS[t.teams[f.home].court].name} · home arena</span><span>${view!.mode} · home attacks →</span>`;
  const comb = combinations(me);
  const synergies = [
    ...Object.entries(comb.origins).map(
      ([id, n]) =>
        `<span title="${ORIGINS[id as keyof typeof ORIGINS].effect}" class="${n >= 2 ? "active" : ""}">${ORIGINS[id as keyof typeof ORIGINS].name} ${n}/3</span>`,
    ),
    ...Object.entries(comb.traits).map(
      ([id, n]) =>
        `<span title="${TRAITS[id as keyof typeof TRAITS].effect}" class="${n >= 2 ? "active" : ""}">${TRAITS[id as keyof typeof TRAITS].name} ${n}/2</span>`,
    ),
  ].join("");
  $("prep").innerHTML =
    `<div class="section-title"><h2>Your game plan</h2><span>${editable ? "PREP · NO TIMER" : "LOCKED"}</span></div><label class="field">Offense<select id="offense" ${editable ? "" : "disabled"}>${options(OFFENSES, me.offense)}</select><small>${OFFENSES[me.offense].detail}</small></label><label class="field">Defense<select id="defense" ${editable ? "" : "disabled"}>${options(DEFENSES, me.defense)}</select><small>${DEFENSES[me.defense].detail} Zones scale to your lineup size.</small></label><label class="field">Coach<select id="coach" ${editable ? "" : "disabled"}>${options(COACHES, me.coach)}</select><small>${COACHES[me.coach].detail}</small></label><div class="synergies">${synergies}</div><p class="tiny muted">Hover chemistry badges for effects. Unique deployed athletes count.</p>${pre ? `<button class="primary play" data-action="play">${involved ? "Play round" : "Watch playoffs"} →</button>${editable && active(me).length < capacity(me) ? '<p class="warning">You have an empty lineup slot. Select a reserve below, then a tile.</p>' : ""}` : t.phase === "live" ? `<button data-action="pause">${paused ? "Resume" : "Pause"} round</button><div class="speeds">${[1, 2, 4].map((n) => `<button class="${speed === n ? "chosen" : ""}" data-action="speed" data-id="${n}">${n}×</button>`).join("")}</div><button data-action="resolve">Skip animation</button><p class="tiny muted">All courts run together. No commands during play. Pause and speed affect every court.</p>` : t.phase === "finished" ? '<button class="primary" data-action="lobby">Start another tournament</button>' : `<button class="primary" data-action="next">${t.stage === "league" && t.round === 6 ? "Reveal playoff bracket" : t.stage === "semifinal" ? "Go to the final" : "Next round"} →</button>`}`;
  const chosen = me.roster.find((p) => p.uid === selected);
  $("roster-panel").innerHTML =
    `<div class="section-title"><h2>Your roster <small>${me.roster.length}/12</small></h2><button data-action="train" ${!editable || me.gold < 4 || me.level === 3 ? "disabled" : ""}>${me.level === 3 ? "5-player cap reached" : `Upgrade · 4 gold (${me.xp}/${me.level === 1 ? 4 : 8} XP)`}</button></div><div class="roster-layout"><div><p class="tiny muted">1. Select an athlete · 2. Click a tile to place or swap · Attack →</p><div class="formation">${Array.from(
      { length: 15 },
      (_, index) => {
        const row = Math.floor(index / 3),
          col = index % 3,
          slot = col * 5 + row,
          p = me.roster.find((x) => x.slot === slot);
        return `<button class="tile ${p ? "filled" : ""} ${p?.uid === selected ? "selected" : ""}" data-action="tile" data-id="${slot}" ${editable ? "" : "disabled"} aria-label="Formation row ${row + 1}, column ${col + 1}${p ? ", " + PLAYER[p.id].name : ""}">${p ? `${esc(PLAYER[p.id].name)}<small>${"★".repeat(p.star)}</small>` : "<span>＋</span>"}</button>`;
      },
    ).join(
      "",
    )}</div></div><div><div class="roster-cards">${me.roster.map((p) => `<button class="roster-card ${p.uid === selected ? "selected" : ""}" data-action="select" data-id="${p.uid}"><span>${p.slot === null ? "RESERVE" : "ON COURT"} · ${"★".repeat(p.star)}</span><b>${esc(PLAYER[p.id].name)}</b><small>${PLAYER[p.id].position} · ${TRAITS[PLAYER[p.id].trait].name}</small></button>`).join("")}</div>${chosen ? `<div class="athlete-detail"><strong>${PLAYER[chosen.id].name} · ${PLAYER[chosen.id].ability}</strong><p>${PLAYER[chosen.id].detail}</p><small>Shot ${Math.round(PLAYER[chosen.id].shooting * 100)} · Finish ${Math.round(PLAYER[chosen.id].finishing * 100)} · Defense ${Math.round(PLAYER[chosen.id].defense * 100)} · Passing ${Math.round(PLAYER[chosen.id].passing * 100)}. Base ratings, before range and contests.</small><div><button data-action="bench" ${!editable || chosen.slot === null ? "disabled" : ""}>Move to bench</button><button data-action="sell" ${editable ? "" : "disabled"}>Sell · ${sellValue(chosen)} gold</button></div></div>` : '<p class="muted">Select an athlete to inspect their ability or place them.</p>'}</div></div>`;
  $("shop-panel").innerHTML =
    `<div class="section-title"><h2>Recruit athletes <small>3 copies → ★★</small></h2><div><button data-action="lock" ${editable ? "" : "disabled"}>${t.locked ? "🔒 Shop locked" : "Lock shop"}</button><button data-action="reroll" ${!editable || me.gold < 2 ? "disabled" : ""}>Refresh · 2 gold</button></div></div><div class="shop">${me.shop
      .map((id, i) => {
        const a = PLAYER[id];
        return a
          ? `<button class="recruit tier-${a.cost}" data-action="buy" data-id="${i}" ${!editable || me.gold < a.cost || remaining(t!, id) < 1 ? "disabled" : ""}><div class="card-top"><span>${ORIGINS[a.origin].name}</span><b>${a.cost} ◈</b></div><div class="jersey"><span>${a.number}</span></div><h3>${a.name}</h3><small>${a.position} · ${TRAITS[a.trait].name}</small><p>${a.detail}</p><div class="card-bottom">${me.roster.filter((p) => p.id === id && p.star === 1).length}/3 ★ owned <span>${remaining(t!, id)} in pool</span></div></button>`
          : '<div class="recruit sold">RECRUITED</div>';
      })
      .join(
        "",
      )}</div><p class="tiny muted">Next-round income: 8 + up to 3 interest. Shop offers are shared-pool availability, not reserved copies. Bots shop between rounds.</p>`;
  $("save-status").textContent = saved
    ? "Saved in this browser"
    : "Storage unavailable — keep this tab open";
  renderResults();
  if (t.phase !== "live") {
    rebuildPreview();
    if (matches.length && t.phase !== "prepare") preview = matches[watch];
  }
  hud();
}
function renderResults() {
  if (!t) return;
  const el = $("results");
  if (t.phase !== "results" && t.phase !== "finished") {
    el.innerHTML = "";
    return;
  }
  const r = t.results[watch];
  if (!r) {
    el.innerHTML = "";
    return;
  }
  const statLabels: Record<string, string> = {
    attempts: "Shots attempted",
    made: "Shots made",
    threes: "Threes made",
    assists: "Assists",
    passes: "Passes",
    steals: "Steals",
    blocks: "Blocks",
    rebounds: "Rebounds",
    offensiveRebounds: "Offensive boards",
  };
  el.innerHTML = `<section class="panel report"><p class="eyebrow">${r.overtime ? "OVERTIME · " : ""}FINAL RESULT</p><h2>${esc(t.teams[r.winner].name)} win ${Math.max(...r.score)}–${Math.min(...r.score)}</h2><div class="report-head"><span>${esc(t.teams[r.home].name)}</span><span>BOX SCORE</span><span>${esc(t.teams[r.away].name)}</span></div>${Object.entries(
    statLabels,
  )
    .map(
      ([k, label]) =>
        `<div class="stat-row"><b>${r.stats[0][k as keyof (typeof r.stats)[0]]}</b><span>${label}</span><b>${r.stats[1][k as keyof (typeof r.stats)[1]]}</b></div>`,
    )
    .join(
      "",
    )}<p class="muted tiny">${r.events.map(esc).join(" · ")}</p></section>`;
}
function hud() {
  const m = liveMatch();
  if (!m || !t || !document.getElementById("scoreboard")) return;
  const pre = t.phase === "prepare",
    r = t.results[watch];
  const score = pre ? [0, 0] : (r?.score ?? m.score);
  $("scoreboard").innerHTML =
    `<div class="home"><small>HOME ${m.teams[0].id === 0 ? "· YOU" : ""}</small><b>${esc(m.teams[0].name)}</b></div><div class="score"><strong>${score[0]} <i>:</i> ${score[1]}</strong><span>${pre ? "PREPARATION" : t.phase !== "live" ? "FINAL" : m.done ? "FINAL" : m.sudden ? "GOLDEN BASKET" : `${m.overtime ? "OT · " : ""}${Math.max(0, Math.ceil(m.deadline - m.time))}s`}${paused && t.phase === "live" ? " · PAUSED" : ""}</span></div><div class="away"><small>AWAY ${m.teams[1].id === 0 ? "· YOU" : ""}</small><b>${esc(m.teams[1].name)}</b></div>`;
  $("broadcast").innerHTML = pre
    ? '<span class="live-dot"></span> Make your choices below. Athletes move and shoot automatically once the round starts.'
    : `<span class="live-dot"></span> ${esc(r?.events.at(-1) ?? m.events.at(-1)?.text ?? "Final whistle")} <small>${t.phase !== "live" ? "" : m.done ? "Waiting for the other courts · switch games above" : "Possession: " + esc(m.teams[m.possession].name)}</small>`;
  $("fixture-list").innerHTML = t.fixtures
    .map((f, i) => {
      const game = matches[i],
        res = t!.results[i];
      return `<button data-action="watch" data-id="${i}" class="fixture ${watch === i ? "chosen" : ""}"><span>${esc(t!.teams[f.home].name)}</span><b>${t!.phase === "prepare" ? "vs" : (res?.score ?? game?.score ?? [0, 0]).join(" – ")}</b><span>${esc(t!.teams[f.away].name)}</span></button>`;
    })
    .join("");
}
function begin() {
  if (!t || !startRound(t)) return;
  matches = t.fixtures.map((f) =>
    createMatch(
      t!.teams[f.home],
      t!.teams[f.away],
      t!.seed + t!.round * 7919 + f.home * 101 + f.away,
    ),
  );
  watch = Math.max(0, humanFixture());
  paused = false;
  accumulator = 0;
  persist();
  render();
  $("court").scrollIntoView({ behavior: "smooth", block: "center" });
  status("Round started. Your team is playing automatically.");
}
function action(action: string, id: string) {
  if (action === "rules") {
    $("rules") instanceof HTMLDialogElement &&
      ($("rules") as HTMLDialogElement).showModal();
    return;
  }
  if (action === "close-rules") {
    ($("rules") as HTMLDialogElement).close();
    return;
  }
  if (action === "lobby") {
    if (t?.phase === "live") {
      status("Finish this round before starting another tournament.");
      return;
    }
    lobby();
    return;
  }
  if (action === "continue") {
    watch = Math.max(0, humanFixture());
    scout =
      t!.fixtures[watch].home === 0
        ? t!.fixtures[watch].away
        : t!.fixtures[watch].home;
    game();
    return;
  }
  if (!t) return;
  const me = t.teams[0];
  let ok = true;
  switch (action) {
    case "play":
      begin();
      return;
    case "next":
      ok = nextRound(t);
      matches = [];
      watch = Math.max(0, humanFixture());
      scout =
        t.fixtures[watch].home === 0
          ? t.fixtures[watch].away
          : t.fixtures[watch].home;
      break;
    case "resolve":
      if (t.phase !== "live") return;
      matches.forEach(playMatch);
      finishRound(t, matches.map(result));
      paused = false;
      accumulator = 0;
      break;
    case "pause":
      paused = !paused;
      break;
    case "speed":
      speed = Number(id);
      break;
    case "view":
      flat = !flat;
      view?.dispose();
      view = new CourtView($("court"), flat);
      break;
    case "watch":
      watch = Number(id);
      render();
      return;
    case "scout":
      scout = Number(id);
      render();
      return;
    case "select":
      selected = id;
      render();
      status(
        `Selected ${PLAYER[me.roster.find((p) => p.uid === id)!.id].name}. Click a formation tile to place or swap.`,
      );
      return;
    case "tile":
      if (!selected) {
        const p = me.roster.find((p) => p.slot === Number(id));
        if (p) selected = p.uid;
        else {
          status("Select an athlete first, then click a formation tile.");
          return;
        }
      } else ok = place(t, me, selected, Number(id));
      break;
    case "buy":
      ok = buy(t, me, Number(id));
      break;
    case "reroll":
      ok = reroll(t, me);
      break;
    case "train":
      ok = train(t, me);
      break;
    case "bench":
      ok = place(t, me, selected, null);
      break;
    case "sell":
      ok = sell(t, me, selected);
      if (ok) selected = "";
      break;
    case "lock":
      if (t.phase === "prepare") t.locked = !t.locked;
      break;
    default:
      return;
  }
  persist();
  render();
  status(
    ok
      ? action === "buy"
        ? "Athlete recruited. Three matching copies merge automatically. Place new reserves on a tile."
        : action === "train"
          ? "Training purchased. Fill any newly unlocked lineup slot."
          : ""
      : "That move is unavailable. Check gold, lineup capacity, roster space, and keep at least one athlete on court.",
  );
}
app.addEventListener("click", (e) => {
  const target = (e.target as HTMLElement).closest<HTMLElement>(
    "[data-action]",
  );
  if (target && !(target as HTMLButtonElement).disabled)
    action(target.dataset.action!, target.dataset.id ?? "");
});
app.addEventListener("submit", (e) => {
  if ((e.target as HTMLElement).id !== "new-game") return;
  e.preventDefault();
  const data = new FormData(e.target as HTMLFormElement);
  t = createTournament(
    Number(data.get("seed")),
    data.get("starter") as Starter,
    data.get("court") as Court,
  );
  matches = [];
  selected = "";
  watch = Math.max(0, humanFixture());
  scout = t.fixtures[watch].away;
  persist();
  game();
  status(
    "Welcome. Start with three athletes, recruit from the shop, then Play round.",
  );
});
app.addEventListener("change", (e) => {
  const el = e.target as HTMLSelectElement;
  if (!t) return;
  if (el.id === "watch") {
    watch = Number(el.value);
    render();
    return;
  }
  if (t.phase !== "prepare") return;
  if (el.id === "offense") t.teams[0].offense = el.value as Offense;
  else if (el.id === "defense") t.teams[0].defense = el.value as Defense;
  else if (el.id === "coach") t.teams[0].coach = el.value as Coach;
  else return;
  persist();
  render();
});
function frame(now: number) {
  const elapsed = Math.min(0.5, (now - last) / 1000);
  last = now;
  if (t?.phase === "live" && !paused) {
    accumulator += elapsed * speed;
    while (accumulator >= DT) {
      matches.forEach(stepMatch);
      accumulator -= DT;
      if (matches.every((m) => m.done)) {
        finishRound(t, matches.map(result));
        persist();
        render();
        status(
          (t as Tournament).phase === "finished"
            ? "Tournament complete. Start another seed to try a different crew."
            : "Round complete. Review the box score, then advance.",
        );
        break;
      }
    }
  }
  const m = liveMatch();
  if (m && view && document.getElementById("court")) view.render(m);
  if (now - lastHud > 200) {
    hud();
    lastHud = now;
  }
  requestAnimationFrame(frame);
}
Object.defineProperty(window, "__COURT_LEAGUE__", {
  get: () => ({
    tournament: t ? structuredClone(t) : null,
    matches: matches.map((m) => ({
      score: [...m.score],
      time: m.time,
      done: m.done,
      actors: m.actors.length,
      ball: m.ball.phase,
    })),
    renderer: view?.mode,
  }),
});
window.addEventListener("pagehide", persist);
lobby();
requestAnimationFrame(frame);
