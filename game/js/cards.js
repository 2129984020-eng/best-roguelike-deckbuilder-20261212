// Emberfall card pool, relics and potions. Pure data + text generation:
// rules text is generated from the same effect numbers the engine applies,
// so a card can never promise something it does not do.

function defineCard(id, name, type, rarity, cost, icon, hue, effects, upgraded) {
  return { id, name, type, rarity, cost, icon, hue, effects, upgraded: upgraded || {} };
}

export const CARD_POOL = [
  // ---- Starter / common attacks ----
  defineCard('ember-slash', 'Ember Slash', 'attack', 'common', 1, '🗡️', 18, { dmg: 7 }, { dmg: 10 }),
  defineCard('twin-cinders', 'Twin Cinders', 'attack', 'common', 1, '✨', 32, { dmg: 4, hits: 2 }, { dmg: 6 }),
  defineCard('heavy-coal', 'Heavy Coal', 'attack', 'common', 2, '🪨', 8, { dmg: 15 }, { dmg: 20 }),
  defineCard('spark-jab', 'Spark Jab', 'attack', 'common', 0, '⚡', 46, { dmg: 3, draw: 1 }, { dmg: 5 }),
  defineCard('ashen-arc', 'Ashen Arc', 'attack', 'common', 1, '🌙', 265, { dmg: 5, aoe: true }, { dmg: 8 }),
  defineCard('kindling-strike', 'Kindling Strike', 'attack', 'common', 1, '🔥', 24, { dmg: 6, burn: 2 }, { dmg: 8, burn: 3 }),
  defineCard('venom-brand', 'Venom Brand', 'attack', 'common', 1, '🧪', 130, { dmg: 5, poison: 3 }, { dmg: 7, poison: 5 }),
  defineCard('weakening-blow', 'Weakening Blow', 'attack', 'common', 1, '🌀', 200, { dmg: 6, weak: 1 }, { dmg: 9, weak: 2 }),
  // ---- Uncommon attacks ----
  defineCard('pyre-lance', 'Pyre Lance', 'attack', 'uncommon', 2, '🔱', 14, { dmg: 12, vuln: 2 }, { dmg: 16, vuln: 3 }),
  defineCard('cinder-flurry', 'Cinder Flurry', 'attack', 'uncommon', 1, '🎆', 36, { dmg: 3, hits: 3 }, { dmg: 4 }),
  defineCard('magma-hammer', 'Magma Hammer', 'attack', 'uncommon', 2, '🔨', 4, { dmg: 19, exhaust: true }, { dmg: 26 }),
  defineCard('sweeping-flame', 'Sweeping Flame', 'attack', 'uncommon', 2, '🌊', 20, { dmg: 9, aoe: true, burn: 1 }, { dmg: 12, burn: 2 }),
  defineCard('sapping-sting', 'Sapping Sting', 'attack', 'uncommon', 1, '🦂', 95, { dmg: 4, poison: 5, weak: 1 }, { dmg: 6, poison: 7 }),
  defineCard('reckless-charge', 'Reckless Charge', 'attack', 'uncommon', 1, '🐂', 0, { dmg: 12, selfDmg: 3 }, { dmg: 16 }),
  defineCard('guard-breaker', 'Guard Breaker', 'attack', 'uncommon', 1, '💥', 40, { dmg: 8, vuln: 1, draw: 1 }, { dmg: 11, vuln: 2 }),
  // ---- Rare attacks ----
  defineCard('meteor-fall', 'Meteor Fall', 'attack', 'rare', 3, '☄️', 28, { dmg: 19, aoe: true }, { dmg: 26 }),
  defineCard('thousand-sparks', 'Thousand Sparks', 'attack', 'rare', 2, '🎇', 48, { dmg: 2, hits: 6 }, { dmg: 3 }),
  defineCard('dragons-breath', "Dragon's Breath", 'attack', 'rare', 3, '🐉', 12, { dmg: 13, aoe: true, burn: 4 }, { dmg: 17, burn: 6 }),
  defineCard('execution-brand', "Executioner's Brand", 'attack', 'rare', 2, '⚔️', 350, { dmg: 24, exhaust: true }, { dmg: 32 }),
  defineCard('plague-bloom', 'Plague Bloom', 'attack', 'rare', 2, '🌸', 320, { dmg: 7, aoe: true, poison: 6 }, { dmg: 10, poison: 9 }),
  // ---- Common skills ----
  defineCard('ash-guard', 'Ash Guard', 'skill', 'common', 1, '🛡️', 215, { block: 6 }, { block: 9 }),
  defineCard('brace', 'Brace', 'skill', 'common', 2, '🧱', 210, { block: 14 }, { block: 19 }),
  defineCard('quick-step', 'Quick Step', 'skill', 'common', 1, '👟', 170, { block: 4, draw: 1 }, { block: 7 }),
  defineCard('stoke', 'Stoke', 'skill', 'common', 0, '🪵', 30, { energy: 1, exhaust: true }, { energy: 2 }),
  defineCard('insight', 'Insight', 'skill', 'common', 1, '👁️', 250, { draw: 2 }, { draw: 3 }),
  defineCard('trip', 'Trip', 'skill', 'common', 1, '🪢', 190, { weak: 2 }, { weak: 3 }),
  defineCard('expose', 'Expose', 'skill', 'common', 1, '🎯', 340, { vuln: 2 }, { vuln: 3 }),
  defineCard('soot-screen', 'Soot Screen', 'skill', 'common', 1, '🌫️', 230, { block: 7, weak: 1 }, { block: 10, weak: 2 }),
  defineCard('rekindle', 'Rekindle', 'skill', 'common', 1, '🕯️', 42, { heal: 5, exhaust: true }, { heal: 9 }),
  defineCard('patient-ember', 'Patient Ember', 'skill', 'common', 1, '🥚', 38, { block: 8, retain: true }, { block: 12 }),
  // ---- Uncommon skills ----
  defineCard('flame-ward', 'Flame Ward', 'skill', 'uncommon', 1, '🔰', 16, { block: 11 }, { block: 15 }),
  defineCard('adrenal-surge', 'Adrenal Surge', 'skill', 'uncommon', 0, '💉', 150, { energy: 2, exhaust: true }, { energy: 3 }),
  defineCard('venom-mist', 'Venom Mist', 'skill', 'uncommon', 1, '☠️', 115, { aoe: true, poison: 4 }, { poison: 6 }),
  defineCard('iron-skin', 'Iron Skin', 'skill', 'uncommon', 1, '🦾', 205, { dex: 2 }, { dex: 3 }),
  defineCard('second-wind', 'Second Wind', 'skill', 'uncommon', 2, '🍃', 160, { block: 12, draw: 2 }, { block: 16 }),
  defineCard('war-cry', 'War Cry', 'skill', 'uncommon', 1, '📣', 355, { str: 2 }, { str: 3 }),
  defineCard('smoke-bomb', 'Smoke Bomb', 'skill', 'uncommon', 1, '💨', 240, { block: 6, draw: 2, ethereal: true }, { block: 9 }),
  defineCard('burning-oil', 'Burning Oil', 'skill', 'uncommon', 1, '🫙', 26, { aoe: true, burn: 5 }, { burn: 8 }),
  // ---- Rare skills ----
  defineCard('phoenix-heart', 'Phoenix Heart', 'skill', 'rare', 2, '❤️‍🔥', 348, { heal: 14, exhaust: true }, { heal: 22 }),
  defineCard('inferno-veil', 'Inferno Veil', 'skill', 'rare', 2, '🌋', 10, { block: 20, draw: 1 }, { block: 27 }),
  defineCard('time-ember', 'Time Ember', 'skill', 'rare', 1, '⏳', 275, { draw: 3, energy: 1, exhaust: true }, { draw: 4 }),
  defineCard('doom-bell', 'Doom Bell', 'skill', 'rare', 2, '🔔', 285, { aoe: true, vuln: 2, weak: 2 }, { vuln: 3, weak: 3 }),
  // ---- Powers (build-arounds) ----
  defineCard('stoked-fury', 'Stoked Fury', 'power', 'uncommon', 1, '😤', 6, { str: 2 }, { str: 3 }),
  defineCard('ember-core', 'Ember Core', 'power', 'rare', 2, '💎', 22, { maxEnergy: 1 }, { maxEnergy: 1, draw: 1 }),
  defineCard('ash-mantle', 'Ash Mantle', 'power', 'uncommon', 1, '🧥', 225, { turnBlock: 4 }, { turnBlock: 6 }),
  defineCard('phoenix-pact', 'Phoenix Pact', 'power',  'rare', 2, '🦅', 34, { turnHeal: 2 }, { turnHeal: 3 }),
  defineCard('venom-glands', 'Venom Glands', 'power', 'uncommon', 1, '🐍', 125, { turnPoisonAll: 2 }, { turnPoisonAll: 3 }),
  defineCard('war-drums', 'War Drums', 'power', 'rare', 2, '🥁', 358, { turnStr: 1 }, { turnStr: 1, str: 1 }),
  defineCard('scholars-lantern', "Scholar's Lantern", 'power', 'rare', 1, '🏮', 52, { turnDraw: 1 }, { turnDraw: 1, draw: 1 }),
  defineCard('cinder-thorns', 'Cinder Thorns', 'power', 'uncommon', 1, '🌵', 140, { thorns: 3 }, { thorns: 5 }),
  defineCard('pyromancer', 'Pyromancer', 'power', 'uncommon', 1, '🧙', 18, { turnBurnAll: 2 }, { turnBurnAll: 3 }),
  // ---- Curse (never offered as a reward) ----
  defineCard('ashen-curse', 'Ashen Curse', 'curse', 'common', 99, '💀', 270, { ethereal: true }, {}),
];

