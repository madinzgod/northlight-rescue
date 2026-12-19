// shots.js — deterministic screenshot setups (?shot=cover|cockpit|
// campaign|landing). Each one freezes a real moment of the game —
// same code, same world, fixed clock — so the four screenshots are
// honest renders a player could reach, framed for the contact sheet.

import { sortieAt, stageGoal } from './missions.js';
import { frontById } from './weather.js';

function setSortie(state, index, stage) {
  state.sortieIndex = index;
  state.sortie = sortieAt(index);
  state.stage = stage;
  state.goal = stageGoal(state.sortie, stage);
  state.front = frontById(state.sortie.front);
}

function ahead(plane, metres, rightM, altFt) {
  const rad = (plane.headingDeg * Math.PI) / 180;
  return {
    x: plane.x + Math.sin(rad) * metres + Math.cos(rad) * rightM,
    y: plane.y + Math.cos(rad) * metres - Math.sin(rad) * rightM,
    altFt,
  };
}

// Cover: chase view, orange twin big in frame, aurora overhead, ring
// dead ahead, the Kestrel's flare below, full HUD and gauge strip.
export function shotCover(state) {
  setSortie(state, 6, 1); // sortie 7, KESTREL CALLING, rescue drop
  Object.assign(state.plane, {
    x: 1700, y: -350, altFt: 1350, headingDeg: 132, speedKt: 126,
    throttle: 0.72, pitchDeg: 2, bankDeg: -13, vsFpm: 240,
    fuelPct: 68, hullPct: 94, icingPct: 18, gearDown: false, cargoKg: 0,
  });
  state.score = 4850;
  state.mode = 'flying';
  state.view = 'chase';
  state.shotRings = [
    ahead(state.plane, 1250, 90, 1480),
    ahead(state.plane, 2350, 320, 1720),
    ahead(state.plane, 3700, 680, 1980),
  ];
  state.ringIndex = 0;
  state.toast = null;
  // A medical pod already falling under its parachute toward the ship,
  // and the Kestrel on the radio: the mission, mid-action, in frame.
  state.pod = ahead(state.plane, 720, -30, 940);
  state.radio.line = 'MV KESTREL: Rescue 1, we see your lights! Flare is lit, ice is holding.';
  state.radio.until = 1e9;
}

// Cockpit: final approach in katabatic crosswind, six gauges lit,
// ICE lamp on, strip lights growing in the windshield.
export function shotCockpit(state) {
  setSortie(state, 9, 2); // sortie 10, CROSSWIND EXAM, return stage
  Object.assign(state.plane, {
    x: -1650, y: 90, altFt: 430, headingDeg: 97, speedKt: 87,
    throttle: 0.44, pitchDeg: -3, bankDeg: 6, vsFpm: -390,
    fuelPct: 57, hullPct: 91, icingPct: 38, gearDown: true, deiceOn: true,
  });
  state.score = 5980;
  state.mode = 'flying';
  state.view = 'cockpit';
  state.radio.line = 'TOWER: Rescue 1, PAPI two red two white, you are on glidepath.';
  state.radio.until = 1e9;
}

// Campaign chart: 12 sorties, 24 stages, 4 fronts, grades earned.
export function shotCampaign(state) {
  setSortie(state, 6, 1);
  state.progress = {
    unlocked: 8,
    grades: { 1: 'A', 2: 'S', 3: 'B', 4: 'A', 5: 'A', 6: 'B' },
    best: { 1: 4610, 2: 5380, 3: 3520, 4: 5510, 5: 6240, 6: 5890 },
    totalScore: 30150,
  };
  state.mode = 'chart';
  state.view = 'chase';
}

// Landing: touchdown on the ice, snow spray flying, honest debrief.
export function shotLanding(state) {
  setSortie(state, 6, 2);
  Object.assign(state.plane, {
    x: -420, y: 14, altFt: 4, headingDeg: 92, speedKt: 78,
    throttle: 0.18, pitchDeg: 4, bankDeg: 2, vsFpm: -182,
    fuelPct: 41, hullPct: 94, icingPct: 12, gearDown: true, onGround: true,
  });
  state.score = 7120;
  state.mode = 'debrief';
  state.view = 'chase';
  state.spray = true;
  state.debrief = {
    success: true,
    title: 'SMOOTH TOUCHDOWN',
    lines: [
      'Touchdown sink rate   -182 fpm',
      'Pod delivered   38 m from MV Kestrel',
      'Fuel remaining   41% · Hull   94%',
      'Icing shed on descent   12%',
      'Sortie time   04:12 · Wind 26 kt',
    ],
    grade: 'A',
    score: 7120,
    nextHint: 'ENTER: sortie 8',
  };
}

export const SHOTS = {
  cover: shotCover,
  cockpit: shotCockpit,
  campaign: shotCampaign,
  landing: shotLanding,
};

export function applyShot(state, name) {
  const fn = SHOTS[name];
  if (!fn) return false;
  fn(state);
  state.frozen = true;
  state.time = 12.4; // fixed clock: aurora, snow and lights identical
  return true;
}
