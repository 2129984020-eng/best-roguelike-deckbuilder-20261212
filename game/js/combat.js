// Emberfall battle engine. Pure state transitions, no DOM: the UI renders
// whatever this returns, and Node tests drive it directly.

import { CARDS_BY_ID, cardEffects } from './cards.js';
import { spawnEnemy, currentIntent, BOSS_PHASE_TWO } from './enemies.js';
import { shuffle } from './map.js';

let uidCounter = 1;
export function makeCardInstance(id, up = false) {
  return { uid: uidCounter++, id, up };
}

/** Damage after Weak (attacker deals 25% less) and Vulnerable (target takes 50% more). */
export function modifiedDamage(base, attacker, target) {
  let dmg = base;
  if (attacker && attacker.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (target && target.vuln > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
}

/** Apply damage through Block first. Returns HP actually lost. */
export function applyDamage(target, amount) {
  const blocked = Math.min(target.block, amount);
  target.block -= blocked;
  const hpLoss = amount - blocked;
  target.hp = Math.max(0, target.hp - hpLoss);
  return hpLoss;
}

export function createCombat({ deck, hp, maxHp, relics = [], enemyIds, floor = 0, rng, ascension = 0 }) {
  const player = {
    hp, maxHp, block: 0, str: 0, dex: 0, weak: 0, vuln: 0, poison: 0, burn: 0, thorns: 0,
  };
  const state = {
    player, enemies: enemyIds.map((id) => spawnEnemy(id, floor, rng, ascension)),
    drawPile: shuffle(deck.map((c) => ({ ...c })), rng),
    hand: [], discardPile: [], exhaustPile: [], powers: [],
    energy: 0, maxEnergy: 3, turn: 0, over: false, victory: false,
    relics: [...relics], floor, ascension, slain: 0, log: [], events: [],
  };
  // Relic opening effects.
  if (relics.includes('iron-plating')) player.block += 8;
  if (relics.includes('war-banner')) player.str += 1;
  if (relics.includes('nimble-gloves')) player.dex += 1;
  if (relics.includes('thorn-mail')) player.thorns += 2;
  if (relics.includes('dread-mask')) state.enemies.forEach((e) => { e.weak += 1; });
  if (relics.includes('venom-sac')) state.enemies.forEach((e) => { e.poison += 3; });
  state.firstTurnDrawBonus = relics.includes('swift-boots') ? 1 : 0;
  state.firstTurnEnergyBonus = relics.includes('energy-coil') ? 1 : 0;
  startPlayerTurn(state, rng);
  return state;
}

export function drawCards(state, count, rng) {
  for (let i = 0; i < count; i++) {
    if (state.hand.length >= 10) return;
    if (!state.drawPile.length) {
      if (!state.discardPile.length) return;
      state.drawPile = shuffle(state.discardPile, rng);
      state.discardPile = [];
      state.events.push({ type: 'reshuffle' });
    }
    state.hand.push(state.drawPile.pop());
  }
}

function tickDamageOverTime(state, who, label) {
  for (const key of ['poison', 'burn']) {
    if (who[key] > 0 && who.hp > 0) {
      const amount = who[key];
      who.hp = Math.max(0, who.hp - amount); // poison and burn ignore Block
      who[key] -= 1;
      state.events.push({ type: key, target: label, amount, uid: who.uid });
      state.log.push(`${label} takes ${amount} ${key} damage.`);
    }
  }
}

function checkBattleEnd(state) {
  const before = state.enemies.length;
  state.enemies = state.enemies.filter((e) => e.hp > 0);
  state.slain += before - state.enemies.length;
  if (!state.enemies.length) { state.over = true; state.victory = true; }
  if (state.player.hp <= 0) {
    if (state.relics.includes('phoenix-feather') && !state.featherUsed) {
      state.featherUsed = true;
      state.player.hp = Math.max(1, Math.round(state.player.maxHp * 0.3));
      state.events.push({ type: 'revive' });
      state.log.push('The Phoenix Feather flares — you rise again!');
    } else {
      state.over = true; state.victory = false;
    }
  }
}

export function startPlayerTurn(state, rng) {
  state.turn += 1;
  const p = state.player;
  if (state.turn > 1) p.block = 0; // Block lasts one round; opening relic Block stays
  tickDamageOverTime(state, p, 'You');
  // Powers tick at the start of your turn.
  for (const power of state.powers) {
    const e = cardEffects(power);
    if (e.turnBlock) p.block += e.turnBlock;
    if (e.turnHeal) p.hp = Math.min(p.maxHp, p.hp + e.turnHeal);
    if (e.turnStr) p.str += e.turnStr;
    if (e.turnPoisonAll) state.enemies.forEach((en) => { en.poison += e.turnPoisonAll; });
    if (e.turnBurnAll) state.enemies.forEach((en) => { en.burn += e.turnBurnAll; });
  }
  const extraDraw = state.powers.reduce((sum, pw) => sum + (cardEffects(pw).turnDraw || 0), 0);
  state.energy = state.maxEnergy + (state.turn === 1 ? state.firstTurnEnergyBonus : 0);
  drawCards(state, 5 + extraDraw + (state.turn === 1 ? state.firstTurnDrawBonus : 0), rng);
  checkBattleEnd(state);
}

function damageEnemy(state, enemy, base) {
  const amount = modifiedDamage(base + state.player.str, state.player, enemy);
  const hpLoss = applyDamage(enemy, amount);
  state.events.push({ type: 'hit', uid: enemy.uid, amount, hpLoss });
  return amount;
}

/**
 * Play hand[handIndex]. Attacks need targetIndex unless they hit ALL.
 * Returns {ok, reason}. Card text and these effects share one source.
 */
export function playCard(state, handIndex, targetIndex, rng) {
  const instance = state.hand[handIndex];
  if (!instance || state.over) return { ok: false, reason: 'No card there.' };
  const def = CARDS_BY_ID[instance.id];
  if (def.type === 'curse') return { ok: false, reason: 'Curses cannot be played.' };
  if (def.cost > state.energy) return { ok: false, reason: 'Not enough Energy.' };
  const e = cardEffects(instance);
  const needsTarget = def.type === 'attack' && !e.aoe;
  const target = needsTarget ? state.enemies[targetIndex] : null;
  if (needsTarget && !target) return { ok: false, reason: 'Choose a target.' };

  state.energy -= def.cost;
  state.hand.splice(handIndex, 1);
  state.events.push({ type: 'play', cardId: def.id, name: def.name });
  const targets = e.aoe ? [...state.enemies] : target ? [target] : [];

  if (e.dmg) {
    for (const enemy of targets) {
      for (let hit = 0; hit < (e.hits || 1); hit++) if (enemy.hp > 0) damageEnemy(state, enemy, e.dmg);
    }
  }
  for (const enemy of targets) {
    if (e.vuln) enemy.vuln += e.vuln;
    if (e.weak) enemy.weak += e.weak;
    if (e.poison) enemy.poison += e.poison;
    if (e.burn) enemy.burn += e.burn;
  }
  // Single-target status cards (Trip, Expose) aim at the chosen enemy too.
  if (!e.dmg && !e.aoe && (e.vuln || e.weak || e.poison || e.burn) && state.enemies[targetIndex]) {
    const enemy = state.enemies[targetIndex];
    if (e.vuln) enemy.vuln += e.vuln;
    if (e.weak) enemy.weak += e.weak;
    if (e.poison) enemy.poison += e.poison;
    if (e.burn) enemy.burn += e.burn;
  }
  const p = state.player;
  if (e.block) { p.block += e.block + p.dex; state.events.push({ type: 'block', amount: e.block + p.dex }); }
  if (e.str) p.str += e.str;
  if (e.dex) p.dex += e.dex;
  if (e.energy) state.energy += e.energy;
  if (e.heal) p.hp = Math.min(p.maxHp, p.hp + e.heal);
  if (e.selfDmg) p.hp = Math.max(0, p.hp - e.selfDmg);
  if (e.thorns) p.thorns += e.thorns;
  if (e.maxEnergy) { state.maxEnergy += e.maxEnergy; state.energy += e.maxEnergy; }
  if (e.draw) drawCards(state, e.draw, rng);

  if (def.type === 'power') state.powers.push(instance);
  else if (e.exhaust) state.exhaustPile.push(instance);
  else state.discardPile.push(instance);
  checkBattleEnd(state);
  return { ok: true };
}

/** Does this card need an enemy click before it can be played? */
export function cardNeedsTarget(instance) {
  const def = CARDS_BY_ID[instance.id];
  const e = cardEffects(instance);
  if (def.type === 'curse') return false;
  if (e.aoe) return false;
  return Boolean(e.dmg || e.vuln || e.weak || e.poison || e.burn);
}

export function usePotion(state, potionId, rng) {
  const p = state.player;
  switch (potionId) {
    case 'healing-draught': p.hp = Math.min(p.maxHp, p.hp + 15); break;
    case 'block-brew': p.block += 14; break;
    case 'energy-tonic': state.energy += 2; break;
    case 'strength-elixir': p.str += 2; break;
    case 'fire-flask': state.enemies.forEach((e) => { applyDamage(e, 12); state.events.push({ type: 'hit', uid: e.uid, amount: 12 }); }); break;
    case 'venom-vial': state.enemies.forEach((e) => { e.poison += 7; }); break;
    default: return { ok: false, reason: 'Unknown potion.' };
  }
  state.events.push({ type: 'potion', potionId });
  checkBattleEnd(state);
  return { ok: true };
}

/** Execute one enemy's intent against the player (or its allies). */
export function executeEnemyIntent(state, enemy, rng) {
  const intent = currentIntent(enemy);
  const p = state.player;
  state.events.push({ type: 'enemy-act', uid: enemy.uid, kind: intent.kind });
  if (intent.kind === 'attack') {
    for (let hit = 0; hit < (intent.hits || 1); hit++) {
      if (p.hp <= 0) break;
      const amount = modifiedDamage(intent.dmg, enemy, p);
      const hpLoss = applyDamage(p, amount);
      state.events.push({ type: 'player-hit', uid: enemy.uid, amount, hpLoss });
      if (p.thorns > 0) {
        enemy.hp = Math.max(0, enemy.hp - p.thorns);
        state.events.push({ type: 'hit', uid: enemy.uid, amount: p.thorns });
      }
    }
  } else if (intent.kind === 'defend') {
    enemy.block += intent.block;
  } else if (intent.kind === 'buff') {
    enemy.str += intent.str;
  } else if (intent.kind === 'debuff') {
    p.weak += intent.weak || 0;
    p.vuln += intent.vuln || 0;
  } else if (intent.kind === 'summon') {
    if (state.enemies.length < 3) {
      const minion = spawnEnemy(intent.minion, state.floor, rng, state.ascension);
      state.enemies.push(minion);
      state.events.push({ type: 'summon', uid: minion.uid });
    }
  }
  enemy.intentIndex += 1;
  // Boss signature: below half HP it enrages into its phase-two pattern.
  if (enemy.tier === 'boss' && !enemy.phaseTwo && enemy.hp > 0 && enemy.hp <= enemy.maxHp / 2) {
    enemy.phaseTwo = true;
    enemy.pattern = BOSS_PHASE_TWO;
    enemy.intentIndex = 0;
    state.events.push({ type: 'boss-phase', uid: enemy.uid });
    state.log.push('The Ashen Sovereign ENRAGES!');
  }
}

/** End the player's turn: discard, enemies act, then a fresh turn begins. */
export function endTurn(state, rng) {
  if (state.over) return state;
  const kept = [];
  for (const instance of state.hand) {
    const e = cardEffects(instance);
    if (e.retain) kept.push(instance);
    else if (e.ethereal) state.exhaustPile.push(instance);
    else state.discardPile.push(instance);
  }
  state.hand = kept;
  if (state.player.weak > 0) state.player.weak -= 1;
  if (state.player.vuln > 0) state.player.vuln -= 1;

  for (const enemy of [...state.enemies]) {
    if (enemy.hp <= 0 || state.player.hp <= 0) continue;
    enemy.block = 0;
    tickDamageOverTime(state, enemy, enemy.name);
    if (enemy.hp <= 0) continue;
    executeEnemyIntent(state, enemy, rng);
    if (enemy.weak > 0) enemy.weak -= 1;
    if (enemy.vuln > 0) enemy.vuln -= 1;
  }
  checkBattleEnd(state);
  if (!state.over) startPlayerTurn(state, rng);
  return state;
}

export { currentIntent };
