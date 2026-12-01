import "./style.css";
import { Arena } from "./arena";
import { AudioEngine } from "./audio";
import {
  AUGMENTS,
  CAPACITY,
  COACHES,
  Coach,
  Support,
  SUPPORTS,
  ORIGINS,
  ROLES,
  ROSTER,
  UNITS,
  Owned,
  STARTERS,
  Starter,
  Mode,
  Augment,
  XP_NEED,
  hash,
  synergy,
  tier,
  FIXED_DT,
} from "./data";
import {
  Run,
  Profile,
  createRun,
  buy,
  reroll,
  levelUp,
  deploy,
  bench,
  sell,
  recruitStaff,
  chooseAugment,
  finishRound,
  nextRound,
  save,
  restore,
  validRun,
} from "./state";
import {
  Battle,
  TeamConfig,
  makeBattle,
  homeTeam,
  enemyTeam,
  step,
  result,
} from "./sim";
const app = document.querySelector<HTMLDivElement>("#app")!;
const restored = restore();
let profile = restored.profile,
  run = restored.run;
let active = false,
  selected: string | null = null,
  battle: Battle | null = null,
  accumulator = 0,
  eventCursor = 0,
  paused = false,
  mode: Mode = "run",
  challenge = "",
  practiceEnemy = restored.run?.practice?.opponent ?? "balanced",
  practiceRound = restored.run?.practice?.difficulty ?? 5,
  modalOpen = false,
  codexFilter = "all";
let modalCloseable = true;
const audio = new AudioEngine();
let arena: Arena;
let toastTimer: number = 0;
let hasWarnedSave = false;
const esc = (v: unknown) =>
  String(v).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const btn = (
  label: string,
  action: string,
  cls = "",
  disabled = false,
  extra = "",
) =>
  `<button class="${cls}" data-action="${action}" ${disabled ? "disabled" : ""} ${extra}>${label}</button>`;
