// arctic-world.js — the fjord, the ship in the ice, the lit ice strip
// and the aurora rings, projected from map metres to screen pixels.
// The painted backdrop carries the mountains and sky; everything the
// pilot must aim at is drawn here from the live world state.

import { headingDelta } from './flight-physics.js';
import { visibilityAlpha } from './weather.js';

export const PLACES = {
  strip:   { x: 0,    y: 0,     altFt: 0,    name: 'ICE STRIP 09',   headingDeg: 90, lengthM: 1500 },
  ship:    { x: 3100, y: -1750, altFt: 0,    name: 'MV KESTREL',     headingDeg: 35, lengthM: 210 },
  camp:    { x: -3400, y: 2600, altFt: 0,    name: 'TASIILAQ CAMP',  headingDeg: 0,  lengthM: 120 },
  village: { x: 1500, y: 2900,  altFt: 0,    name: 'QEQERTAQ',       headingDeg: 0,  lengthM: 160 },
};

export const RINGS = [
  { x: -900, y: 300,  altFt: 1300 },
  { x: 500,  y: 900,  altFt: 1650 },
  { x: 1900, y: 700,  altFt: 1200 },
  { x: 3000, y: -500, altFt: 1500 },
  { x: 2100, y: -1900, altFt: 1050 },
];

export function distanceTo(plane, place) {
  return Math.hypot(place.x - plane.x, place.y - plane.y);
}