export const CARDS_BY_ID = Object.fromEntries(CARD_POOL.map((c) => [c.id, c]));
export const REWARD_POOL = CARD_POOL.filter((c) => c.type !== 'curse');

export function starterDeckIds() {
  return ['ember-slash', 'ember-slash', 'ember-slash', 'ember-slash',
    'ash-guard', 'ash-guard', 'ash-guard', 'ash-guard', 'stoke', 'expose'];
}

/** Effective numbers for a card instance ({id, up}). */
export function cardEffects(instance) {
  const def = CARDS_BY_ID[instance.id];
  return { ...def.effects, ...(instance.up ? def.upgraded : {}) };
}

export function cardName(instance) {
  const def = CARDS_BY_ID[instance.id];
  return def.name + (instance.up ? '+' : '');
}

/** Rules text generated from effect numbers — always matches the engine. */
export function describeCard(instance) {
  const def = CARDS_BY_ID[instance.id];
  const e = cardEffects(instance);
  if (def.type === 'curse') return 'Unplayable. Ethereal.';
  const lines = [];
  if (e.dmg) lines.push(`Deal ${e.dmg} damage${e.hits > 1 ? ` ${e.hits} times` : ''}${e.aoe ? ' to ALL enemies' : ''}.`);
  if (e.block) lines.push(`Gain ${e.block} Block.`);
  if (e.draw) lines.push(`Draw ${e.draw} card${e.draw > 1 ? 's' : ''}.`);
  if (e.energy) lines.push(`Gain ${e.energy} Energy.`);
  if (e.str) lines.push(`Gain ${e.str} Strength.`);
  if (e.dex) lines.push(`Gain ${e.dex} Dexterity.`);
  if (e.vuln) lines.push(`Apply ${e.vuln} Vulnerable${e.aoe && !e.dmg ? ' to ALL enemies' : ''}.`);
  if (e.weak) lines.push(`Apply ${e.weak} Weak${e.aoe && !e.dmg ? ' to ALL enemies' : ''}.`);
  if (e.poison) lines.push(`Apply ${e.poison} Poison${e.aoe ? ' to ALL enemies' : ''}.`);
  if (e.burn) lines.push(`Apply ${e.burn} Burn${e.aoe ? ' to ALL enemies' : ''}.`);
  if (e.heal) lines.push(`Heal ${e.heal} HP.`);
  if (e.selfDmg) lines.push(`Lose ${e.selfDmg} HP.`);
  if (e.maxEnergy) lines.push(`Gain ${e.maxEnergy} Energy at the start of each turn.`);
  if (e.turnBlock) lines.push(`At the start of your turn, gain ${e.turnBlock} Block.`);
  if (e.turnHeal) lines.push(`At the start of your turn, heal ${e.turnHeal} HP.`);
  if (e.turnStr) lines.push(`At the start of your turn, gain ${e.turnStr} Strength.`);
  if (e.turnDraw) lines.push(`At the start of your turn, draw ${e.turnDraw} extra card.`);
  if (e.turnPoisonAll) lines.push(`At the start of your turn, apply ${e.turnPoisonAll} Poison to ALL enemies.`);
  if (e.turnBurnAll) lines.push(`At the start of your turn, apply ${e.turnBurnAll} Burn to ALL enemies.`);
  if (e.thorns) lines.push(`Whenever you are attacked, deal ${e.thorns} damage back.`);
  if (e.retain) lines.push('Retain.');
  if (e.ethereal) lines.push('Ethereal.');
  if (e.exhaust) lines.push('Exhaust.');
  return lines.join(' ');
}

