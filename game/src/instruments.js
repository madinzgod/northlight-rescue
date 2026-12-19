// instruments.js — round lit gauges that look flown, not drawn:
// airspeed, altimeter, heading, vertical speed, fuel and icing,
// each with ticks, a needle at a believable value and a warning arc.

export function drawGauge(ctx, x, y, r, spec) {
  ctx.save();
  // Bezel and glass.
  const bezel = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r);
  bezel.addColorStop(0, '#3d4b63');
  bezel.addColorStop(0.85, '#141d2e');
  bezel.addColorStop(1, '#050a14');
  ctx.fillStyle = bezel;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,200,240,0.5)';
  ctx.lineWidth = Math.max(1.5, r * 0.045);
  ctx.stroke();
  const face = ctx.createRadialGradient(x, y, r * 0.1, x, y, r * 0.88);
  face.addColorStop(0, '#101c30');
  face.addColorStop(1, '#060d1a');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.88, 0, Math.PI * 2);
  ctx.fill();

  const a0 = Math.PI * 0.75;
  const a1 = Math.PI * 2.25;
  const frac = Math.min(1, Math.max(0, (spec.value - spec.min) / (spec.max - spec.min)));

  if (spec.warnFrom !== undefined) {
    const wf = (spec.warnFrom - spec.min) / (spec.max - spec.min);
    ctx.strokeStyle = spec.warnColour || '#ff4545';
    ctx.lineWidth = r * 0.09;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.76, a0 + (a1 - a0) * wf, a1);
    ctx.stroke();
  }
  if (spec.goodFrom !== undefined && spec.goodTo !== undefined) {
    const gf = (spec.goodFrom - spec.min) / (spec.max - spec.min);
    const gt = (spec.goodTo - spec.min) / (spec.max - spec.min);
    ctx.strokeStyle = '#2bff7a';
    ctx.lineWidth = r * 0.07;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.76, a0 + (a1 - a0) * gf, a0 + (a1 - a0) * gt);
    ctx.stroke();
  }

  // Ticks and numerals.
  ctx.fillStyle = '#d9ecff';
  ctx.strokeStyle = '#d9ecff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const ticks = spec.ticks || 10;
  for (let i = 0; i <= ticks; i++) {
    const a = a0 + (a1 - a0) * (i / ticks);
    const inner = i % 2 === 0 ? r * 0.66 : r * 0.72;
    ctx.lineWidth = i % 2 === 0 ? 2.4 : 1.3;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
    ctx.lineTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82);
    ctx.stroke();
    if (spec.labels && i % 2 === 0) {
      const v = spec.min + (spec.max - spec.min) * (i / ticks);
      ctx.font = `700 ${Math.max(10, r * 0.24)}px system-ui, sans-serif`;
      ctx.fillText(spec.format ? spec.format(v) : String(Math.round(v)),
        x + Math.cos(a) * r * 0.52, y + Math.sin(a) * r * 0.52);
    }
  }

  // Needle with a counterweight tail.
  const na = a0 + (a1 - a0) * frac;
  ctx.strokeStyle = spec.needle || '#ffd166';
  ctx.fillStyle = spec.needle || '#ffd166';
  ctx.lineWidth = Math.max(2.5, r * 0.07);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(na) * r * 0.2, y - Math.sin(na) * r * 0.2);
  ctx.lineTo(x + Math.cos(na) * r * 0.74, y + Math.sin(na) * r * 0.74);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.11, 0, Math.PI * 2);
  ctx.fill();

  // Label on a dark pill so it stays readable over the numerals.
  ctx.font = `700 ${Math.max(9, r * 0.19)}px system-ui, sans-serif`;
  const labelW = ctx.measureText(spec.label).width + 12;
  ctx.fillStyle = 'rgba(4,12,24,0.82)';
  roundRect(ctx, x - labelW / 2, y - r * 0.27 - r * 0.13, labelW, r * 0.26, r * 0.13);
  ctx.fill();
  ctx.fillStyle = '#bfe9ff';
  ctx.fillText(spec.label, x, y - r * 0.27);
  if (spec.unit) {
    ctx.fillStyle = '#6f93b8';
    ctx.font = `600 ${Math.max(8, r * 0.15)}px system-ui, sans-serif`;
    ctx.fillText(spec.unit, x, y + r * 0.4);
  }
  // Glass glint.
  ctx.fillStyle = 'rgba(190,225,255,0.10)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.34, y - r * 0.42, r * 0.42, r * 0.2, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function gaugeSpecs(plane) {
  return [
    { label: 'AIRSPEED', unit: 'KT', value: plane.speedKt, min: 0, max: 200, ticks: 10, labels: true, format: (v) => String(v / 10), goodFrom: 70, goodTo: 150, warnFrom: 172 },
    { label: 'ALTITUDE', unit: 'FT x100', value: plane.altFt, min: 0, max: 6500, ticks: 13, labels: true, format: (v) => String(Math.round(v / 1000)), needle: '#7ce7ff' },
    { label: 'HEADING', unit: 'DEG', value: plane.headingDeg, min: 0, max: 360, ticks: 12, labels: true, format: (v) => String(Math.round(v / 30) % 12 || 12), needle: '#5cffb1' },
    { label: 'VERT SPEED', unit: 'FPM', value: plane.vsFpm, min: -2000, max: 2000, ticks: 8, labels: true, format: (v) => String(v / 1000), warnFrom: -2000, warnColour: 'rgba(0,0,0,0)' },
    { label: 'FUEL', unit: '%', value: plane.fuelPct, min: 0, max: 100, ticks: 10, labels: true, format: (v) => String(v / 10), warnFrom: 0, warnColour: 'rgba(0,0,0,0)', needle: plane.fuelPct < 22 ? '#ff4545' : '#ffd166' },
    { label: 'ICING', unit: '%', value: plane.icingPct, min: 0, max: 100, ticks: 10, labels: true, format: (v) => String(v / 10), warnFrom: 55, needle: plane.icingPct > 55 ? '#ff4545' : '#bfe9ff' },
  ];
}

// Compact six-gauge strip along the bottom of the chase view.
export function drawGaugeStrip(ctx, view, plane) {
  const specs = gaugeSpecs(plane);
  const r = 52;
  const totalW = specs.length * (r * 2 + 14);
  const x0 = view.w / 2 - totalW / 2 + r;
  const y = view.h - r - 14;
  ctx.save();
  ctx.fillStyle = 'rgba(4,14,28,0.66)';
  roundRect(ctx, view.w / 2 - totalW / 2 - 12, y - r - 10, totalW + 24, r * 2 + 20, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,190,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
  specs.forEach((spec, i) => drawGauge(ctx, x0 + i * (r * 2 + 14), y, r, spec));
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
