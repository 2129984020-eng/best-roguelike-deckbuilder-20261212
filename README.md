# 🔥 Emberfall — a roguelike deckbuilder

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/2129984020-eng/best-roguelike-deckbuilder-20261212/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/2129984020-eng/best-roguelike-deckbuilder-20261212/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

The mountain is burning, and something wearing a crown lit the match. In **Emberfall** you are the
Ember Knight, climbing 15 floors of branching rooms — battles, elites, rest sites, shops and strange
events — drafting a deck as you go, until you face the Ashen Sovereign in the caldera. Every run is a
new map, a new deck, and a new way to die beautifully.

## What's in the game

- **A branching run map** of 15 floors (battle / elite / rest / shop / event) ending in a boss room,
  with your taken path highlighted and reachable rooms glowing.
- **Turn-based card combat** against 1–3 enemies with clear intents (⚔️ attack, 🛡️ defend, 💪 buff,
  ☠️ debuff, ✨ summon), a fanned hand of 5, a big energy orb (3 per turn), draw / discard / exhaust
  piles you can inspect, damage numbers, screen shake and WebAudio sound effects with a mute toggle.
- **51 collectible cards** across attack / skill / power and common / uncommon / rare, every one with
  an upgraded `+` version. Damage, Block, draw, Energy, Strength, Dexterity, Vulnerable, Weak, Poison,
  Burn, multi-hit, area damage, Exhaust, Retain, Ethereal, curses and build-around powers. Card text
  is generated from the same numbers the engine applies, so it never lies.
- **The deckbuilding loop**: draft 1 of 3 cards (or skip) after each battle, better odds after elites;
  **14 relics** with real effects from elites, shops and events; 6 potions; rest to heal 30% or upgrade
  a card; a shop selling cards, a relic, potions and card removal; 6 events with real consequences.
- **16 enemies**: 13 normal types with distinct intent patterns, 2 elites, and a boss that enrages
  below half HP into a nastier pattern. Enemy HP and damage scale with floor.
- **Ascension 1–5** unlocks after victories, each adding a stated handicap (more enemy HP, more
  damage, weaker rests, a cursed start, tougher elites and boss).
- **Persistence**: your run saves to `localStorage` after every room — reload mid-run and continue.
  Lifetime stats (runs, victories, best floor) live on the title screen.
- Deterministic screenshot states: `?shot=battle&seed=7`, `?shot=map&seed=7`, `?shot=reward&seed=7`,
  `?shot=boss&seed=7`.

## Controls

Click a card to play it; attacks and hexes then ask you to click a target enemy. Keys **1–9** select
cards, **E** or **Space** ends the turn, **Esc** cancels targeting. Click potions to drink them,
piles to inspect them, and **Deck** in the top bar to view your whole deck grouped and sorted.

## Run it locally

No build step, no dependencies, no network requests — plain HTML/CSS/JS under `game/`.

```sh
node serve.ts
# then open http://localhost:8080
```

(Opening `game/index.html` through any static file server works too.)

## Handing it in

`main.ts` (Node standard library only) copies `game/` and `screenshots/` into the output directory
(`MAKEFUN_OUTPUT_DIR`, default `/output`) and writes `dossier.json` there using `buildDossier` from
`vendor/makefun-game.ts`, with the bounty's caps (text 163840 bytes, at most 4 screenshots of at most
262144 bytes, game at most 993 files / 50331648 bytes, paths at most 1000 bytes). On a refusal it
prints the reason to stderr and exits 1; on success it prints one line and exits 0, byte-identically
every run.

Source layout: `game/js/cards.js` (card pool, relics, potions), `enemies.js` (bestiary and intents),
`map.js` (seeded run-map generation), `combat.js` (the pure battle engine), `render.js` (DOM string
builders), `audio.js` (WebAudio effects), `save.js` (localStorage + ascension rules) and `main.js`
(run state and screens). The pure modules import cleanly in Node for testing.
