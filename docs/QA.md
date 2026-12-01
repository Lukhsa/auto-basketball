# Playtest validation — 2 December 2026

## Passed

- **23 automated tests**, including 45 complete seeded campaigns checked for legal inventory, bounded progression, and exactly one completed-run record.
- Strict TypeScript compilation and the Vite production build.
- **13 production-browser checks in Chromium/WebGL2**, with no uncaught page errors:
  1. New run, tutorial, buying, automatic merge.
  2. Actual canvas picking and keyboard placement.
  3. Automatic round, pause/resume, score report, rewards, locked shop, next round.
  4. Reloading an unfinished round returns safely to preparation.
  5. Daily seed uses the UTC date.
  6. No-reroll challenge disables paid rerolls.
  7. Free practice recruitment, six athletes, coach, support, opponent style, difficulty.
  8. Practice round completes, repeats identically with the same lineup, and awards no persistent rewards.
  9. 390px mobile layout has no horizontal overflow and exposes athlete/staff controls.
  10. Save export/import restores the run and profile.
  11. Malformed import does not replace current progress.
  12. An actual simulated final round reaches the crown, awards the bonus once, and records the run.
  13. Cosmetic unlock is charged once, re-equipping is free, and the final score remains in Scorebook.
- The ready-made ZIP was extracted into a fresh folder and launched through its dependency-free Node server. Chromium loaded the bundled game and started a playable run without npm installation or uncaught page errors.
- Cloudflare Wrangler **dry run** reads and packages the static assets successfully. Nothing was published.
- `npm audit --omit=dev` reported **zero known production dependency vulnerabilities** at test time. This is an advisory check, not a security guarantee.

The final-round browser fixture begins with a deliberately strong saved lineup and seven wins. It then plays the eighth round through the real UI and simulation. Normal full runs are independently exercised by the campaign tests; the fixture is not presented as an organic browser campaign.

## Balance sampling

100 seeds per starter, without purchases or repositioning, in the deliberately forgiving two-rival opening round:

| Starter  | Opening wins | Mean player score | Mean simulated seconds |
| -------- | ------------ | ----------------- | ---------------------- |
| Street   | 100 / 100    | 21.8              | 26.2                   |
| Hustle   | 93 / 100     | 21.4              | 26.1                   |
| Showtime | 97 / 100     | 21.9              | 24.9                   |

100 complete runs per starter with the same simple scripted buyer/formation policy:

| Starter  | Crowns   | Mean wins | Mean rounds |
| -------- | -------- | --------- | ----------- |
| Street   | 90 / 100 | 7.84      | 9.24        |
| Hustle   | 84 / 100 | 7.68      | 9.41        |
| Showtime | 98 / 100 | 7.95      | 8.84        |

These results show that the progression is beatable and the starters are not yet equally balanced. The alpha intentionally favors completing runs during a first playtest. Showtime is especially strong under this policy. Difficulty and player enjoyment need human testing; these numbers are not expected human win rates.

## Environment limits and remaining work

- Chromium used CPU software rendering here. The observed renderer rate was around 7–9 FPS in some full-scene checks. This is **not** a hardware-GPU benchmark or a 60 FPS claim. Measure on the intended PC/phone; Low graphics disables glow/shadows and lowers rendering resolution.
- The native local Cloudflare Worker emulator could not start because this execution host rejects network-interface enumeration (`uv_interface_addresses`). The packaging dry run passed, but local Workerd runtime and an actual Cloudflare URL are **not verified**.
- Chrome/Chromium desktop and a mobile-sized viewport were exercised. Physical touch devices, Safari, Firefox, WebGL1, and desktop wrappers remain to be tested.
- Keyboard positioning, dialog focus containment, reduced movement, and narrow layouts exist; no formal accessibility audit has been performed.
- Current characters are geometric stand-ins. There are no imported model/animation files to validate yet.
- Online multiplayer, trusted accounts, real payments, Steam integration, and cross-device cloud saves are outside this single-player alpha.
- Browser storage can be blocked or cleared. Export a backup before moving origins or clearing site data.

## First human test questions

1. Is the multi-ball scoring race readable at 1× speed?
2. Do passes, blocks, rebounds, and steals make their contribution clear?
3. Does changing placement feel useful, especially a playmaker/scorer pairing?
4. Do five athletes plus staff feel sufficient, and does the sixth athlete create a useful late-run choice?
5. Are there too many routine wins before a meaningful adaptation is needed?
6. Which ability is fun enough to build the first proper character animation around?
