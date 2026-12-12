// Emberfall — a roguelike deckbuilder. Climb 15 floors of a burning
// mountain, build a deck from 50+ cards, and dethrone the Ashen Sovereign.
// This module owns run state and screens; engine rules live in combat.js.

import {
  CARD_POOL, CARDS_BY_ID, RELICS, RELICS_BY_ID, POTIONS, starterDeckIds,
  generateCardRewards, cardName,
} from './cards.js';
import { ELITE_ENEMIES, BOSS, pickEncounter } from './enemies.js';
import { generateMap, reachableNodeIds, makeRng, shuffle, ROOM_ICONS, ROOM_NAMES } from './map.js';
import { createCombat, playCard, endTurn, usePotion, cardNeedsTarget, makeCardInstance } from './combat.js';
import { cardHtml, enemyHtml, playerHtml, topBarHtml, groupedDeck, esc } from './render.js';
import { playSound, toggleMute, isMuted } from './audio.js';
import { saveRun, loadRun, clearRun, loadMeta, saveMeta, ASCENSION_RULES } from './save.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const shotSeed = Number(params.get('seed') || 7);

let meta = loadMeta();
let run = null;          // serialisable run state
let map = null;          // regenerated from run.seed
let combat = null;       // live battle state (serialisable)
let screen = 'title';    // title | map | battle | reward | rest | shop | event | summary
let reward = null; let shop = null; let eventState = null; let summary = null;
let selectedCard = null; let modal = null; let message = '';
let chosenAscension = 0; let showHelp = false; let removingCard = false; let upgrading = false;

function rngFor(salt) {
  run.rngCounter = (run.rngCounter || 0) + 1;
  return makeRng((run.seed ^ (run.rngCounter * 2654435761) ^ salt) >>> 0);
}

function persist() {
  if (shotMode || !run) return;
  saveRun({ run, combat, screen, reward, shop, eventState });
}

function newRun(ascension, seed = (Date.now() % 2147483647)) {
  const maxHp = ascension >= 4 ? 65 : 75;
  run = {
    seed, ascension, hp: maxHp, maxHp, gold: 99, floor: 0,
    deck: starterDeckIds().map((id) => makeCardInstance(id)),
    relics: [], potions: ['healing-draught'], currentNodeId: null, visited: [],
    rngCounter: 0, startedAt: Date.now(),
    stats: { floorsCleared: 0, slain: 0, cardsCollected: 10, goldEarned: 0 },
  };
  if (ascension >= 4) run.deck.push(makeCardInstance('ashen-curse'));
  map = generateMap(seed);
  combat = null; reward = null; shop = null; eventState = null; summary = null;
  screen = 'map'; message = 'Choose your first room. The mountain is already burning.';
  meta.runs += 1; saveMeta(meta);
  persist(); render();
}

function gainRelic(id) {
  if (!id || run.relics.includes(id)) return null;
  run.relics.push(id);
  if (id === 'ember-heart') { run.maxHp += 12; run.hp = Math.min(run.maxHp, run.hp + 12); }
  return RELICS_BY_ID[id];
}

function randomUnownedRelic(rng) {
  const options = RELICS.filter((r) => !run.relics.includes(r.id));
  return options.length ? options[Math.floor(rng() * options.length)].id : null;
}

function gainPotion(rng) {
  if (run.potions.length >= 3) return null;
  const potion = POTIONS[Math.floor(rng() * POTIONS.length)];
  run.potions.push(potion.id);
  return potion;
}

function enterRoom(node) {
  run.currentNodeId = node.id;
  run.visited.push(node.id);
  run.floor = node.floor;
  run.stats.floorsCleared = Math.max(run.stats.floorsCleared, node.floor);
  selectedCard = null; removingCard = false; upgrading = false;
  const rng = rngFor(node.floor * 97 + 13);
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    const enemyIds = node.type === 'boss' ? [BOSS.id]
      : node.type === 'elite' ? [ELITE_ENEMIES[Math.floor(rng() * ELITE_ENEMIES.length)].id]
        : pickEncounter(node.floor, rng);
    combat = createCombat({
      deck: run.deck, hp: run.hp, maxHp: run.maxHp, relics: run.relics,
      enemyIds, floor: node.floor, rng, ascension: run.ascension,
    });
    combat.roomType = node.type;
    screen = 'battle';
    message = node.type === 'boss' ? 'The Ashen Sovereign rises from the caldera!'
      : node.type === 'elite' ? 'An elite blocks the path — a relic awaits the victor.' : '';
  } else if (node.type === 'rest') {
    screen = 'rest'; message = '';
  } else if (node.type === 'shop') {
    shop = makeShop(rng); screen = 'shop'; message = '';
  } else {
    eventState = { eventId: EVENTS[Math.floor(rng() * EVENTS.length)].id, result: '' };
    screen = 'event'; message = '';
  }
  persist(); render();
}

