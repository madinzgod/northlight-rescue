// main.js — NORTHLIGHT RESCUE game loop and state machine.
// Title -> campaign chart -> fly stage 1 (the job) -> stage 2 (come
// home) -> debrief with an honest grade. Chase and cockpit views.

import { createPlane, stepFlight, touchdownVerdict, clamp } from './flight-physics.js';
import {
  PLACES, RINGS, project, distanceTo, drawBackdrop, drawSnow, drawRing,
  drawIceStrip, drawForegroundStrip, drawTargetMarker, drawFallingPod,
} from './arctic-world.js';
import { drawRescuePlane, drawSearchlight } from './rescue-plane.js';
import { drawGaugeStrip } from './instruments.js';
import { drawCockpit } from './cockpit.js';
import {
  drawHud, drawControlsHint, drawTitleCard, drawCampaignChart,
  drawDebrief, drawToast,
} from './hud.js';
import { sortieAt, stageGoal, loadProgress, recordSortie, gradeFor } from './missions.js';
import { frontById, visibilityAlpha } from './weather.js';
import { createInput, attachInput, pollInput, consumePress } from './input.js';
import {
  initSound, updateSound, radioBlip, ringChime, dropWhistle,
  stallHorn, touchdownThump, successFanfare,
} from './sound.js';
import { applyShot } from './shots.js';
import { createRadio, radioSay, drawRadio } from './radio.js';

const VIEW = { w: 1280, h: 800 };
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const assets = { backdrop: new Image(), plane: new Image() };
assets.backdrop.src = './assets/aurora-fjord.jpg';
assets.plane.src = './assets/rescue-plane.png';
let assetsReady = 0;
for (const img of Object.values(assets)) {
  img.addEventListener('load', () => { assetsReady++; });
}

const input = createInput();
attachInput(canvas, input, initSound);

const state = {
  mode: 'title', view: 'chase', time: 0, sortieTime: 0, frozen: false,
  progress: loadProgress(), sortieIndex: 0, sortie: null, stage: 1,
  goal: null, front: null, plane: null, score: 0, ringIndex: 0,
  pod: null, debrief: null, toast: null, spray: false, shotRings: null,
  targetPlace: null, targetDistM: null, paused: false, stallHornAt: 0,
  dropAccuracyM: null, touchdownFpm: null, chartReturn: 'title',
  radio: createRadio(),
};

function setupSortie(index) {
  state.sortieIndex = clamp(index, 0, 11);
  state.sortie = sortieAt(state.sortieIndex);
  state.front = frontById(state.sortie.front);
  state.stage = 1;
  state.goal = stageGoal(state.sortie, 1);
  state.plane = createPlane(state.sortie);
  state.score = 0;
  state.ringIndex = 0;
  state.pod = null;
  state.debrief = null;
  state.spray = false;
  state.shotRings = null;
  state.sortieTime = 0;
  state.dropAccuracyM = null;
  state.touchdownFpm = null;
  updateTarget();
}

function updateTarget() {
  const type = state.goal.type;
  state.targetPlace = type === 'drop' ? PLACES.ship
    : type === 'cargo' ? PLACES.camp
    : type === 'landing' ? PLACES.strip : null;
  if (type === 'rings') {
    const ring = RINGS[state.ringIndex];
    state.targetDistM = ring ? distanceTo(state.plane, ring) : null;
  } else if (state.targetPlace) {
    state.targetDistM = distanceTo(state.plane, state.targetPlace);
  }
}

function toast(text, colour = '#5cffb1', seconds = 3.2) {
  state.toast = { text, colour, until: state.time + seconds };
}

setupSortie(Math.min(11, state.progress.unlocked - 1));
// Title scene: airborne over the fjord, rings ahead, ship below.
Object.assign(state.plane, {
  x: 1500, y: -900, altFt: 1500, headingDeg: 128, speedKt: 122,
  bankDeg: -10, pitchDeg: 2, gearDown: false,
});

const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) applyShot(state, shotName);
updateTarget();

function startFlying() {
  setupSortie(state.sortieIndex);
  state.mode = 'flying';
  state.view = 'chase';
  toast(`SORTIE ${state.sortie.n} — ${state.goal.label}`, '#ffd166', 4);
  radioSay(state.radio, state.goal.type, state.time);
  radioBlip();
  statusEl.textContent = `Sortie ${state.sortie.n}: ${state.goal.label}`;
}