const badge = (s: string, c = "") => `<span class="badge ${c}">${s}</span>`;
function roleIcon(id: string) {
  return ROLES[UNITS[id].role].icon;
}
function avatar(id: string, large = false) {
  const d = UNITS[id];
  return `<div class="avatar ${d.shape} ${large ? "large" : ""}" style="--accent:${d.color}"><span class="head"></span><span class="jersey">${d.number}</span><i>${ROLES[d.role].icon}</i></div>`;
}
app.innerHTML = `<header><a class="brand" href="#" data-action="home"><span class="brand-mark">◉</span><span>COURT<span class="brand-sub">KINGS</span></span><small>SCORING AUTO BATTLER</small></a><nav>${btn("Roster", "codex", "nav-btn")}${btn("Scorebook", "scorebook", "nav-btn")}${btn("Locker", "locker", "nav-btn")}${btn("How to play", "help", "nav-btn")}${btn("⚙", "settings", "icon-btn", false, 'aria-label="Settings"')}</nav></header><main id="layout" class="menu-mode"><section id="status" class="status"></section><aside id="left" class="left-panel"></aside><section class="arena-wrap"><div class="arena-top" id="arena-top"></div><div class="canvas-wrap"><canvas id="court" aria-label="Basketball arena. Select an athlete, then click a tile on the left half to position it." tabindex="0"></canvas><div id="labels" class="world-labels"></div><div id="menu-overlay"></div><div id="battle-callout"></div><div id="battle-feed" aria-label="Recent round events"></div><div id="arena-bottom"></div></div><div id="bench" class="bench"></div></section><aside id="right" class="right-panel"></aside><section id="shop" class="shop"></section><footer id="footer"></footer></main><div id="modal-root"></div><div id="toast" role="status" aria-live="polite"></div><input id="import-save" type="file" accept="application/json" hidden>`;
try {
  arena = new Arena(
    document.querySelector("#court")!,
    document.querySelector("#labels")!,
  );
} catch (e) {
  document.querySelector(".canvas-wrap")!.innerHTML =
    `<div class="webgl-error"><h2>3D graphics couldn’t start</h2><p>Enable hardware acceleration in your browser and reload. Try a current Chrome, Edge, or Firefox browser.</p>${btn("Reload", "reload", "primary")}</div>`;
  throw e;
}
const $ = (id: string) => document.getElementById(id)!;
function persist() {
  const success = save(run, profile);
  if (!success && !hasWarnedSave) {
    hasWarnedSave = true;
    toast(
      "Browser storage is unavailable. Export your save in Settings before closing.",
    );
  }
}
function configure() {
  audio.enabled = profile.settings.sound;
  audio.volume = profile.settings.volume;
  arena.configure(profile);
}
function toast(message: string) {
  if (!message) return;
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(
    () => $("toast").classList.remove("show"),
    2800,
  );
}
function modal(content: string, closeable = true) {
  modalOpen = true;
  modalCloseable = closeable;
  $("modal-root").innerHTML =
    `<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-label="Game menu">${closeable ? btn("×", "close", "modal-close", false, 'aria-label="Close dialog"') : ""}${content}</section></div>`;
  requestAnimationFrame(() =>
    $("modal-root").querySelector<HTMLButtonElement>("button")?.focus(),
  );
}
function closeModal() {
  modalOpen = false;
  $("modal-root").innerHTML = "";
}
function lineup() {
  return run ? homeTeam(run) : homeTeam(createRun("street", "run", 42));
}
function rival() {
  return run
    ? enemyTeam(
        run.mode === "practice" ? { ...run, round: practiceRound } : run,
        run.mode === "practice" ? practiceEnemy : undefined,
      )
    : enemyTeam(createRun("street", "run", 42));
}
function refreshArena() {
  arena.setTeams(lineup(), rival());
  arena.select(selected);
  arena.setGrid(active);
}
function showMenu() {
  active = false;
  battle = null;
  paused = false;
  closeModal();
  $("layout").classList.add("menu-mode");
  for (const id of [
    "status",
    "left",
    "right",
    "shop",
    "bench",
    "arena-top",
    "arena-bottom",
    "footer",
  ])
    $(id).innerHTML = "";
  $("battle-callout").innerHTML = "";
  $("battle-feed").innerHTML = "";
  arena.setGrid(false);
  arena.setTeams(
    homeTeam(createRun("showtime", "run", 11)),
    enemyTeam({ ...createRun("street", "run", 42), round: 5 }),
  );
  $("menu-overlay").innerHTML =
    `<div class="hero"><div class="eyebrow"><span class="live-dot"></span> THE COURT IS YOUR CHESSBOARD</div><h1>BUILD A CREW.<br><em>BREAK THE<br>SCOREBOARD.</em></h1><p>Draft athletes. Stack synergies. Watch every player<br>shoot, block, and rebound on their own rhythm.</p><div class="hero-actions">${btn("PLAY A RUN <span>↗</span>", "new-run", "primary big")}${run && run.phase !== "finished" ? btn("Resume run · Round " + run.round, "resume", "secondary big") : ""}</div><div class="mode-grid">${btn("<b>◈ DAILY COURT</b><small>Same seed. Fresh challenge.</small>", "daily", "mode-card")}${btn("<b>⌁ PRACTICE LAB</b><small>All athletes. Experiment freely.</small>", "practice", "mode-card")}${btn("<b>ϟ CHALLENGES</b><small>Win with a twist.</small>", "challenges", "mode-card")}</div><div class="hero-stats"><span><b>${profile.totalWins}</b> ROUND WINS</span><span><b>${profile.best}/8</b> BEST RUN</span><span><b>${profile.coins}</b> LOCKER TOKENS</span></div></div><div class="menu-note">Independent shot timers · Multiple balls · Automatic abilities<br>Single-player edition · Progress saved on this browser</div>`;
}
function startMenu(m: Mode, c = "") {
  mode = m;
  challenge = c;
  modal(
    `<div class="eyebrow">${m === "daily" ? "DAILY COURT · " + new Date().toISOString().slice(0, 10) : m === "practice" ? "PRACTICE LAB" : "CHOOSE YOUR OPENING"}</div><h2>Every crew has a style.</h2><p class="muted">Start with three athletes. Recruit, merge, and change direction as you play.</p><div class="starter-grid">${Object.entries(
      STARTERS,
    )
      .map(
        ([id, s]) =>
          `<button class="starter-card" data-action="start" data-id="${id}"><div class="starter-portraits">${s.ids.map((i) => avatar(i)).join("")}</div><h3>${s.name}</h3><p>${s.description}</p><span>${s.ids.map((i) => UNITS[i].name).join(" · ")}</span><strong>CHOOSE CREW →</strong></button>`,
      )
      .join(
        "",
      )}</div><p class="tiny">${m === "daily" ? "The daily seed uses the UTC date. Results stay on this device." : m === "practice" ? "Practice gives you 99 gold, maximum level, free athlete picks, and no run damage." : "Reach 8 wins before your team health runs out. No preparation timer."}</p>`,
  );
}
function start(starter: Starter) {
  const seed =
    mode === "daily"
      ? hash(new Date().toISOString().slice(0, 10))
      : crypto.getRandomValues(new Uint32Array(1))[0];
  run = createRun(starter, mode, seed, challenge);
  practiceEnemy = "balanced";
  practiceRound = 5;
  selected = run.roster[0].uid;
  active = true;
  paused = false;
  battle = null;
  closeModal();
  render();
  persist();
  audio.play("start");
  if (!profile.tutorial) help(true);
}
function render() {
  if (!active || !run) return;
  $("layout").classList.remove("menu-mode");
  $("menu-overlay").innerHTML = "";
  renderStatus();
  renderLeft();
  renderRight();
  renderBench();
  renderShop();
  renderTop();
  $("footer").innerHTML =
    `<span>${run.mode === "practice" ? "PRACTICE LAB" : run.mode === "daily" ? "DAILY · " + esc(run.dailyDate ?? new Date().toISOString().slice(0, 10)) : run.mode === "challenge" ? "CHALLENGE: " + esc(run.challenge.toUpperCase().replace("-", " ")) : "ROAD TO THE CROWN"} <i>·</i> Progress saved locally</span><span><kbd>R</kbd> Reroll <kbd>F</kbd> Train <kbd>Space</kbd> ${run.phase === "battle" ? "Pause" : "Play"}</span>`;
  if (run.phase !== "battle") {
    refreshArena();
    $("battle-callout").innerHTML = "";
    $("battle-feed").innerHTML = "";
  }
  if (run.pendingAugments.length) augmentModal();
  else if (
    (run.phase === "result" || run.phase === "finished") &&
    run.lastResult
  )
    resultModal();
}
function renderStatus() {
  if (!run) return;
  const inBattle = run.phase === "battle";
  $("status").innerHTML =
    `<div class="round-block"><span class="eyebrow">${run.mode === "practice" ? "LAB SESSION" : "ROUND"}</span><b>${String(run.round).padStart(2, "0")}</b></div><div class="run-track"><span class="eyebrow">ROAD TO THE CROWN</span><div>${Array.from({ length: 8 }, (_, i) => `<i class="${i < run!.wins ? "earned" : ""}">${i < run!.wins ? "★" : "·"}</i>`).join("")}<strong>${run.wins}/8</strong></div></div><div class="resource health"><span>TEAM HEALTH</span><b>♥ ${run.health}</b></div><div class="resource gold"><span>GOLD <small title="Earn +1 interest per 10 saved gold, up to +3 after the round.">ⓘ</small></span><b>● ${run.gold}</b></div><div class="resource level"><span>LEVEL ${run.level} · ${run.roster.filter((u) => u.deployed).length}/${CAPACITY[run.level]} ATHLETES</span><b>${run.level === 6 ? "MAX" : `${run.xp}/${XP_NEED[run.level]} XP`}</b></div><div class="status-action">${inBattle ? btn(paused ? "▶ Resume" : "Ⅱ Pause", "pause", "secondary") : btn("PLAY ROUND <span>▶</span>", "battle", "primary", !run.roster.some((u) => u.deployed) || run.pendingAugments.length > 0 || run.phase !== "prepare")}</div>`;
}
function renderTop() {
  if (!run) return;
  const t = rival();
  $("arena-top").innerHTML =
    `<div><span class="team-dot home"></span> YOUR CREW <span class="vs">VS</span> <span class="team-dot away"></span> ${esc(t.name.toUpperCase())}</div><div class="arena-controls">${run.mode === "practice" ? `<select id="enemy-select" aria-label="Practice opponent" ${run.phase === "battle" ? "disabled" : ""}>${["balanced", "air", "hustle", "pro"].map((v) => `<option value="${v}" ${practiceEnemy === v ? "selected" : ""}>${v[0].toUpperCase() + v.slice(1)} opponent</option>`).join("")}</select><select id="difficulty-select" aria-label="Practice difficulty" ${run.phase === "battle" ? "disabled" : ""}>${[1, 5, 9, 13].map((v) => `<option value="${v}" ${practiceRound === v ? "selected" : ""}>${v === 1 ? "Easy" : v === 5 ? "Standard" : v === 9 ? "Hard" : "Elite"}</option>`).join("")}</select>` : ""}${btn(profile.settings.speed + "×", "speed", "chip")}${btn(profile.settings.sound ? "♪ ON" : "♪ OFF", "sound", "chip")}${btn("Scout", "scout-team", "chip")}</div>`;
  $("arena-bottom").innerHTML =
    run.phase === "battle"
      ? `<div class="battle-score"><strong id="home-score">${battle?.scores[0] ?? 0}</strong><span><b id="round-clock">${Math.ceil(battle?.remaining ?? 40)}s</b><small id="round-rule">FIRST TO 21</small></span><strong id="away-score">${battle?.scores[1] ?? 0}</strong></div>`
      : `<div class="placement-hint"><span>↖</span> ${selected ? "Click a tile to place your selected athlete." : "Select an athlete or drag one from your bench."} <small>Left basket: defend · Right basket: score</small></div>`;
}
function renderLeft() {
  if (!run) return;
  const counts = synergy(run.roster);
  const team = run.roster.filter((u) => u.deployed);
  $("left").innerHTML =
    `<div class="panel-heading"><span>TEAM CHEMISTRY</span><small>Unique athletes</small></div><div class="synergy-list">${Object.entries(
      ORIGINS,
    )
      .map(([id, o]) => {
        const n = counts[id as keyof typeof counts];
        const next = o.thresholds.find((t) => t > n) ?? 4;
        return `<div class="synergy ${tier(n) ? "lit" : ""}" title="${o.description}"><div class="origin-symbol ${id}">${{ street: "⌁", pro: "◇", showtime: "✦", hustle: "ϟ" }[id]}</div><div><b>${o.name}</b><div class="synergy-pips">${[1, 2, 3, 4].map((x) => `<i class="${x <= n ? "filled" : ""}"></i>`).join("")}</div></div><strong>${n}/${next}</strong></div>`;
      })
      .join("")}</div><p class="tiny tip">${
      Object.entries(counts)
        .filter(([, n]) => tier(n))
        .map(([id, n]) =>
          id === "street"
            ? `Street: +${tier(n) * 6}% action speed.`
            : id === "pro"
              ? `Pro: +${tier(n) * 4}% accuracy.`
              : id === "showtime"
                ? "Showtime: dunks charge the team."
                : "Hustle: stronger rebounds and block recovery.",
        )
        .join("<br>") ||
      "Collect 2 different athletes of an origin to activate a team bonus."
    }</p><div class="panel-heading staff-heading"><span>COURTSIDE</span>${btn("Manage", "staff", "text-btn", run.phase !== "prepare")}</div><div class="staff-slot ${run.coach ? "hired" : ""}"><span>${run.coach ? COACHES[run.coach].icon : "⌘"}</span><div><b>${run.coach ? COACHES[run.coach].name : "Coach"}</b><small>${run.coach ? "Active team ability" : run.level < 4 ? "Unlocks at level 4" : "Recruit for 6 gold"}</small></div></div><div class="staff-slot ${run.support ? "hired" : ""}"><span>${run.support ? SUPPORTS[run.support].icon : "✦"}</span><div><b>${run.support ? SUPPORTS[run.support].name : "Support"}</b><small>${run.support ? "Supporting lane " + (run.supportRow + 1) : run.level < 5 ? "Unlocks at level 5" : "Mascot or superfan"}</small></div></div>${
      run.augments.length
        ? `<div class="panel-heading"><span>UPGRADES</span></div><div class="augment-pills">${run.augments
            .map((id) => {
              const a = AUGMENTS.find((a) => a.id === id)!;
              return `<span title="${a.description}">${a.icon} ${a.name}</span>`;
            })
            .join("")}</div>`
        : ""
    }<div class="economy-note"><span>AFTER THE ROUND</span><p>6 base gold + win & streak bonuses.<br>Save 10 / 20 / 30 for +1 / +2 / +3 interest.</p></div>`;
}
function renderRight() {
  if (!run) return;
  const own = run.roster.find((u) => u.uid === selected),
    enemy = rival().units.find((u) => u.uid === selected);
  const u = own ?? enemy;
  const editable = run.phase === "prepare" && !run.pendingAugments.length;
  $("right").innerHTML = u
    ? `<div class="panel-heading"><span>${own ? "ATHLETE DETAILS" : "SCOUTING RIVAL"}</span>${badge("● " + UNITS[u.def].cost, "gold")}</div><div class="inspector-avatar">${avatar(u.def, true)}</div><div class="inspector-title"><h2>${UNITS[u.def].name}</h2><span class="stars">${"★".repeat(u.star)}</span></div><p class="role-line">${ROLES[UNITS[u.def].role].name} <i>·</i> ${ORIGINS[UNITS[u.def].origin].name}</p><div class="stat-grid"><div><b>${Math.round((UNITS[u.def].accuracy + (u.star - 1) * 0.08) * 100)}%</b><span>BASE ACCURACY</span></div><div><b>${(UNITS[u.def].interval / (1 + (u.star - 1) * 0.17)).toFixed(1)}s</b><span>BASE ACTION</span></div></div><div class="ability"><span>${ROLES[UNITS[u.def].role].icon}</span><h3>${UNITS[u.def].ability}</h3><p>${UNITS[u.def].description}</p></div><p class="position-tip">${ROLES[UNITS[u.def].role].tip}</p>${own ? `<div class="athlete-actions">${btn(u.deployed ? "Move to bench" : "Auto place", "bench-toggle", "secondary", !editable, 'data-id="' + u.uid + '"')}${btn("Sell · " + UNITS[u.def].cost * (u.star === 1 ? 1 : u.star === 2 ? 3 : 9) + " gold", "sell", "subtle", !editable, 'data-id="' + u.uid + '"')}</div>` : ""}`
    : `<div class="panel-heading"><span>BUILD YOUR ADVANTAGE</span></div><div class="empty-inspector"><span>⌁</span><h3>Every tile matters.</h3><p>Keep your playmaker within 3 tiles of a scorer. Centers near your basket block more shots.</p><p>Back-half shooters score 3. Front-half shooters score 2 with better range.</p>${btn("Inspect a rival", "scout", "secondary")}${run.mode === "practice" ? btn("Add any athlete", "lab-roster", "primary") : ""}</div>`;
  $("right").insertAdjacentHTML(
    "afterbegin",
    `<label class="athlete-select">Select athlete<select data-athlete-picker aria-label="Select athlete">${[...run.roster, ...rival().units].map((x) => `<option value="${x.uid}" ${selected === x.uid ? "selected" : ""}>${x.uid.startsWith("e") ? "Rival · " : ""}${UNITS[x.def].name} ${"★".repeat(x.star)}${!x.deployed ? " · Bench" : ""}</option>`).join("")}</select></label>`,
  );
  if (run.mode === "practice" && u)
    $("right").insertAdjacentHTML(
      "beforeend",
      btn("＋ Add any athlete", "lab-roster", "text-btn"),
    );
}
function inspectMobile() {
  renderRight();
  modal($("right").innerHTML);
}
function renderBench() {
  if (!run) return;
  const benchUnits = run.roster.filter((u) => !u.deployed);
  $("bench").innerHTML =
    `<div class="bench-heading"><b>BENCH</b><small>${benchUnits.length}/8</small></div><div class="mobile-tools">${btn("Athlete", "inspect-mobile", "chip")}${btn("Staff", "staff", "chip", run.phase !== "prepare")}${run.mode === "practice" ? btn("Recruit", "lab-roster", "chip", run.phase !== "prepare") : ""}</div><div class="bench-slots">${Array.from(
      { length: 8 },
      (_, i) => {
        const u = benchUnits[i];
        return u
          ? `<button class="bench-unit ${selected === u.uid ? "selected" : ""}" data-action="select" data-id="${u.uid}" draggable="${run!.phase === "prepare"}" title="${UNITS[u.def].name}: select then click a court tile">${avatar(u.def)}<b>${UNITS[u.def].name}</b><span class="stars">${"★".repeat(u.star)}</span></button>`
          : `<div class="empty-bench" data-drop="bench">＋</div>`;
      },
    ).join("")}</div>`;
}
function renderShop() {
  if (!run) return;
  const editable = run.phase === "prepare" && !run.pendingAugments.length;
  $("shop").innerHTML =
    `<div class="shop-heading"><div><span class="eyebrow">RECRUITMENT</span><span class="shop-tip">3 matching athletes → ★★ <i>·</i> Three ★★ → ★★★</span></div>${btn(run.locked ? "▣ SHOP LOCKED" : "▢ Lock shop", "lock", "chip", !editable)}<span class="income">${esc(run.lastIncome)}</span></div><div class="shop-content"><div class="shop-cards">${run.shop
      .map((id, i) => {
        if (!id) return `<div class="sold-card"><span>✓</span>RECRUITED</div>`;
        const d = UNITS[id],
          copies = run!.roster.filter(
            (u) => u.def === id && u.star === 1,
          ).length;
        return `<button class="shop-card rarity-${d.cost}" style="--card-accent:${d.color}" data-action="buy" data-index="${i}" ${!editable || run!.gold < d.cost ? "disabled" : ""} title="${d.ability}: ${d.description}"><div class="card-top"><span>${ROLES[d.role].icon} ${ROLES[d.role].name}</span><b>● ${d.cost}</b></div><div class="card-body">${avatar(id)}<div><h3>${d.name}</h3><small>${ORIGINS[d.origin].name}</small>${copies ? `<span class="copy-badge ${copies >= 2 ? "merge-ready" : ""}">${copies >= 2 ? "MERGE READY" : copies + " owned"}</span>` : ""}</div></div><div class="card-bottom">${d.ability} <span>＋</span></div></button>`;
      })
      .join(
        "",
      )}</div><div class="shop-tools">${btn("↻ REROLL <b>● 2</b>", "reroll", "secondary", !editable || run.gold < 2 || run.challenge === "no-rerolls")}${btn(run.level === 6 ? "MAX LEVEL" : "↑ TRAIN +4 XP <b>● 4</b>", "train", "primary", !editable || run.gold < 4 || run.level === 6)}<small>${run.level === 3 ? "Next level: coach slot" : run.level === 4 ? "Next level: support slot" : run.level === 5 ? "Next level: sixth athlete" : "Invest in your roster capacity"}</small></div></div>`;
}
function actionMessage(message: string) {
  toast(message);
  if (message.startsWith("Merged")) audio.play("merge");
  else if (message.startsWith("Recruited")) audio.play("buy");
  else audio.play("click");
  if (
    run &&
    selected &&
    !run.roster.some((u) => u.uid === selected) &&
    !rival().units.some((u) => u.uid === selected)
  )
    selected = run.roster[0]?.uid ?? null;
  render();
  persist();
}
function launchBattle() {
  if (!run || run.phase !== "prepare" || run.pendingAugments.length) return;
  if (!run.roster.some((u) => u.deployed)) {
    toast("Put an athlete on the court first.");
    return;
  }
  run.phase = "battle";
  paused = false;
  accumulator = 0;
  eventCursor = 0;
  closeModal();
  arena.setTeams(homeTeam(run), rival());
  arena.select(null);
  arena.setGrid(false);
  battle = makeBattle(
    homeTeam(run),
    rival(),
    run.seed + (run.mode === "practice" ? 1 : run.round) * 997,
  );
  persist();
  renderStatus();
  renderShop();
  renderBench();
  renderRight();
  renderTop();
  audio.play("start");
  $("battle-callout").innerHTML =
    "<span>AUTO ROUND</span><small>Every athlete acts independently</small>";
  window.setTimeout(() => {
    if (battle && !battle.done) $("battle-callout").innerHTML = "";
    $("battle-feed").innerHTML = "";
  }, 1500);
}
function finish() {
  if (!run || !battle) return;
  const r = result(battle);
  finishRound(run, r, profile);
  audio.play(r.win ? "win" : "lose");
  persist();
  renderStatus();
  resultModal();
}
function resultModal() {
  if (!run?.lastResult) return;
  const r = run.lastResult,
    finished = run.phase === "finished";
  const champion = finished && run.wins >= 8;
  const mvp = r.stats.slice().sort((a, b) => b.points - a.points)[0];
  modal(
    `<div class="result-banner ${r.win ? "won" : "lost"}"><div class="eyebrow">${champion ? "EIGHT WINS. ONE CROWN." : finished ? "RUN COMPLETE" : r.draw ? "EVENLY MATCHED" : r.win ? "YOUR CREW DELIVERED" : "TIME TO ADAPT"}</div><h2>${champion ? "COURT ROYALTY" : finished ? "A RUN TO BUILD ON" : r.draw ? "ROUND DRAW" : r.win ? "ROUND WON" : "ROUND LOST"}</h2><div class="result-score"><b>${r.home}</b><span>—</span><b>${r.away}</b></div><p>${run.mode === "practice" ? "Practice complete. No team health or run rewards change." : r.win ? "Your combinations made the difference." : r.draw ? "Your crew loses 8 health." : "−" + r.damage + " team health. Change your lineup, positioning, or support."}</p></div><div class="result-meta"><span>${run.wins}/8 wins</span><span>♥ ${run.health} health</span><span>MVP: ${esc(mvp?.name ?? "—")} · ${mvp?.points ?? 0} points</span></div><div class="table-wrap"><table><thead><tr><th>Athlete</th><th>PTS</th><th>FG</th><th>BLK</th><th>REB</th><th>AST</th><th>STL</th></tr></thead><tbody>${r.stats.map((s) => `<tr><td>${esc(s.name)}</td><td><b>${s.points}</b></td><td>${s.made}/${s.attempts}</td><td>${s.blocks}</td><td>${s.rebounds}</td><td>${s.assists}</td><td>${s.steals}</td></tr>`).join("")}</tbody></table></div>${run.mode === "practice" ? `<p class="lab-comparison">Fixed seed · Repeat this lineup to reproduce the result.${run.history.length > 1 ? ` Previous: ${run.history.at(-2)!.home}–${run.history.at(-2)!.away}.` : ""}</p>` : ""}<p class="tiny">Assists count charge passes. Every result comes from this round’s simulation.</p><div class="modal-actions">${run.mode === "practice" ? btn("Run same lineup again", "lab-repeat", "secondary") : ""}${finished ? btn("Back to clubhouse", "home", "secondary") + btn("Start another run", "new-run", "primary") : btn(run.mode === "practice" ? "Back to the lab →" : "Recruit for next round →", "next", "primary")}</div>`,
    false,
  );
}
function augmentModal() {
  if (!run) return;
  modal(
    `<div class="eyebrow">ROUND ${run.round} · CHOOSE ONE</div><h2>Give your crew an edge.</h2><p class="muted">This upgrade lasts for the rest of the run.</p><div class="augment-options">${run.pendingAugments
      .map((id) => {
        const a = AUGMENTS.find((a) => a.id === id)!;
        return `<button class="augment-card" data-action="augment" data-id="${id}"><span>${a.icon}</span><h3>${a.name}</h3><p>${a.description}</p><b>TAKE UPGRADE →</b></button>`;
      })
      .join("")}</div>`,
    false,
  );
}
function staffModal() {
  if (!run) return;
  modal(
    `<div class="eyebrow">COURTSIDE STAFF</div><h2>More than five athletes.</h2><p class="muted">Each recruitment or replacement costs 6 gold. Staff do not count toward athlete capacity.</p><h3>Coach · Level 4</h3><div class="staff-grid">${Object.entries(
      COACHES,
    )
      .map(
        ([id, c]) =>
          `<button class="staff-card ${run!.coach === id ? "chosen" : ""}" data-action="coach" data-id="${id}" ${run!.level < 4 || run!.gold < 6 || run!.coach === id || run!.phase !== "prepare" ? "disabled" : ""}><span>${c.icon}</span><h3>${c.name}</h3><p>${c.description}</p><b>${run!.coach === id ? "RECRUITED" : "● 6"}</b></button>`,
      )
      .join(
        "",
      )}</div><h3>Support · Level 5</h3><div class="staff-grid two">${Object.entries(
      SUPPORTS,
    )
      .map(
        ([id, c]) =>
          `<button class="staff-card ${run!.support === id ? "chosen" : ""}" data-action="support" data-id="${id}" ${run!.level < 5 || run!.gold < 6 || run!.support === id || run!.phase !== "prepare" ? "disabled" : ""}><span>${c.icon}</span><h3>${c.name}</h3><p>${c.description}</p><b>${run!.support === id ? "RECRUITED" : "● 6"}</b></button>`,
      )
      .join("")}</div>${
      run.mode === "practice"
        ? `<h3>Lab upgrades · Toggle freely</h3><div class="filter-row">${AUGMENTS.filter(
            (a) => a.id !== "bank",
          )
            .map((a) =>
              btn(
                a.icon + " " + a.name,
                "lab-augment",
                "chip " + (run!.augments.includes(a.id) ? "active" : ""),
                run!.phase !== "prepare",
                `data-id="${a.id}" title="${a.description}"`,
              ),
            )
            .join("")}</div>`
        : ""
    }<label class="lane-control">Superfan favourite lane <select id="support-lane" ${run.phase !== "prepare" ? "disabled" : ""}>${Array.from({ length: 6 }, (_, i) => `<option value="${i}" ${i === run!.supportRow ? "selected" : ""}>Lane ${i + 1}</option>`).join("")}</select></label><p class="tiny">The superfan follows the athlete nearest this lane, favouring the forward tile on a tie. Mascot rallies cover the whole team.</p>`,
  );
}
function help(first = false) {
  modal(
    `<div class="eyebrow">${first ? "WELCOME TO YOUR FIRST COURT" : "THE PLAYBOOK"}</div><h2>Build combinations. Break the scoreboard.</h2><div class="how-grid"><article><span>01</span><h3>Recruit & merge</h3><p>Buy from five random offers. Three copies at the same star level merge automatically, preserving a deployed copy’s position.</p></article><article><span>02</span><h3>Place your pieces</h3><p>Select a piece or bench athlete, then click a tile on the left. Occupied tiles swap pieces. You can also drag pieces. Arrow keys move your selected athlete one tile; use the athlete selector to inspect any piece.</p></article><article><span>03</span><h3>Watch the race</h3><p>Each athlete has their own shot timer. Multiple balls fly at once. First to 21 wins; otherwise the higher score after 40 seconds wins. Ties get 8 seconds overtime.</p></article><article><span>04</span><h3>Adapt & advance</h3><p>Earn gold after each round. Train for capacity, coaches, support, and a sixth athlete. Reach 8 wins before losing all 100 health.</p></article></div><div class="rules-box"><h3>Positioning that matters</h3><ul><li><b>Shooters:</b> the three leftmost columns give 3-point shots. Moving forward improves range but switches to 2 points.</li><li><b>Playmakers:</b> put a scorer within 3 tiles to receive charge passes.</li><li><b>Centers:</b> nearer your left basket means stronger blocks. Nearby allies benefit from screens.</li><li><b>Dunkers & rebounders:</b> forward columns improve attack speed or rebounding.</li><li><b>Thieves:</b> move forward to reach opponents. Defenders can contest close rivals.</li></ul></div><p class="tiny">Origins count unique athlete identities, not duplicate copies. A ★★ athlete is stronger but still counts as one. Losing costs 12 health plus the scoring gap (maximum 28); tied rounds cost 8. Runs finish after 16 rounds at the latest.</p><div class="modal-actions">${btn(first ? "Let’s play →" : "Got it", "help-done", "primary")}</div>`,
  );
}
function codex(lab = false) {
  modal(
    `<div class="eyebrow">${lab ? "PRACTICE LAB · FREE RECRUITMENT" : "ATHLETE COLLECTION"}</div><h2>Find your next combination.</h2><div class="filter-row">${["all", "street", "pro", "showtime", "hustle"].map((id) => btn(id === "all" ? "All athletes" : ORIGINS[id as keyof typeof ORIGINS].name, "filter", codexFilter === id ? "chip active" : "chip", false, `data-id="${id}" data-lab="${lab}"`)).join("")}</div><div class="codex-grid">${ROSTER.filter(
      (d) => codexFilter === "all" || d.origin === codexFilter,
    )
      .map(
        (d) =>
          `<article class="codex-card">${avatar(d.id)}<div><h3>${d.name} <small>● ${d.cost}</small></h3><span>${ORIGINS[d.origin].name} / ${ROLES[d.role].name}</span><p><b>${d.ability}.</b> ${d.description}</p><small>${Math.round(d.accuracy * 100)}% accuracy · ${d.interval}s action</small>${lab ? btn("Add to bench", "lab-add", "chip", false, `data-id="${d.id}"`) : ""}</div></article>`,
      )
      .join("")}</div>`,
  );
}
function locker() {
  const skins = [
    {
      id: "teal",
      name: "Mint Circuit",
      type: "jersey",
      cost: 0,
      color: "#51dac2",
    },
    {
      id: "gold",
      name: "Golden Hour",
      type: "jersey",
      cost: 60,
      color: "#ffc36a",
    },
    {
      id: "violet",
      name: "Purple Reign",
      type: "jersey",
      cost: 60,
      color: "#c397ff",
    },
    {
      id: "midnight",
      name: "Midnight Rooftop",
      type: "court",
      cost: 0,
      color: "#29434c",
    },
    {
      id: "sunset",
      name: "After Hours",
      type: "court",
      cost: 90,
      color: "#946154",
    },
    {
      id: "neon",
      name: "Electric Court",
      type: "court",
      cost: 90,
      color: "#504275",
    },
  ];
  modal(
    `<div class="eyebrow">YOUR LOCKER · ${profile.coins} TOKENS</div><h2>Make the court yours.</h2><p class="muted">Earn 12 tokens per round win, 4 per loss, and 60 for a crown. Cosmetics only; no paid purchases in this edition.</p><div class="locker-grid">${skins
      .map((s) => {
        const owned = profile.unlocks.includes(s.id);
        const equipped =
          (s.type === "jersey" ? profile.jersey : profile.court) === s.id;
        return `<button class="locker-card ${equipped ? "chosen" : ""}" data-action="cosmetic" data-id="${s.id}" data-type="${s.type}" data-cost="${s.cost}" ${!owned && profile.coins < s.cost ? "disabled" : ""}><div class="swatch" style="--swatch:${s.color}">${s.type === "jersey" ? "11" : "▦"}</div><small>${s.type.toUpperCase()}</small><h3>${s.name}</h3><b>${equipped ? "EQUIPPED" : owned ? "EQUIP" : s.cost + " TOKENS"}</b></button>`;
      })
      .join("")}</div><h3>Your recent runs</h3><div class="records">${
      profile.records.length
        ? profile.records
            .slice(0, 5)
            .map(
              (r) =>
                `<div><span>${new Date(r.date).toLocaleDateString()} · ${esc(r.mode)}</span><b>${r.champion ? "♛ CROWN" : r.wins + "/8 WINS"}</b></div>`,
            )
            .join("")
        : "Complete a run to start your record."
    }</div>`,
  );
}
function settings() {
  modal(
    `<div class="eyebrow">SETTINGS & SAVE</div><h2>Your court, your pace.</h2><div class="settings-list"><label>Sound ${btn(profile.settings.sound ? "On" : "Off", "setting-sound", "chip")}</label><label>Volume <input id="volume" type="range" min="0" max="1" step=".05" value="${profile.settings.volume}"></label><label>Animation movement ${btn(profile.settings.motion ? "Full" : "Reduced", "motion", "chip")}</label><label>Graphics ${btn(profile.settings.quality === "high" ? "High" : "Low", "quality", "chip")}</label><label>Round speed ${btn(profile.settings.speed + "×", "setting-speed", "chip")}</label></div><div class="rules-box"><h3>Your progress stays on this browser.</h3><p>Export a backup to move your run and locker to another device. Import replaces this browser’s current progress.</p><div class="modal-actions">${btn("Export save", "export", "secondary")}${btn("Import save", "import", "subtle", !!battle && !battle.done)}</div></div><p class="tiny">Daily courts use the UTC date. This edition plays locally against bot teams. No account or connection is needed after the game loads.</p>`,
  );
}
function scorebook() {
  const history = run?.history ?? [];
  modal(
    `<div class="eyebrow">YOUR CURRENT RUN</div><h2>The scorebook.</h2><p class="muted">${history.length ? `${history.length} rounds played. ${run!.wins} wins. Every stat is recorded from the court.` : "Play a round to start your scorebook."}</p><div class="scorebook">${history
      .slice()
      .reverse()
      .map(
        (r, i) =>
          `<article><span class="scorebook-result ${r.win ? "win" : ""}">${r.win ? "WIN" : r.draw ? "DRAW" : "LOSS"}</span><div><b>Round ${history.length - i} · ${esc(r.opponent)}</b><small>${Math.round(r.duration)}s · ${r.stats.reduce((n, s) => n + s.blocks, 0)} blocks · ${r.stats.reduce((n, s) => n + s.rebounds, 0)} rebounds · ${r.stats.reduce((n, s) => n + s.assists, 0)} charge passes</small></div><strong>${r.home}–${r.away}</strong></article>`,
      )
      .join(
        "",
      )}</div><p class="tiny">Finished-run records and earned cosmetics are in your Locker.</p>`,
  );
}
function scoutTeam() {
  const t = rival(),
    counts = synergy(t.units);
  modal(
    `<div class="eyebrow">OPPONENT SCOUTING</div><h2>${esc(t.name)}</h2><p class="muted">${t.units.length} athletes · ${t.coach ? COACHES[t.coach].name : "No coach"} · ${t.support ? SUPPORTS[t.support].name : "No support"}</p><div class="augment-pills">${Object.entries(
      counts,
    )
      .filter(([, n]) => n >= 2)
      .map(
        ([id, n]) =>
          `<span>${ORIGINS[id as keyof typeof ORIGINS].name} ${n}</span>`,
      )
      .join(
        "",
      )}${t.augments.map((a) => `<span>${AUGMENTS.find((x) => x.id === a)!.name}</span>`).join("")}</div><div class="codex-grid">${t.units.map((u) => `<article class="codex-card">${avatar(u.def)}<div><h3>${UNITS[u.def].name} <span class="stars">${"★".repeat(u.star)}</span></h3><span>${ROLES[UNITS[u.def].role].name} · Lane ${u.row + 1}</span><p>${UNITS[u.def].description}</p><small>${u.col <= 2 ? "Back row" : u.col <= 3 ? "Middle row" : "Front row"} · ${ORIGINS[UNITS[u.def].origin].name}</small></div></article>`).join("")}</div>`,
  );
}
function challenges() {
  modal(
    `<div class="eyebrow">HOUSE RULES</div><h2>A different way to win.</h2><div class="augment-options"><button class="augment-card" data-action="challenge" data-id="no-rerolls"><span>▣</span><h3>Play the hand</h3><p>No paid rerolls. Make the most of each round’s offers.</p><b>START →</b></button><button class="augment-card" data-action="challenge" data-id="short-handed"><span>Ⅱ</span><h3>Short-handed</h3><p>Start with two athletes. Recruit your way back into contention.</p><b>START →</b></button></div>`,
  );
}
arena.onSelect = (uid) => {
  if (!active) return;
  selected = uid;
  arena.select(uid);
  renderRight();
  renderBench();
  if (run?.phase === "prepare") renderTop();
};
arena.onTile = (col, row, uid) => {
  if (!active || !run || run.phase !== "prepare") return;
  const target = uid ?? selected;
  if (!target) return toast("Select an athlete first.");
  if (col > 5) return toast("Your deployment tiles are on the left half.");
  actionMessage(deploy(run, target, col, row));
};
arena.onFrame = (dt) => {
  if (!active || !battle || battle.done || paused || modalOpen) return;
  accumulator += dt * profile.settings.speed;
  let steps = 0;
  while (accumulator >= FIXED_DT && steps++ < 20 && !battle.done) {
    step(battle);
    accumulator -= FIXED_DT;
  }
  arena.update(battle);
  const previousEvent = eventCursor;
  let sounds = 0;
  for (; eventCursor < battle.events.length; eventCursor++) {
    const e = battle.events[eventCursor];
    if (e.type !== "shot" && e.type !== "miss") arena.emit(e);
    if (sounds < 2 && ["score", "block", "rally"].includes(e.type)) {
      audio.play(e.type as "score" | "block" | "rally");
      sounds++;
    }
  }
  if (eventCursor !== previousEvent)
    $("battle-feed").innerHTML = battle.events
      .filter((e) => ["score", "block", "steal", "rally"].includes(e.type))
      .slice(-3)
      .map(
        (e) =>
          `<div class="${e.side ? "rival" : "friendly"}">${esc(e.text)}</div>`,
      )
      .join("");
  const h = $("home-score"),
    a = $("away-score"),
    clock = $("round-clock");
  if (h) h.textContent = String(battle.scores[0]);
  if (a) a.textContent = String(battle.scores[1]);
  if (clock) clock.textContent = Math.ceil(battle.remaining) + "s";
  const rule = $("round-rule");
  if (rule) rule.textContent = battle.overtime ? "OVERTIME" : "FIRST TO 21";
  if (battle.done) finish();
};
function confirmNew(m: Mode) {
  if (run && run.phase !== "finished") {
    modal(
      `<div class="eyebrow">START FRESH</div><h2>Replace your current run?</h2><p>Your locker and records stay. Round ${run.round} progress will be replaced when you choose a new crew.</p><div class="modal-actions">${btn("Keep playing", "close", "secondary")}${btn("Choose a new crew", "confirmed-new", "primary", false, `data-mode="${m}"`)}</div>`,
    );
  } else startMenu(m);
}
app.addEventListener("click", (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>("[data-action]");
  if (!el || (el instanceof HTMLButtonElement && el.disabled)) return;
  const a = el.dataset.action!,
    id = el.dataset.id!;
  e.preventDefault();
  audio.unlock();
  if (a === "close") {
    closeModal();
    return;
  }
  if (a === "reload") {
    location.reload();
    return;
  }
  if (a === "home") {
    if (battle && !battle.done) {
      modal(
        `<h2>Return to the clubhouse?</h2><p>The unfinished round will restart from preparation when you resume.</p><div class="modal-actions">${btn("Stay", "close", "secondary")}${btn("Return", "confirmed-home", "primary")}</div>`,
      );
    } else showMenu();
    return;
  }
  if (a === "confirmed-home") {
    if (run?.phase === "battle") run.phase = "prepare";
    persist();
    showMenu();
    return;
  }
  if (a === "new-run") {
    confirmNew("run");
    return;
  }
  if (a === "daily") {
    confirmNew("daily");
    return;
  }
  if (a === "practice") {
    confirmNew("practice");
    return;
  }
  if (a === "confirmed-new") {
    startMenu(el.dataset.mode as Mode);
    return;
  }
  if (a === "start") {
    start(id as Starter);
    return;
  }
  if (a === "resume") {
    if (!run) return;
    active = true;
    battle = null;
    selected = run.roster[0]?.uid ?? null;
    render();
    return;
  }
  if (a === "scorebook") {
    scorebook();
    return;
  }
  if (a === "scout-team") {
    scoutTeam();
    return;
  }
  if (a === "challenges") {
    challenges();
    return;
  }
  if (a === "challenge") {
    startMenu("challenge", id);
    return;
  }
  if (a === "help") {
    help();
    return;
  }
  if (a === "help-done") {
    profile.tutorial = true;
    persist();
    closeModal();
    return;
  }
  if (a === "codex") {
    codexFilter = "all";
    codex();
    return;
  }
  if (a === "filter") {
    codexFilter = id;
    codex(el.dataset.lab === "true");
    return;
  }
  if (a === "locker") {
    locker();
    return;
  }
  if (a === "settings") {
    settings();
    return;
  }
  if (a === "sound" || a === "setting-sound") {
    profile.settings.sound = !profile.settings.sound;
    configure();
    audio.unlock();
    persist();
    if (a === "setting-sound") settings();
    else renderTop();
    return;
  }
  if (a === "speed" || a === "setting-speed") {
    profile.settings.speed =
      profile.settings.speed === 1 ? 2 : profile.settings.speed === 2 ? 4 : 1;
    persist();
    if (a === "setting-speed") settings();
    else renderTop();
    return;
  }
  if (a === "quality") {
    profile.settings.quality =
      profile.settings.quality === "high" ? "low" : "high";
    configure();
    persist();
    settings();
    return;
  }
  if (a === "motion") {
    profile.settings.motion = !profile.settings.motion;
    configure();
    persist();
    settings();
    return;
  }
  if (a === "cosmetic") {
    const type = el.dataset.type as "jersey" | "court",
      cost = Number(el.dataset.cost);
    if (!profile.unlocks.includes(id)) {
      if (profile.coins < cost) return;
      profile.coins -= cost;
      profile.unlocks.push(id);
    }
    profile[type] = id;
    configure();
    if (!battle || battle.done) refreshArena();
    persist();
    locker();
    return;
  }
  if (a === "export") {
    const file = new Blob(
      [
        JSON.stringify(
          { format: "court-kings-backup", version: 1, run, profile },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "court-kings-save.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return;
  }
  if (a === "import") {
    modal(
      `<h2>Replace local progress?</h2><p>Choose a Court Kings save file. Your current run and locker will be replaced after the file is validated.</p><div class="modal-actions">${btn("Cancel", "settings", "secondary")}${btn("Choose save file", "import-confirm", "primary")}</div>`,
    );
    return;
  }
  if (a === "import-confirm") {
    (document.getElementById("import-save") as HTMLInputElement).click();
    return;
  }
  if (!run || !active) return;
  if (a === "battle") {
    launchBattle();
    return;
  }
  if (a === "pause") {
    paused = !paused;
    renderStatus();
    $("battle-callout").innerHTML = paused
      ? "<span>PAUSED</span><small>Take your time.</small>"
      : "";
    return;
  }
  if (a === "buy") {
    actionMessage(buy(run, Number(el.dataset.index)));
    return;
  }
  if (a === "reroll") {
    actionMessage(reroll(run));
    return;
  }
  if (a === "train") {
    actionMessage(levelUp(run));
    return;
  }
  if (a === "lock" && run.phase === "prepare") {
    run.locked = !run.locked;
    renderShop();
    persist();
    return;
  }
  if (a === "select") {
    arena.onSelect(id);
    return;
  }
  if (a === "inspect-mobile") {
    inspectMobile();
    return;
  }
  if (a === "bench-toggle") {
    closeModal();
    const u = run.roster.find((x) => x.uid === id);
    if (!u) return;
    if (u.deployed) actionMessage(bench(run, id));
    else {
      let placed = false;
      for (let c = 4; c >= 0 && !placed; c--)
        for (let r = 0; r < 6 && !placed; r++)
          if (
            !run.roster.some((x) => x.deployed && x.col === c && x.row === r)
          ) {
            actionMessage(deploy(run, id, c, r));
            placed = true;
          }
    }
    return;
  }
  if (a === "sell") {
    closeModal();
    actionMessage(sell(run, id));
    return;
  }
  if (a === "staff") {
    staffModal();
    return;
  }
  if (a === "coach" || a === "support") {
    const message = recruitStaff(run, a === "coach" ? "coach" : "support", id);
    render();
    persist();
    staffModal();
    toast(message);
    return;
  }
  if (a === "augment") {
    if (chooseAugment(run, id as Augment)) {
      closeModal();
      render();
      persist();
      audio.play("merge");
    }
    return;
  }
  if (a === "lab-repeat" && run.mode === "practice") {
    nextRound(run);
    battle = null;
    closeModal();
    render();
    launchBattle();
    return;
  }
  if (
    a === "lab-augment" &&
    run.mode === "practice" &&
    run.phase === "prepare" &&
    AUGMENTS.some((a) => a.id === id && a.id !== "bank")
  ) {
    const aug = id as Augment;
    run.augments = run.augments.includes(aug)
      ? run.augments.filter((a) => a !== aug)
      : [...run.augments, aug];
    render();
    persist();
    staffModal();
    return;
  }
  if (a === "next") {
    nextRound(run);
    battle = null;
    paused = false;
    closeModal();
    render();
    persist();
    return;
  }
  if (a === "scout") {
    selected = rival().units[0]?.uid ?? null;
    arena.select(selected);
    renderRight();
    return;
  }
  if (
    a === "lab-roster" &&
    run.mode === "practice" &&
    run.phase === "prepare"
  ) {
    codex(true);
    return;
  }
  if (
    a === "lab-add" &&
    run.mode === "practice" &&
    run.phase === "prepare" &&
    id in UNITS
  ) {
    const old = run.shop[0];
    run.shop[0] = id;
    run.gold = 99;
    const message = buy(run, 0);
    run.shop[0] = old;
    render();
    persist();
    codex(true);
    toast(message);
    return;
  }
});
app.addEventListener("dragstart", (e) => {
  const card = (e.target as HTMLElement).closest<HTMLElement>(".bench-unit");
  if (!card || run?.phase !== "prepare") {
    e.preventDefault();
    return;
  }
  e.dataTransfer?.setData("text/plain", card.dataset.id!);
  arena.onSelect(card.dataset.id!);
});
$("bench").addEventListener("dragover", (e) => e.preventDefault());
$("bench").addEventListener("drop", (e) => {
  e.preventDefault();
  const id = e.dataTransfer?.getData("text/plain");
  if (run && id) actionMessage(bench(run, id));
});
app.addEventListener("change", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.matches("[data-athlete-picker]")) {
    arena.onSelect(el.value);
    if (modalOpen) inspectMobile();
  }
  if (el.id === "enemy-select") {
    practiceEnemy = el.value;
    if (run)
      run.practice = { opponent: practiceEnemy, difficulty: practiceRound };
    render();
    persist();
  }
  if (el.id === "difficulty-select") {
    practiceRound = Number(el.value);
    if (run)
      run.practice = { opponent: practiceEnemy, difficulty: practiceRound };
    render();
    persist();
  }
  if (el.id === "support-lane" && run && run.phase === "prepare") {
    run.supportRow = Number(el.value);
    renderLeft();
    refreshArena();
    persist();
  }
  if (el.id === "volume") {
    profile.settings.volume = Number(el.value);
    configure();
    persist();
  }
});
$("import-save").addEventListener("change", async (e) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  try {
    if (file.size > 1_000_000) throw Error("File too large.");
    const data = JSON.parse(await file.text());
    if (
      data.format !== "court-kings-backup" ||
      data.version !== 1 ||
      data.profile?.version !== 1 ||
      (data.run !== null && !validRun(data.run))
    )
      throw Error("Invalid save file.");
    const oldRun = run,
      oldProfile = profile;
    if (!save(data.run, data.profile)) {
      save(oldRun, oldProfile);
      throw Error("Storage unavailable.");
    }
    const restored = restore();
    run = restored.run;
    profile = restored.profile;
    practiceEnemy = run?.practice?.opponent ?? "balanced";
    practiceRound = run?.practice?.difficulty ?? 5;
    configure();
    showMenu();
    toast("Save imported.");
  } catch (err) {
    toast(err instanceof Error ? err.message : "Could not import this file.");
  }
  input.value = "";
});
window.addEventListener("keydown", (e) => {
  if ((e.target as HTMLElement).matches("input,select,textarea")) return;
  if (modalOpen) {
    if (e.key === "Escape" && modalCloseable) closeModal();
    if (e.key === "Tab") {
      const focusables = Array.from(
        $("modal-root").querySelectorAll<HTMLElement>(
          "button:not(:disabled),a,input,select",
        ),
      );
      const first = focusables[0],
        last = focusables.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        last?.focus();
        e.preventDefault();
      } else if (!e.shiftKey && document.activeElement === last) {
        first?.focus();
        e.preventDefault();
      }
    }
    return;
  }
  if (!active || !run) return;
  audio.unlock();
  if (
    ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key) &&
    run.phase === "prepare" &&
    selected
  ) {
    const u = run.roster.find((x) => x.uid === selected);
    if (u) {
      e.preventDefault();
      const dc = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0,
        dr = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0;
      actionMessage(deploy(run, u.uid, u.col + dc, u.row + dr));
    }
  }
  if (e.code === "Space") {
    e.preventDefault();
    if (run.phase === "battle") {
      paused = !paused;
      renderStatus();
      $("battle-callout").innerHTML = paused ? "<span>PAUSED</span>" : "";
    } else launchBattle();
  }
  if (e.key.toLowerCase() === "r" && run.phase === "prepare")
    actionMessage(reroll(run));
  if (e.key.toLowerCase() === "f" && run.phase === "prepare")
    actionMessage(levelUp(run));
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && battle && !battle.done) {
    paused = true;
    renderStatus();
    $("battle-callout").innerHTML =
      "<span>PAUSED</span><small>Welcome back. Resume when ready.</small>";
  }
});
configure();
showMenu();
// Read-only diagnostics for browser QA and future replay tooling.
Object.defineProperty(window, "__COURT_KINGS__", {
  value: {
    snapshot: () =>
      JSON.parse(
        JSON.stringify({
          run,
          profile,
          active,
          paused,
          battle: battle
            ? {
                time: battle.time,
                scores: battle.scores,
                done: battle.done,
                events: battle.events,
                fighters: battle.fighters.map((f) => ({
                  id: f.id,
                  charge: f.charge,
                  stats: f.stats,
                })),
              }
            : null,
        }),
      ),
    tile: (col: number, row: number) => arena.tileScreen(col, row),
    arena: () => ({
      meshes: arena.scene.meshes.length,
      fps: arena.engine.getFps(),
      webgl: arena.engine.webGLVersion,
    }),
  },
  writable: false,
});
