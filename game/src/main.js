// main.js — the game itself: state machine (menu → countdown → racing →
// results), the fixed-step loop, lap and place tracking, and the wiring
// between input, physics, AI, rendering, sound and screenshots.

import { VIEW_W, VIEW_H, RACE_LAPS, TRACKS, CARS, PHYSICS } from './config.js';
import { buildTrack, nearestSample, lateralOffset, pointAt } from './track.js';
import { makeCar, stepCar, collideCars, clampToTrack } from './physics.js';
import { makeDriver, aiControl } from './ai.js';
import { makeSound } from './audio.js';
import { makeParticles, puffSmoke, burstSparks, laySkid, stepParticles } from './particles.js';
import { drawWorld } from './render.js';
import { drawRaceHud, drawCountdown, drawMenu, drawResults, drawPaused, formatTime } from './hud.js';
import { makeInput, bindInput, readControl, wasPressed, endFrame } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const game = {
  trackDefs: TRACKS,
  carDefs: CARS,
  trackCache: {},
  trackIndex: 0,
  track: null,
  playerCarDef: CARS[0],
  playerCarIndex: 0,
  cars: [],
  drivers: [],
  player: null,
  state: 'menu', // menu | countdown | racing | finished
  countdownT: 0,
  countdownStep: null,
  goTimer: 0,
  raceTime: 0,
  paused: false,
  frozen: false, // screenshot mode: the frame is held, no pause overlay
  particles: makeParticles(),
  shake: 0,
  input: makeInput(),
  sound: makeSound(),
  menuCards: [],
  carSwatches: [],
  startButton: null,
  statusText: '',
};

for (const def of TRACKS) game.trackCache[def.id] = buildTrack(def);
game.track = game.trackCache[TRACKS[0].id];

game.bestLap = function bestLap(trackId) {
  try {
    const v = window.localStorage.getItem(`velocity-rush-best-${trackId}`);
    return v ? Number(v) : null;
  } catch (err) {
    return null;
  }
};

game.saveBestLap = function saveBestLap(trackId, t) {
  try {
    const prev = game.bestLap(trackId);
    if (prev == null || t < prev) window.localStorage.setItem(`velocity-rush-best-${trackId}`, String(t));
  } catch (err) { /* private mode: best laps just don't persist */ }
};

game.selectTrack = function selectTrack(i) {
  game.trackIndex = ((i % TRACKS.length) + TRACKS.length) % TRACKS.length;
  game.track = game.trackCache[TRACKS[game.trackIndex].id];
  game.parkOnGrid();
};

// Park every car on the starting grid (menu backdrop + race start).
game.parkOnGrid = function parkOnGrid() {
  const track = game.track;
  const n = track.n;
  game.cars = [];
  game.drivers = [];
  const defs = [game.playerCarDef, ...CARS.filter((c) => c !== game.playerCarDef)];
  for (let i = 0; i < 6; i++) {
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -1 : 1;
    const idx = (n - 14 - row * 9 + n) % n;
    const p = track.pts[idx];
    const a = track.heading[idx];
    const off = side * 26;
    const x = p.x + Math.cos(a + Math.PI / 2) * off;
    const y = p.y + Math.sin(a + Math.PI / 2) * off;
    const car = makeCar(defs[i], x, y, a);
    car.sample = idx;
    car.lastSample = idx;
    car.progress = -(track.length - track.cum[idx]);
    car.lapStartTime = 0;
    game.cars.push(car);
    if (i === 0) game.player = car;
    else game.drivers.push(makeDriver(car, (i * 0.6180339887) % 1));
  }
  game.particles = makeParticles();
};

game.startRace = function startRace() {
  game.selectTrack(game.trackIndex); // rebuilds the grid on this track
  game.state = 'countdown';
  game.countdownT = 0;
  game.countdownStep = 3;
  game.goTimer = 0;
  game.raceTime = 0;
  game.paused = false;
  game.shake = 0;
  game.sound.ensure();
  game.sound.countdown(3);
  setStatus('Countdown. Three, two, one, go!');
};

