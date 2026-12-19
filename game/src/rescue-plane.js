// rescue-plane.js — drawing the orange twin itself in chase view:
// banked with the turn, prop discs blurred, nav lights blinking,
// a soft shadow on the ice and snow spray at touchdown.

export function drawRescuePlane(ctx, view, plane, img, t, opts = {}) {
  const w = opts.width || 740;
  const h = w * (img.naturalHeight / img.naturalWidth);
  const cx = opts.x !== undefined ? opts.x : view.w / 2 - 90;
  const cy = opts.y !== undefined ? opts.y : view.h * 0.6;
  const bob = Math.sin(t * 2.1) * 3 + Math.sin(t * 5.7) * 1.2;

  // Shadow on the ice below, shrinking as altitude grows.
  if (plane.altFt < 1600) {
    const k = 1 - plane.altFt / 1800;
    ctx.save();
    ctx.globalAlpha = 0.34 * k;
    ctx.fillStyle = '#02101f';
    ctx.beginPath();
    ctx.ellipse(cx + 26, cy + h * 0.72 + plane.altFt * 0.05,
      w * 0.42 * (0.55 + k * 0.45), h * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (Math.abs(plane.bankDeg) > 7) drawWingtipVortices(ctx, cx, cy + bob, w, h, plane, t);

  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.rotate((plane.bankDeg * Math.PI) / 180 * 0.82);
  ctx.rotate((-plane.pitchDeg * Math.PI) / 180 * 0.35);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  drawExhaustFlames(ctx, w, h, plane, t);
  drawPropDiscs(ctx, w, h, plane, t);
  drawNavLights(ctx, w, h, t);
  if (plane.icingPct > 25) drawWingIce(ctx, w, h, plane.icingPct);
  ctx.restore();

  if (opts.spray) drawSnowSpray(ctx, cx, cy + h * 0.52, w, t);
  return { x: cx, y: cy + bob, w, h };
}

// Searchlight cone from the belly toward the ice ahead: the rescue
// plane hunting for survivors in the polar night.
export function drawSearchlight(ctx, view, plane, t) {
  if (plane.altFt < 120 || plane.onGround) return;
  const sx = view.w / 2 - 90;
  const sy = view.h * 0.62;
  const tx = view.w / 2 + 190 + Math.sin(t * 0.7) * 60;
  const ty = view.h * 0.86;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const g = ctx.createLinearGradient(sx, sy, tx, ty);
  g.addColorStop(0, 'rgba(255,240,200,0.34)');
  g.addColorStop(1, 'rgba(255,240,200,0.02)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(tx - 130, ty);
  ctx.lineTo(tx + 130, ty);
  ctx.closePath();
  ctx.fill();
  const pool = ctx.createRadialGradient(tx, ty, 4, tx, ty, 140);
  pool.addColorStop(0, 'rgba(255,244,214,0.5)');
  pool.addColorStop(1, 'rgba(255,244,214,0)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.ellipse(tx, ty, 140, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Condensation vortices streaming off both wingtips in a banked turn.
function drawWingtipVortices(ctx, cx, cy, w, h, plane, t) {
  ctx.save();
  const strength = Math.min(1, Math.abs(plane.bankDeg) / 34);
  for (const sx of [-1, 1]) {
    const tipX = cx + sx * w * 0.49;
    const tipY = cy - h * 0.16 - sx * plane.bankDeg * 2.4;
    for (let i = 0; i < 26; i++) {
      const k = i / 26;
      const x = tipX - sx * k * 46 + Math.sin(t * 6 + i * 1.7) * 5 * k;
      const y = tipY + k * 74 + Math.cos(t * 5 + i) * 4 * k;
      ctx.globalAlpha = (1 - k) * 0.4 * strength;
      ctx.fillStyle = '#eaf6ff';
      ctx.beginPath();
      ctx.arc(x, y, 2 + k * 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// Blue-orange exhaust flames licking from both nacelles at high power.
function drawExhaustFlames(ctx, w, h, plane, t) {
  if (plane.throttle < 0.45) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const power = (plane.throttle - 0.45) / 0.55;
  for (const ex of [-w * 0.155, w * 0.185]) {
    const flicker = 0.75 + Math.sin(t * 37 + ex) * 0.25;
    const len = h * (0.22 + power * 0.4) * flicker;
    const g = ctx.createLinearGradient(ex, -h * 0.2, ex - len * 0.4, -h * 0.2 + len);
    g.addColorStop(0, `rgba(140,200,255,${0.55 * power})`);
    g.addColorStop(0.5, `rgba(255,150,60,${0.4 * power})`);
    g.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(ex - h * 0.045, -h * 0.2);
    ctx.lineTo(ex + h * 0.045, -h * 0.2);
    ctx.lineTo(ex - len * 0.4, -h * 0.2 + len);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// Translucent prop discs over both engines; faster throttle, fainter disc.
function drawPropDiscs(ctx, w, h, plane, t) {
  const engines = [{ x: -w * 0.155, y: -h * 0.3 }, { x: w * 0.185, y: -h * 0.3 }];
  ctx.save();
  for (const e of engines) {
    const r = h * 0.46;
    const g = ctx.createRadialGradient(e.x, e.y, r * 0.12, e.x, e.y, r);
    g.addColorStop(0, 'rgba(20,24,34,0.05)');
    g.addColorStop(0.8, `rgba(20,24,34,${0.1 + plane.throttle * 0.13})`);
    g.addColorStop(1, 'rgba(20,24,34,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(e.x, e.y, r * 0.62, r, 0, 0, Math.PI * 2);
    ctx.fill();
    // Two blade ghosts sweeping the disc.
    ctx.strokeStyle = `rgba(15,18,28,${0.07 + plane.throttle * 0.1})`;
    ctx.lineWidth = Math.max(1.5, h * 0.022);
    for (let i = 0; i < 2; i++) {
      const a = t * (14 + plane.throttle * 30) + i * Math.PI;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x + Math.cos(a) * r * 0.6, e.y + Math.sin(a) * r * 0.96);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawNavLights(ctx, w, h, t) {
  const blink = Math.sin(t * 4.4) > 0.55;
  ctx.save();
  const light = (x, y, colour, r) => {
    ctx.fillStyle = colour;
    ctx.shadowColor = colour;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  light(-w * 0.495, -h * 0.18, '#ff3b30', 4.5); // port red
  light(w * 0.495, -h * 0.18, '#2bff7a', 4.5); // starboard green
  if (blink) light(-w * 0.185, -h * 0.52, '#ffffff', 5.5); // tail strobe
  ctx.restore();
}

// Rime ice creeping over the wing roots: the icing gauge made visible.
function drawWingIce(ctx, w, h, icingPct) {
  ctx.save();
  ctx.globalAlpha = Math.min(0.75, icingPct / 120);
  ctx.fillStyle = '#eaf6ff';
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(sx * w * 0.24, -h * 0.24, w * 0.17, h * 0.13, sx * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawSnowSpray(ctx, cx, cy, w, t) {
  ctx.save();
  for (let i = 0; i < 90; i++) {
    const seed = i * 61.7;
    const life = (t * 1.6 + (i % 13) / 13) % 1;
    const side = i % 2 ? 1 : -1;
    const x = cx + side * (w * 0.08 + life * w * 0.34) + Math.sin(seed) * 22;
    const y = cy - Math.sin(life * Math.PI) * (34 + (i % 5) * 13) + life * 26;
    ctx.globalAlpha = (1 - life) * 0.85;
    ctx.fillStyle = '#f4faff';
    ctx.beginPath();
    ctx.arc(x, y, 2 + life * 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