function finishBattle() {
  run.hp = combat.player.hp;
  run.stats.slain += combat.slain;
  const roomType = combat.roomType;
  combat = null;
  if (run.hp <= 0) return endRun(false);
  if (run.relics.includes('blood-vial')) run.hp = Math.min(run.maxHp, run.hp + 6);
  if (roomType === 'boss') return endRun(true);
  const rng = rngFor(777);
  let gold = roomType === 'elite' ? 55 + Math.floor(rng() * 35) : 18 + Math.floor(rng() * 22) + run.floor * 2;
  if (run.relics.includes('golden-ember')) gold = Math.round(gold * 1.35);
  run.gold += gold; run.stats.goldEarned += gold;
  const relic = roomType === 'elite' ? gainRelic(randomUnownedRelic(rng)) : null;
  const potion = rng() < 0.35 ? gainPotion(rng) : null;
  reward = { gold, cards: generateCardRewards(rng, roomType === 'elite'), relicId: relic?.id || null, potionId: potion?.id || null, elite: roomType === 'elite' };
  screen = 'reward';
  playSound('reward');
  persist(); render();
}

function endRun(victory) {
  run.stats.floorsCleared = victory ? 15 : run.stats.floorsCleared;
  const seconds = Math.max(1, Math.round((Date.now() - run.startedAt) / 1000));
  summary = { victory, seconds };
  meta.bestFloor = Math.max(meta.bestFloor, run.stats.floorsCleared);
  if (victory) {
    meta.victories += 1;
    meta.ascensionUnlocked = Math.min(5, Math.max(meta.ascensionUnlocked, run.ascension + 1));
  }
  saveMeta(meta);
  clearRun();
  screen = 'summary';
  playSound(victory ? 'victory' : 'defeat');
  render();
}

function makeShop(rng) {
  const discount = run.relics.includes('merchant-seal') ? 0.75 : 1;
  const price = (base) => Math.round(base * discount);
  const cardIds = generateCardRewards(rng, true);
  return {
    cards: cardIds.map((id) => ({
      id, sold: false,
      price: price({ common: 50, uncommon: 80, rare: 140 }[CARDS_BY_ID[id].rarity] + Math.floor(rng() * 20)),
    })),
    relic: { id: randomUnownedRelic(rng), price: price(160), sold: false },
    potions: [0, 1].map(() => ({ id: POTIONS[Math.floor(rng() * POTIONS.length)].id, price: price(45), sold: false })),
    removalPrice: price(75), removalUsed: false,
  };
}

const EVENTS = [
  {
    id: 'ember-shrine', icon: '⛩️', title: 'Ember Shrine',
    text: 'A shrine of banked coals hums with old warmth. An offering bowl waits.',
    options: [
      { label: 'Offer 40 gold — gain a relic', apply(rng) {
        if (run.gold < 40) return 'You cannot afford the offering.';
        run.gold -= 40; const r = gainRelic(randomUnownedRelic(rng));
        return r ? `The coals flare. You receive ${r.icon} ${r.name}.` : 'The coals flare, but you already carry every relic.';
      } },
      { label: 'Warm your hands — heal 15 HP', apply() { run.hp = Math.min(run.maxHp, run.hp + 15); return 'Warmth seeps into your bones. +15 HP.'; } },
      { label: 'Walk away', apply: () => 'The shrine dims behind you.' },
    ],
  },
  {
    id: 'fallen-knight', icon: '⚔️', title: 'The Fallen Knight',
    text: 'A knight of the old order lies in the ash, pack still strapped on.',
    options: [
      { label: 'Search the pack — gain a card, lose 6 HP to a trap', apply(rng) {
        run.hp = Math.max(1, run.hp - 6);
        const id = generateCardRewards(rng, true)[0];
        run.deck.push(makeCardInstance(id)); run.stats.cardsCollected += 1;
        return `A needle trap bites (−6 HP), but you claim ${CARDS_BY_ID[id].name}.`;
      } },
      { label: 'Take the coin purse — gain 70 gold', apply() { run.gold += 70; run.stats.goldEarned += 70; return '+70 gold. The knight will not miss it.'; } },
      { label: 'Bury them — heal 10 HP', apply() { run.hp = Math.min(run.maxHp, run.hp + 10); return 'A quiet moment. +10 HP.'; } },
    ],
  },
  {
    id: 'cursed-idol', icon: '🗿', title: 'Cursed Idol',
    text: 'An idol of black glass. Its eyes follow you. Riches glitter at its feet.',
    options: [
      { label: 'Grab the riches — gain 120 gold and a Curse', apply() {
        run.gold += 120; run.stats.goldEarned += 120;
        run.deck.push(makeCardInstance('ashen-curse'));
        return '+120 gold. Something cold settles in your pack… (Ashen Curse added)';
      } },
      { label: 'Smash it — gain a relic, lose 10 HP', apply(rng) {
        run.hp = Math.max(1, run.hp - 10);
        const r = gainRelic(randomUnownedRelic(rng));
        return r ? `Shards fly (−10 HP). Inside: ${r.icon} ${r.name}.` : 'Shards fly (−10 HP). Nothing inside.';
      } },
      { label: 'Leave it be', apply: () => 'Its eyes follow you out.' },
    ],
  },
  {
    id: 'wandering-smith', icon: '🔨', title: 'Wandering Smith',
    text: 'A smith with a portable forge offers to temper one of your cards.',
    options: [
      { label: 'Upgrade a random card', apply(rng) {
        const options = run.deck.filter((c) => !c.up && CARDS_BY_ID[c.id].type !== 'curse');
        if (!options.length) return 'Nothing left to temper.';
        const card = options[Math.floor(rng() * options.length)];
        card.up = true; return `${cardName(card)} rings true. Upgraded!`;
      } },
      { label: 'Sell scrap — gain 50 gold', apply() { run.gold += 50; run.stats.goldEarned += 50; return '+50 gold.'; } },
    ],
  },
  {
    id: 'ash-storm', icon: '🌪️', title: 'Ash Storm',
    text: 'A wall of ash rolls down the slope, hiding shapes that glitter.',
    options: [
      { label: 'Push through — lose 8 HP, gain 2 potions', apply(rng) {
        run.hp = Math.max(1, run.hp - 8);
        const got = [gainPotion(rng), gainPotion(rng)].filter(Boolean);
        return `−8 HP. You emerge clutching ${got.length ? got.map((p) => p.name).join(' and ') : 'nothing — your potion belt is full'}.`;
      } },
      { label: 'Shelter — heal 12 HP', apply() { run.hp = Math.min(run.maxHp, run.hp + 12); return 'You rest until it passes. +12 HP.'; } },
    ],
  },
  {
    id: 'gambling-imp', icon: '🎲', title: 'Gambling Imp',
    text: '"Double or nothing, knight?" The imp rattles a cup of bone dice.',
    options: [
      { label: 'Bet 50 gold', apply(rng) {
        if (run.gold < 50) return 'The imp laughs at your empty purse.';
        if (rng() < 0.55) { run.gold += 50; run.stats.goldEarned += 50; return 'You win! +50 gold.'; }
        run.gold -= 50; return 'Snake eyes. −50 gold.';
      } },
      { label: 'Decline', apply: () => '"Coward," it squeaks, delighted.' },
    ],
  },
];

