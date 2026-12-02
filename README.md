# Velocity Rush — best racing game

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![make.fun rank](https://make.fun/badge/best-racing-game-20261202-2000/chouuu12/best-racing-game-20261202/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![make.fun reward](https://make.fun/badge/best-racing-game-20261202-2000/chouuu12/best-racing-game-20261202/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

An original top-down arcade racer, built for the [make.fun best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000). No libraries, no network, no build step — plain static files under `game/`, played in a desktop browser.

## The game

Three original circuits, six cars, three laps, five AI rivals:

- **Sunset Loop** (Easy) — fast, flowing, forgiving. Learn the car here.
- **Harbor Hairpins** (Medium) — tight 180s between the containers. Brake early, win late.
- **Alpine Switchbacks** (Hard) — S-curves and a plunging hairpin. One mistake costs a lap.

Corners reward braking early, the field stays close all race (rubber-banding AI that brakes for corners, dodges, and lifts when it pulls away), and the car talks back: drift smoke, skid marks, wall sparks, speed lines, a countdown start, and a synthesised engine note that follows your speed.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

| Key | Action |
| --- | --- |
| W / ↑ | Accelerate |
| S / ↓ | Brake & reverse |
| A D / ← → | Steer |
| Space | Handbrake drift |
| 1 / 2 / 3 | Pick a circuit |
| C | Change car |
| P | Pause |
| M | Mute (or back to menu from results) |
| R | Restart the race |
| Enter | Start the race |

Mouse works too: click a circuit card, a car swatch, or START RACE. Best lap per circuit is saved locally.

## Layout

```
main.ts            hands the game in: copies game/ + screenshots/ to /output
                   and writes /output/dossier.json (Node 22, stdlib only)
serve.ts           tiny static server for local play (node serve.ts)
game/
  index.html       the page: a 1280x720 canvas, nothing else
  src/
    config.js      every tuning number: physics, cars, tracks
    rng.js         seeded generator for reproducible shots
    track.js       Catmull-Rom circuits, lap tracking, curvature
    physics.js     arcade car: throttle, steering, drift, bumps
    ai.js          rival drivers: racing line, braking, rubber band
    audio.js       synthesised engine, skids, beeps, fanfare (WebAudio)
    particles.js   drift smoke, wall sparks, skid marks
    render.js      world drawing: track, kerbs, decor, cars
    hud.js         race HUD, menu, countdown, results, minimap
    input.js       keyboard, mouse and touch
    shots.js       deterministic screenshot setups (?shot=race etc.)
    main.js        state machine, loop, lap and place tracking
vendor/
  makefun-game.ts  the kit's dossier library, unchanged
screenshots/      3–4 real renders of the game (first by name is the cover)
```

## Screenshots

Taken from the game's own code in a browser (`shots.json` lists the shot for each file):

1. `1-race.jpg` — mid-race, lap 2, fighting in the pack
2. `2-menu.jpg` — circuit and car select
3. `3-battle.jpg` — wheel to wheel just after the lights
4. `4-finish.jpg` — the results table after a win

## License

MIT — see [LICENSE](LICENSE).
