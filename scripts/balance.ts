import { createRun } from "../src/state.ts";
import { makeBattle, homeTeam, enemyTeam, playToEnd } from "../src/sim.ts";
import { Starter } from "../src/data.ts";
for (const starter of ["street", "hustle", "showtime"] as Starter[]) {
  let wins = 0,
    total = 0,
    time = 0;
  for (let seed = 0; seed < 100; seed++) {
    const r = createRun(starter, "run", seed);
    const result = playToEnd(makeBattle(homeTeam(r), enemyTeam(r), seed + 997));
    wins += Number(result.win);
    total += result.home;
    time += result.duration;
  }
  console.log(starter, {
    winRate: wins + "%",
    meanScore: (total / 100).toFixed(1),
    meanSeconds: (time / 100).toFixed(1),
  });
}
