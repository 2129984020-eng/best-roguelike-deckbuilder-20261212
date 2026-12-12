// Emberfall persistence: the current run and lifetime meta progress
// live in localStorage, saved after every room so a reload resumes mid-run.

const RUN_KEY = 'emberfall-run-v1';
const META_KEY = 'emberfall-meta-v1';

function readJson(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function writeJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
}

export function saveRun(run) { writeJson(RUN_KEY, run); }
export function loadRun() { return readJson(RUN_KEY); }
export function clearRun() { try { localStorage.removeItem(RUN_KEY); } catch { /* ignore */ } }

export function loadMeta() {
  return readJson(META_KEY) || { runs: 0, victories: 0, bestFloor: 0, ascensionUnlocked: 0 };
}
export function saveMeta(meta) { writeJson(META_KEY, meta); }

export const ASCENSION_RULES = [
  'No handicap — the mountain as it is.',
  'Ascension 1: enemies have 10% more HP.',
  'Ascension 2: enemies deal +1 damage.',
  'Ascension 3: resting heals less (20% instead of 30%).',
  'Ascension 4: start with 10 less max HP and an Ashen Curse in your deck.',
  'Ascension 5: elites and the boss have 20% more HP.',
];
