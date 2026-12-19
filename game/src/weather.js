// weather.js — the four arctic weather fronts that shape every sortie.
// Each front is a flight decision, not decoration: whiteout hides the
// strip, katabatic wind shoves the plane sideways on final, the aurora
// storm ices the wings fast, and polar night is calm but pitch dark.

export const WEATHER_FRONTS = [
  {
    id: 'polar-night', name: 'POLAR NIGHT', windKt: 4, windFromDeg: 310,
    icingPerMin: 2, visibilityM: 9000, snow: 0.25, gustKt: 2,
    brief: 'Calm air, black sky. The aurora is your only horizon.',
  },
  {
    id: 'katabatic', name: 'KATABATIC WIND', windKt: 26, windFromDeg: 250,
    icingPerMin: 5, visibilityM: 6500, snow: 0.5, gustKt: 10,
    brief: 'Cold air pours off the ice cap. Crab into it or drift off the strip.',
  },
  {
    id: 'aurora-storm', name: 'AURORA STORM', windKt: 14, windFromDeg: 40,
    icingPerMin: 16, visibilityM: 5200, snow: 0.65, gustKt: 8,
    brief: 'Supercooled cloud under a violent sky. Ice builds fast — descend or de-ice.',
  },
  {
    id: 'whiteout', name: 'WHITEOUT', windKt: 18, windFromDeg: 180,
    icingPerMin: 9, visibilityM: 1600, snow: 1, gustKt: 9,
    brief: 'Sky and ice are one white wall. Fly the gauges, trust the strip lights.',
  },
];

export function frontById(id) {
  return WEATHER_FRONTS.find((f) => f.id === id) || WEATHER_FRONTS[0];
}

// Crosswind component pushing the plane off its heading, in knots.
// Positive means the wind shoves the plane to the right of its nose.
export function crosswindKt(front, headingDeg, gustPhase) {
  const rel = ((front.windFromDeg - headingDeg) * Math.PI) / 180;
  const gust = Math.sin(gustPhase) * front.gustKt;
  return Math.sin(rel) * (front.windKt + gust);
}

export function headwindKt(front, headingDeg) {
  const rel = ((front.windFromDeg - headingDeg) * Math.PI) / 180;
  return Math.cos(rel) * front.windKt;
}

// Icing grows in cloud and cold; warm low air and the de-ice boots shed it.
export function icingRatePerSec(front, altFt, deiceOn) {
  let rate = front.icingPerMin / 60;
  if (altFt < 700) rate -= 0.22; // warm air off the open lead melts ice
  if (deiceOn) rate -= 0.55; // boots crack it off, but they draw power
  return rate;
}

export function visibilityAlpha(front, distanceM) {
  const t = Math.min(1, distanceM / front.visibilityM);
  return Math.max(0, 1 - t * t);
}