// ---------------- rendering ----------------

function render() {
  const views = { title: titleHtml, map: mapHtml, battle: battleHtml, reward: rewardHtml,
    rest: restHtml, shop: shopHtml, event: eventHtml, summary: summaryHtml };
  app.innerHTML = (views[screen] || titleHtml)() + (modal ? modalHtml() : '');
  bindTopBar();
}

function bindTopBar() {
  app.querySelectorAll('[data-action="deck"]').forEach((b) => b.onclick = () => { modal = { kind: 'deck' }; render(); });
  app.querySelectorAll('[data-action="mute"]').forEach((b) => b.onclick = () => { toggleMute(); render(); });
  app.querySelectorAll('[data-potion]').forEach((b) => b.onclick = () => drinkPotion(Number(b.dataset.potion)));
}

function titleHtml() {
  const saved = shotMode ? null : loadRun();
  const ascButtons = [0, 1, 2, 3, 4, 5].map((level) => {
    const unlocked = level <= meta.ascensionUnlocked;
    return `<button type="button" class="asc-btn${chosenAscension === level ? ' chosen' : ''}" data-asc="${level}" ${unlocked ? '' : 'disabled'}
      title="${esc(ASCENSION_RULES[level])}${unlocked ? '' : ' (win a run to unlock)'}">${level === 0 ? 'Base' : `A${level}`}${unlocked ? '' : ' 🔒'}</button>`;
  }).join('');
  return `<main class="screen title-screen">
    <div class="title-embers" aria-hidden="true">${'✦'.repeat(24)}</div>
    <h1 class="game-title">EMBERFALL</h1>
    <p class="tagline">A roguelike deckbuilder. Climb the burning mountain, forge a deck of
      ${CARD_POOL.length - 1} cards, and dethrone the Ashen Sovereign.</p>
    <div class="title-stats">
      <span>🏃 Runs <b>${meta.runs}</b></span><span>🏆 Victories <b>${meta.victories}</b></span>
      <span>🏔️ Best floor <b>${meta.bestFloor}</b></span><span>⬆️ Ascension unlocked <b>${meta.ascensionUnlocked}</b></span>
    </div>
    <div class="asc-row"><span>Ascension</span>${ascButtons}</div>
    <p class="asc-rule">${esc(ASCENSION_RULES[chosenAscension])}</p>
    <div class="title-actions">
      ${saved ? '<button type="button" class="big-btn primary" data-action="continue">▶ Continue Run</button>' : ''}
      <button type="button" class="big-btn ${saved ? '' : 'primary'}" data-action="new-run">🔥 New Run</button>
      <button type="button" class="big-btn" data-action="help">📖 How to Play</button>
    </div>
    ${showHelp ? `<section class="help-panel">
      <h2>How to play</h2>
      <p>Pick a glowing room on the map and climb 15 floors to the boss. In battle you draw
      5 cards and get <b>3 Energy</b> each turn. Click a card to play it — attacks and hexes
      then ask you to click a target enemy. The icon above each enemy is its <b>intent</b>:
      ⚔️ attack, 🛡️ defend, 💪 buff, ☠️ debuff, ✨ summon. Block absorbs damage and fades
      after a round; Vulnerable targets take 50% more damage, Weak attackers deal 25% less,
      Poison and Burn drain HP through Block.</p>
      <p>After battles, draft 1 of 3 cards or skip. Elites drop relics. Rest to heal or upgrade,
      shop to buy and thin your deck, and mind the events — every choice costs something.
      Keys: <b>1–9</b> select a card, <b>E</b> or <b>Space</b> ends the turn, <b>Esc</b> cancels targeting.
      Your run saves after every room.</p>
    </section>` : ''}
  </main>`;
}

