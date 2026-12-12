// Emberfall rendering helpers: pure string builders for cards, enemies,
// the top bar and status chips. main.js owns state and event wiring.

import { CARDS_BY_ID, RELICS_BY_ID, POTIONS_BY_ID, cardName, describeCard } from './cards.js';
import { currentIntent, intentLabel, intentDescription } from './enemies.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function statusChips(who) {
  const chips = [];
  if (who.block > 0) chips.push(`<span class="chip block" title="Block absorbs damage">🛡️ ${who.block}</span>`);
  if (who.str) chips.push(`<span class="chip" title="Strength: attacks deal more damage">💪 ${who.str}</span>`);
  if (who.dex) chips.push(`<span class="chip" title="Dexterity: Block cards grant more">🧤 ${who.dex}</span>`);
  if (who.weak > 0) chips.push(`<span class="chip bad" title="Weak: deals 25% less damage">🌀 ${who.weak}</span>`);
  if (who.vuln > 0) chips.push(`<span class="chip bad" title="Vulnerable: takes 50% more damage">🎯 ${who.vuln}</span>`);
  if (who.poison > 0) chips.push(`<span class="chip poison" title="Poison: loses HP each turn, ignoring Block">🧪 ${who.poison}</span>`);
  if (who.burn > 0) chips.push(`<span class="chip burn" title="Burn: loses HP each turn, ignoring Block">🔥 ${who.burn}</span>`);
  if (who.thorns) chips.push(`<span class="chip" title="Thorns: attackers take damage back">🌵 ${who.thorns}</span>`);
  return chips.join('');
}

export function hpBar(hp, maxHp, extraClass = '') {
  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  return `<div class="hpbar ${extraClass}"><div class="hpfill" style="width:${pct}%"></div><span>${hp} / ${maxHp}</span></div>`;
}

/** One playing card. opts: {index, playable, selected, small, dataAttrs} */
export function cardHtml(instance, opts = {}) {
  const def = CARDS_BY_ID[instance.id];
  const cost = def.type === 'curse' ? '✕' : def.cost;
  return `<button type="button" class="card type-${def.type} rarity-${def.rarity}${opts.playable === false ? ' unplayable' : ''}${opts.selected ? ' selected' : ''}${opts.small ? ' small' : ''}"
    style="--hue:${def.hue}" ${opts.dataAttrs || ''} title="${esc(cardName(instance))} — ${esc(describeCard(instance))}">
    <span class="card-cost">${cost}</span>
    <span class="card-name">${esc(cardName(instance))}</span>
    <span class="card-art"><span class="card-icon">${def.icon}</span></span>
    <span class="card-type">${def.type} · ${def.rarity}</span>
    <span class="card-text">${esc(describeCard(instance))}</span>
    ${opts.index !== undefined ? `<span class="card-key">${opts.index + 1}</span>` : ''}
  </button>`;
}

export function enemyHtml(enemy, opts = {}) {
  const intent = currentIntent(enemy);
  const dramatic = intent.kind === 'attack' && intent.dmg * (intent.hits || 1) >= 20;
  return `<div class="enemy tier-${enemy.tier}${opts.targetable ? ' targetable' : ''}" data-enemy-uid="${enemy.uid}" data-enemy-index="${opts.index ?? ''}"
      style="--hue:${enemy.hue}" title="${esc(enemy.name)} — ${esc(intentDescription(intent))}">
    <div class="intent${dramatic ? ' dramatic' : ''}" title="${esc(intentDescription(intent))}">${intentLabel(intent)}</div>
    <div class="enemy-figure"><span class="enemy-icon">${enemy.icon}</span></div>
    <div class="enemy-name">${esc(enemy.name)}${enemy.phaseTwo ? ' 🔥' : ''}</div>
    ${hpBar(enemy.hp, enemy.maxHp)}
    <div class="chips">${statusChips(enemy)}</div>
  </div>`;
}

export function playerHtml(combat) {
  const p = combat.player;
  return `<div class="player">
    <div class="player-figure"><span class="player-icon">🧝</span></div>
    <div class="enemy-name">Ember Knight</div>
    ${hpBar(p.hp, p.maxHp, 'player-hp')}
    <div class="chips">${statusChips(p)}</div>
    ${combat.powers.length ? `<div class="powers" title="Active powers">${combat.powers.map((pw) => `<span class="power-chip" title="${esc(cardName(pw))}: ${esc(describeCard(pw))}">${CARDS_BY_ID[pw.id].icon} ${esc(cardName(pw))}</span>`).join('')}</div>` : ''}
  </div>`;
}

export function relicsHtml(relicIds) {
  if (!relicIds.length) return '<span class="relics-empty">No relics yet</span>';
  return relicIds.map((id) => {
    const r = RELICS_BY_ID[id];
    return `<span class="relic" title="${esc(r.name)} — ${esc(r.desc)}">${r.icon}</span>`;
  }).join('');
}

export function potionsHtml(potionIds, usable) {
  const slots = potionIds.map((id, i) => {
    const p = POTIONS_BY_ID[id];
    return `<button type="button" class="potion" data-potion="${i}" ${usable ? '' : 'disabled'}
      title="${esc(p.name)} — ${esc(p.desc)}${usable ? ' (click to use)' : ''}">${p.icon}</button>`;
  });
  while (slots.length < 3) slots.push('<span class="potion empty" title="Empty potion slot">·</span>');
  return slots.join('');
}

/** The always-visible run bar: HP, gold, floor, relics, potions, deck, mute. */
export function topBarHtml(run, opts = {}) {
  return `<header class="topbar">
    <div class="brand">🔥 EMBERFALL</div>
    <div class="top-stat" title="Health">❤️ ${run.hp} / ${run.maxHp}</div>
    <div class="top-stat gold" title="Gold">🪙 ${run.gold}</div>
    <div class="top-stat" title="Floor">🏔️ Floor ${run.floor + 1} / 15</div>
    ${run.ascension ? `<div class="top-stat" title="Ascension level">⬆️ A${run.ascension}</div>` : ''}
    <div class="relics" title="Relics">${relicsHtml(run.relics)}</div>
    <div class="potions">${potionsHtml(run.potions, opts.potionsUsable)}</div>
    <button type="button" class="top-btn" data-action="deck" title="View your deck">🂠 Deck (${run.deck.length})</button>
    <button type="button" class="top-btn" data-action="mute" title="Toggle sound">${opts.muted ? '🔇' : '🔊'}</button>
  </header>`;
}

export function groupedDeck(deck) {
  const groups = new Map();
  for (const instance of deck) {
    const key = `${instance.id}${instance.up ? '+' : ''}`;
    if (!groups.has(key)) groups.set(key, { instance, count: 0 });
    groups.get(key).count += 1;
  }
  const typeOrder = { attack: 0, skill: 1, power: 2, curse: 3 };
  return [...groups.values()].sort((a, b) => {
    const da = CARDS_BY_ID[a.instance.id]; const db = CARDS_BY_ID[b.instance.id];
    return typeOrder[da.type] - typeOrder[db.type] || da.cost - db.cost || da.name.localeCompare(db.name);
  });
}
