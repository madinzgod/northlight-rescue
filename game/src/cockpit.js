// cockpit.js — the pilot's seat: windshield pillars, a glareshield,
// six big lit gauges, warning lamps and a yoke that moves with the
// stick. The ice strip grows in the glass on final approach.

import { drawBackdrop, drawIceStrip, drawTargetMarker, PLACES } from './arctic-world.js';
import { drawGauge, gaugeSpecs, roundRect } from './instruments.js';

export function drawCockpit(ctx, view, state, assets, t) {
  const { plane, front } = state;
  drawBackdrop(ctx, view, plane, assets.backdrop, t, front);
  drawIceStrip(ctx, plane, view, t, front);
  if (state.targetPlace) {
    drawTargetMarker(ctx, plane, state.targetPlace, view, t, front, '#5cffb1');
  }
  drawWindshieldFrame(ctx, view, plane);
  drawPanel(ctx, view, state, t);
}

function drawWindshieldFrame(ctx, view, plane) {
  ctx.save();
  // Frost creeping in from the glass edges, worse as icing builds.
  const frost = 0.12 + plane.icingPct / 220;
  const g = ctx.createRadialGradient(view.w / 2, view.h * 0.34, view.w * 0.26,
    view.w / 2, view.h * 0.34, view.w * 0.72);
  g.addColorStop(0, 'rgba(220,240,255,0)');
  g.addColorStop(1, `rgba(220,240,255,${frost})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.h * 0.66);

  // Pillars and roof.
  ctx.fillStyle = '#0a1424';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(view.w * 0.16, 0); ctx.lineTo(view.w * 0.055, view.h * 0.62);
  ctx.lineTo(0, view.h * 0.66); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(view.w, 0); ctx.lineTo(view.w * 0.84, 0); ctx.lineTo(view.w * 0.945, view.h * 0.62);
  ctx.lineTo(view.w, view.h * 0.66); ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, view.w, 34);
  ctx.fillRect(view.w / 2 - 13, 0, 26, view.h * 0.2); // centre post
  ctx.strokeStyle = 'rgba(140,200,255,0.4)';
  ctx.lineWidth = 2;
  ctx.strokeRect(view.w / 2 - 13, 0, 26, view.h * 0.2);

  // Artificial horizon ball reflection in the glass centre.
  ctx.translate(view.w / 2, view.h * 0.3);
  ctx.rotate((-plane.bankDeg * Math.PI) / 180);
  ctx.strokeStyle = 'rgba(92,255,177,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-150, 0); ctx.lineTo(-46, 0); ctx.moveTo(46, 0); ctx.lineTo(150, 0);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPanel(ctx, view, state, t) {
  const { plane } = state;
  const top = view.h * 0.585;
  ctx.save();
  // Glareshield and panel body.
  const body = ctx.createLinearGradient(0, top, 0, view.h);
  body.addColorStop(0, '#1a2942');
  body.addColorStop(0.12, '#0d1830');
  body.addColorStop(1, '#050b18');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, view.h);
  ctx.lineTo(0, top + 46);
  ctx.quadraticCurveTo(view.w / 2, top - 34, view.w, top + 46);
  ctx.lineTo(view.w, view.h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,190,255,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Panel backlight wash.
  ctx.fillStyle = 'rgba(255,170,80,0.07)';
  ctx.fillRect(0, top + 30, view.w, view.h - top - 30);

  // Six big gauges.
  const specs = gaugeSpecs(plane);
  const r = 64;
  const gap = 18;
  const totalW = specs.length * r * 2 + (specs.length - 1) * gap;
  const x0 = view.w / 2 - totalW / 2 + r;
  const y = top + 128;
  specs.forEach((spec, i) => drawGauge(ctx, x0 + i * (r * 2 + gap), y, r, spec));

  drawWarningLamps(ctx, view, state, top, t);
  drawThrottleQuadrant(ctx, view, plane, top);
  drawYoke(ctx, view, plane, top);
  ctx.restore();
}

function drawWarningLamps(ctx, view, state, top, t) {
  const { plane } = state;
  const lamps = [
    { label: 'STALL', on: plane.stalled, colour: '#ff4545' },
    { label: 'ICE', on: plane.icingPct > 45, colour: '#7ce7ff' },
    { label: 'FUEL', on: plane.fuelPct < 22, colour: '#ffb347' },
    { label: 'GEAR', on: plane.gearDown, colour: '#2bff7a' },
    { label: 'DE-ICE', on: plane.deiceOn, colour: '#5cffb1' },
  ];
  ctx.save();
  ctx.textAlign = 'center';
  lamps.forEach((lamp, i) => {
    const x = view.w / 2 - 260 + i * 130;
    const y = top + 44;
    const lit = lamp.on && (lamp.label !== 'STALL' || Math.sin(t * 9) > -0.2);
    ctx.fillStyle = lit ? lamp.colour : 'rgba(30,44,66,0.9)';
    if (lit) { ctx.shadowColor = lamp.colour; ctx.shadowBlur = 18; }
    roundRect(ctx, x - 52, y - 17, 104, 34, 8);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = lit ? '#08131f' : '#5f7d9e';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(lamp.label, x, y + 6);
  });
  ctx.restore();
}

function drawThrottleQuadrant(ctx, view, plane, top) {
  const x = view.w - 150;
  const y = top + 66;
  ctx.save();
  ctx.fillStyle = 'rgba(8,18,34,0.9)';
  roundRect(ctx, x - 44, y - 8, 88, 196, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,190,255,0.4)';
  ctx.stroke();
  ctx.fillStyle = '#9fd0ff';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THR', x, y + 16);
  ctx.fillStyle = '#13233c';
  ctx.fillRect(x - 7, y + 30, 14, 128);
  const leverY = y + 158 - plane.throttle * 128;
  ctx.fillStyle = '#ff7a1a';
  ctx.shadowColor = '#ff7a1a';
  ctx.shadowBlur = 12;
  roundRect(ctx, x - 26, leverY - 11, 52, 22, 9);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe2b0';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText(`${Math.round(plane.throttle * 100)}%`, x, y + 186);
  ctx.restore();
}

function drawYoke(ctx, view, plane, top) {
  const x = 118;
  const y = top + 150;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((plane.bankDeg * Math.PI) / 180 * 0.8);
  ctx.strokeStyle = '#2a3c5c';
  ctx.lineWidth = 17;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-86, -26);
  ctx.quadraticCurveTo(-70, 30, 0, 34);
  ctx.quadraticCurveTo(70, 30, 86, -26);
  ctx.stroke();
  ctx.strokeStyle = '#3d587f';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-86, -26);
  ctx.quadraticCurveTo(-70, 30, 0, 34);
  ctx.quadraticCurveTo(70, 30, 86, -26);
  ctx.stroke();
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath();
  ctx.arc(0, 30, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-3, 20, 6, 20);
  ctx.fillRect(-10, 27, 20, 6);
  ctx.restore();
  ctx.save();
  ctx.fillStyle = '#9fd0ff';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RESCUE 1', x, y + 86);
  ctx.restore();
}

export { PLACES };