game.finishRace = function finishRace(car) {
  if (car.finished) return;
  car.finished = true;
  car.finishTime = game.raceTime;
  if (car === game.player) {
    game.state = 'finished';
    game.computePlaces();
    const best = Math.min(...game.player.lapTimes);
    if (isFinite(best)) game.saveBestLap(game.track.def.id, best);
    game.sound.fanfare();
    game.sound.setEngine(0, false, false);
    setStatus(`Finished ${game.player.place === 1 ? 'first' : `in place ${game.player.place}`} in ${formatTime(game.player.finishTime)}.`);
  }
};

game.computePlaces = function computePlaces() {
  const ranked = [...game.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  ranked.forEach((car, i) => { car.place = i + 1; });
};

function setStatus(text) {
  if (text !== game.statusText) {
    game.statusText = text;
    statusEl.textContent = text;
  }
}

// One race step: move every car, count laps, bump, scrape, spark.
game.stepRace = function stepRace(dt, playerControl, rng) {
  const track = game.track;
  const n = track.n;
  const avgDist = track.length / n;
  const cars = game.cars;

  for (const car of cars) {
    if (car.finished) continue;
    const ctrl = car === game.player ? playerControl : aiControl(
      game.drivers.find((d) => d.car === car), track, cars, game.player.progress, game.raceTime,
    );
    const prevX = car.x;
    const prevY = car.y;
    const near = nearestSample(track, car.x, car.y, car.sample);
    car.offTrack = near.dist > track.def.width / 2;
    const gripScale = car.offTrack ? 0.42 : 1;
    stepCar(car, ctrl, dt, gripScale);

    // Lap tracking: wrapped sample movement grows progress; a wrap past
    // the start line after the mid-track checkpoint completes a lap.
    const after = nearestSample(track, car.x, car.y, near.idx);
    let d = after.idx - car.lastSample;
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    car.progress += d * avgDist;
    car.sample = after.idx;
    // Laps from distance, not from a line crossing: progress is 0 at the
    // first start-line crossing, so each whole track length after that is
    // one lap done. Immune to starting just before the line.
    if (car.progress >= 0) {
      const done = Math.floor(car.progress / track.length);
      if (done > car.lapsDone) {
        while (car.lapsDone < done) {
          car.lapsDone += 1;
          car.lap = car.lapsDone + 1;
          const lapTime = game.raceTime - car.lapStartTime;
          car.lapTimes.push(lapTime);
          car.lapStartTime = game.raceTime;
        }
        if (car === game.player) setStatus(`Lap ${Math.min(car.lap, RACE_LAPS)} of ${RACE_LAPS}.`);
        if (car.lapsDone >= RACE_LAPS) game.finishRace(car);
      }
    }
    car.lastSample = after.idx;

    // Wrong way: progress shrinking for a while.
    if (d < 0) car.wrongWay += dt;
    else car.wrongWay = Math.max(0, car.wrongWay - dt * 2);

    // Wall scrape: the asphalt ends, the car does not.
    const scraped = clampToTrack(car, track, 26);
    if (scraped && car === game.player) {
      game.shake = Math.max(game.shake, 7);
      const p = track.pts[car.sample];
      burstSparks(game.particles, car.x, car.y, (car.x - p.x) / 30, (car.y - p.y) / 30);
    }

    // Drift smoke + skid marks from the rear wheels.
    if (car.drifting && Math.abs(car.speed) > 200) {
      const bx = car.x - Math.cos(car.angle) * 20;
      const by = car.y - Math.sin(car.angle) * 20;
      puffSmoke(game.particles, bx, by, car.vx, car.vy);
      laySkid(game.particles, prevX - Math.cos(car.angle) * 20, prevY - Math.sin(car.angle) * 20, bx, by);
    } else if (car.offTrack && Math.abs(car.speed) > 260) {
      puffSmoke(game.particles, car.x, car.y, car.vx, car.vy);
    }
  }

  // Car-to-car bumps.
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      if (a.finished && b.finished) continue;
      if (collideCars(a, b) && (a === game.player || b === game.player)) {
        game.shake = Math.max(game.shake, 6);
      }
    }
  }

  game.computePlaces();
  stepParticles(game.particles, dt);
  game.shake = Math.max(0, game.shake - dt * 26);
};

