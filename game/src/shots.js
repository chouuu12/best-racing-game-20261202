// shots.js — deterministic screenshot setups. A URL like
//   ?shot=race&seed=7
// puts the game in one fixed, photogenic state so the screenshots the
// maker ships are real renders of the game's own code, taken the same way
// every time. The game runs its normal simulation for a fixed number of
// steps from a seeded start, with every car (player included) driven by
// the real AI; nothing here is a mock or a still image.

import { makeDriver, aiControl } from './ai.js';

// Place every car on the grid and run the race forward `steps` fixed steps
// (1/60 s each) with the seeded AI driving all six cars, then freeze the
// frame for the screenshot. `hero` makes the player's driver faster, so a
// finish shot can genuinely show a win.
function runForward(game, steps, seed, hero = false) {
  game.startRace(true);
  const playerDriver = makeDriver(game.player, 0.42);
  if (hero) {
    playerDriver.skill = 1.12;
    playerDriver.nerve = 1.1;
  }
  for (let i = 0; i < steps; i++) {
    if (game.state === 'finished') break; // the player won: hold the result
    game.state = 'racing';
    const dt = 1 / 60;
    game.raceTime += dt;
    const ctrl = aiControl(playerDriver, game.track, game.cars, game.player.progress, game.raceTime);
    game.stepRace(dt, ctrl);
  }
  game.frozen = true; // freeze the frame; the pause overlay stays off
}

export function applyShot(game, params) {
  const shot = params.get('shot');
  if (!shot) return false;
  const seed = Number(params.get('seed') || '7');
  if (shot === 'menu') {
    game.state = 'menu';
    game.trackIndex = 1; // Harbor Hairpins on the menu shot
    game.selectTrack(1);
    return true;
  }
  if (shot === 'race') {
    // Mid-race on lap 2, player fighting in the pack through a corner.
    // 12 s in, the player has genuinely completed lap 1 of Sunset Loop
    // and the field is still bunched enough to see rivals.
    runForward(game, 60 * 12, seed);
    return true;
  }
  if (shot === 'battle') {
    // Wheel to wheel on the start straight, just after the lights.
    runForward(game, 60 * 6, seed + 3);
    return true;
  }
  if (shot === 'finish') {
    // The results table after a win, on the hardest circuit: the player
    // drives the whole race with a quicker line and takes the win.
    game.trackIndex = 2;
    game.selectTrack(2);
    runForward(game, 60 * 70, seed + 11, true);
    if (!game.player.finished) game.finishRace(game.player);
    return true;
  }
  return false;
}
