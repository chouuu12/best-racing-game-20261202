// render.js — everything the eye sees of the world: ground, asphalt,
// kerbs, start line, decorations, the cars themselves and speed lines.
// The HUD lives in hud.js; this file only draws the race world.

import { VIEW_W, VIEW_H } from './config.js';
import { drawParticles } from './particles.js';

// Draw the track as one fat stroked path: kerb edge, asphalt, centre dashes.
export function drawTrack(ctx, track, cam) {
  const pal = track.def.palette;
  const pts = track.pts;
  const n = track.n;
  const w = track.def.width;

  // Ground: two-tone checker mowing, cheap and readable at speed.
  const cell = 260;
  const x0 = Math.floor(cam.x / cell) * cell;
  const y0 = Math.floor(cam.y / cell) * cell;
  for (let gx = x0 - cell; gx < cam.x + VIEW_W + cell; gx += cell) {
    for (let gy = y0 - cell; gy < cam.y + VIEW_H + cell; gy += cell) {
      const odd = (Math.round(gx / cell) + Math.round(gy / cell)) % 2 === 0;
      ctx.fillStyle = odd ? pal.ground : pal.groundAlt;
      ctx.fillRect(gx, gy, cell, cell);
    }
  }

  // Decorations: palms / containers / pines, planted off the asphalt.
  for (const d of track.decor) {
    if (d.x < cam.x - 80 || d.x > cam.x + VIEW_W + 80 || d.y < cam.y - 80 || d.y > cam.y + VIEW_H + 80) continue;
    drawDecor(ctx, d);
  }

  // Kerb: a wide stroke under the asphalt in alternating colours.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  strokePath(ctx, pts, w + 16, pal.kerbA);
  // Asphalt.
  strokePath(ctx, pts, w, pal.asphalt);
  // Darker asphalt edge for depth.
  ctx.strokeStyle = pal.asphaltEdge;
  ctx.lineWidth = 3;
  strokePathRaw(ctx, pts, w / 2 - 2);
  strokePathRaw(ctx, pts, -(w / 2 - 2));
  // Centre dashes.
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]);
  strokePathRaw(ctx, pts, 0);
  ctx.setLineDash([]);

  // Start / finish: a checkered band across the road at sample 0.
  drawStartLine(ctx, track);
}

function strokePath(ctx, pts, width, style) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.stroke();
}

// Same path, offset sideways by `off` px (for edge lines and dashes).
function strokePathRaw(ctx, pts, off) {
  const n = pts.length;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = pts[i % n];
    const b = pts[(i + 1) % n];
    const ang = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
    const x = a.x + Math.cos(ang) * off;
    const y = a.y + Math.sin(ang) * off;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
}

function drawStartLine(ctx, track) {
  const p = track.pts[0];
  const a = track.heading[0] + Math.PI / 2;
  const half = track.def.width / 2;
  const sq = 11;
  const cols = Math.ceil((half * 2) / sq);
  const rows = 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const along = -sq + r * sq;
      const across = -half + c * sq;
      const x = p.x + Math.cos(track.heading[0]) * along + Math.cos(a) * across;
      const y = p.y + Math.sin(track.heading[0]) * along + Math.sin(a) * across;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f5f6fa' : '#111111';
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(track.heading[0]);
      ctx.fillRect(0, 0, sq, sq);
      ctx.restore();
    }
  }
}

