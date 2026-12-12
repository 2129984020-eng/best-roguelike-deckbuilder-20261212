// Emberfall bestiary: 13 normal enemies, 2 elites, 1 boss.
// Each enemy cycles through its intent pattern; the intent shown above it
// is exactly what it will do on its turn.

const atk = (dmg, hits = 1) => ({ kind: 'attack', dmg, hits });
const def = (block) => ({ kind: 'defend', block });
const buff = (str) => ({ kind: 'buff', str });
const debuff = (weak, vuln = 0) => ({ kind: 'debuff', weak, vuln });
const summon = (minion) => ({ kind: 'summon', minion });

function defineEnemy(id, name, icon, hue, hp, tier, pattern, flavor) {
  return { id, name, icon, hue, hp, tier, pattern, flavor };
}

export const ENEMIES = [
  defineEnemy('cinder-rat', 'Cinder Rat', '🐀', 24, 18, 'normal', [atk(5), atk(6), def(5)], 'It nests in cooling ash.'),
  defineEnemy('ash-bat', 'Ash Bat', '🦇', 265, 16, 'normal', [atk(4, 2), atk(7), debuff(1)], 'Wings full of soot.'),
  defineEnemy('soot-slime', 'Soot Slime', '🫠', 220, 26, 'normal', [def(7), atk(8), atk(6)], 'It absorbs every spark.'),
  defineEnemy('ember-wolf', 'Ember Wolf', '🐺', 14, 24, 'normal', [atk(7), buff(2), atk(9)], 'Its howl smells of smoke.'),
  defineEnemy('coal-golem', 'Coal Golem', '🗿', 210, 34, 'normal', [atk(9), def(10), atk(11)], 'Slow, heavy, still burning.'),
  defineEnemy('hex-sprite', 'Hex Sprite', '🧚', 300, 19, 'normal', [debuff(1, 1), atk(6), debuff(2)], 'It giggles at your misfortune.'),
  defineEnemy('rust-knight', 'Rust Knight', '♞', 30, 32, 'normal', [def(8), atk(10), atk(6, 2)], 'An oath rusted shut.'),
  defineEnemy('plague-toad', 'Plague Toad', '🐸', 120, 28, 'normal', [atk(6), debuff(1), atk(8)], 'Every croak is contagious.'),
  defineEnemy('magma-serpent', 'Magma Serpent', '🐍', 8, 30, 'normal', [atk(8), atk(5, 2), buff(1)], 'It swims through stone.'),
  defineEnemy('grave-moth', 'Grave Moth', '🦋', 280, 21, 'normal', [debuff(0, 2), atk(8), atk(8)], 'Drawn to dying light.'),
  defineEnemy('furnace-imp', 'Furnace Imp', '👺', 18, 22, 'normal', [atk(6), buff(2), atk(5, 2)], 'It stokes itself.'),
  defineEnemy('thorn-brute', 'Thorn Brute', '🦏', 100, 38, 'normal', [atk(12), def(6), atk(7, 2)], 'Burned forest, walking.'),
  defineEnemy('glass-wraith', 'Glass Wraith', '👻', 190, 25, 'normal', [atk(9), debuff(1, 1), atk(11)], 'You see yourself, cracked.'),
  // Elites
  defineEnemy('pyre-cultist', 'Pyre Cultist', '🧙‍♂️', 350, 62, 'elite',
    [buff(3), atk(9, 2), summon('cinder-rat'), atk(14)], 'The pyre must be fed.'),
  defineEnemy('obsidian-sentinel', 'Obsidian Sentinel', '🛡️', 230, 78, 'elite',
    [def(14), atk(13), atk(7, 2), buff(2)], 'It has guarded the fall for a century.'),
  // Boss: enrages below half HP (pattern swaps to the phase-2 list)
  defineEnemy('ashen-sovereign', 'The Ashen Sovereign', '👑', 355, 150, 'boss',
    [atk(12), summon('ash-bat'), debuff(1, 1), atk(8, 2), def(16)],
    'The crown that burned the world down.'),
];

