# Game rules and balance reference

The game is a race to score. Your deployment half has 6 × 6 tiles. The rival occupies the mirrored half. Your left basket is the basket you defend; the right basket is your target.

Each athlete independently accumulates charge toward its own shot cooldown. Playmakers accelerate nearby allies, thieves delay rivals, and several shots can exist at the same time. Athletes keep their formation positions mechanically; a dunk dash is a presentation animation, not a change to the formation.

## Rounds and runs

- First team to 21 points wins. If neither reaches 21, the higher score at 40 simulated seconds wins.
- A simultaneous tie at the target or at the clock limit starts one eight-second overtime. A tie after overtime is a draw.
- Losing costs 12 health plus the positive score gap, capped at 28. Drawing costs 8. Winning costs none.
- Eight wins earns a crown. Zero health or completing round 16 ends the run.
- A win earns 12 cosmetic tokens; a loss/draw earns 4. A crown adds 60. Practice awards none.
- There is no preparation timer. No purchases, placement changes, or staff changes are permitted during simulation.

## Economy and capacity

| Level | Athletes | Additional unlock                       |
| ----- | -------- | --------------------------------------- |
| 1     | 3        | Starting crew                           |
| 2     | 4        | Fourth deployment slot                  |
| 3     | 5        | Five-athlete team                       |
| 4     | 5        | Coach                                   |
| 5     | 5        | Mascot or superfan                      |
| 6     | 6        | Sixth athlete and legendary shop offers |

Training costs 4 gold for 4 XP. Each completed competitive round grants 2 XP. Level thresholds are 4, 6, 8, 10, and 12 XP. The eight-slot bench does not count toward deployment capacity.

After a round you earn 6 base gold, 2 for a win, up to 3 interest (one per 10 gold saved), and up to 2 from a win or loss streak. The next shop is free unless locked. Rerolls cost 2. Staff recruitment or replacement costs 6. Selling returns the full base value of the copies consumed: cost × 1 / 3 / 9.

Three copies at the same star tier automatically merge, up to three stars. The deployed copy is retained when possible. Star upgrades add 8 percentage points of base accuracy and 17% action-speed contribution per tier; some role abilities also scale. Unique athlete identities count toward origin synergies, not copy count or stars.

## Placement and roles

| Role      | Placement consequence                                                                                                |
| --------- | -------------------------------------------------------------------------------------------------------------------- |
| Shooter   | Three leftmost columns give 3 points; forward columns give 2. Distance beyond the athlete’s range reduces accuracy.  |
| Playmaker | Allies within 3.1 tiles can receive charge every 3 seconds. Targets are chosen by remaining cooldown.                |
| Center    | Nearer the home basket increases block chance. Nearby centers and defenders screen shots against opposing defenders. |
| Defender  | Protects the basket and contests rivals within 3 tiles.                                                              |
| Dunker    | Each forward column contributes 2.5% action speed. Dunks ignore distance accuracy penalties.                         |
| Rebounder | Each forward column adds 2.5 percentage points of recovery chance. A recovered miss becomes a putback.               |
| Thief     | Reaches the closest rival within 7 tiles every 5 seconds, removing charge.                                           |

A putback cannot generate another putback, which prevents infinite rebound chains. Defense has a cooldown. Failed blocked shots also reset Ace’s accuracy streak. Results count charge passes as assists; this is not a conventional basketball box score.

## Team origins

| Unique athletes | Street speed | Pro accuracy | Showtime charge per dunk | Hustle rebound chance |
| --------------- | ------------ | ------------ | ------------------------ | --------------------- |
| 2               | +6%          | +4 points    | 0.4 seconds              | +10 points            |
| 3               | +12%         | +8 points    | 0.7 seconds              | +18 points            |
| 4+              | +18%         | +12 points   | 1.0 second               | +26 points            |

Hustle also shortens block recovery. Bonuses apply to the team. Accuracy and speed bonuses are additive contributions before clamping / cooldown division, not independent multipliers. The code in `src/data.ts` and `src/sim.ts` is the authoritative tuning source.

## Practice comparisons

The lab uses a fixed battle seed for its whole session. An unchanged lineup against the same selected opponent and difficulty reproduces the same result. Changing a formation can change which random draws are consumed; this is useful controlled exploration, not a statistical guarantee that one result proves a build is stronger. Use several new sessions to compare across seeds.

Practice lets you toggle all seven persistent upgrades through Staff, freely recruit every athlete, and repeat the last lineup directly. No campaign health, tokens, or win records change. The session history remains available in Scorebook.
