// particles.js — drift smoke, wall sparks and skid marks. Small, cheap,
// and drawn under the cars so the road stays readable.

export function makeParticles() {
  return { smoke: [], sparks: [], skids: [] };
}

export function puffSmoke(p, x, y, vx, vy) {
  if (p.smoke.length > 220) p.smoke.shift();
  p.smoke.push({ x, y, vx: vx * 0.2, vy: vy * 0.2, life: 0.7, max: 0.7, r: 7 + Math.random() * 6 });
}

export function burstSparks(p, x, y, nx, ny) {
  for (let i = 0; i < 8; i++) {
    if (p.sparks.length > 120) p.sparks.shift();
    const a = Math.atan2(ny, nx) + (Math.random() - 0.5) * 1.8;
    const sp = 120 + Math.random() * 260;
    p.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35, max: 0.35 });
  }
}

export function laySkid(p, x1, y1, x2, y2) {
  if (p.skids.length > 420) p.skids.shift();
  p.skids.push({ x1, y1, x2, y2, life: 2.6, max: 2.6 });
}

export function stepParticles(p, dt) {
  for (const s of p.smoke) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    s.r += 26 * dt;
  }
  p.smoke = p.smoke.filter((s) => s.life > 0);
  for (const s of p.sparks) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vx *= 1 - 3 * dt;
    s.vy *= 1 - 3 * dt;
    s.life -= dt;
  }
  p.sparks = p.sparks.filter((s) => s.life > 0);
  for (const s of p.skids) s.life -= dt;
  p.skids = p.skids.filter((s) => s.life > 0);
}

export function drawParticles(ctx, p) {
  // Skid marks first: dark, fading tyre lines.
  ctx.lineCap = 'round';
  for (const s of p.skids) {
    ctx.strokeStyle = `rgba(15,15,20,${0.42 * (s.life / s.max)})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  // Smoke: soft grey puffs.
  for (const s of p.smoke) {
    const a = 0.28 * (s.life / s.max);
    ctx.fillStyle = `rgba(220,220,225,${a})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sparks: bright yellow dashes.
  for (const s of p.sparks) {
    ctx.strokeStyle = `rgba(255,214,64,${s.life / s.max})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03);
    ctx.stroke();
  }
}