export const ENEMIES_BY_ID = Object.fromEntries(ENEMIES.map((e) => [e.id, e]));
export const NORMAL_ENEMIES = ENEMIES.filter((e) => e.tier === 'normal');
export const ELITE_ENEMIES = ENEMIES.filter((e) => e.tier === 'elite');
export const BOSS = ENEMIES.find((e) => e.tier === 'boss');

export const BOSS_PHASE_TWO = [
  { kind: 'attack', dmg: 10, hits: 3 },
  { kind: 'buff', str: 3 },
  { kind: 'attack', dmg: 24, hits: 1 },
  { kind: 'debuff', weak: 2, vuln: 1 },
];

/**
 * Build a live enemy instance scaled by floor and ascension.
 * ascension: 1 = +10% HP, 2 = +1 damage, 5 = elites/boss +20% HP.
 */
export function spawnEnemy(id, floor, rng, ascension = 0) {
  const defn = ENEMIES_BY_ID[id];
  let hpScale = 1 + floor * (defn.tier === 'normal' ? 0.04 : 0.015);
  if (ascension >= 1) hpScale *= 1.1;
  if (ascension >= 5 && defn.tier !== 'normal') hpScale *= 1.2;
  const maxHp = Math.round(defn.hp * hpScale * (0.92 + rng() * 0.16));
  return {
    uid: `${id}-${Math.floor(rng() * 1e9)}`,
    id, name: defn.name, icon: defn.icon, hue: defn.hue, tier: defn.tier,
    hp: maxHp, maxHp, block: 0, str: 0, weak: 0, vuln: 0, poison: 0, burn: 0,
    pattern: defn.pattern, intentIndex: Math.floor(rng() * defn.pattern.length),
    dmgBonus: Math.floor(floor / 5) + (ascension >= 2 ? 1 : 0),
    phaseTwo: false,
  };
}

/** The intent an enemy will execute next, with damage already scaled. */
export function currentIntent(enemy) {
  const raw = enemy.pattern[enemy.intentIndex % enemy.pattern.length];
  if (raw.kind === 'attack') {
    return { ...raw, dmg: raw.dmg + enemy.dmgBonus + enemy.str };
  }
  return { ...raw };
}

export function intentLabel(intent) {
  switch (intent.kind) {
    case 'attack': return `⚔️ ${intent.dmg}${intent.hits > 1 ? `×${intent.hits}` : ''}`;
    case 'defend': return `🛡️ ${intent.block}`;
    case 'buff': return `💪 +${intent.str}`;
    case 'debuff': return `☠️ ${intent.weak ? `Weak ${intent.weak}` : ''}${intent.weak && intent.vuln ? ' · ' : ''}${intent.vuln ? `Vuln ${intent.vuln}` : ''}`;
    case 'summon': return '✨ Summon';
    default: return '?';
  }
}

export function intentDescription(intent) {
  switch (intent.kind) {
    case 'attack': return `Intends to attack for ${intent.dmg}${intent.hits > 1 ? ` damage ${intent.hits} times` : ' damage'}.`;
    case 'defend': return `Intends to gain ${intent.block} Block.`;
    case 'buff': return `Intends to gain ${intent.str} Strength.`;
    case 'debuff': return 'Intends to weaken you.';
    case 'summon': return 'Intends to summon an ally.';
    default: return '';
  }
}

/** Pick 1-3 normal enemies for a floor, harder mixes deeper in. */
export function pickEncounter(floor, rng) {
  const pool = NORMAL_ENEMIES.filter((e) => floor >= 3 || e.hp <= 30);
  const count = floor < 2 ? 1 + Math.floor(rng() * 2) : 1 + Math.floor(rng() * 3);
  const picks = [];
  for (let i = 0; i < count; i++) picks.push(pool[Math.floor(rng() * pool.length)].id);
  return picks;
}
