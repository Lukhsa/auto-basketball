# Eight-team tournament: first playable

Branch: `prototype/eight-team-tournament`. Based on the GitHub main branch, not the unpushed local `art/swish-first-asset` branch. No Cloudflare deployment or production configuration changes.

## Purpose

Test whether scouting, recruiting, chemistry and pre-round formation decisions are fun when the round outcome is basketball scoring. This version chooses one shared ball and a fixed league/playoff format. Those are testable design choices, not a final commitment. The earlier independent-shot / multi-ball prototype is retained under `?mode=classic` for comparison.

## Tournament

- One human + seven local AI crews, all with persistent rosters and economy.
- Seven league rounds: every pair meets once. Each team hosts three or four times. Four games simulate together; choose any court to watch.
- Wins determine league order. Score difference is capped at ±5 per game; an exact standings tie uses a seeded preseason draw, visible in initial ranking.
- Top four: seed 1 hosts 4, seed 2 hosts 3. Winners meet in a final hosted by the higher seed. Eliminated humans can spectate.
- 45 simulated seconds per game. Ties: ten seconds of overtime, then next basket wins. A rare 60-second scoreless golden period falls back to paired free throws and, if still tied after 12 pairs, a seeded draw. The winner receives one deciding point. That fallback point is not counted in field-goal statistics.
- Shots already being prepared/in flight at the buzzer resolve. New decisions after the deadline are blocked.
- **Skip animation** resolves all remaining ticks without changing outcomes; a local prototype convenience.
- Untimed preparation; pause and 1× / 2× / 4× are prototype conveniences. No network or competitive rewards.

## Draft and progression

Start with three athletes and 10 gold. Recruit from five offers; refresh costs 2. Three identical one-star copies merge to two stars, and three two-star copies merge to three stars. A merge keeps a deployed copy when possible. Every roster holds at most 12 pieces; at least one must stay deployed.

Training costs 4 gold for 4 XP. Four XP unlocks four deployed players; eight additional XP unlocks five. Between rounds, participating teams receive 8 gold plus one per ten banked (maximum 3). Selling refunds the base-copy cost. The shared pool contains 24 / 18 / 12 / 9 copies for costs 1 / 2 / 3 / 4; merged pieces consume all underlying copies. Shop offers do not reserve copies. Lock preserves the human shop once. Bots use the same purchase, training and pool rules, shop between rounds, and adjust defense after scouting.

Formation is a 3-column × 5-lane grid on the team's own half. It determines opening location and preferred lane/depth. Athletes then move freely, following role and tactics. Positioning is not a rigid conventional basketball lineup constraint. Duplicate athletes are permitted but do not add origin/trait counts.

## Simulation choices

Twenty deterministic ticks per simulated second; the same seed, roster, formation and tactics reproduce a result. Rendering never drives simulation RNG. Games share neither RNG nor ball state. Each game snapshots both teams when the round starts.

The possession holder drives, passes or prepares a shot. Teammates space, cut or set screens. Defenders follow assignments or zones. The shot decision combines range, nearest defender, athlete ratings, stars, abilities, coach and active chemistry. Blocks and misses create rebound contests. This is a readable arcade model: no referees, fouls, dribble violations, full out-of-bounds rules or realistic possession AI. Inbounds are abbreviated.

The three offense schemes change passing appetite, spacing, driving and shot timing. Defense changes positioning and pressure. 2–3 / 3–2 zones scale down for lineups below five. Coaches currently are free pre-round choices so players can compare styles without committing economy to an untested system.

## Art and UI

`src/league/view.ts` draws the same simulation in Babylon 3D or a Canvas tactical view. 3D figures are editable procedural stand-ins, not the user's Tripo or Blender model. Four home-court themes share exact gameplay dimensions and rules. Neither home ownership nor cosmetics confer a statistical advantage.

The new screen scrolls normally; all recruiting and placement controls remain in document flow. It avoids the earlier fixed-height landing-page clipping. There is no purchase flow. Superfans, cards/augments, equipment, a sixth unit, additional athletes, real player assets, sound and multiplayer are deferred until this core loop is reviewed.

## Files

- `src/bootstrap.ts`: chooses tournament or classic; independent CSS and save keys.
- `src/league/data.ts`: roster, traits, origins, coaches and schemes.
- `src/league/tournament.ts`: scheduling, economy, progression, standings and saves.
- `src/league/match.ts`: deterministic single-ball basketball.
- `src/league/view.ts`: procedural Babylon court + 2D fallback.
- `src/league/main.ts`, `style.css`: playable interface.
- `tests/league.test.ts`: schedule, recruiting, saves, basketball invariants and complete campaigns.

## Local art-branch integration

Do not reset or overwrite `D:/Auto Basketball` or its unpushed art branch. Fetch this remote branch and open it in a separate worktree to play safely:

```sh
git fetch origin
git worktree add ../Court-Kings-Tournament origin/prototype/eight-team-tournament
cd ../Court-Kings-Tournament
npm ci
npm run dev
```

If port 5173 is already used by the art branch, Vite prints another port. Open the new terminal's actual URL. Integrate the art only after reviewing gameplay; the renderer is deliberately separated from simulation.

## QA and limits

Automated tests exercise every opponent pairing, balanced home courts, merged-copy conservation, lineup capacity and swaps, last-athlete protection, live economy locks, deterministic replay, finite ball/actor positions, score reconciliation, buzzer behavior, overtime, all nine rounds and champion selection, invalid results and malformed saves. Existing classic tests remain in the suite.

Browser QA and final command results are recorded below after validation. GPU rendering quality and performance on the user's hardware still need a local check. Automatic match completion establishes correctness, not that the balance or pacing is already fun.

### Recorded validation (3 December 2026)

- Browser: seed 42, Street chemistry. Recruited Rocket, upgraded to four, placed him, changed offense, watched a live round with one moving ball and real scores, paused/resumed, changed speed and switched games.
- Continued after page reload: gold, lineup and tactics were preserved; interrupted round returned to prep. Finished-round and champion saves also survived reload.
- Upgraded to five and deployed Jinx. Locked the shop; identical remaining offers survived the round while shared-pool counts changed as bots recruited.
- Advanced through all seven league rounds and both playoff rounds using the real simulation (Skip animation for later matches). Human finished 3–4 and correctly entered spectator mode. Top four seeding was correct. Campus Club beat Southside 9–6 in overtime to win the final.
- Instructions dialog opens and closes. Start screen scrolls; document fits the 1363px desktop viewport without horizontal overflow.
- WebGL unavailable in the cloud browser, so interactive tests used the automatic 2D fallback. Hardware 3D rendering and mobile-device performance are **not verified**. No application-origin console errors were observed during the playthrough.
- Unit/integration suite and strict TypeScript/Vite production build passed. Build retains the pre-existing Babylon large-chunk warning; this is not a build failure.
