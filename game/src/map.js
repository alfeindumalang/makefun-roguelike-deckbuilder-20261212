// The branching room map: 7 columns of rooms plus a boss column at the end. Each room links
// to one or two rooms in the next column, so every path the player can take is visible and
// every room is reachable. Room types: battle, elite, rest (heal or upgrade), event (a choice),
// shop (buy cards), boss (the run ends here).
import { MAP } from './config.js';
import { ENEMY_DEFS, NORMAL_POOL } from './enemies.js';
import { randInt, randPick, shuffled } from './random.js';

/** The room type of each slot: column 1..6, row 0..2. The boss always sits alone in column 7. */
const COLUMN_TYPES = [
  ['battle', 'battle', 'battle'],
  ['battle', 'event', 'battle'],
  ['battle', 'shop', 'battle'],
  ['rest', 'battle', 'battle'],
  ['elite', 'battle', 'battle'],
  ['battle', 'event', 'rest'],
];

/** Build a fresh map from `rng`. Returns { nodes, byId, startId }. */
export function generateMap(rng) {
  const nodes = [];
  const byId = {};
  for (let col = 1; col <= 6; col += 1) {
    const types = shuffled(rng, COLUMN_TYPES[col - 1]);
    for (let row = 0; row < MAP.rows; row += 1) {
      const node = {
        id: `c${col}r${row}`,
        col,
        row,
        type: types[row],
        next: [],
        done: false,
      };
      nodes.push(node);
      byId[node.id] = node;
    }
  }
  const boss = { id: 'c7r1', col: 7, row: 1, type: 'boss', next: [], done: false };
  nodes.push(boss);
  byId[boss.id] = boss;

  // Link each room forward to a room in the next column, never more than one row away.
  for (let col = 1; col <= 6; col += 1) {
    for (let row = 0; row < MAP.rows; row += 1) {
      const node = byId[`c${col}r${row}`];
      const targets = [];
      for (let dr = -1; dr <= 1; dr += 1) {
        const nr = row + dr;
        if (nr < 0 || nr >= MAP.rows) continue;
        if (col === 7 - 1 && nr !== 1) continue;
        targets.push(byId[`c${col + 1}r${nr}`]);
      }
      const first = randPick(rng, targets);
      node.next.push(first.id);
      if (rng() < 0.55) {
        const second = randPick(rng, targets);
        if (second.id !== first.id) node.next.push(second.id);
      }
    }
  }
  // Every room past the first column needs at least one room leading into it.
  for (let col = 2; col <= 7; col += 1) {
    for (let row = 0; row < MAP.rows; row += 1) {
      if (col === 7 && row !== 1) continue;
      const node = byId[`c${col}r${row}`];
      const hasIncoming = nodes.some((n) => n.col === col - 1 && n.next.includes(node.id));
      if (!hasIncoming) {
        const parent = byId[`c${col - 1}r${row}`];
        if (!parent.next.includes(node.id)) parent.next.push(node.id);
      }
    }
  }
  return { nodes, byId, startId: null };
}

/** The rooms the player may enter next: every room of column 1, or the links of the current room. */
export function availableNodes(map, currentId) {
  if (!currentId) return map.nodes.filter((n) => n.col === 1);
  const current = map.byId[currentId];
  if (!current) return [];
  return current.next.map((id) => map.byId[id]);
}

/** Which enemies guard a room: one or two normals, an elite plus a normal, or the boss. */
export function encounterFor(node, rng) {
  if (node.type === 'boss') return ['naga-rimba'];
  if (node.type === 'elite') return ['rasksasa-batu', randPick(rng, NORMAL_POOL)];
  const count = node.col >= 4 && rng() < 0.5 ? 2 : 1;
  const pool = shuffled(rng, NORMAL_POOL);
  const picked = pool.slice(0, count);
  // Later columns hit harder: the second enemy is never the weakest one.
  if (count === 2 && node.col >= 5) picked[1] = randPick(rng, ['siluman-akar', 'jin-sungai', 'babi-hutan']);
  return picked;
}

/** Gold for winning a fight in this room. */
export function goldFor(node, rng) {
  if (node.type === 'boss') return 0;
  if (node.type === 'elite') return randInt(rng, 30, 45);
  return randInt(rng, 12, 25);
}

/** Hit points of a fresh enemy instance, scaled a little by how deep the run has gone. */
export function enemyHp(defId, col, rng) {
  const def = ENEMY_DEFS[defId];
  const base = randInt(rng, def.hp[0], def.hp[1]);
  return base + Math.max(0, col - 1) * (def.boss || def.elite ? 0 : 1);
}