export function bearingTo(plane, place) {
  const deg = (Math.atan2(place.x - plane.x, place.y - plane.y) * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

// Project a world point into the chase camera. Returns null behind us.
export function project(plane, point, view) {
  const dx = point.x - plane.x;
  const dy = point.y - plane.y;
  const dist = Math.hypot(dx, dy);
  const rel = (headingDelta(plane.headingDeg, bearingTo(plane, point)) * Math.PI) / 180;
  const forward = Math.cos(rel) * dist;
  if (forward < 30) return null;
  const right = Math.sin(rel) * dist;
  const focal = view.w * 0.92;
  const horizonY = view.h * 0.44 + plane.pitchDeg * 7;
  const altDiffM = ((point.altFt || 0) - plane.altFt) * 0.3048;
  return {
    x: view.w / 2 + (right / forward) * focal - plane.bankDeg * 2.2,
    y: horizonY - (altDiffM / forward) * focal,
    scale: focal / forward,
    dist, forward,
  };
}

let backdropCache = null;
export function drawBackdrop(ctx, view, plane, img, t, front) {
  const par = 1.16;
  const w = Math.round(view.w * par);
  const h = Math.round(w * (img.naturalHeight / img.naturalWidth));
  if (!backdropCache || backdropCache.w !== w) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d').drawImage(img, 0, 0, w, h);
    backdropCache = { canvas: c, w, h };
  }
  const ox = (view.w - w) / 2 - Math.sin((plane.headingDeg * Math.PI) / 180) * 46 - plane.bankDeg * 1.6;
  const oy = (view.h - h) / 2 + plane.pitchDeg * 6 + Math.min(60, plane.altFt / 90);
  ctx.drawImage(backdropCache.canvas, ox, oy);
  drawAuroraRibbons(ctx, view, t, front);
  if (front && front.id === 'whiteout') {
    ctx.fillStyle = 'rgba(226,238,248,0.34)';
    ctx.fillRect(0, 0, view.w, view.h);
  }
  if (front && front.id === 'polar-night') {
    const g = ctx.createLinearGradient(0, 0, 0, view.h);
    g.addColorStop(0, 'rgba(2,6,24,0.18)');
    g.addColorStop(1, 'rgba(2,6,24,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, view.w, view.h);
  }
}

// Living aurora over the painted sky: two translucent curtains that
// breathe, so the sky never sits still behind the plane.
export function drawAuroraRibbons(ctx, view, t, front) {
  // An aurora storm front makes the curtains dance twice as bright;
  // whiteout smothers them almost to nothing.
  const intensity = !front ? 1
    : front.id === 'aurora-storm' ? 1.9
    : front.id === 'whiteout' ? 0.35
    : front.id === 'polar-night' ? 1.25 : 0.9;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let band = 0; band < 2; band++) {
    const baseY = view.h * (0.1 + band * 0.13);
    const grad = ctx.createLinearGradient(0, baseY - 70, 0, baseY + 190);
    grad.addColorStop(0, band ? 'rgba(150,80,255,0)' : 'rgba(40,255,170,0)');
    grad.addColorStop(0.45, band
      ? `rgba(150,80,255,${0.2 * intensity})`
      : `rgba(40,255,170,${0.26 * intensity})`);
    grad.addColorStop(1, 'rgba(40,255,170,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-40, baseY + 150);
    for (let x = -40; x <= view.w + 40; x += 40) {
      const y = baseY + Math.sin(x / 260 + t * 0.35 + band * 2.1) * 42 +
        Math.sin(x / 97 - t * 0.6) * 13;
      ctx.lineTo(x, y);
    }
    for (let x = view.w + 40; x >= -40; x -= 40) {
      const y = baseY + 190 + Math.sin(x / 300 + t * 0.3 + band) * 30;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawSnow(ctx, view, plane, t, amount) {
  if (amount <= 0.02) return;
  ctx.save();
  ctx.fillStyle = 'rgba(240,248,255,0.85)';
  const n = Math.floor(150 * amount);
  for (let i = 0; i < n; i++) {
    const seed = i * 137.5;
    const speed = 60 + (i % 7) * 26 + plane.speedKt * 1.15;
    const x = ((seed * 7.3 - t * speed * 0.35) % (view.w + 40) + view.w + 40) % (view.w + 40) - 20;
    const y = ((seed * 3.1 + t * speed) % (view.h + 30) + view.h + 30) % (view.h + 30) - 15;
    const r = 0.8 + (i % 4) * 0.55;
    ctx.globalAlpha = 0.25 + (i % 5) * 0.13;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawRing(ctx, p, index, active, t, alpha) {
  if (!p || alpha <= 0.02) return;
  const r = Math.max(16, Math.min(190, 150 * p.scale * 0.55));
  ctx.save();
  ctx.globalAlpha = alpha;
  const pulse = active ? 1 + Math.sin(t * 4) * 0.045 : 1;
  ctx.lineWidth = Math.max(3, r * 0.09);
  ctx.strokeStyle = active ? '#5cffb1' : 'rgba(120,220,255,0.75)';
  ctx.shadowColor = active ? '#2bff9d' : '#59c8ff';
  ctx.shadowBlur = active ? 26 : 12;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r * pulse, r * 0.94 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = active ? '#d8ffe9' : 'rgba(200,235,255,0.9)';
  ctx.font = `700 ${Math.max(13, r * 0.3)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(String(index + 1), p.x, p.y + r * 0.11);
  ctx.restore();
}

// The ice strip as a lit trapezoid: two rows of amber edge lights, a
// green threshold bar and white centreline dashes on blue ice.
export function drawIceStrip(ctx, plane, view, t, front) {
  const s = PLACES.strip;
  const rad = (s.headingDeg * Math.PI) / 180;
  const along = { x: Math.sin(rad), y: Math.cos(rad) };
  const side = { x: Math.cos(rad), y: -Math.sin(rad) };
  const corner = (a, b) => project(plane, {
    x: s.x + along.x * a + side.x * b,
    y: s.y + along.y * a + side.y * b, altFt: 0,
  }, view);
  const near = -s.lengthM / 2;
  const far = s.lengthM / 2;
  const pts = [corner(near, -46), corner(near, 46), corner(far, 46), corner(far, -46)];
  if (pts.some((p) => !p)) return;
  const alpha = Math.max(0.35, visibilityAlpha(front, distanceTo(plane, s)));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, pts[0].y, 0, pts[2].y);
  g.addColorStop(0, 'rgba(168,216,240,0.92)');
  g.addColorStop(1, 'rgba(96,150,196,0.85)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,250,255,0.9)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Centreline dashes and edge lights, far to near so near ones overlap.
  for (let i = 12; i >= 0; i--) {
    const a = near + (i / 12) * s.lengthM;
    const c = corner(a, 0);
    if (c) {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      const dw = Math.max(1.5, 7 * c.scale);
      ctx.fillRect(c.x - dw / 2, c.y - dw * 0.16, dw, dw * 0.32);
    }
    for (const b of [-46, 46]) {
      const p = corner(a, b);
      if (!p) continue;
      const lr = Math.max(1.6, Math.min(5.5, 13 * p.scale));
      ctx.fillStyle = '#ffb347';
      ctx.shadowColor = '#ff9a1f';
      ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.arc(p.x, p.y, lr, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.shadowBlur = 0;
  const thr = corner(near, 0);
  if (thr) {
    ctx.fillStyle = '#37ff8b';
    ctx.shadowColor = '#37ff8b';
    ctx.shadowBlur = 16;
    ctx.fillRect(thr.x - 60 * thr.scale, thr.y - 3, 120 * thr.scale, 6);
    ctx.shadowBlur = 0;
    // PAPI glidepath lights beside the threshold: white above the
    // path, red below it, two-and-two when the approach is right.
    const distM = Math.max(1, distanceTo(plane, s));
    const glideFt = distM * 0.052; // roughly a 3 degree path
    const whites = plane.altFt > glideFt * 1.25 ? 4
      : plane.altFt > glideFt * 1.05 ? 3
      : plane.altFt > glideFt * 0.8 ? 2
      : plane.altFt > glideFt * 0.55 ? 1 : 0;
    for (let i = 0; i < 4; i++) {
      const p = corner(near + 30, -78 - i * 16);
      if (!p) continue;
      const r = Math.max(2, Math.min(7, 16 * p.scale));
      ctx.fillStyle = i < whites ? '#ffffff' : '#ff3b30';
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    // Windsock beside the threshold, streaming with the front's wind:
    // the crosswind made visible before the pilot commits to land.
    const sock = corner(near + 60, 86);
    if (sock) {
      const poleH = Math.max(8, 90 * sock.scale);
      ctx.strokeStyle = '#d9ecff';
      ctx.lineWidth = Math.max(1.5, 5 * sock.scale);
      ctx.beginPath();
      ctx.moveTo(sock.x, sock.y);
      ctx.lineTo(sock.x, sock.y - poleH);
      ctx.stroke();
      const windRad = ((front.windFromDeg + 180) * Math.PI) / 180;
      const sockLen = Math.max(10, 130 * sock.scale) * Math.min(1, front.windKt / 24);
      const flap = Math.sin(t * 6) * 4 * sock.scale;
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.moveTo(sock.x, sock.y - poleH);
      ctx.lineTo(sock.x + Math.sin(windRad) * sockLen,
        sock.y - poleH + Math.cos(windRad) * sockLen * 0.22 + flap);
      ctx.lineTo(sock.x, sock.y - poleH + Math.max(4, 22 * sock.scale));
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.max(10, 34 * sock.scale)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`${front.windKt} KT`, sock.x, sock.y + Math.max(12, 44 * sock.scale));
    }
  }
  ctx.restore();
}

// Ship / camp marker: a flare that pulses over the target plus a label
// with range, so the objective reads at a glance in any weather.
export function drawTargetMarker(ctx, plane, place, view, t, front, colour) {
  const p = project(plane, place, view);
  if (!p) return null;
  const alpha = Math.max(0.3, visibilityAlpha(front, p.dist));
  ctx.save();
  ctx.globalAlpha = alpha;
  const flareR = 7 + Math.sin(t * 5) * 2.4;
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 46);
  g.addColorStop(0, 'rgba(255,190,90,0.95)');
  g.addColorStop(0.35, 'rgba(255,110,40,0.55)');
  g.addColorStop(1, 'rgba(255,110,40,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.arc(p.x, p.y, flareR * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = colour || '#ffb347';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.arc(p.x, p.y, 34 + Math.sin(t * 3) * 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(3,16,32,0.72)';
  const label = `${place.name}  ${(p.dist / 1000).toFixed(1)} km`;
  const w = ctx.measureText(label).width + 18;
  ctx.fillRect(p.x - w / 2, p.y - 66, w, 26);
  ctx.fillStyle = '#ffe2b0';
  ctx.fillText(label, p.x, p.y - 47);
  ctx.restore();
  return p;
}

// Foreground ice surface under the plane at touchdown: the strip the
// floats are actually sliding on, edge lights converging ahead.
export function drawForegroundStrip(ctx, view, t) {
  ctx.save();
  const horizon = view.h * 0.52;
  const g = ctx.createLinearGradient(0, horizon, 0, view.h);
  g.addColorStop(0, 'rgba(140,196,232,0.55)');
  g.addColorStop(1, 'rgba(196,232,250,0.92)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(view.w * 0.34, horizon);
  ctx.lineTo(view.w * 0.66, horizon);
  ctx.lineTo(view.w * 1.02, view.h);
  ctx.lineTo(-view.w * 0.02, view.h);
  ctx.closePath();
  ctx.fill();
  // Centreline dashes rushing toward the camera.
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  for (let i = 0; i < 7; i++) {
    const k = i / 7;
    const y = horizon + Math.pow(k, 1.7) * (view.h - horizon);
    const w = 4 + k * 46;
    const h = 3 + k * 20;
    ctx.fillRect(view.w / 2 - w / 2, y, w, h);
  }
  // Amber edge lights, both rows.
  for (let i = 0; i < 8; i++) {
    const k = i / 8;
    const y = horizon + Math.pow(k, 1.7) * (view.h - horizon);
    const spread = view.w * (0.16 + k * 0.36);
    for (const sx of [-1, 1]) {
      const x = view.w / 2 + sx * spread;
      ctx.fillStyle = '#ffb347';
      ctx.shadowColor = '#ff9a1f';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(x, y, 2.5 + k * 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawFallingPod(ctx, plane, pod, view) {
  if (!pod) return;
  const p = project(plane, pod, view);
  if (!p) return;
  ctx.save();
  const s = Math.max(5, Math.min(34, 60 * p.scale));
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.beginPath(); // parachute canopy
  ctx.arc(p.x, p.y - s, s, Math.PI, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(p.x - s, p.y - s);
  ctx.lineTo(p.x, p.y);
  ctx.moveTo(p.x + s, p.y - s);
  ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.fillStyle = '#ff7a1a';
  ctx.fillRect(p.x - s * 0.34, p.y, s * 0.68, s * 0.55);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(p.x - s * 0.08, p.y + s * 0.08, s * 0.16, s * 0.4);
  ctx.fillRect(p.x - s * 0.24, p.y + s * 0.2, s * 0.48, s * 0.15);
  ctx.restore();
}
