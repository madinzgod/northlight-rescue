// radio.js — tower and ship radio chatter that reacts to the sortie:
// the Kestrel calling through static, tower wind checks on final, and
// the camp confirming a delivery. One line at a time, like real radio.

export const RADIO_LINES = {
  start: [
    'TOWER: Rescue 1, wind checked, strip lights full bright. Good hunting.',
    'TOWER: Rescue 1, aurora is loud tonight. Bring them home.',
  ],
  drop: [
    'MV KESTREL: Rescue 1, we see your lights! Flare is lit, ice is holding.',
    'MV KESTREL: Pod away — we are moving to it. Thank you, Rescue 1.',
    'MV KESTREL: Medical pod received. Two stable, one critical. Godspeed.',
  ],
  rings: [
    'TOWER: Rings are lit green, Rescue 1. Thread them clean.',
    'TOWER: Nice line through that one. Next ring is yours.',
  ],
  cargo: [
    'TASIILAQ: Rescue 1, campfire lit at the drop zone. We hear your engines.',
    'TASIILAQ: Generator received! The clinic lights are back on.',
  ],
  landing: [
    'TOWER: Rescue 1, PAPI two red two white, you are on glidepath.',
    'TOWER: Crosswind gusting. Crab left, kick it straight at the flare.',
    'TOWER: Welcome home, Rescue 1. Kettle is on.',
  ],
  warning: [
    'TOWER: Rescue 1, icing report from the last arrival — watch your wings.',
    'TOWER: Fuel state check, Rescue 1. The strip is always here.',
  ],
};

export function createRadio() {
  return { line: null, until: 0, heard: {} };
}

export function radioSay(radio, kind, time, seconds = 6) {
  const lines = RADIO_LINES[kind];
  if (!lines) return;
  const idx = radio.heard[kind] || 0;
  radio.line = lines[Math.min(idx, lines.length - 1)];
  radio.heard[kind] = idx + 1;
  radio.until = time + seconds;
}

export function drawRadio(ctx, view, radio, time, cockpit = false) {
  if (!radio.line || time > radio.until) return;
  ctx.save();
  ctx.font = '700 17px system-ui, sans-serif';
  const w = Math.min(view.w - 80, ctx.measureText(radio.line).width + 64);
  const x = view.w / 2 - w / 2;
  const y = cockpit ? 208 : view.h - 196;
  ctx.fillStyle = 'rgba(3,16,32,0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 40, 11);
  ctx.fill();
  ctx.strokeStyle = 'rgba(92,255,177,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#5cffb1';
  ctx.textAlign = 'left';
  ctx.fillText('◉', x + 16, y + 27);
  ctx.fillStyle = '#e8f6ff';
  ctx.fillText(radio.line, x + 44, y + 27);
  ctx.restore();
}
