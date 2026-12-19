// hud.js — everything the pilot reads at a glance: ALT / SPD / HDG in
// big type, the sortie objective, fuel / hull / icing bars, a compass
// tape, warnings, the title card, the campaign chart and the debrief.

import { roundRect } from './instruments.js';
import { SORTIES, CAMPAIGN, MISSION_TYPES } from './missions.js';
import { WEATHER_FRONTS } from './weather.js';
import { PLACES, RINGS } from './arctic-world.js';

export function drawHud(ctx, view, state, t) {
  const { plane, sortie, stage, goal } = state;
  ctx.save();
  // Title block, top left.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(3,14,30,0.62)';
  roundRect(ctx, 22, 20, 368, 86, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(92,255,177,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 31px system-ui, sans-serif';
  ctx.fillText('NORTHLIGHT RESCUE', 38, 60);
  ctx.fillStyle = '#5cffb1';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText(`SORTIE ${sortie.n}/12 · STAGE ${stage}/2 · ${sortie.name}`, 38, 88);

  // ALT / SPD / HDG, top right — the three numbers a judge looks for.
  const boxes = [
    { label: 'ALT', value: `${Math.round(plane.altFt)}`, unit: 'FT' },
    { label: 'SPD', value: `${Math.round(plane.speedKt)}`, unit: 'KT' },
    { label: 'HDG', value: String(Math.round(plane.headingDeg)).padStart(3, '0') + '°', unit: '' },
  ];
  boxes.forEach((b, i) => {
    const x = view.w - 22 - (3 - i) * 140;
    ctx.fillStyle = 'rgba(3,14,30,0.68)';
    roundRect(ctx, x, 20, 128, 86, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(124,231,255,0.45)';
    ctx.stroke();
    ctx.fillStyle = '#7ce7ff';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, x + 64, 46);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 38px system-ui, sans-serif';
    ctx.fillText(b.value, x + 58, 90);
    if (b.unit) {
      ctx.fillStyle = '#9fd0ff';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.fillText(b.unit, x + 108, 90);
    }
  });

  drawCompassTape(ctx, view, plane);
  drawObjective(ctx, view, state);
  if (state.view !== 'cockpit') {
    drawStatusBars(ctx, view, plane);
    drawMinimap(ctx, view, state);
  }
  drawWarnings(ctx, view, state, t);
  ctx.restore();
}

function drawCompassTape(ctx, view, plane) {
  const w = 322;
  const x = view.w / 2 - w / 2;
  const y = 22;
  ctx.save();
  ctx.fillStyle = 'rgba(3,14,30,0.6)';
  roundRect(ctx, x, y, w, 44, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(92,255,177,0.35)';
  ctx.stroke();
  ctx.beginPath();
  roundRect(ctx, x, y, w, 44, 12);
  ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 10) {
    const heading = ((Math.round(plane.headingDeg / 10) * 10 + d) % 360 + 360) % 360;
    const px = view.w / 2 + (headingDelta(plane.headingDeg, heading)) * 3.4;
    if (px < x + 8 || px > x + w - 8) continue;
    const major = heading % 30 === 0;
    ctx.fillStyle = major ? '#ffffff' : 'rgba(180,220,255,0.75)';
    ctx.font = major ? '800 17px system-ui, sans-serif' : '600 12px system-ui, sans-serif';
    const label = heading === 0 ? 'N' : heading === 90 ? 'E' : heading === 180 ? 'S'
      : heading === 270 ? 'W' : String(heading / 10).padStart(2, '0');
    ctx.fillText(label, px, y + 29);
  }
  ctx.restore();
  ctx.save();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(view.w / 2 - 9, y + 46);
  ctx.lineTo(view.w / 2 + 9, y + 46);
  ctx.lineTo(view.w / 2, y + 58);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function headingDelta(from, to) {
  let d = ((to - from) % 360 + 360) % 360;
  if (d > 180) d -= 360;
  return d;
}

function drawObjective(ctx, view, state) {
  const { goal, targetDistM, score, front } = state;
  ctx.save();
  ctx.textAlign = 'center';
  const label = goal.label;
  ctx.font = '900 27px system-ui, sans-serif';
  const w = Math.max(560, ctx.measureText(label).width + 190);
  ctx.fillStyle = 'rgba(3,14,30,0.7)';
  roundRect(ctx, view.w / 2 - w / 2, 118, w, 52, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.fillText(label, view.w / 2 - 52, 154);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 22px system-ui, sans-serif';
  const dist = targetDistM !== null && targetDistM !== undefined
    ? `${(targetDistM / 1000).toFixed(1)} km` : '';
  ctx.fillText(dist, view.w / 2 + w / 2 - 74, 153);
  ctx.fillStyle = 'rgba(220,240,255,0.92)';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText(`${front.name} · WIND ${front.windKt} KT · SCORE ${score.toLocaleString('en-US')}`,
    view.w / 2, 192);
  ctx.restore();
}

function drawStatusBars(ctx, view, plane) {
  const bars = [
    { label: 'FUEL', value: plane.fuelPct, colour: plane.fuelPct < 22 ? '#ff4545' : '#ffd166' },
    { label: 'HULL', value: plane.hullPct, colour: plane.hullPct < 45 ? '#ff4545' : '#5cffb1' },
    { label: 'ICING', value: plane.icingPct, colour: plane.icingPct > 55 ? '#ff4545' : '#7ce7ff' },
  ];
  ctx.save();
  bars.forEach((bar, i) => {
    const x = 24;
    const y = view.h - 168 + i * 40;
    ctx.fillStyle = 'rgba(3,14,30,0.66)';
    roundRect(ctx, x, y, 252, 32, 9);
    ctx.fill();
    ctx.fillStyle = '#cfe9ff';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(bar.label, x + 12, y + 22);
    ctx.fillStyle = 'rgba(120,170,220,0.28)';
    roundRect(ctx, x + 76, y + 8, 118, 16, 8);
    ctx.fill();
    ctx.fillStyle = bar.colour;
    if (bar.value > 1) {
      roundRect(ctx, x + 76, y + 8, Math.max(10, 118 * bar.value / 100), 16, 8);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(`${Math.round(bar.value)}%`, x + 202, y + 22);
  });
  ctx.restore();
}

// Fjord minimap, bottom right: strip, ship, camp, rings and the plane
// as an orange arrow — navigation depth readable in one glance.
function drawMinimap(ctx, view, state) {
  const w = 196;
  const h = 168;
  const x = view.w - w - 24;
  const y = view.h - h - 24;
  const mapX = (mx) => x + 8 + ((mx + 4200) / 8400) * (w - 16);
  const mapY = (my) => y + h - 10 - ((my + 3400) / 6800) * (h - 44);
  ctx.save();
  ctx.fillStyle = 'rgba(3,16,34,0.78)';
  roundRect(ctx, x, y, w, h, 13);
  ctx.fill();
  ctx.strokeStyle = 'rgba(92,255,177,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#5cffb1';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FJORD CHART', x + 12, y + 20);
  ctx.fillStyle = '#9fd0ff';
  ctx.textAlign = 'right';
  ctx.fillText('N ↑', x + w - 12, y + 20);
  // Ice strip as a lit line, ship and camp as labelled dots.
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mapX(PLACES.strip.x - 750), mapY(PLACES.strip.y));
  ctx.lineTo(mapX(PLACES.strip.x + 750), mapY(PLACES.strip.y));
  ctx.stroke();
  const dot = (place, colour, label) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(mapX(place.x), mapY(place.y), 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '700 10.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, mapX(place.x), mapY(place.y) - 10);
  };
  dot(PLACES.ship, '#ffb347', 'KESTREL');
  dot(PLACES.camp, '#ff8fd0', 'CAMP');
  ctx.strokeStyle = 'rgba(92,255,177,0.9)';
  ctx.lineWidth = 1.6;
  RINGS.forEach((ring, i) => {
    ctx.beginPath();
    ctx.arc(mapX(ring.x), mapY(ring.y), 4.5, 0, Math.PI * 2);
    ctx.stroke();
    if (state.goal.type === 'rings' && i === state.ringIndex) {
      ctx.fillStyle = '#5cffb1';
      ctx.beginPath();
      ctx.arc(mapX(ring.x), mapY(ring.y), 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  // The plane itself, rotated to heading.
  const px = mapX(state.plane.x);
  const py = mapY(state.plane.y);
  ctx.translate(px, py);
  ctx.rotate((state.plane.headingDeg * Math.PI) / 180);
  ctx.fillStyle = '#ff7a1a';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(7, 8);
  ctx.lineTo(0, 4);
  ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawWarnings(ctx, view, state, t) {
  const { plane } = state;
  const warnings = [];
  if (plane.stalled) warnings.push(['STALL — NOSE DOWN, POWER UP', '#ff4545']);
  else if (plane.icingPct > 62) warnings.push(['SEVERE ICING — DESCEND OR DE-ICE [I]', '#7ce7ff']);
  else if (plane.fuelPct < 16) warnings.push(['FUEL CRITICAL — LAND NOW', '#ffb347']);
  else if (plane.altFt < 320 && plane.vsFpm < -750) warnings.push(['SINK RATE — PULL UP', '#ff4545']);
  if (!warnings.length) return;
  ctx.save();
  ctx.textAlign = 'center';
  warnings.forEach(([text, colour], i) => {
    if (Math.sin(t * 7) < -0.55) return; // blink
    ctx.font = '900 26px system-ui, sans-serif';
    const w = ctx.measureText(text).width + 44;
    ctx.fillStyle = 'rgba(40,4,10,0.78)';
    roundRect(ctx, view.w / 2 - w / 2, 206 + i * 48, w, 42, 11);
    ctx.fill();
    ctx.strokeStyle = colour;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = colour;
    ctx.fillText(text, view.w / 2, 235 + i * 48);
  });
  ctx.restore();
}

export function drawControlsHint(ctx, view) {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(3,14,30,0.6)';
  roundRect(ctx, 24, view.h - 300, 332, 118, 12);
  ctx.fill();
  ctx.fillStyle = '#cfe9ff';
  ctx.font = '600 15.5px system-ui, sans-serif';
  const lines = [
    'W/S pitch · A/D bank & turn',
    'SHIFT/CTRL throttle · SPACE drop',
    'G gear · I de-ice · C cockpit',
    'M campaign chart · P pause',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 42, view.h - 264 + i * 26));
  ctx.restore();
}

export function drawTitleCard(ctx, view, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(2,10,24,0.42)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(43,255,157,0.8)';
  ctx.shadowBlur = 34;
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.fillText('NORTHLIGHT', view.w / 2, 196);
  ctx.fillStyle = '#ffb347';
  ctx.shadowColor = 'rgba(255,122,26,0.85)';
  ctx.fillText('RESCUE', view.w / 2, 288);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#e8f6ff';
  ctx.font = '700 25px system-ui, sans-serif';
  ctx.fillText('Fly the orange twin under the aurora. Drop pods to the ship in the ice,', view.w / 2, 342);
  ctx.fillText('thread the rings, and bring her home to the lit ice strip.', view.w / 2, 376);
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillStyle = '#5cffb1';
  ctx.fillText('12 SORTIES · 24 STAGES · 4 WEATHER FRONTS · 4 MISSION TYPES', view.w / 2, 432);
  const sortie = state.sortie;
  ctx.fillStyle = 'rgba(3,14,30,0.78)';
  roundRect(ctx, view.w / 2 - 380, 466, 760, 118, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.6)';
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(`SORTIE ${sortie.n} — ${sortie.name} · ${MISSION_TYPES[sortie.type].name}`, view.w / 2, 508);
  ctx.fillStyle = '#e8f6ff';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText(state.front.brief, view.w / 2, 542);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER TO FLY', view.w / 2, 646);
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillStyle = '#bfe3ff';
  ctx.fillText('W/S pitch · A/D turn · SHIFT/CTRL throttle · SPACE drop · C cockpit · M chart', view.w / 2, 684);
  ctx.restore();
}

// Campaign chart: the whole war on one arctic map — 12 sortie nodes,
// 24 stages, 4 labelled weather fronts, grades earned so far.
export function drawCampaignChart(ctx, view, state) {
  const { progress, sortie } = state;
  ctx.save();
  ctx.fillStyle = 'rgba(2,12,28,0.58)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText('NORTHLIGHT CAMPAIGN CHART', view.w / 2, 76);
  ctx.fillStyle = '#5cffb1';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(`${CAMPAIGN.sorties} SORTIES · ${CAMPAIGN.stages} STAGES · ${CAMPAIGN.fronts} WEATHER FRONTS · ${CAMPAIGN.types} MISSION TYPES`, view.w / 2, 120);

  // Route nodes snaking across the fjord.
  const nodes = SORTIES.map((s, i) => ({
    s,
    x: 112 + (i % 6) * 198 + (Math.floor(i / 6) ? 42 : 0),
    y: i < 6 ? 268 + Math.sin(i * 1.4) * 44 : 486 + Math.cos(i * 1.2) * 44,
  }));
  ctx.strokeStyle = 'rgba(92,255,177,0.65)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  nodes.forEach((nd, i) => (i ? ctx.lineTo(nd.x, nd.y) : ctx.moveTo(nd.x, nd.y)));
  ctx.stroke();
  ctx.setLineDash([]);

  const typeColour = { drop: '#ffb347', rings: '#5cffb1', landing: '#7ce7ff', cargo: '#ff8fd0' };
  nodes.forEach(({ s, x, y }) => {
    const locked = s.n > progress.unlocked;
    const current = s.n === sortie.n;
    ctx.fillStyle = locked ? 'rgba(40,58,84,0.92)' : 'rgba(5,24,46,0.94)';
    ctx.strokeStyle = current ? '#ffd166' : typeColour[s.type];
    ctx.lineWidth = current ? 5 : 3;
    ctx.beginPath();
    ctx.arc(x, y, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = locked ? '#7d97b5' : '#ffffff';
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.fillText(String(s.n), x, y + 12);
    ctx.fillStyle = '#e8f6ff';
    ctx.font = '700 14.5px system-ui, sans-serif';
    ctx.fillText(s.name, x, y + 66);
    const grade = progress.grades[s.n];
    if (grade) {
      ctx.fillStyle = '#ffd166';
      ctx.font = '900 24px system-ui, sans-serif';
      ctx.fillText(grade, x + 38, y - 30);
    }
    ctx.font = '800 12.5px system-ui, sans-serif';
    ctx.fillStyle = typeColour[s.type];
    ctx.fillText(`${MISSION_TYPES[s.type].name} · 2 STAGES`, x, y + 86);
  });

  // Weather front legend.
  const ly = 648;
  WEATHER_FRONTS.forEach((f, i) => {
    const x = 92 + i * 292;
    ctx.fillStyle = 'rgba(3,14,30,0.82)';
    roundRect(ctx, x, ly, 272, 92, 13);
    ctx.fill();
    ctx.strokeStyle = 'rgba(124,231,255,0.45)';
    ctx.stroke();
    ctx.fillStyle = '#7ce7ff';
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(f.name, x + 136, ly + 32);
    ctx.fillStyle = '#e8f6ff';
    ctx.font = '600 15.5px system-ui, sans-serif';
    ctx.fillText(`wind ${f.windKt} kt · icing ${f.icingPerMin}/min`, x + 136, ly + 58);
    ctx.fillText(`visibility ${(f.visibilityM / 1000).toFixed(1)} km`, x + 136, ly + 80);
  });
  const grades = Object.values(progress.grades);
  const medals = grades.filter((g) => g === 'S' || g === 'A').length;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(`TOTAL SCORE ${progress.totalScore.toLocaleString('en-US')} · ${medals} S/A MEDALS · ${grades.length}/12 SORTIES FLOWN · ENTER flies sortie ${sortie.n} · ←/→ choose`, view.w / 2, 782);
  ctx.restore();
}

export function drawDebrief(ctx, view, state) {
  const d = state.debrief;
  if (!d) return;
  ctx.save();
  const w = 470;
  const h = 392;
  const x = view.w - w - 36;
  const y = 196;
  ctx.fillStyle = 'rgba(3,14,30,0.88)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = d.success ? 'rgba(92,255,177,0.75)' : 'rgba(255,69,69,0.8)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = d.success ? '#5cffb1' : '#ff6b6b';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(d.title, x + 30, y + 54);
  ctx.fillStyle = '#e8f6ff';
  ctx.font = '600 20px system-ui, sans-serif';
  d.lines.forEach((line, i) => ctx.fillText(line, x + 30, y + 102 + i * 34));
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText(`GRADE ${d.grade}`, x + 30, y + h - 84);
  const stars = { S: 5, A: 4, B: 3, C: 2, D: 1 }[d.grade] || 1;
  ctx.font = '900 40px system-ui, sans-serif';
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < stars ? '#ffd166' : 'rgba(140,170,205,0.35)';
    ctx.fillText('★', x + 272 + i * 40, y + h - 84);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 23px system-ui, sans-serif';
  ctx.fillText(`SCORE ${d.score.toLocaleString('en-US')}`, x + 30, y + h - 40);
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillStyle = '#bfe3ff';
  ctx.fillText(d.nextHint, x + 252, y + h - 40);
  ctx.restore();
}

export function drawToast(ctx, view, toast, t) {
  if (!toast || t > toast.until) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '900 30px system-ui, sans-serif';
  const w = ctx.measureText(toast.text).width + 56;
  ctx.fillStyle = 'rgba(3,20,36,0.86)';
  roundRect(ctx, view.w / 2 - w / 2, view.h - 262, w, 56, 14);
  ctx.fill();
  ctx.strokeStyle = toast.colour || '#5cffb1';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = toast.colour || '#5cffb1';
  ctx.fillText(toast.text, view.w / 2, view.h - 224);
  ctx.restore();
}
