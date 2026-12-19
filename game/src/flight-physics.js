// flight-physics.js — arcade-sim flight model for the rescue twin.
// Throttle, pitch and bank are the pilot's; stall, icing drag, cargo
// weight, fuel burn and wind drift are the arctic's answer.

import { crosswindKt, headwindKt, icingRatePerSec } from './weather.js';

export const LIMITS = {
  stallKt: 58, maxKt: 168, ceilingFt: 6500, maxBankDeg: 62,
  safeTouchdownFpm: -520, crashFpm: -950, maxTouchdownKt: 104,
};

export function createPlane(sortie) {
  return {
    x: -2600, y: 0, altFt: 1250, headingDeg: 90, speedKt: 118,
    throttle: 0.62, pitchDeg: 0, bankDeg: 0, vsFpm: 0,
    fuelPct: sortie ? sortie.fuel : 100, hullPct: 100, icingPct: 0,
    cargoKg: sortie ? sortie.cargoKg : 0, gearDown: true, deiceOn: false,
    onGround: false, crashed: false, gustPhase: 0, distanceM: 0,
  };
}

export function wrapHeading(deg) {
  return ((deg % 360) + 360) % 360;
}

export function headingDelta(fromDeg, toDeg) {
  let d = wrapHeading(toDeg - fromDeg);
  if (d > 180) d -= 360;
  return d;
}

// One physics step. input: {pitch -1..1, roll -1..1, throttleDelta, ...}
export function stepFlight(plane, input, front, dt) {
  if (plane.crashed) return plane;
  plane.gustPhase += dt * 1.7;

  // Throttle lever moves slowly; a heavy cargo load answers slower still.
  const spool = 0.55 / (1 + plane.cargoKg / 1400);
  plane.throttle = clamp(plane.throttle + input.throttleDelta * spool * dt, 0, 1);

  // Attitude chases the stick, with ice making the controls mushy.
  const authority = 1 - plane.icingPct / 160;
  const targetPitch = input.pitch * 17 * authority;
  const targetBank = input.roll * LIMITS.maxBankDeg * authority;
  plane.pitchDeg += (targetPitch - plane.pitchDeg) * Math.min(1, dt * 3.2);
  plane.bankDeg += (targetBank - plane.bankDeg) * Math.min(1, dt * 2.6);

  // Speed: thrust against drag, gravity along the flight path, ice drag.
  const thrustKt = plane.throttle * (LIMITS.maxKt + 26) / (1 + plane.cargoKg / 2600);
  const iceDrag = plane.icingPct * 0.42;
  const gravityKt = -plane.pitchDeg * 2.1;
  const targetSpeed = Math.min(LIMITS.maxKt,
    thrustKt + gravityKt - iceDrag - (plane.gearDown ? 7 : 0));
  plane.speedKt += (targetSpeed - plane.speedKt) * Math.min(1, dt * 0.55);
  plane.speedKt = clamp(plane.speedKt, 0, LIMITS.maxKt + 14);

  const stalled = plane.speedKt < LIMITS.stallKt && !plane.onGround;
  plane.stalled = stalled;

  // Vertical speed from pitch and lift; a stall drops the nose for you.
  // Full lift by 86 kt so a 75 kt approach with a flare lands gently,
  // while bleeding below the 58 kt stall still sinks hard.
  const lift = clamp((plane.speedKt - 52) / 34, 0, 1);
  let vs = plane.pitchDeg * 95 * lift - (1 - lift) * 900 - plane.icingPct * 6;
  if (plane.onGround) vs = Math.max(0, vs);
  plane.vsFpm += (vs - plane.vsFpm) * Math.min(1, dt * 2.4);
  plane.altFt = clamp(plane.altFt + (plane.vsFpm / 60) * dt, 0, LIMITS.ceilingFt);

  // Bank turns the plane; turn rate grows with bank, shrinks with speed.
  const turnRate = (Math.tan((plane.bankDeg * Math.PI) / 180) * 9.81) /
    Math.max(28, plane.speedKt * 0.514) * (180 / Math.PI) * 1.4;
  plane.headingDeg = wrapHeading(plane.headingDeg + turnRate * dt * lift);

  // Move over the map, drifted sideways by the front's crosswind.
  const groundKt = Math.max(0, plane.speedKt - headwindKt(front, plane.headingDeg));
  const driftKt = crosswindKt(front, plane.headingDeg, plane.gustPhase);
  const rad = (plane.headingDeg * Math.PI) / 180;
  const rightRad = rad + Math.PI / 2;
  const vMs = groundKt * 0.514;
  const driftMs = driftKt * 0.514;
  plane.x += (Math.sin(rad) * vMs + Math.sin(rightRad) * driftMs) * dt;
  plane.y += (Math.cos(rad) * vMs + Math.cos(rightRad) * driftMs) * dt;
  plane.distanceM += vMs * dt;
  plane.crosswindKt = driftKt;

  // Fuel burns with throttle; de-ice boots sip from the same tanks.
  if (plane.fuelPct > 0) {
    plane.fuelPct = Math.max(0, plane.fuelPct - dt * (0.16 + plane.throttle * 0.5 + (plane.deiceOn ? 0.08 : 0)));
    if (plane.fuelPct === 0) plane.throttle = 0;
  }

  // Icing: the silent third crew member on every northern sortie.
  plane.icingPct = clamp(
    plane.icingPct + icingRatePerSec(front, plane.altFt, plane.deiceOn) * dt * 10,
    0, 100,
  );
  return plane;
}

export function touchdownVerdict(plane, onStrip) {
  if (!onStrip) return { kind: 'terrain', damage: 46, label: 'OFF-STRIP IMPACT' };
  if (plane.vsFpm < LIMITS.crashFpm) return { kind: 'crash', damage: 100, label: 'CRASHED ON THE ICE' };
  if (plane.speedKt > LIMITS.maxTouchdownKt) return { kind: 'fast', damage: 24, label: 'TOO FAST — BOUNCED HARD' };
  if (plane.vsFpm < LIMITS.safeTouchdownFpm) return { kind: 'hard', damage: 17, label: 'HARD TOUCHDOWN' };
  if (Math.abs(plane.bankDeg) > 16) return { kind: 'wing', damage: 13, label: 'WINGTIP IN THE SNOW' };
  return { kind: 'smooth', damage: 0, label: 'SMOOTH TOUCHDOWN' };
}

export function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}
