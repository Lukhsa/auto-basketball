# Court Kings — eight-team tournament prototype

A basketball scoring auto-battler built with **Babylon.js + TypeScript**. You draft and position a crew, choose tactics, then watch automatic single-ball basketball against seven persistent AI teams.

This branch is a gameplay experiment, not an online multiplayer release. No deployment has been performed.

## Play

Use Node.js 22.12+:

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Choose a starting crew and **Start tournament**. The tournament is now the default screen. The earlier multi-ball game remains at **Original prototype** (`?mode=classic`), with separate saves.

A prebuilt playtest is available in [`playtest/Court-Kings-Tournament.zip`](playtest/Court-Kings-Tournament.zip). Extract it and run `PLAY-WINDOWS.cmd`, or `node scripts/serve.mjs`. Node is required; npm installation is not needed for that package.

## First five minutes

1. Start with **Street chemistry**, seed **42**.
2. Recruit **Rocket** from the shop. Spend 4 gold on **Upgrade** to unlock a fourth lineup slot.
3. Click the Rocket reserve card, then an empty formation tile. Select **Attack the rim** or leave **Motion offense** to compare.
4. Press **Play round**. Pause or use 1× / 2× / 4× speed. Switch between the four simultaneously simulated games.
5. Read the box score, then **Next round**. Recruit, merge, scout, reposition and play again.

Seven league rounds lead to top-four semifinals and a final. If eliminated, you can watch the remaining playoff games. The prototype deliberately has untimed preparation so you can experiment.

## Implemented

- Eight persistent crews; balanced round-robin home/away schedule; standings, seeded tiebreaks and playoffs.
- One shared ball, passes, screens, shot contests, steals, blocks, rebounds and putbacks. Scores are 2 or 3; no health/damage system.
- 45-second rounds, overtime, golden basket and a bounded deadlock shootout.
- Twelve athletes, four origins, five traits and three positional roles; unique-athlete chemistry.
- Shared limited recruit pool, five-offer shop, gold/interest, locks, bench, selling and three-copy star upgrades.
- Capacity progression from three to five athletes. Three offensive schemes, four defensive schemes and three coaches.
- Cosmetic home arenas: beach, cage, forest and rooftop. Procedural 3D stand-ins, plus a tactical canvas view that also works without WebGL.
- Browser-local autosave. Interrupted live rounds return to preparation on reload. The old prototype save is untouched.

## Validation

```sh
npm test
npm run build
```

[Prototype rules, tradeoffs and QA](docs/TOURNAMENT_PROTOTYPE.md) explain the current scope. The existing `npm run test:e2e` script still exercises the **classic** game, now explicitly at `?mode=classic`. Tournament browser validation is recorded in the prototype notes.

[Original prototype documentation](docs/CLASSIC_PROTOTYPE.md) covers the earlier game. Its prebuilt zip is a separate older snapshot. Neither build contains production player models, online matchmaking, real purchases, superfan units or a finalized balance pass.
