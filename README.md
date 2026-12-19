[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/seviragrup45/emberwing-run-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/seviragrup45/emberwing-run-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# Emberwing Run — Golden Rings over the Sunset Valley

Built for the make.fun bounty
[Make the best flight game](https://make.fun/bounty/best-flight-game-20261219-1200).

A chase-view flight game over a sunset valley: snow-capped ridges, a winding
river, a lit-window town, patchwork fields and twelve golden rings that shrink
as the crosswind rises. Thread every ring — dead-centre passes score most and
build your combo — then flare onto Runway 36 for the landing and time bonuses.

## How to play

- **W / S** or **↑ / ↓** pitch · **A / D** roll and turn · **Q / E** rudder.
- **Mouse** steers like a stick: up-screen climbs, sideways banks.
- **Shift / Ctrl** throttle up/down · **Space** boost · **B** air brake.
- **P** pause · **R** restart · **Enter** or click to take off.
- The HUD always shows altitude, airspeed and heading, with a compass tape,
  a direction arrow to the next ring, and a lit instrument dash (altimeter,
  airspeed, artificial horizon, heading, throttle).
- Too slow and the stall warning drops your nose. From ring 7 a crosswind
  pushes you off line. Land aligned, gentle and not too fast, or the valley
  floor ends the run.

## Run it

Static files, no build step, no network, no sound — pure canvas with a small
honest 3D projector (every ring, building, tree and field is a real world
point projected through the chase camera).

```sh
node serve.ts        # then open http://localhost:8080
```

Screenshot states are real game states: `?shot=cover`, `?shot=bank`,
`?shot=finish`, `?shot=title`.

## Layout

- `game/` — the playable game (`index.html` + ES modules under `game/src/`)
- `main.ts` — Node 22 entry that hands in `game/`, `screenshots/` and the dossier
- `vendor/makefun-game.ts` — the kit library, copied unchanged
- `screenshots/` — 1280×720 renders of the game's own code

MIT licensed. Original idea, art and names; no living creatures, no music.