/** Rarity-weighted reward offer: 3 distinct cards. rng() returns [0,1). */
export function generateCardRewards(rng, elite = false) {
  const weights = elite ? { common: 35, uncommon: 45, rare: 20 } : { common: 60, uncommon: 32, rare: 8 };
  const picked = [];
  let guard = 0;
  while (picked.length < 3 && guard++ < 500) {
    const roll = rng() * 100;
    const rarity = roll < weights.common ? 'common' : roll < weights.common + weights.uncommon ? 'uncommon' : 'rare';
    const options = REWARD_POOL.filter((c) => c.rarity === rarity && !picked.includes(c.id));
    if (!options.length) continue;
    picked.push(options[Math.floor(rng() * options.length)].id);
  }
  return picked;
}

// ---- Relics: every description is a hook the engine/run actually applies ----
export const RELICS = [
  { id: 'ember-heart', name: 'Ember Heart', icon: '❤️', desc: 'Raise max HP by 12 and heal 12.' },
  { id: 'iron-plating', name: 'Iron Plating', icon: '🛡️', desc: 'Start each battle with 8 Block.' },
  { id: 'war-banner', name: 'War Banner', icon: '🚩', desc: 'Start each battle with 1 Strength.' },
  { id: 'swift-boots', name: 'Swift Boots', icon: '🥾', desc: 'Draw 1 extra card on the first turn of each battle.' },
  { id: 'blood-vial', name: 'Blood Vial', icon: '🩸', desc: 'Heal 6 HP after each battle.' },
  { id: 'golden-ember', name: 'Golden Ember', icon: '🪙', desc: 'Gain 35% more gold from battles.' },
  { id: 'merchant-seal', name: 'Merchant Seal', icon: '🧾', desc: 'Shop prices are 25% lower.' },
  { id: 'thorn-mail', name: 'Thorn Mail', icon: '🦔', desc: 'Whenever you are attacked, deal 2 damage back.' },
  { id: 'nimble-gloves', name: 'Nimble Gloves', icon: '🧤', desc: 'Start each battle with 1 Dexterity.' },
  { id: 'dread-mask', name: 'Dread Mask', icon: '🎭', desc: 'Enemies start each battle with 1 Weak.' },
  { id: 'venom-sac', name: 'Venom Sac', icon: '🧪', desc: 'Enemies start each battle with 3 Poison.' },
  { id: 'phoenix-feather', name: 'Phoenix Feather', icon: '🪶', desc: 'The first time you would die, revive at 30% HP instead.' },
  { id: 'restful-blanket', name: 'Restful Blanket', icon: '🛏️', desc: 'Resting heals 15 extra HP.' },
  { id: 'energy-coil', name: 'Energy Coil', icon: '🔋', desc: 'Gain 1 extra Energy on the first turn of each battle.' },
];
export const RELICS_BY_ID = Object.fromEntries(RELICS.map((r) => [r.id, r]));

// ---- Potions: click to use, no targeting needed ----
export const POTIONS = [
  { id: 'healing-draught', name: 'Healing Draught', icon: '🧴', desc: 'Heal 15 HP.' },
  { id: 'fire-flask', name: 'Fire Flask', icon: '🍾', desc: 'Deal 12 damage to ALL enemies.' },
  { id: 'block-brew', name: 'Block Brew', icon: '🍺', desc: 'Gain 14 Block.' },
  { id: 'energy-tonic', name: 'Energy Tonic', icon: '🥤', desc: 'Gain 2 Energy.' },
  { id: 'strength-elixir', name: 'Strength Elixir', icon: '🍷', desc: 'Gain 2 Strength.' },
  { id: 'venom-vial', name: 'Venom Vial', icon: '⚗️', desc: 'Apply 7 Poison to ALL enemies.' },
];
export const POTIONS_BY_ID = Object.fromEntries(POTIONS.map((p) => [p.id, p]));
