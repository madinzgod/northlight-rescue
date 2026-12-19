// missions.js — the NORTHLIGHT campaign: 12 sorties, 24 stages, four
// mission types and four weather fronts. Every sortie is two stages:
// fly the job, then bring the plane home to the ice strip.

export const MISSION_TYPES = {
  drop: { name: 'RESCUE DROP', verb: 'DROP POD TO', key: 'SPACE drops the pod' },
  rings: { name: 'RING COURSE', verb: 'THREAD THE RINGS', key: 'fly through each ring' },
  landing: { name: 'ICE LANDING', verb: 'LAND ON THE STRIP', key: 'touch down gentle, into wind' },
  cargo: { name: 'CARGO RUN', verb: 'DELIVER CARGO TO', key: 'SPACE releases the load' },
};

export const SORTIES = [
  { n: 1,  name: 'FIRST LIGHT',      type: 'drop',    front: 'polar-night',  target: 'MV KESTREL',    fuel: 100, cargoKg: 0,   par: 4200 },
  { n: 2,  name: 'RING OF FIRE',     type: 'rings',   front: 'polar-night',  target: 'AURORA RINGS',  fuel: 92,  cargoKg: 0,   par: 4600 },
  { n: 3,  name: 'SHORT ICE',        type: 'landing', front: 'katabatic',    target: 'ICE STRIP 09',  fuel: 88,  cargoKg: 0,   par: 3800 },
  { n: 4,  name: 'HEAVY MEDICINE',   type: 'cargo',   front: 'polar-night',  target: 'TASIILAQ CAMP', fuel: 96,  cargoKg: 900, par: 5200 },
  { n: 5,  name: 'STORM LANTERN',    type: 'drop',    front: 'aurora-storm', target: 'MV KESTREL',    fuel: 90,  cargoKg: 0,   par: 6100 },
  { n: 6,  name: 'WHITEOUT RETURN',  type: 'landing', front: 'whiteout',     target: 'ICE STRIP 09',  fuel: 84,  cargoKg: 0,   par: 6400 },
  { n: 7,  name: 'KESTREL CALLING',  type: 'drop',    front: 'katabatic',    target: 'MV KESTREL',    fuel: 86,  cargoKg: 0,   par: 6600 },
  { n: 8,  name: 'CROWN OF RINGS',   type: 'rings',   front: 'aurora-storm', target: 'AURORA RINGS',  fuel: 88,  cargoKg: 0,   par: 7200 },
  { n: 9,  name: 'GENERATOR RUN',    type: 'cargo',   front: 'whiteout',     target: 'TASIILAQ CAMP', fuel: 96,  cargoKg: 1250, par: 7800 },
  { n: 10, name: 'CROSSWIND EXAM',   type: 'landing', front: 'katabatic',    target: 'ICE STRIP 09',  fuel: 80,  cargoKg: 0,   par: 7600 },
  { n: 11, name: 'LAST POD',         type: 'drop',    front: 'whiteout',     target: 'MV KESTREL',    fuel: 82,  cargoKg: 0,   par: 8400 },
  { n: 12, name: 'NORTHLIGHT',       type: 'rings',   front: 'aurora-storm', target: 'AURORA RINGS',  fuel: 90,  cargoKg: 0,   par: 9800 },
];

export const CAMPAIGN = { sorties: 12, stages: 24, fronts: 4, types: 4 };

export function sortieAt(index) {
  return SORTIES[Math.min(SORTIES.length - 1, Math.max(0, index))];
}

// Stage 1 is the job itself; stage 2 is always the flight home, because
// a rescue that does not come back is not a rescue.
export function stageGoal(sortie, stage) {
  if (stage === 2) return { type: 'landing', label: 'RETURN — LAND ON ICE STRIP 09' };
  const t = MISSION_TYPES[sortie.type];
  return { type: sortie.type, label: `${t.verb} ${sortie.target}` };
}

export function gradeFor(score, par) {
  const r = score / par;
  if (r >= 1.15) return 'S';
  if (r >= 0.95) return 'A';
  if (r >= 0.75) return 'B';
  if (r >= 0.5) return 'C';
  return 'D';
}

export function emptyProgress() {
  return { unlocked: 1, grades: {}, best: {}, totalScore: 0 };
}

export function loadProgress() {
  try {
    const raw = localStorage.getItem('northlight-rescue-progress');
    if (raw) return { ...emptyProgress(), ...JSON.parse(raw) };
  } catch (e) { /* hosted copy may deny storage; fly anyway */ }
  return emptyProgress();
}

export function saveProgress(progress) {
  try { localStorage.setItem('northlight-rescue-progress', JSON.stringify(progress)); }
  catch (e) { /* progress simply does not persist */ }
}

export function recordSortie(progress, sortie, score) {
  const grade = gradeFor(score, sortie.par);
  const prevBest = progress.best[sortie.n] || 0;
  if (score > prevBest) {
    progress.totalScore += score - prevBest;
    progress.best[sortie.n] = score;
    progress.grades[sortie.n] = grade;
  }
  progress.unlocked = Math.min(12, Math.max(progress.unlocked, sortie.n + 1));
  saveProgress(progress);
  return grade;
}
