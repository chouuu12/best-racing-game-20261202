// hud.js — everything drawn in screen space: the race HUD (speed, lap,
// position, times, minimap), the menu, the countdown, the results table
// and the pause overlay. The interface stays off the road: panels sit at
// the screen edges with translucent backs.

import { VIEW_W, VIEW_H, RACE_LAPS } from './config.js';
import { trackBounds } from './track.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,12,20,0.62)';
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '700') {
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

export function formatTime(t) {
  if (t == null || !isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
}

function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

// Minimap: the whole circuit shrunk into the corner, dots for every car.
function drawMinimap(ctx, game) {
  const b = trackBounds(game.track);
  const w = 196;
  const h = 132;
  const x = 16;
  const y = VIEW_H - h - 16;
  panel(ctx, x, y, w, h);
  const sx = (w - 16) / Math.max(1, b.maxX - b.minX);
  const sy = (h - 16) / Math.max(1, b.maxY - b.minY);
  const s = Math.min(sx, sy);
  const ox = x + 8 + ((w - 16) - (b.maxX - b.minX) * s) / 2;
  const oy = y + 8 + ((h - 16) - (b.maxY - b.minY) * s) / 2;
  const px = (wx) => ox + (wx - b.minX) * s;
  const py = (wy) => oy + (wy - b.minY) * s;
  ctx.strokeStyle = '#f5f6fa';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  game.track.pts.forEach((p, i) => {
    if (i === 0) ctx.moveTo(px(p.x), py(p.y));
    else ctx.lineTo(px(p.x), py(p.y));
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of game.cars) {
    ctx.fillStyle = car === game.player ? '#ffd32a' : car.def.color;
    ctx.beginPath();
    ctx.arc(px(car.x), py(car.y), car === game.player ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

export function drawRaceHud(ctx, game) {
  const p = game.player;
  const kmh = Math.round(Math.abs(p.speed) * 0.32);

  // Top left: position and lap.
  const finalLap = p.lap === RACE_LAPS && !p.finished;
  panel(ctx, 16, 16, 168, finalLap ? 110 : 86);
  text(ctx, ordinal(p.place), 30, 58, 34, '#ffd32a');
  text(ctx, `of ${game.cars.length}`, 108, 56, 15, '#dfe6e9');
  text(ctx, `LAP ${Math.min(p.lap, RACE_LAPS)} / ${RACE_LAPS}`, 30, 86, 16, '#ffffff');
  if (finalLap) {
    text(ctx, 'FINAL LAP', 30, 110, 14, '#ff6b81');
  }

  // Top right: race time and best lap.
  panel(ctx, VIEW_W - 236, 16, 220, 86);
  text(ctx, formatTime(game.raceTime), VIEW_W - 30, 52, 26, '#ffffff', 'right');
  const best = p.lapTimes.length ? Math.min(...p.lapTimes) : null;
  text(ctx, `BEST  ${formatTime(best)}`, VIEW_W - 30, 82, 14, '#a4b0be', 'right');

  // Bottom right: speed, big and proud.
  panel(ctx, VIEW_W - 176, VIEW_H - 96, 160, 80);
  text(ctx, String(kmh), VIEW_W - 66, VIEW_H - 34, 44, '#ffffff', 'right');
  text(ctx, 'km/h', VIEW_W - 30, VIEW_H - 34, 14, '#a4b0be', 'right');
  const barW = 128;
  const ratio = Math.min(1, Math.abs(p.speed) / 660);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(VIEW_W - 160, VIEW_H - 26, barW, 6);
  ctx.fillStyle = p.drifting ? '#ff9f43' : '#2ed573';
  ctx.fillRect(VIEW_W - 160, VIEW_H - 26, barW * ratio, 6);
  if (p.drifting) text(ctx, 'DRIFT!', VIEW_W - 96, VIEW_H - 108, 15, '#ff9f43', 'center');

  // Warnings.
  if (p.offTrack) text(ctx, 'OFF TRACK — SLOWING', VIEW_W / 2, 116, 18, '#ff9f43', 'center');
  if (p.wrongWay > 1.2) text(ctx, 'WRONG WAY!', VIEW_W / 2, 150, 26, '#ff4757', 'center');

  drawMinimap(ctx, game);
  text(ctx, game.track.def.name.toUpperCase(), VIEW_W / 2, 36, 15, 'rgba(255,255,255,0.75)', 'center');
}

export function drawCountdown(ctx, game) {
  const step = game.countdownStep;
  if (step == null) return;
  const label = step > 0 ? String(step) : 'GO!';
  const color = step > 0 ? '#ffffff' : '#2ed573';
  ctx.fillStyle = 'rgba(10,12,20,0.35)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, label, VIEW_W / 2, VIEW_H / 2 + 40, 130, color, 'center', '900');
  text(ctx, 'Hold W / ↑ to launch — steer with A D / ← →', VIEW_W / 2, VIEW_H / 2 + 92, 18, '#dfe6e9', 'center', '600');
}

export function drawMenu(ctx, game) {
  const g = game;
  ctx.fillStyle = 'rgba(12,10,28,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Title block.
  text(ctx, 'VELOCITY RUSH', VIEW_W / 2, 108, 64, '#ffd32a', 'center', '900');
  text(ctx, 'an original top-down arcade racer — three circuits, six rivals, three laps', VIEW_W / 2, 142, 18, '#dfe6e9', 'center', '600');
  text(ctx, game.track.def.name, VIEW_W / 2, 196, 30, '#ffffff', 'center');
  text(ctx, `${game.track.def.tagline}  ·  ${game.track.def.lengthLabel}  ·  ${game.track.def.difficulty}`, VIEW_W / 2, 224, 16, '#a4b0be', 'center');

  // Track cards: click one, or press 1 / 2 / 3.
  const cardW = 300;
  const cardH = 118;
  const gap = 24;
  const totalW = cardW * 3 + gap * 2;
  let x = (VIEW_W - totalW) / 2;
  const y = 258;
  g.menuCards = [];
  game.trackDefs.forEach((def, i) => {
    const sel = def.id === game.track.def.id;
    ctx.fillStyle = sel ? 'rgba(255,211,42,0.16)' : 'rgba(255,255,255,0.06)';
    ctx.strokeStyle = sel ? '#ffd32a' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = sel ? 3 : 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 12);
    ctx.fill();
    ctx.stroke();
    text(ctx, `${i + 1}. ${def.name}`, x + 18, y + 34, 20, '#ffffff');
    text(ctx, def.difficulty, x + 18, y + 62, 14, '#ff9f43');
    text(ctx, def.lengthLabel, x + 18, y + 86, 14, '#a4b0be');
    // A tiny track sketch: the circuit outline, shrunk, bottom-right.
    ctx.strokeStyle = '#f5f6fa';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const b = trackBounds(game.trackCache[def.id]);
    const s = Math.min(92 / Math.max(1, b.maxX - b.minX), 46 / Math.max(1, b.maxY - b.minY));
    const ox = x + cardW - 104;
    const oy = y + 58;
    game.trackCache[def.id].pts.forEach((pt, k) => {
      const px = ox + (pt.x - b.minX) * s;
      const py = oy + (pt.y - b.minY) * s;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    g.menuCards.push({ x, y, w: cardW, h: cardH, trackId: def.id });
    x += cardW + gap;
  });

  // Car picker: click a swatch, or press C to cycle.
  text(ctx, 'YOUR CAR', VIEW_W / 2, 428, 15, '#a4b0be', 'center');
  const sw = 46;
  const swGap = 16;
  const swTotal = sw * 6 + swGap * 5;
  let sx = (VIEW_W - swTotal) / 2;
  const sy = 442;
  g.carSwatches = [];
  game.carDefs.forEach((def, i) => {
    const sel = def.name === game.playerCarDef.name;
    ctx.fillStyle = def.color;
    ctx.strokeStyle = sel ? '#ffd32a' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = sel ? 3.5 : 1.5;
    ctx.beginPath();
    ctx.roundRect(sx, sy, sw, sw, 8);
    ctx.fill();
    ctx.stroke();
    if (sel) text(ctx, def.name, sx + sw / 2, sy + 66, 13, '#ffd32a', 'center');
    g.carSwatches.push({ x: sx, y: sy, w: sw, h: sw, carIndex: i });
    sx += sw + swGap;
  });

  // Start button + controls.
  const btnW = 320;
  const btnH = 52;
  const btnX = VIEW_W / 2 - btnW / 2;
  const btnY = 520;
  const pulse = 0.65 + 0.35 * Math.sin(performance.now() / 280);
  ctx.fillStyle = `rgba(46,213,115,${0.85 * pulse + 0.15})`;
  ctx.beginPath();
  ctx.roundRect(btnX, btnY, btnW, btnH, 12);
  ctx.fill();
  text(ctx, '▶  START RACE', VIEW_W / 2, btnY + 36, 24, '#0c1a12', 'center', '900');
  g.startButton = { x: btnX, y: btnY, w: btnW, h: btnH };
  text(ctx, 'or press ENTER', VIEW_W / 2, 598, 15, '#a4b0be', 'center');
  text(ctx, 'W / ↑ accelerate · S / ↓ brake & reverse · A D / ← → steer · SPACE handbrake drift · P pause · M mute · R restart', VIEW_W / 2, 632, 15, '#dfe6e9', 'center', '600');
  const best = game.bestLap(game.track.def.id);
  if (best) text(ctx, `Your best on this circuit: ${formatTime(best)}`, VIEW_W / 2, 662, 15, '#ffd32a', 'center');
  text(ctx, 'Velocity Rush — original game, art and music. No files, no network, just you and five rivals.', VIEW_W / 2, 694, 13, '#57606f', 'center');
}

export function drawResults(ctx, game) {
  const g = game;
  ctx.fillStyle = 'rgba(12,10,28,0.86)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const p = game.player;
  const win = p.place === 1;
  text(ctx, win ? 'YOU WIN!' : `YOU FINISHED ${ordinal(p.place).toUpperCase()}`, VIEW_W / 2, 110, 56, win ? '#ffd32a' : '#ffffff', 'center', '900');
  text(ctx, `${game.track.def.name}  ·  ${formatTime(p.finishTime)}  ·  best lap ${formatTime(Math.min(...p.lapTimes))}`, VIEW_W / 2, 148, 17, '#dfe6e9', 'center', '600');

  // Standings table.
  const rows = [...game.cars].sort((a, b) => a.place - b.place);
  const tableX = VIEW_W / 2 - 260;
  const tableY = 190;
  const rowH = 44;
  rows.forEach((car, i) => {
    const y = tableY + i * rowH;
    const isPlayer = car === p;
    if (isPlayer) {
      ctx.fillStyle = 'rgba(255,211,42,0.14)';
      ctx.beginPath();
      ctx.roundRect(tableX, y, 520, rowH - 6, 8);
      ctx.fill();
    }
    text(ctx, ordinal(car.place), tableX + 16, y + 30, 20, isPlayer ? '#ffd32a' : '#ffffff');
    ctx.fillStyle = car.def.color;
    ctx.beginPath();
    ctx.arc(tableX + 92, y + 22, 10, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, car.def.name + (isPlayer ? '  (YOU)' : ''), tableX + 112, y + 30, 19, '#ffffff');
    text(ctx, car.finished ? formatTime(car.finishTime) : `LAP ${car.lap}`, tableX + 504, y + 30, 18, '#a4b0be', 'right');
  });
  const pulse = 0.65 + 0.35 * Math.sin(performance.now() / 280);
  text(ctx, 'R — race again   ·   M — back to menu', VIEW_W / 2, 500, 20, `rgba(255,255,255,${pulse})`, 'center');
  text(ctx, 'Tip: brake before the corner, not in it — the racing line is the dotted centre of the road.', VIEW_W / 2, 540, 15, '#a4b0be', 'center');
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10,12,20,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'PAUSED', VIEW_W / 2, VIEW_H / 2, 54, '#ffffff', 'center', '900');
  text(ctx, 'P to resume · R to restart · M for the menu', VIEW_W / 2, VIEW_H / 2 + 44, 17, '#dfe6e9', 'center', '600');
}