// ---- frame loop ----
let last = performance.now();
function frame(now) {
  const rawDt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const input = game.input;

  // Global keys.
  if (wasPressed(input, 'KeyM')) {
    if (game.state === 'finished' || game.paused) {
      game.state = 'menu';
      game.selectTrack(game.trackIndex);
      setStatus('Menu. Choose a circuit and a car.');
    } else {
      const muted = game.sound.toggleMute();
      setStatus(muted ? 'Sound muted.' : 'Sound on.');
    }
  }
  if (wasPressed(input, 'KeyP') && (game.state === 'racing' || game.state === 'countdown')) {
    game.paused = !game.paused;
    setStatus(game.paused ? 'Paused.' : 'Racing.');
  }
  if (wasPressed(input, 'KeyR') && game.state !== 'menu') {
    game.startRace();
  }

  if (game.state === 'menu') {
    if (wasPressed(input, 'Enter')) game.startRace();
    if (wasPressed(input, 'Digit1')) game.selectTrack(0);
    if (wasPressed(input, 'Digit2')) game.selectTrack(1);
    if (wasPressed(input, 'Digit3')) game.selectTrack(2);
    if (wasPressed(input, 'KeyC')) {
      game.playerCarIndex = (game.playerCarIndex + 1) % CARS.length;
      game.playerCarDef = CARS[game.playerCarIndex];
      game.parkOnGrid();
    }
    if (input.mouse.clicked) {
      const { x, y } = input.mouse;
      for (const card of game.menuCards) {
        if (x >= card.x && x <= card.x + card.w && y >= card.y && y <= card.y + card.h) {
          game.selectTrack(game.trackDefs.findIndex((d) => d.id === card.trackId));
        }
      }
      for (const sw of game.carSwatches) {
        if (x >= sw.x && x <= sw.x + sw.w && y >= sw.y && y <= sw.y + sw.h) {
          game.playerCarIndex = sw.carIndex;
          game.playerCarDef = CARS[sw.carIndex];
          game.parkOnGrid();
        }
      }
      if (game.startButton && x >= game.startButton.x && x <= game.startButton.x + game.startButton.w &&
          y >= game.startButton.y && y <= game.startButton.y + game.startButton.h) {
        game.startRace();
      }
    }
  } else if (!game.paused && !game.frozen) {
    if (game.state === 'countdown') {
      const prevStep = game.countdownStep;
      game.countdownT += rawDt;
      const step = 3 - Math.floor(game.countdownT);
      game.countdownStep = step > 0 ? step : 0;
      if (game.countdownStep !== prevStep && game.countdownStep > 0) game.sound.countdown(game.countdownStep);
      if (game.countdownT >= 3) {
        game.state = 'racing';
        game.goTimer = 0.8;
        game.countdownStep = 0;
        game.sound.countdown(0);
        for (const car of game.cars) car.lapStartTime = 0;
        setStatus('Go! Race!');
      }
    } else if (game.state === 'racing') {
      game.raceTime += rawDt;
      if (game.goTimer > 0) game.goTimer -= rawDt;
      if (game.goTimer <= 0) game.countdownStep = null;
      game.stepRace(rawDt, readControl(input), Math.random);
      const ratio = Math.abs(game.player.speed) / PHYSICS.maxSpeed;
      game.sound.setEngine(ratio, game.player.drifting, true);
    }
  }

  // ---- draw ----
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#10101a';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawWorld(ctx, game);
  if (game.state === 'menu') {
    drawMenu(ctx, game);
  } else if (game.state === 'finished') {
    drawResults(ctx, game);
  } else {
    drawRaceHud(ctx, game);
    if (game.state === 'countdown') drawCountdown(ctx, game);
    else if (game.state === 'racing' && game.countdownStep === 0 && game.goTimer > 0) drawCountdown(ctx, game);
    if (game.paused) drawPaused(ctx);
  }
  endFrame(input);
  requestAnimationFrame(frame);
}

// Boot: park on the grid, honour ?shot= for screenshots, then run.
game.parkOnGrid();
bindInput(game.input, canvas);
const params = new URLSearchParams(window.location.search);
const shotMode = applyShot(game, params);
if (!shotMode) setStatus('Menu. Choose a circuit and a car.');
if (shotMode) {
  // One frozen frame: draw once now so a screenshot catches the state.
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#10101a';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawWorld(ctx, game);
  if (game.state === 'menu') drawMenu(ctx, game);
  else if (game.state === 'finished') drawResults(ctx, game);
  else drawRaceHud(ctx, game);
}
requestAnimationFrame(frame);
