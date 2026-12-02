// ai.js — one racing driver per rival: follow the racing line, brake for
// the corner ahead, dodge the car in front, and stay close to the player
// (rubber-banding) so the field never spreads out and dies.

import { PHYSICS } from './config.js';
import { pointAt, curvatureAhead } from './track.js';

// Each AI driver holds a little state: its line offset and its nerve.
export function makeDriver(car, seed) {
  return {
    car,
    lineOffset: (seed - 0.5) * 0.55, // -0.5..0.5 across the road
    nerve: 0.86 + seed * 0.22, // how late it brakes, 0.86..1.08
    skill: 0.94 + seed * 0.1, // top-speed factor, 0.94..1.04
    wobble: seed * Math.PI * 2,
  };
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

// Decide throttle / brake / steer for this driver. `rivals` are the other
// cars (for dodging); `playerProgress` drives the rubber band.
export function aiControl(driver, track, rivals, playerProgress, time) {
  const car = driver.car;
  const P = PHYSICS;
  const top = P.maxSpeed * car.def.topSpeed * driver.skill;

  // Look ahead: the further the speed, the further the eyes.
  const look = 90 + Math.abs(car.speed) * 0.42;
  const ahead = pointAt(track, car.sample, look);
  const half = track.def.width / 2 - 26;

  // The racing line hugs the inside of the corner ahead.
  const corner = curvatureAhead(track, car.sample, 150);
  const sign = track.curve[(car.sample + 18) % track.n] >= 0 ? 1 : -1;
  const targetOffset = Math.max(-0.8, Math.min(0.8, driver.lineOffset - sign * Math.min(0.55, corner * 900)));

  // Aim at a point on the line, not at the centreline itself.
  const a = ahead.angle + Math.PI / 2;
  const tx = ahead.x + Math.cos(a) * targetOffset * half;
  const ty = ahead.y + Math.sin(a) * targetOffset * half;

  // Dodge: if a rival is right ahead, shift the aim point sideways.
  let dodge = 0;
  for (const other of rivals) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const along = dx * Math.cos(car.angle) + dy * Math.sin(car.angle);
    const side = -dx * Math.sin(car.angle) + dy * Math.cos(car.angle);
    if (along > 0 && along < 95 && Math.abs(side) < 52) {
      dodge = side > 0 ? -1 : 1;
    }
  }

  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  let steer = angleDiff(wantAngle, car.angle) * 2.4;
  if (dodge !== 0) steer += dodge * 0.55;
  steer = Math.max(-1, Math.min(1, steer));

  // Follow: when a rival is right on the nose, match its pace instead of
  // ramming it into the wall — a shove that pins both cars to the edge
  // turns the whole pack into a traffic jam.
  let follow = Infinity;
  for (const other of rivals) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const along = dx * Math.cos(car.angle) + dy * Math.sin(car.angle);
    const side = -dx * Math.sin(car.angle) + dy * Math.cos(car.angle);
    if (along > 0 && along < 85 && Math.abs(side) < 46) {
      follow = Math.min(follow, Math.max(120, other.speed + 30));
    }
  }

  // Corner speed: slow for the bend ahead, flat out on the straight.
  // The tighter the bend, the lower the speed the tyres can hold.
  const cornerSpeed = corner > 0.0004 ? Math.min(top, 235 / Math.sqrt(corner) + 120) : top;
  let target = Math.min(top, cornerSpeed * driver.nerve);

  // Rubber band: a rival far ahead of the player gets reined in, one far
  // behind gets a tow, so the field stays close for the whole race.
  const gap = playerProgress - car.progress;
  if (gap > 260) target *= 1.06; // player ahead: rival pushes
  else if (gap < -420) target *= 0.94; // rival ahead: it lifts a little
  if (car.offTrack) target *= 0.55;
  if (follow < Infinity) target = Math.min(target, follow);

  const throttle = car.speed < target ? 1 : 0;
  const brake = car.speed > target + 26 ? 1 : 0;
  return { throttle, brake, steer, handbrake: false };
}