function mapHtml() {
  const reachable = new Set(reachableNodeIds(map, run.currentNodeId));
  const visited = new Set(run.visited);
  const pos = (node) => ({ x: node.cols === 1 ? 50 : 12 + (node.col / (node.cols - 1)) * 76, y: 94.5 - node.floor * (89 / 14) });
  let lines = '';
  for (const node of map.nodes) {
    for (const nextId of node.next) {
      const a = pos(node); const b = pos(map.byId[nextId]);
      const taken = visited.has(node.id) && visited.has(nextId);
      const open = node.id === run.currentNodeId && reachable.has(nextId);
      lines += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="map-line${taken ? ' taken' : ''}${open ? ' open' : ''}"/>`;
    }
  }
  const nodes = map.nodes.map((node) => {
    const p = pos(node);
    const state = node.id === run.currentNodeId ? 'current' : reachable.has(node.id) ? 'reachable' : visited.has(node.id) ? 'visited' : '';
    return `<button type="button" class="map-node type-${node.type} ${state}" style="left:${p.x}%;top:${p.y}%"
      data-node="${node.id}" ${reachable.has(node.id) ? '' : 'disabled'}
      title="Floor ${node.floor + 1} — ${ROOM_NAMES[node.type]}">${ROOM_ICONS[node.type]}</button>`;
  }).join('');
  const legend = Object.entries(ROOM_NAMES).map(([type, name]) =>
    `<div class="legend-row"><span class="legend-icon type-${type}">${ROOM_ICONS[type]}</span> ${name}</div>`).join('');
  return `${topBarHtml(run, { muted: isMuted() })}
  <main class="screen map-screen">
    <aside class="map-side">
      <h2>The Burning Mountain</h2>
      <p class="map-message">${esc(message || 'Choose the next room.')}</p>
      ${legend}
      <p class="map-hint">Glowing rooms are reachable. The boss waits at the summit — floor 15.</p>
      <div class="deck-summary">🂠 ${run.deck.length} cards · ${run.relics.length} relics · ${run.potions.length} potions</div>
    </aside>
    <section class="map-board">
      <svg class="map-lines" viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>
      ${nodes}
      <div class="map-you" style="left:${run.currentNodeId ? pos(map.byId[run.currentNodeId]).x : 50}%;top:${run.currentNodeId ? pos(map.byId[run.currentNodeId]).y : 99}%">🧝</div>
    </section>
  </main>`;
}

function battleHtml() {
  const c = combat;
  const hand = c.hand.map((instance, i) => {
    const def = CARDS_BY_ID[instance.id];
    const playable = def.type !== 'curse' && def.cost <= c.energy && !c.over;
    const fan = (i - (c.hand.length - 1) / 2) * 4;
    return `<div class="hand-slot" style="--fan:${fan}deg;--lift:${Math.abs(i - (c.hand.length - 1) / 2) * 3}px">
      ${cardHtml(instance, { index: i, playable, selected: selectedCard === i, dataAttrs: `data-card="${i}"` })}</div>`;
  }).join('');
  const bossRoom = c.roomType === 'boss';
  return `${topBarHtml(run, { muted: isMuted(), potionsUsable: !c.over })}
  <main class="screen battle-screen${bossRoom ? ' boss-room' : ''}">
    <div class="battle-banner">${bossRoom ? '👑 THE ASHEN SOVEREIGN' : c.roomType === 'elite' ? '💀 ELITE BATTLE' : `⚔️ Floor ${run.floor + 1} — Turn ${c.turn}`}
      ${selectedCard !== null ? '<span class="target-hint">Choose a target enemy (Esc to cancel)</span>' : ''}</div>
    <section class="battlefield">
      ${playerHtml(c)}
      <div class="versus">VS</div>
      <div class="enemies">${c.enemies.map((e, i) => enemyHtml(e, { index: i, targetable: selectedCard !== null })).join('')}</div>
    </section>
    ${message ? `<div class="battle-message">${esc(message)}</div>` : ''}
    <section class="battle-controls">
      <button type="button" class="pile" data-pile="draw" title="View draw pile">🂠<span>${c.drawPile.length}</span><small>Draw</small></button>
      <div class="energy-orb" title="Energy: spend it to play cards, refills each turn">
        <b>${c.energy}</b><small>/ ${c.maxEnergy}</small><span>ENERGY</span></div>
      <div class="hand">${hand || '<div class="hand-empty">No cards in hand</div>'}</div>
      <button type="button" class="pile" data-pile="discard" title="View discard pile">♻️<span>${c.discardPile.length}</span><small>Discard</small></button>
      <button type="button" class="pile" data-pile="exhaust" title="View exhaust pile">🔥<span>${c.exhaustPile.length}</span><small>Exhaust</small></button>
      <button type="button" class="end-turn" data-action="end-turn" ${c.over ? 'disabled' : ''}>End Turn ⏭️<small>E</small></button>
    </section>
  </main>`;
}

function rewardHtml() {
  const relic = reward.relicId ? RELICS_BY_ID[reward.relicId] : null;
  const potion = reward.potionId ? POTIONS.find((p) => p.id === reward.potionId) : null;
  return `${topBarHtml(run, { muted: isMuted() })}
  <main class="screen reward-screen">
    <h2>${reward.elite ? '💀 Elite Vanquished!' : '⚔️ Victory!'}</h2>
    <p class="reward-loot">Loot: <b class="gold">🪙 +${reward.gold} gold</b>
      ${relic ? ` · <span title="${esc(relic.desc)}">${relic.icon} <b>${esc(relic.name)}</b> — ${esc(relic.desc)}</span>` : ''}
      ${potion ? ` · <span title="${esc(potion.desc)}">${potion.icon} ${esc(potion.name)}</span>` : ''}</p>
    <p>Choose a card to add to your deck, or skip to keep it lean:</p>
    <div class="reward-cards">${reward.cards.map((id, i) =>
      cardHtml(makeCardInstance(id), { dataAttrs: `data-reward="${i}"` })).join('')}</div>
    <button type="button" class="big-btn" data-action="skip-reward">Skip — take no card</button>
  </main>`;
}

function restHtml() {
  const healPct = run.ascension >= 3 ? 0.2 : 0.3;
  const healAmount = Math.round(run.maxHp * healPct) + (run.relics.includes('restful-blanket') ? 15 : 0);
  const upgradable = run.deck.map((c, i) => ({ c, i })).filter(({ c }) => !c.up && CARDS_BY_ID[c.id].type !== 'curse');
  return `${topBarHtml(run, { muted: isMuted() })}
  <main class="screen room-screen">
    <h2>🔥 Rest Site</h2>
    <p>A sheltered ledge. The embers here are gentle, for once. Choose one:</p>
    ${upgrading ? `<p>Choose a card to upgrade:</p>
      <div class="card-grid">${upgradable.map(({ c, i }) => cardHtml(c, { small: true, dataAttrs: `data-upgrade="${i}"` })).join('') || '<p>Every card is already upgraded.</p>'}</div>
      <button type="button" class="big-btn" data-action="cancel-upgrade">Back</button>`
    : `<div class="choice-row">
        <button type="button" class="choice-card" data-action="rest-heal">🛏️<b>Rest</b><span>Heal ${healAmount} HP (${Math.round(healPct * 100)}%${run.relics.includes('restful-blanket') ? ' + blanket' : ''})</span></button>
        <button type="button" class="choice-card" data-action="rest-upgrade">🔨<b>Smith</b><span>Upgrade a card in your deck</span></button>
      </div>`}
  </main>`;
}

function shopHtml() {
  const item = (inner, attrs, sold, price) => `<div class="shop-item${sold ? ' sold' : ''}">${inner}
    <button type="button" class="price-btn" ${attrs} ${sold || run.gold < price ? 'disabled' : ''}>${sold ? 'Sold' : `🪙 ${price}`}</button></div>`;
  const relic = shop.relic.id ? RELICS_BY_ID[shop.relic.id] : null;
  return `${topBarHtml(run, { muted: isMuted() })}
  <main class="screen room-screen shop-screen">
    <h2>🛒 Ember Merchant</h2>
    <p>“Cards, relics, potions — everything must burn!” You have <b class="gold">🪙 ${run.gold}</b>.</p>
    <h3>Cards</h3>
    <div class="shop-row">${shop.cards.map((entry, i) =>
      item(cardHtml(makeCardInstance(entry.id), { small: true }), `data-buy-card="${i}"`, entry.sold, entry.price)).join('')}</div>
    <h3>Relic &amp; Potions</h3>
    <div class="shop-row">
      ${relic ? item(`<div class="shop-relic" title="${esc(relic.desc)}"><span>${relic.icon}</span><b>${esc(relic.name)}</b><small>${esc(relic.desc)}</small></div>`,
        'data-buy-relic="1"', shop.relic.sold, shop.relic.price) : ''}
      ${shop.potions.map((entry, i) => {
        const p = POTIONS.find((x) => x.id === entry.id);
        return item(`<div class="shop-relic" title="${esc(p.desc)}"><span>${p.icon}</span><b>${esc(p.name)}</b><small>${esc(p.desc)}</small></div>`,
          `data-buy-potion="${i}"`, entry.sold, entry.price);
      }).join('')}
      ${item(`<div class="shop-relic"><span>✂️</span><b>Card Removal</b><small>Remove one card from your deck</small></div>`,
        'data-buy-removal="1"', shop.removalUsed, shop.removalPrice)}
    </div>
    ${removingCard ? `<p>Choose a card to remove forever:</p>
      <div class="card-grid">${run.deck.map((c, i) => cardHtml(c, { small: true, dataAttrs: `data-remove="${i}"` })).join('')}</div>` : ''}
    <button type="button" class="big-btn primary" data-action="leave-shop">Leave Shop →</button>
  </main>`;
}

function eventHtml() {
  const event = EVENTS.find((e) => e.id === eventState.eventId);
  return `${topBarHtml(run, { muted: isMuted() })}
  <main class="screen room-screen event-screen">
    <div class="event-icon">${event.icon}</div>
    <h2>${esc(event.title)}</h2>
    <p class="event-text">${esc(event.text)}</p>
    ${eventState.result ? `<p class="event-result">${esc(eventState.result)}</p>
      <button type="button" class="big-btn primary" data-action="leave-event">Continue →</button>`
    : `<div class="choice-column">${event.options.map((option, i) =>
        `<button type="button" class="choice-btn" data-event-option="${i}">${esc(option.label)}</button>`).join('')}</div>`}
  </main>`;
}

function summaryHtml() {
  const mins = Math.floor(summary.seconds / 60); const secs = summary.seconds % 60;
  return `<main class="screen summary-screen">
    <div class="summary-icon">${summary.victory ? '👑' : '💀'}</div>
    <h2>${summary.victory ? 'The Sovereign Falls!' : 'The Mountain Claims Another'}</h2>
    <p>${summary.victory
      ? `Emberfall cools for the first time in a century. Ascension ${Math.min(5, run.ascension + 1)} is now unlocked.`
      : 'Your ashes join the slopes. The deck, at least, was beautiful.'}</p>
    <div class="summary-grid">
      <div><b>${run.stats.floorsCleared}</b><span>Floors cleared</span></div>
      <div><b>${run.stats.slain}</b><span>Enemies slain</span></div>
      <div><b>${run.stats.cardsCollected}</b><span>Cards collected</span></div>
      <div><b>🪙 ${run.stats.goldEarned}</b><span>Gold earned</span></div>
      <div><b>${run.deck.length}</b><span>Final deck size</span></div>
      <div><b>${mins}:${String(secs).padStart(2, '0')}</b><span>Run time</span></div>
    </div>
    <button type="button" class="big-btn primary" data-action="new-run">🔥 New Run</button>
    <button type="button" class="big-btn" data-action="title">Title Screen</button>
  </main>`;
}

function modalHtml() {
  let title; let body;
  if (modal.kind === 'deck') {
    title = `🂠 Your Deck (${run.deck.length} cards)`;
    body = `<div class="card-grid">${groupedDeck(run.deck).map(({ instance, count }) =>
      `<div class="deck-entry">${cardHtml(instance, { small: true })}${count > 1 ? `<span class="deck-count">×${count}</span>` : ''}</div>`).join('')}</div>`;
  } else {
    const piles = { draw: combat.drawPile, discard: combat.discardPile, exhaust: combat.exhaustPile };
    const cards = piles[modal.kind] || [];
    title = `${modal.kind[0].toUpperCase() + modal.kind.slice(1)} pile (${cards.length})`;
    body = cards.length ? `<div class="card-grid">${shuffle(cards, makeRng(42)).map((c) => cardHtml(c, { small: true })).join('')}</div>`
      : '<p>Empty.</p>';
  }
  return `<div class="modal-backdrop" data-action="close-modal"><section class="modal" role="dialog" aria-label="${esc(title)}">
    <header><h3>${title}</h3><button type="button" class="top-btn" data-action="close-modal">✕ Close</button></header>${body}</section></div>`;
}

// ---------------- actions ----------------

function showEvents(events) {
  let bigHit = false;
  for (const event of events) {
    if (event.type === 'hit' || event.type === 'player-hit') {
      const anchor = event.type === 'player-hit'
        ? app.querySelector('.player-figure')
        : app.querySelector(`[data-enemy-uid="${event.uid}"] .enemy-figure`);
      if (anchor) {
        const floater = document.createElement('div');
        floater.className = 'damage-number';
        floater.textContent = `-${event.amount}`;
        anchor.appendChild(floater);
        setTimeout(() => floater.remove(), 950);
      }
      if (event.amount >= 15) bigHit = true;
      playSound(event.type === 'player-hit' ? 'hurt' : 'hit');
    }
    if (event.type === 'block') playSound('block');
    if (event.type === 'play') playSound('play');
    if (event.type === 'enemy-act') {
      const el = app.querySelector(`[data-enemy-uid="${event.uid}"]`);
      if (el) { el.classList.add('lunging'); setTimeout(() => el.classList.remove('lunging'), 450); }
    }
  }
  if (bigHit) { app.classList.add('shake'); setTimeout(() => app.classList.remove('shake'), 420); }
}

function afterCombatAction(events) {
  message = combat.log.slice(-1)[0] || '';
  if (combat.over) {
    render(); showEvents(events);
    setTimeout(finishBattle, shotMode ? 0 : 850);
  } else {
    persist(); render(); showEvents(events);
  }
}

function clickCard(index) {
  if (!combat || combat.over) return;
  const instance = combat.hand[index];
  if (!instance) return;
  const def = CARDS_BY_ID[instance.id];
  if (def.type === 'curse') { message = 'Ashen Curse cannot be played — it exhausts itself at end of turn.'; render(); return; }
  if (def.cost > combat.energy) { message = `Not enough Energy for ${def.name} (needs ${def.cost}).`; render(); return; }
  if (cardNeedsTarget(instance) && combat.enemies.length > 1) {
    selectedCard = selectedCard === index ? null : index;
    playSound('click'); render(); return;
  }
  const eventsStart = combat.events.length;
  const result = playCard(combat, index, 0, rngFor(31));
  if (!result.ok) { message = result.reason; render(); return; }
  selectedCard = null;
  afterCombatAction(combat.events.slice(eventsStart));
}

function clickEnemy(index) {
  if (selectedCard === null || !combat) return;
  const eventsStart = combat.events.length;
  const result = playCard(combat, selectedCard, index, rngFor(37));
  if (!result.ok) { message = result.reason; render(); return; }
  selectedCard = null;
  afterCombatAction(combat.events.slice(eventsStart));
}

function doEndTurn() {
  if (!combat || combat.over) return;
  selectedCard = null;
  const eventsStart = combat.events.length;
  const slainBefore = combat.slain;
  endTurn(combat, rngFor(41));
  if (combat.slain > slainBefore) playSound('death');
  afterCombatAction(combat.events.slice(eventsStart));
}

function drinkPotion(index) {
  if (screen !== 'battle' || !combat || combat.over) return;
  const [potionId] = run.potions.splice(index, 1);
  const eventsStart = combat.events.length;
  usePotion(combat, potionId, rngFor(43));
  playSound('reward');
  afterCombatAction(combat.events.slice(eventsStart));
}

function backToMap(text) {
  screen = 'map'; message = text || 'Choose the next room.';
  combat = null; reward = null; shop = null; eventState = null;
  persist(); render();
}

app.addEventListener('click', (event) => {
  const target = event.target.closest('[data-action],[data-node],[data-card],[data-enemy-index],[data-reward],[data-pile],[data-upgrade],[data-remove],[data-buy-card],[data-buy-potion],[data-buy-relic],[data-buy-removal],[data-event-option],[data-asc]');
  if (!target) return;
  const d = target.dataset;
  if (d.asc !== undefined) { chosenAscension = Number(d.asc); playSound('click'); render(); return; }
  if (d.node) {
    const node = map.byId[d.node];
    if (node && reachableNodeIds(map, run.currentNodeId).includes(node.id)) { playSound('click'); enterRoom(node); }
    return;
  }
  if (d.card !== undefined) { clickCard(Number(d.card)); return; }
  if (d.enemyIndex !== undefined && d.enemyIndex !== '') { clickEnemy(Number(d.enemyIndex)); return; }
  if (d.pile) { modal = { kind: d.pile }; render(); return; }
  if (d.reward !== undefined) {
    const id = reward.cards[Number(d.reward)];
    run.deck.push(makeCardInstance(id)); run.stats.cardsCollected += 1;
    playSound('reward'); backToMap(`${CARDS_BY_ID[id].name} added to your deck. Choose the next room.`);
    return;
  }
  if (d.upgrade !== undefined) {
    const card = run.deck[Number(d.upgrade)]; card.up = true; upgrading = false;
    playSound('reward'); backToMap(`${cardName(card)} upgraded at the rest site.`);
    return;
  }
  if (d.remove !== undefined) {
    const [removed] = run.deck.splice(Number(d.remove), 1);
    removingCard = false; shop.removalUsed = true;
    message = `${cardName(removed)} removed from your deck.`; persist(); render(); return;
  }
  if (d.buyCard !== undefined) {
    const entry = shop.cards[Number(d.buyCard)];
    if (run.gold >= entry.price && !entry.sold) {
      run.gold -= entry.price; entry.sold = true;
      run.deck.push(makeCardInstance(entry.id)); run.stats.cardsCollected += 1;
      playSound('coin'); persist(); render();
    } return;
  }
  if (d.buyPotion !== undefined) {
    const entry = shop.potions[Number(d.buyPotion)];
    if (run.gold >= entry.price && !entry.sold && run.potions.length < 3) {
      run.gold -= entry.price; entry.sold = true; run.potions.push(entry.id);
      playSound('coin'); persist(); render();
    } else if (run.potions.length >= 3) { message = 'Potion belt is full (3).'; render(); }
    return;
  }
  if (d.buyRelic !== undefined && shop.relic.id) {
    if (run.gold >= shop.relic.price && !shop.relic.sold) {
      run.gold -= shop.relic.price; shop.relic.sold = true;
      gainRelic(shop.relic.id); playSound('coin'); persist(); render();
    } return;
  }
  if (d.buyRemoval !== undefined) {
    if (run.gold >= shop.removalPrice && !shop.removalUsed) {
      run.gold -= shop.removalPrice; removingCard = true; playSound('coin'); persist(); render();
    } return;
  }
  if (d.eventOption !== undefined) {
    const ev = EVENTS.find((e) => e.id === eventState.eventId);
    eventState.result = ev.options[Number(d.eventOption)].apply(rngFor(53));
    if (run.hp <= 0) { endRun(false); return; }
    playSound('reward'); persist(); render(); return;
  }
  switch (d.action) {
    case 'new-run': playSound('click'); newRun(chosenAscension); break;
    case 'continue': {
      const saved = loadRun();
      if (saved) {
        ({ run, combat, screen, reward, shop, eventState } = saved);
        map = generateMap(run.seed); modal = null; selectedCard = null; render();
      } break;
    }
    case 'help': showHelp = !showHelp; render(); break;
    case 'title': screen = 'title'; render(); break;
    case 'deck': case 'mute': break; // wired in bindTopBar
    case 'close-modal': modal = null; render(); break;
    case 'end-turn': doEndTurn(); break;
    case 'skip-reward': backToMap('You leave the card behind. Choose the next room.'); break;
    case 'rest-heal': {
      const healPct = run.ascension >= 3 ? 0.2 : 0.3;
      const amount = Math.round(run.maxHp * healPct) + (run.relics.includes('restful-blanket') ? 15 : 0);
      run.hp = Math.min(run.maxHp, run.hp + amount);
      playSound('reward'); backToMap(`Rested and healed ${amount} HP. Choose the next room.`);
      break;
    }
    case 'rest-upgrade': upgrading = true; render(); break;
    case 'cancel-upgrade': upgrading = false; render(); break;
    case 'leave-shop': backToMap('The merchant waves a sooty hand. Choose the next room.'); break;
    case 'leave-event': backToMap('Onward, up the burning mountain.'); break;
    default: break;
  }
});

document.addEventListener('keydown', (event) => {
  if (modal && event.key === 'Escape') { modal = null; render(); return; }
  if (screen !== 'battle' || !combat) return;
  if (event.key >= '1' && event.key <= '9') clickCard(Number(event.key) - 1);
  else if (event.key === 'e' || event.key === 'E' || event.key === ' ') { event.preventDefault(); doEndTurn(); }
  else if (event.key === 'Escape') { selectedCard = null; render(); }
});

// ---------------- deterministic screenshot states ----------------

function stagedRun(seed) {
  run = {
    seed, ascension: 0, hp: 58, maxHp: 75, gold: 143, floor: 5,
    deck: [...starterDeckIds(), 'pyre-lance', 'flame-ward', 'venom-brand', 'stoked-fury', 'twin-cinders', 'insight']
      .map((id) => makeCardInstance(id)),
    relics: ['iron-plating', 'war-banner', 'blood-vial'],
    potions: ['fire-flask', 'energy-tonic'],
    currentNodeId: null, visited: [], rngCounter: 0, startedAt: Date.now(),
    stats: { floorsCleared: 5, slain: 9, cardsCollected: 16, goldEarned: 210 },
  };
  map = generateMap(seed);
}

function stageShot(kind, seed) {
  stagedRun(seed);
  const rng = makeRng(seed * 1000 + 17);
  if (kind === 'map') {
    // Walk a real path to floor 6 so visited + reachable states are honest.
    let node = map.floors[0][1] || map.floors[0][0];
    run.visited = [node.id];
    while (node.floor < 6) {
      node = map.byId[node.next[Math.floor(rng() * node.next.length)]];
      run.visited.push(node.id);
    }
    run.currentNodeId = node.id; run.floor = node.floor;
    message = 'Seven floors climbed. Glowing rooms are within reach — choose the next step toward the summit.';
    screen = 'map';
  } else if (kind === 'reward') {
    run.floor = 6; run.gold = 229;
    reward = { gold: 86, cards: ['meteor-fall', 'venom-glands', 'flame-ward'], relicId: 'energy-coil', potionId: 'strength-elixir', elite: true };
    run.relics.push('energy-coil'); run.potions.push('strength-elixir');
    screen = 'reward';
  } else {
    const boss = kind === 'boss';
    if (boss) {
      run.floor = 14; run.hp = 64; run.maxHp = 87; run.gold = 312;
      run.relics = ['iron-plating', 'war-banner', 'ember-heart', 'energy-coil', 'phoenix-feather'];
      run.potions = ['healing-draught', 'fire-flask', 'strength-elixir'];
      run.deck.push(...['meteor-fall', 'dragons-breath', 'ember-core', 'inferno-veil'].map((id) => makeCardInstance(id, true)));
    }
    combat = createCombat({
      deck: run.deck, hp: run.hp, maxHp: run.maxHp, relics: run.relics,
      enemyIds: boss ? ['ashen-sovereign'] : ['ember-wolf', 'hex-sprite'],
      floor: run.floor, rng, ascension: 0,
    });
    combat.roomType = boss ? 'boss' : 'battle';
    combat.turn = boss ? 6 : 3;
    combat.player.block = boss ? 14 : 9;
    combat.player.str = boss ? 3 : 2;
    combat.player.dex = 1;
    if (boss) {
      const sovereign = combat.enemies[0];
      sovereign.hp = Math.round(sovereign.maxHp * 0.42);
      sovereign.phaseTwo = true;
      sovereign.pattern = [{ kind: 'attack', dmg: 10, hits: 3 }];
      sovereign.intentIndex = 0; sovereign.burn = 4; sovereign.vuln = 1;
      combat.maxEnergy = 4; combat.energy = 4;
      combat.powers = [makeCardInstance('ember-core'), makeCardInstance('ash-mantle', true)];
      combat.hand = ['meteor-fall', 'dragons-breath', 'inferno-veil', 'thousand-sparks', 'phoenix-heart']
        .map((id) => makeCardInstance(id, id !== 'thousand-sparks'));
    } else {
      const [wolf, sprite] = combat.enemies;
      wolf.hp = Math.round(wolf.maxHp * 0.62); wolf.intentIndex = 0; wolf.burn = 2;
      sprite.hp = Math.round(sprite.maxHp * 0.8); sprite.intentIndex = 1; sprite.poison = 3; sprite.vuln = 1;
      combat.powers = [makeCardInstance('ash-mantle')];
      combat.hand = ['pyre-lance', 'flame-ward', 'twin-cinders', 'venom-brand', 'stoked-fury']
        .map((id) => makeCardInstance(id, id === 'flame-ward'));
    }
    combat.drawPile = run.deck.slice(0, boss ? 9 : 8).map((c) => ({ ...c }));
    combat.discardPile = run.deck.slice(0, boss ? 5 : 3).map((c) => ({ ...c }));
    combat.exhaustPile = [makeCardInstance('stoke')];
    message = boss ? 'The Sovereign enrages — 36 damage incoming. Spend it all!' : 'Burn and poison are ticking. Finish the wolf first.';
    screen = 'battle';
  }
  render();
}

if (shotMode) stageShot(shotMode, shotSeed);
else render();
