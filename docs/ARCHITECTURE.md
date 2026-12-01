# Architecture

The simulation has no dependency on Babylon.js, the browser, the DOM, audio, or wall-clock time.

| Module          | Responsibility                                                            |
| --------------- | ------------------------------------------------------------------------- |
| `src/data.ts`   | Roster, roles, origins, staff, upgrades, seeded RNG, constants            |
| `src/state.ts`  | Economy, inventory, merging, placement, progression, save validation      |
| `src/sim.ts`    | Fixed-step scoring simulation, bot lineups, events, result statistics     |
| `src/arena.ts`  | Babylon scene, procedural characters, camera, picking, animation, effects |
| `src/audio.ts`  | User-gesture-gated synthesized sound effects                              |
| `src/main.ts`   | DOM interface, dialogs, controls, game phase coordination                 |
| `src/style.css` | Responsive interface and projected labels                                 |

## Simulation contract

`makeBattle(homeTeam, awayTeam, seed)` creates a deterministic simulation. `step(battle)` advances it by 1/30 second. `playToEnd(battle)` is the headless equivalent. Renderer frame rate never directly changes game rules: the controller accumulates real elapsed time and runs fixed steps at the selected speed. Very slow devices can take longer in real time because catch-up is capped.

Actors use board-space positions. The arena converts those into world coordinates, mirrors the away team, and visualizes events. The array of shots allows independent concurrent basketballs. Effect meshes and DOM floaters are short-lived and disposed. Rebuilding a lineup disposes its number textures and token nodes.

`finishRound` only accepts a run in `battle` phase, preventing duplicate rewards. `nextRound` only accepts `result`. Inventory actions only accept `prepare` with no pending upgrade selection.

## Persistence

Two versioned localStorage records store the run and profile. Import validates run structure and sanitizes profile settings, unlocks, and records. Malformed profile data cannot prevent recovery of a valid run. A saved `battle` returns to preparation after reload, using the same run seed so the unfinished match can be replayed. Completed results and mandatory upgrade choices reopen on resume.

This is intentionally local and has no anti-cheat guarantee. A future online game should move purchases, randomized offers, inventory mutations, match resolution, and cosmetic entitlements onto an authoritative service. Keep the browser as an input and visualization client. Do not use imported local gold or tokens as trusted multiplayer balances.

## Diagnostics and tests

`window.__COURT_KINGS__` exposes a snapshot, renderer counters, and projected tile coordinates for browser testing. These helpers return copied/read-only observations, not action shortcuts. Browser tests use real UI interactions to buy, merge, position, simulate, export/import, and finish a run.

`tests/` covers rule invariants and full run lifecycle. `scripts/campaign.ts` is a deliberately simple purchasing and formation policy used for seeded regression checks. It is not the opponent’s controller or a claim about human difficulty.

## Future desktop and art work

The rendering and simulation boundaries allow a desktop wrapper without rewriting game rules. A Steam release still needs packaging, input/fullscreen testing, save locations, offline distribution, and Steam integration; no wrapper is included yet.

A skinned athlete should replace the token construction and pose code, while keeping the same unit IDs and animation/event contract. The visual dash of a dunk must not change simulation coordinates. See the art handoff for dimensions and clip mapping.