function drawDecor(ctx, d) {
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.scale(d.s, d.s);
  if (d.kind === 'palms') {
    // Palm: trunk + five fronds.
    ctx.strokeStyle = '#7b4a21';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(4, -14, 10, -22);
    ctx.stroke();
    ctx.strokeStyle = '#2ecc71';
    ctx.lineWidth = 4;
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.55;
      ctx.beginPath();
      ctx.moveTo(10, -22);
      ctx.quadraticCurveTo(10 + Math.cos(a) * 16, -22 + Math.sin(a) * 16, 10 + Math.cos(a) * 26, -22 + Math.sin(a) * 26 + 8);
      ctx.stroke();
    }
  } else if (d.kind === 'containers') {
    // Shipping container: a coloured box with ribs.
    ctx.rotate(d.r);
    ctx.fillStyle = ['#e84118', '#0097e6', '#fbc531', '#8e44ad'][Math.floor(d.r * 10) % 4];
    ctx.fillRect(-22, -12, 44, 24);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    for (let i = -14; i <= 14; i += 7) {
      ctx.beginPath();
      ctx.moveTo(i, -12);
      ctx.lineTo(i, 12);
      ctx.stroke();
    }
  } else {
    // Pine: stacked triangles on a trunk.
    ctx.fillStyle = '#6b4226';
    ctx.fillRect(-3, 0, 6, 10);
    ctx.fillStyle = '#1e8449';
    for (let i = 0; i < 3; i++) {
      const y = -6 - i * 11;
      const wdt = 22 - i * 5;
      ctx.beginPath();
      ctx.moveTo(0, y - 12);
      ctx.lineTo(-wdt / 2, y + 4);
      ctx.lineTo(wdt / 2, y + 4);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

// One car, drawn nose-first along its angle. Each shape reads differently
// at a glance: dart is sleek, f1 is long with wings, kart is tiny and square.
export function drawCar(ctx, car, isPlayer) {
  const def = car.def;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Soft shadow under the body.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 4, 24, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  const body = def.color;
  const accent = def.accent;
  ctx.fillStyle = body;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.5;
  if (def.shape === 'f1') {
    // Open-wheeler: long nose, rear wing, exposed wheels.
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(-24, -15, 10, 7);
    ctx.fillRect(-24, 8, 10, 7);
    ctx.fillRect(8, -15, 10, 7);
    ctx.fillRect(8, 8, 10, 7);
    ctx.fillStyle = body;
    ctx.fillRect(-26, -5, 8, 10); // rear wing
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(6, -6);
    ctx.lineTo(-20, -5);
    ctx.lineTo(-20, 5);
    ctx.lineTo(6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(-2, -3, 8, 6); // cockpit
  } else if (def.shape === 'kart') {
    ctx.fillRect(-14, -11, 28, 22);
    ctx.strokeRect(-14, -11, 28, 22);
    ctx.fillStyle = accent;
    ctx.fillRect(2, -8, 8, 16);
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(-16, -13, 6, 5);
    ctx.fillRect(-16, 8, 6, 5);
    ctx.fillRect(10, -13, 6, 5);
    ctx.fillRect(10, 8, 6, 5);
  } else if (def.shape === 'pickup') {
    ctx.beginPath();
    ctx.roundRect(-24, -11, 48, 22, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(-20, -8, 14, 16); // bed
    ctx.fillStyle = 'rgba(20,30,50,0.85)';
    ctx.fillRect(2, -8, 12, 16); // cab window
  } else if (def.shape === 'wagon') {
    ctx.beginPath();
    ctx.roundRect(-24, -11, 48, 22, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(20,30,50,0.85)';
    ctx.beginPath();
    ctx.roundRect(2, -8, 16, 16, 3);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(-22, -2, 6, 4);
  } else if (def.shape === 'dart') {
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(10, -10);
    ctx.lineTo(-18, -10);
    ctx.lineTo(-24, -5);
    ctx.lineTo(-24, 5);
    ctx.lineTo(-18, 10);
    ctx.lineTo(10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(20,30,50,0.85)';
    ctx.beginPath();
    ctx.moveTo(12, -6);
    ctx.lineTo(2, -6);
    ctx.lineTo(-2, 6);
    ctx.lineTo(12, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(-24, -3, 5, 6);
  } else {
    // coupe: classic rounded body.
    ctx.beginPath();
    ctx.roundRect(-24, -10, 48, 20, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(20,30,50,0.85)';
    ctx.beginPath();
    ctx.roundRect(0, -7, 15, 14, 4);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(24, -6);
    ctx.lineTo(24, 6);
    ctx.lineTo(18, 6);
    ctx.lineTo(18, -6);
    ctx.closePath();
    ctx.fill();
  }
  // Player marker: a small chevron above the car so you never lose it.
  if (isPlayer) {
    ctx.rotate(-car.angle);
    ctx.fillStyle = '#ffd32a';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(-7, -40);
    ctx.lineTo(7, -40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

// Speed lines at the screen edge when the player is flat out.
export function drawSpeedLines(ctx, speedRatio, rng) {
  if (speedRatio < 0.62) return;
  const count = Math.round((speedRatio - 0.6) * 26);
  ctx.strokeStyle = `rgba(255,255,255,${0.25 * speedRatio})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < count; i++) {
    const edge = Math.floor(rng() * 4);
    let x, y, dx, dy;
    const len = 40 + rng() * 70;
    if (edge === 0) { x = rng() * VIEW_W; y = 0; dx = 0; dy = len; }
    else if (edge === 1) { x = rng() * VIEW_W; y = VIEW_H; dx = 0; dy = -len; }
    else if (edge === 2) { x = 0; y = rng() * VIEW_H; dx = len; dy = 0; }
    else { x = VIEW_W; y = rng() * VIEW_H; dx = -len; dy = 0; }
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.stroke();
  }
}

// World-space render: track, particles, cars (worst first so the leader
// draws on top), then screen-space speed lines.
export function drawWorld(ctx, game) {
  const { track, cars, particles, player } = game;
  ctx.save();
  // Camera: follow the player with a little lookahead, plus shake.
  const look = 0.22;
  const cx = player.x + Math.cos(player.angle) * player.speed * look;
  const cy = player.y + Math.sin(player.angle) * player.speed * look;
  const shake = game.shake;
  const camX = cx - VIEW_W / 2 + (Math.random() - 0.5) * shake;
  const camY = cy - VIEW_H / 2 + (Math.random() - 0.5) * shake;
  ctx.translate(-camX, -camY);
  drawTrack(ctx, track, { x: camX, y: camY });
  drawParticles(ctx, particles);
  const ordered = [...cars].sort((a, b) => a.progress - b.progress);
  for (const car of ordered) drawCar(ctx, car, car === player);
  ctx.restore();
  drawSpeedLines(ctx, Math.abs(player.speed) / 660, Math.random);
}