function completeStage(points, message) {
  state.score += points;
  if (state.stage === 1) {
    state.stage = 2;
    state.goal = stageGoal(state.sortie, 2);
    toast(`${message} — NOW BRING HER HOME`, '#5cffb1', 4.2);
    radioSay(state.radio, 'landing', state.time);
    radioBlip();
  }
  updateTarget();
}

function finishSortie(success, title, lines) {
  const plane = state.plane;
  if (success) {
    state.score += Math.round(plane.fuelPct * 9 + plane.hullPct * 7);
  }
  const grade = success ? recordSortie(state.progress, state.sortie, state.score) : 'D';
  state.debrief = {
    success, title,
    lines: [
      ...lines,
      `Fuel remaining   ${Math.round(plane.fuelPct)}% · Hull   ${Math.round(plane.hullPct)}%`,
      `Icing at landing   ${Math.round(plane.icingPct)}% · ${state.front.name}`,
      `Sortie time   ${formatTime(state.sortieTime)} · Par ${state.sortie.par.toLocaleString('en-US')}`,
    ],
    grade: success ? grade : gradeFor(state.score, state.sortie.par),
    score: state.score,
    nextHint: success && state.sortie.n < 12 ? `ENTER: sortie ${state.sortie.n + 1}` : 'ENTER: fly again',
  };
  state.mode = 'debrief';
  if (success) successFanfare();
  statusEl.textContent = `${title}. Grade ${state.debrief.grade}, score ${state.score}.`;
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function dropPod() {
  const plane = state.plane;
  if (state.pod || plane.onGround) return;
  if (state.goal.type !== 'drop' && state.goal.type !== 'cargo') {
    toast('NOTHING TO DROP ON THIS STAGE', '#ffb347', 2);
    return;
  }
  state.pod = { x: plane.x, y: plane.y, altFt: plane.altFt, vsFpm: plane.vsFpm };
  dropWhistle();
  toast(state.goal.type === 'drop' ? 'POD AWAY!' : 'CARGO AWAY!', '#ffd166', 2.4);
}

function updatePod(dt) {
  const pod = state.pod;
  if (!pod) return;
  pod.vsFpm = Math.max(-3800, pod.vsFpm - 7600 * dt);
  if (pod.altFt < 260) pod.vsFpm = Math.max(pod.vsFpm, -1650); // parachute opens
  pod.altFt += (pod.vsFpm / 60) * dt;
  const rad = (state.plane.headingDeg * Math.PI) / 180;
  pod.x += Math.sin(rad) * dt * 14; // drift with the wind
  pod.y += Math.cos(rad) * dt * 14;
  if (pod.altFt > 0) return;
  const target = state.goal.type === 'drop' ? PLACES.ship : PLACES.camp;
  const miss = Math.round(distanceTo(pod, target));
  state.dropAccuracyM = miss;
  state.pod = null;
  if (state.goal.type === 'cargo') state.plane.cargoKg = 0;
  if (miss <= 420) {
    const points = Math.round(2600 - miss * 4.4);
    completeStage(points, miss <= 90 ? `PERFECT DROP — ${miss} M!` : `DELIVERED — ${miss} M FROM TARGET`);
  } else {
    toast(`MISSED BY ${miss} M — CIRCLE BACK AND DROP AGAIN`, '#ff6b6b', 4);
  }
}

function updateRings() {
  if (state.goal.type !== 'rings') return;
  const ring = RINGS[state.ringIndex];
  if (!ring) return;
  const dist = distanceTo(state.plane, ring);
  const altErr = Math.abs(state.plane.altFt - ring.altFt);
  if (dist < 300 && altErr < 420) {
    state.ringIndex++;
    ringChime();
    // Combo: each clean ring in a row is worth more than the last,
    // and a centred pass (small altitude error) pays a bonus.
    const centred = altErr < 140;
    const points = 750 + state.ringIndex * 200 + (centred ? 350 : 0);
    if (state.ringIndex >= RINGS.length) {
      completeStage(points + 1600, 'ALL 5 RINGS THREADED');
    } else {
      state.score += points;
      toast(`RING ${state.ringIndex}/5 ${centred ? 'CENTRED! ' : ''}+${points} — NEXT RING AHEAD`, '#5cffb1', 2.6);
    }
    updateTarget();
  }
}

function onTouchdown() {
  const plane = state.plane;
  const onStrip = Math.abs(plane.y - PLACES.strip.y) < 85 &&
    Math.abs(plane.x - PLACES.strip.x) < 820;
  const verdict = touchdownVerdict(plane, onStrip);
  state.touchdownFpm = Math.round(plane.vsFpm);
  plane.hullPct = Math.max(0, plane.hullPct - verdict.damage);
  touchdownThump(verdict.damage > 10);
  state.spray = true;
  if (verdict.kind === 'crash' || plane.hullPct <= 0) {
    plane.crashed = true;
    finishSortie(false, verdict.label, [
      `Touchdown sink rate   ${state.touchdownFpm} fpm`,
      'The rescue crew walks home over the ice.',
    ]);
    return;
  }
  if (!onStrip) {
    plane.crashed = true;
    finishSortie(false, verdict.label, [
      'Down on rough ice, far from the strip lights.',
      `Hull damage   ${verdict.damage}%`,
    ]);
    return;
  }
  plane.onGround = true;
  plane.altFt = 0;
  plane.vsFpm = 0;
  const smoothness = Math.max(0, Math.round(1800 + state.touchdownFpm * 2.2));
  if (state.goal.type === 'landing') {
    if (state.stage === 1) {
      completeStage(smoothness, verdict.label);
      // Stage 2: back into the air for the return approach.
      Object.assign(plane, { x: -2400, y: 500, altFt: 1100, headingDeg: 105, speedKt: 112, onGround: false });
      state.spray = false;
    } else {
      state.score += smoothness;
      const lines = [`Touchdown sink rate   ${state.touchdownFpm} fpm`];
      if (state.dropAccuracyM !== null) {
        lines.push(`Pod delivered   ${state.dropAccuracyM} m from ${state.sortie.target}`);
      }
      if (state.sortie.type === 'rings') lines.push('All 5 aurora rings threaded');
      finishSortie(true, verdict.label, lines);
    }
  } else {
    toast(`${verdict.label} — THROTTLE UP AND TAKE OFF AGAIN`, '#ffb347', 4);
  }
}

function updateFlying(dt) {
  const plane = state.plane;
  pollInput(input);
  if (consumePress(input, 'drop')) dropPod();
  if (consumePress(input, 'gear')) {
    plane.gearDown = !plane.gearDown;
    toast(plane.gearDown ? 'GEAR DOWN' : 'GEAR UP', '#7ce7ff', 1.6);
  }
  if (consumePress(input, 'deice')) {
    plane.deiceOn = !plane.deiceOn;
    toast(plane.deiceOn ? 'DE-ICE BOOTS ON' : 'DE-ICE OFF', '#7ce7ff', 1.6);
  }
  if (consumePress(input, 'cockpit')) {
    state.view = state.view === 'cockpit' ? 'chase' : 'cockpit';
  }
  if (consumePress(input, 'pause')) state.paused = !state.paused;
  if (consumePress(input, 'chart')) {
    state.chartReturn = 'flying';
    state.mode = 'chart';
    return;
  }
  if (state.paused) return;

  state.sortieTime += dt;
  const wasAirborne = !plane.onGround && plane.altFt > 0;
  stepFlight(plane, input, state.front, dt);

  if (plane.onGround) {
    plane.altFt = 0;
    if (plane.speedKt > 74 && plane.pitchDeg > 6) {
      plane.onGround = false;
      plane.altFt = 10;
      state.spray = false;
      toast('AIRBORNE', '#5cffb1', 1.8);
    } else if (plane.throttle < 0.15) {
      plane.speedKt = Math.max(0, plane.speedKt - dt * 26);
    }
  } else if (wasAirborne && plane.altFt <= 0 && plane.vsFpm < 0) {
    onTouchdown();
  }

  if (plane.stalled && state.time > state.stallHornAt) {
    stallHorn();
    state.stallHornAt = state.time + 1.1;
  }
  updatePod(dt);
  updateRings();
  updateTarget();
  updateSound(plane, true);
}

function updateMenus() {
  if (state.mode === 'title') {
    if (consumePress(input, 'chart')) { state.chartReturn = 'title'; state.mode = 'chart'; }
    else if (consumePress(input, 'confirm')) startFlying();
  } else if (state.mode === 'chart') {
    if (consumePress(input, 'chooseLeft')) {
      setupSortie(Math.max(0, state.sortieIndex - 1));
    }
    if (consumePress(input, 'chooseRight')) {
      setupSortie(Math.min(state.progress.unlocked - 1, state.sortieIndex + 1));
    }
    if (consumePress(input, 'confirm')) startFlying();
    else if (consumePress(input, 'chart')) state.mode = state.chartReturn;
  } else if (state.mode === 'debrief') {
    if (consumePress(input, 'confirm')) {
      if (state.debrief.success && state.sortie.n < 12) setupSortie(state.sortieIndex + 1);
      startFlying();
    }
    if (consumePress(input, 'chart')) { state.chartReturn = 'title'; state.mode = 'chart'; }
  }
}

function drawWorld() {
  const plane = state.plane;
  drawBackdrop(ctx, VIEW, plane, assets.backdrop, state.time, state.front);
  if (plane.altFt < 90 && distanceTo(plane, PLACES.strip) < 1600) {
    drawForegroundStrip(ctx, VIEW, state.time);
  } else if (distanceTo(plane, PLACES.strip) < 5200 || state.goal.type === 'landing') {
    drawIceStrip(ctx, plane, VIEW, state.time, state.front);
  }
  const rings = state.shotRings ||
    (state.goal.type === 'rings' ? RINGS : []);
  rings.forEach((ring, i) => {
    const p = project(plane, ring, VIEW);
    const alpha = Math.max(0.25, visibilityAlpha(state.front, p ? p.dist : 9999));
    drawRing(ctx, p, i, i === state.ringIndex, state.time, alpha);
  });
  if (state.targetPlace && state.goal.type !== 'landing') {
    drawTargetMarker(ctx, plane, state.targetPlace, VIEW, state.time, state.front);
  }
  drawFallingPod(ctx, plane, state.pod, VIEW);
}

function render() {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  if (assetsReady < 2) {
    ctx.fillStyle = '#04101f';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.fillStyle = '#bfe3ff';
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NORTHLIGHT RESCUE — loading the arctic…', VIEW.w / 2, VIEW.h / 2);
    return;
  }
  if (state.mode === 'chart') {
    drawBackdrop(ctx, VIEW, state.plane, assets.backdrop, state.time, state.front);
    drawCampaignChart(ctx, VIEW, state);
    return;
  }
  if (state.view === 'cockpit' && (state.mode === 'flying' || state.mode === 'debrief')) {
    drawCockpit(ctx, VIEW, state, assets, state.time);
    drawSnow(ctx, VIEW, state.plane, state.time, state.front.snow * 0.5);
  } else {
    drawWorld();
    const onGround = state.plane.onGround || state.spray;
    drawRescuePlane(ctx, VIEW, state.plane, assets.plane, state.time, {
      width: onGround ? 780 : 720,
      x: VIEW.w / 2 - 150,
      y: onGround ? VIEW.h * 0.63 : VIEW.h * 0.585,
      spray: state.spray,
    });
    drawSearchlight(ctx, VIEW, state.plane, state.time);
    drawSnow(ctx, VIEW, state.plane, state.time, state.front.snow);
  }
  if (state.mode === 'title') {
    drawTitleCard(ctx, VIEW, state);
    return;
  }
  drawHud(ctx, VIEW, state, state.time);
  if (state.view !== 'cockpit') drawGaugeStrip(ctx, VIEW, state.plane);
  if (state.mode === 'flying' && state.sortieTime < 14 && !state.frozen) {
    drawControlsHint(ctx, VIEW);
  }
  if (state.paused) {
    ctx.fillStyle = 'rgba(2,10,24,0.55)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — P to resume', VIEW.w / 2, VIEW.h / 2);
  }
  drawToast(ctx, VIEW, state.toast, state.time);
  if (state.mode === 'flying') drawRadio(ctx, VIEW, state.radio, state.time, state.view === 'cockpit');
  if (state.mode === 'debrief') drawDebrief(ctx, VIEW, state);
}

let lastMs = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastMs) / 1000);
  lastMs = nowMs;
  if (!state.frozen) {
    state.time += dt;
    if (state.mode === 'flying') updateFlying(dt);
    else {
      updateMenus();
      updateSound(state.plane, false);
    }
  }
  render();
  if (assetsReady >= 2) window.__ready = true;
  requestAnimationFrame(frame);
}
window.__northlight = state;
requestAnimationFrame(frame);
