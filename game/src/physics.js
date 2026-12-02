// physics.js — one arcade car: throttle, brake, steering, drift and the
// track's grip. Pure numbers in, a moved car out. No drawing, no input.

import { PHYSICS } from './config.js';

export function makeCar(def, x, y, angle) {
  return {
    def,
    x, y, angle,
    vx: 0, vy: 0,
    speed: 0, // forward speed along the nose, px/s
    steer: 0, // smoothed steering input -1..1
    drifting: false,
    offTrack: false,
    lap: 1,
    lapsDone: 0, // whole laps completed (progress / track length)
    sample: 0, // nearest centreline sample
    progress: 0, // total distance raced (laps * length + sample dist)
    lapStart: 0, // progress at the start of the current lap
    lapTimes: [],
    lapStartTime: 0,
    finished: false,
    finishTime: 0,
    place: 0,
    wrongWay: 0, // seconds spent going backwards along the track
    lastSample: 0,
    sparks: 0,
  };
}

// One fixed step. `ctrl` is { throttle 0..1, brake 0..1, steer -1..1,
// handbrake bool }. `gripScale` is 1 on asphalt, lower off it.
export function stepCar(car, ctrl, dt, gripScale = 1) {
  const P = PHYSICS;
  const top = P.maxSpeed * car.def.topSpeed;
  const accel = P.accel * car.def.accel;

  // Steering smooths toward the input; faster cars turn less.
  const speedRatio = Math.min(1, Math.abs(car.speed) / top);
  const steerMax = P.steerRate + (P.steerAtSpeed - P.steerRate) * speedRatio;
  const steerTarget = ctrl.steer * car.def.handling;
  car.steer += (steerTarget - car.steer) * Math.min(1, dt * 10);
  const turning = car.steer * steerMax * (car.speed >= 0 ? 1 : -1);
  car.angle += turning * dt * Math.min(1, Math.abs(car.speed) / 60 + 0.15);

  // Drift: hard steering at speed breaks the rear loose on purpose.
  const wantDrift =
    Math.abs(car.steer) > 0.82 && Math.abs(car.speed) > P.driftMinSpeed && (ctrl.handbrake || Math.abs(car.steer) > 0.95);
  car.drifting = wantDrift;
  const grip = (wantDrift ? P.driftGrip : P.grip) * gripScale;

  // Longitudinal forces along the nose.
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  let forward = car.vx * fx + car.vy * fy;
  if (ctrl.throttle > 0 && forward < top) forward += accel * ctrl.throttle * dt;
  if (ctrl.brake > 0) {
    forward -= (forward > 0 ? P.brake : P.reverseAccel) * ctrl.brake * dt;
    if (forward < -P.maxReverse) forward = -P.maxReverse;
  }
  // Drag grows with speed; off-track drag is much stronger.
  const drag = P.drag + (gripScale < 1 ? P.offTrackDrag : 0);
  forward -= forward * drag * dt;

  // Rebuild velocity: forward along the nose, lateral decaying by grip.
  const lx = -fy;
  const ly = fx;
  let lateral = car.vx * lx + car.vy * ly;
  lateral -= lateral * Math.min(1, grip * dt);
  car.vx = fx * forward + lx * lateral;
  car.vy = fy * forward + ly * lateral;
  car.speed = forward;

  car.x += car.vx * dt;
  car.y += car.vy * dt;
  return car;
}

// Push two overlapping cars apart and trade a little speed. Returns true
// when a bump happened (for sparks / sound / shake).
export function collideCars(a, b) {
  const P = PHYSICS;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = P.carRadius * 2;
  if (d >= min || d === 0) return false;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  // Exchange the closing speed along the impact normal.
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    const impulse = -rel * 0.55;
    a.vx -= nx * impulse;
    a.vy -= ny * impulse;
    b.vx += nx * impulse;
    b.vy += ny * impulse;
    a.speed = a.vx * Math.cos(a.angle) + a.vy * Math.sin(a.angle);
    b.speed = b.vx * Math.cos(b.angle) + b.vy * Math.sin(b.angle);
  }
  return true;
}

// Clamp a car that ran past the asphalt edge back onto the road and scrub
// its speed, like a wall scrape. Returns true when it scraped.
export function clampToTrack(car, track, margin) {
  const half = track.def.width / 2 + margin;
  const dx = car.x - track.pts[car.sample].x;
  const dy = car.y - track.pts[car.sample].y;
  const d = Math.hypot(dx, dy);
  if (d <= half) return false;
  const nx = dx / d;
  const ny = dy / d;
  car.x = track.pts[car.sample].x + nx * half;
  car.y = track.pts[car.sample].y + ny * half;
  // Kill just the outward velocity, keep the along-track part, and scrub
  // only a little speed: a hard scrub every step pins a car to the wall
  // when another car leans on it, and the whole pack grinds to a halt.
  const out = car.vx * nx + car.vy * ny;
  if (out > 0) {
    car.vx -= nx * out;
    car.vy -= ny * out;
  }
  car.speed *= 0.985;
  return true;
}
