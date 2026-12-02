// track.js — turns a track's control points into a drivable circuit:
// a closed Catmull-Rom spline, sampled every few pixels, with cumulative
// length, curvature and a fast nearest-sample lookup for lap tracking.

import { mulberry32 } from './rng.js';

// Sample the closed Catmull-Rom spline through `points`, about every `step` px.
export function sampleCentreline(points, step = 6) {
  const n = points.length;
  const samples = [];
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    // Walk this segment in small t steps; the count follows its length.
    const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const count = Math.max(4, Math.round(segLen / step));
    for (let j = 0; j < count; j++) {
      const t = j / count;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y =
        0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      samples.push({ x, y });
    }
  }
  return samples;
}

// Build everything a race needs from a track definition.
export function buildTrack(def) {
  const pts = sampleCentreline(def.points);
  const n = pts.length;
  const cum = new Array(n + 1).fill(0);
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    cum[i + 1] = cum[i] + Math.hypot(b.x - a.x, b.y - a.y);
  }
  const length = cum[n];
  // Heading (tangent angle) and curvature at each sample.
  const heading = new Array(n);
  const curve = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 2 + n) % n];
    const b = pts[(i + 2) % n];
    heading[i] = Math.atan2(b.y - a.y, b.x - a.x);
    let dh = heading[(i + 2) % n] - heading[(i - 2 + n) % n];
    while (dh > Math.PI) dh -= 2 * Math.PI;
    while (dh < -Math.PI) dh += 2 * Math.PI;
    curve[i] = dh / Math.max(1, cum[Math.min(i + 2, n)] - cum[Math.max(i - 2, 0)]);
  }
  // Decorations scattered off the asphalt, seeded so every run matches.
  const rng = mulberry32(def.id.length * 7919 + 13);
  const decor = [];
  for (let i = 0; i < 90; i++) {
    const idx = Math.floor(rng() * n);
    const side = rng() < 0.5 ? -1 : 1;
    const off = def.width / 2 + 26 + rng() * 190;
    const a = heading[idx] + Math.PI / 2;
    decor.push({
      x: pts[idx].x + Math.cos(a) * off * side,
      y: pts[idx].y + Math.sin(a) * off * side,
      kind: def.palette.decor,
      s: 0.7 + rng() * 0.9,
      r: rng() * Math.PI * 2,
    });
  }
  return { def, pts, cum, length, heading, curve, decor, n };
}

// Point on the centreline `dist` px ahead of sample `idx` (wraps).
export function pointAt(track, idx, dist) {
  const target = track.cum[idx] + dist;
  const total = track.length;
  let d = ((target % total) + total) % total;
  // Binary search the cumulative table.
  let lo = 0;
  let hi = track.n;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (track.cum[mid] < d) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.max(0, lo - 1);
  const segLen = track.cum[i + 1] - track.cum[i] || 1;
  const f = (d - track.cum[i]) / segLen;
  const a = track.pts[i];
  const b = track.pts[(i + 1) % track.n];
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, idx: (i + 1) % track.n, angle: track.heading[i] };
}

// Nearest centreline sample to (x, y), searching a window around `hint`.
// Returns { idx, dist } where dist is the lateral distance off the line.
export function nearestSample(track, x, y, hint) {
  const n = track.n;
  const W = 48;
  let best = hint;
  let bestD = Infinity;
  for (let k = -W; k <= W; k++) {
    const i = (((hint + k) % n) + n) % n;
    const p = track.pts[i];
    const dx = p.x - x;
    const dy = p.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { idx: best, dist: Math.sqrt(bestD) };
}

// Signed lateral offset of (x, y) from sample idx: + is left of travel.
export function lateralOffset(track, idx, x, y) {
  const p = track.pts[idx];
  const a = track.heading[idx];
  const dx = x - p.x;
  const dy = y - p.y;
  return -dx * Math.sin(a) + dy * Math.cos(a);
}

// Curvature a little ahead of idx: how tight the road gets, for braking.
export function curvatureAhead(track, idx, px) {
  let worst = 0;
  const steps = Math.max(1, Math.round(px / 6));
  for (let k = 0; k <= steps; k += 4) {
    const c = Math.abs(track.curve[(idx + k) % track.n]);
    if (c > worst) worst = c;
  }
  return worst;
}

// World bounds of the circuit, for the camera and the minimap.
export function trackBounds(track) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of track.pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}
