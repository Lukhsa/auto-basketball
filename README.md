# Court Kings — basketball scoring auto-battler (working title)

A playable single-player browser game built with **Babylon.js + TypeScript**. Draft a crew, place it on a tiled basketball arena, and combine independent shot timers, blocks, rebounds, charge passes, steals, coaches, and crowd support.

**Status:** local alpha; no deployment performed. Every visible athlete, hoop, ball, and courtside character is generated from geometry. No purchased or generated model files are required.

## Ready-made local playtest

Download [`playtest/Court-Kings-Local.zip`](playtest/Court-Kings-Local.zip), extract it, and run `PLAY-WINDOWS.cmd`, or run `node scripts/serve.mjs` inside the extracted folder. This package needs Node.js but does not need npm installation. It is a snapshot of this first playtest build. The source workflow below is the right choice for development.

## Run locally

Install Node.js 22.12+ (Node 24 was used for validation), then:

```sh
npm ci
npm run dev
```

Open the localhost URL printed in the terminal. On Windows, `start-local.cmd` installs dependencies if needed, builds the game, and starts the built version.

For a production build:

```sh
npm run build
npm run preview
```

Keep the terminal open while playing. Use a local HTTP server; opening `index.html` with `file://` does not work with JavaScript modules.

## What you can play

- **Road to the Crown:** reach eight round wins before losing 100 team health. Runs end after at most 16 rounds.
- **Daily Court:** the UTC date supplies a shared deterministic seed. Results are local; there is no online leaderboard.
- **Practice Lab:** maximum level, 99 replenishing gold, free access to all athletes, four rival styles, four difficulties, free upgrade toggles, and repeatable rounds for comparisons.
- **Two challenges:** no rerolls, or a two-athlete opening.
- **18 athletes / 7 roles / 4 origins:** distinct abilities, triple-copy merges up to three stars, team synergies, and tactical placement.
- **Economy:** five-offer shop, bench, selling, shop lock, rerolls, training, interest, and streak income.
- **Courtside:** four coaches, a mascot or superfan, and a sixth athlete at maximum level.
- **Run upgrades:** choose one of three offers before rounds 4, 7, and 10.
- **Presentation:** animated primitive characters, shooting arcs, dunk dashes, block/rebound poses, charge beams, score pulses, event feed, synthesized sound effects, and three jerseys / three court themes.
- **Progress:** automatic local saves, safe recovery after interrupted rounds, JSON backup export/import, a scorebook, and completed-run records.
- **Controls:** mouse, touch, drag and drop, keyboard placement, pause, 1×/2×/4× speed, reduced movement, and low graphics mode.

This is scoring with auto-battler rules: multiple balls can be in flight at once, each athlete acts on an independent timer, and there is no conventional possession clock or live coaching input during a round.

## Morning playtest

1. Choose **Street Chemistry** in a normal run. Buy the first two matching offers to see a merge.
2. Keep your shooter in one of the three leftmost columns for three-point shots. Keep a playmaker within three tiles, and a center near your left basket.
3. Play a round. Inspect actual points, blocks, rebounds, assists, and steals in its report.
4. In **Practice Lab**, recruit Nova, Maestro, or Velvet for free. Three copies still merge. Add a coach and support through **Manage / Staff**.
5. Use **Run same lineup again** to reproduce the result. Then change the formation, rival, or upgrade and compare it with the previous result.
6. On a smaller screen, use **Athlete / Staff / Recruit** beneath the court. The athlete selector can inspect pieces without clicking their models.

Keys: **R** rerolls, **F** buys XP, **Space** starts/pauses, **arrow keys** move the selected athlete, **Escape** closes optional dialogs. Preparation has no time limit. Opening a dialog pauses simulation; leaving the browser tab pauses an active round.

## Validation

```sh
npm test                   # simulation, economy, inventory, saves, full campaign lifecycle
npm run test:balance       # 300 untouched starter rounds
npm run test:campaign      # 300 complete automated campaigns
npm run build              # strict TypeScript check and Vite production bundle
npm run test:e2e           # interactive Chromium browser checks
npm run format:check
```

Browser tests write screenshots to `artifacts/`. On Linux the test runner uses the bundled headless Chromium package. On macOS/Windows, install the Playwright browser with `npx playwright install chromium`, or provide `CHROME_PATH`. To test the production bundle instead of the development server, set `TEST_PRODUCTION=1` before running `npm run test:e2e`.

For Windows PowerShell:

```powershell
$env:TEST_PRODUCTION = "1"
npm run test:e2e
```

See [QA notes](docs/QA.md), [game rules](docs/GAMEPLAY.md), [architecture](docs/ARCHITECTURE.md), and the [art replacement plan](docs/ART_HANDOFF.md).

## Cloudflare preparation

`wrangler.jsonc` configures one Worker serving the built static assets. No database, server secrets, or backend service is needed for this edition.

When deployment is authorized:

```sh
npm ci
npm run check
npx wrangler login
npm run deploy
```

`deploy` builds before publishing. Confirm the target account and Worker name first. Local development and build commands do not publish anything. See [deployment notes](docs/DEPLOYMENT.md).

## Scope

This is a complete **local single-player alpha loop**, ready for playtesting and replacing placeholder art. It does not contain online matchmaking, server-authoritative economy, accounts, real-money checkout, paid cosmetic entitlements, a Steam build, or production character assets. Local saves are editable by their owner. Do not attach competitive rewards or paid purchases to this client-only profile.

Human playtesting and tuning remain essential. Automated campaign success rates measure one scripted buying policy, not how real players will perform or whether they will find the game fun.

## In-game screenshots

![Opening recruitment board](docs/screenshots/opening.png)

![Six-athlete practice round](docs/screenshots/practice-battle.png)
