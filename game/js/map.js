// Emberfall run map: a branching climb of 15 floors ending in the boss.
// Pure logic (seeded RNG in, plain data out) so Node tests can import it.

/** Deterministic RNG (mulberry32). Same seed, same run. */
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(array, rng) {
  const out = [...array];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const FLOORS = 15; // floors 0..13 of rooms, floor 14 is the boss
export const ROOM_ICONS = { battle: '⚔️', elite: '💀', rest: '🔥', shop: '🛒', event: '❓', boss: '👑' };
export const ROOM_NAMES = { battle: 'Battle', elite: 'Elite', rest: 'Rest Site', shop: 'Shop', event: 'Event', boss: 'Boss' };

function pickRoomType(floor, rng) {
  if (floor === 0) return 'battle';
  if (floor === FLOORS - 2) return 'rest'; // a breather before the boss
  if (floor === 7) return rng() < 0.5 ? 'rest' : 'shop';
  const roll = rng();
  if (floor >= 4 && roll < 0.14) return 'elite';
  if (roll < 0.26) return 'event';
  if (roll < 0.36) return 'rest';
  if (roll < 0.46) return 'shop';
  return 'battle';
}

/**
 * Generate the map. Every node on floor f links to 1-2 nodes on floor f+1,
 * and every node (except floor 0) has at least one incoming link, so a
 * connected path from any start to the boss always exists.
 */
export function generateMap(seed) {
  const rng = makeRng(seed);
  const floors = [];
  for (let floor = 0; floor < FLOORS; floor++) {
    if (floor === FLOORS - 1) {
      floors.push([{ id: `f${floor}n0`, floor, col: 0, cols: 1, type: 'boss', next: [] }]);
      continue;
    }
    const cols = 3 + Math.floor(rng() * 2); // 3-4 rooms per floor
    const row = [];
    for (let col = 0; col < cols; col++) {
      row.push({ id: `f${floor}n${col}`, floor, col, cols, type: pickRoomType(floor, rng), next: [] });
    }
    // Guarantee each floor offers a fight and (from floor 4) a chance at an elite path.
    if (!row.some((n) => n.type === 'battle' || n.type === 'elite')) row[0].type = 'battle';
    floors.push(row);
  }
  for (let floor = 0; floor < FLOORS - 1; floor++) {
    const row = floors[floor];
    const nextRow = floors[floor + 1];
    const xOf = (node) => (node.cols === 1 ? 0.5 : node.col / (node.cols - 1));
    for (const node of row) {
      const sorted = [...nextRow].sort((a, b) => Math.abs(xOf(a) - xOf(node)) - Math.abs(xOf(b) - xOf(node)));
      node.next = [sorted[0].id];
      if (sorted[1] && rng() < 0.55) node.next.push(sorted[1].id);
    }
    // No orphan rooms: anything unreachable gets a link from its nearest neighbour below.
    for (const target of nextRow) {
      if (!row.some((n) => n.next.includes(target.id))) {
        const nearest = [...row].sort((a, b) => Math.abs(xOf(a) - xOf(target)) - Math.abs(xOf(b) - xOf(target)))[0];
        nearest.next.push(target.id);
      }
    }
  }
  const nodes = floors.flat();
  return { seed, floors, nodes, byId: Object.fromEntries(nodes.map((n) => [n.id, n])) };
}

/** Node ids the player may move to: floor 0 at the start, else outgoing links. */
export function reachableNodeIds(map, currentNodeId) {
  if (!currentNodeId) return map.floors[0].map((n) => n.id);
  const current = map.byId[currentNodeId];
  return current ? [...current.next] : [];
}

/** True when some path leads from the start floor to the boss (test helper). */
export function hasPathToBoss(map) {
  const bossId = map.floors[FLOORS - 1][0].id;
  const seen = new Set(map.floors[0].map((n) => n.id));
  const queue = [...seen];
  while (queue.length) {
    const node = map.byId[queue.shift()];
    if (node.id === bossId) return true;
    for (const nextId of node.next) {
      if (!seen.has(nextId)) { seen.add(nextId); queue.push(nextId); }
    }
  }
  return false;
}
