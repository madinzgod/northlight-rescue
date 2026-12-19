// sound.js — synthesized WebAudio: twin-engine drone that follows the
// throttle, wind rush with airspeed, radio blips, a stall horn and the
// thump of touchdown. No audio files; silent until the first keypress.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let windGain = null;
let windFilter = null;

export function initSound() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) {
    return; // no audio device: the game flies quiet
  }
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  const engineFilter = ctx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 420;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
  engineOsc.start();

  // Wind: looped filtered noise.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  windFilter = ctx.createBiquadFilter();
  windFilter.type = 'bandpass';
  windFilter.frequency.value = 700;
  windFilter.Q.value = 0.6;
  windGain = ctx.createGain();
  windGain.gain.value = 0;
  noise.connect(windFilter).connect(windGain).connect(ctx.destination);
  noise.start();
}

export function updateSound(plane, flying) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  const engineHz = 52 + plane.throttle * 74 + (plane.crashed ? -30 : 0);
  engineOsc.frequency.setTargetAtTime(Math.max(24, engineHz), t, 0.08);
  engineGain.gain.setTargetAtTime(flying && !plane.crashed ? 0.024 + plane.throttle * 0.046 : 0, t, 0.12);
  windFilter.frequency.setTargetAtTime(420 + plane.speedKt * 6, t, 0.15);
  windGain.gain.setTargetAtTime(flying ? Math.min(0.09, plane.speedKt / 1900) : 0, t, 0.15);
}

function blip(freq, dur, type, gain, when = 0) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  const start = ctx.currentTime + when;
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, start);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

export function radioBlip() { blip(1180, 0.09, 'sine', 0.06); blip(880, 0.12, 'sine', 0.05, 0.1); }
export function ringChime() { blip(880, 0.16, 'triangle', 0.09); blip(1318, 0.24, 'triangle', 0.09, 0.1); }
export function dropWhistle() {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1500, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(420, ctx.currentTime + 0.9);
  g.gain.setValueAtTime(0.05, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.95);
  osc.connect(g).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 1);
}
export function stallHorn() { blip(392, 0.22, 'square', 0.045); }
export function touchdownThump(hard) {
  blip(hard ? 64 : 88, 0.34, 'sine', hard ? 0.24 : 0.15);
  blip(190, 0.12, 'triangle', 0.06, 0.02);
}
export function successFanfare() {
  [523, 659, 784, 1046].forEach((f, i) => blip(f, 0.3, 'triangle', 0.09, i * 0.13));
}
