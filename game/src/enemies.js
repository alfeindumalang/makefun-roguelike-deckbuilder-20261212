// The creatures of the rimba. Each definition carries a hit-point range and a pattern: the
// list of intents the enemy cycles through, one per turn, so its next move is always readable.
// Intent kinds: attack (damage, `hits` times), block (gains block), buff (gains strength),
// debuff (weak / vulnerable / poison on the hero), attack-debuff (damage plus a debuff).
export const ENEMY_DEFS = {
  'siluman-akar': {
    name: 'Siluman Akar',
    color: '#7fae5a',
    glyph: 'akar',
    hp: [24, 30],
    pattern: [
      { kind: 'attack', value: 7 },
      { kind: 'block', value: 6 },
      { kind: 'attack', value: 9 },
      { kind: 'debuff', debuff: 'vulnerable', value: 1 },
    ],
  },
  'kera-rimba': {
    name: 'Kera Rimba',
    color: '#c98f4a',
    glyph: 'kera',
    hp: [18, 22],
    pattern: [
      { kind: 'attack', value: 4, hits: 2 },
      { kind: 'buff', value: 2 },
      { kind: 'attack', value: 6 },
    ],
  },
  'ular-daun': {
    name: 'Ular Daun',
    color: '#5dbb6a',
    glyph: 'ular',
    hp: [16, 20],
    pattern: [
      { kind: 'attack-debuff', value: 5, debuff: 'poison', debuffValue: 3 },
      { kind: 'attack', value: 7 },
      { kind: 'debuff', debuff: 'weak', value: 1 },
    ],
  },
  'jin-sungai': {
    name: 'Jin Sungai',
    color: '#5aa9e6',
    glyph: 'jin',
    hp: [26, 32],
    pattern: [
      { kind: 'attack-debuff', value: 7, debuff: 'poison', debuffValue: 2 },
      { kind: 'block', value: 8 },
      { kind: 'attack', value: 10 },
      { kind: 'buff', value: 2 },
    ],
  },
  'babi-hutan': {
    name: 'Babi Hutan',
    color: '#a8763e',
    glyph: 'babi',
    hp: [30, 36],
    pattern: [
      { kind: 'attack', value: 6 },
      { kind: 'attack', value: 11 },
      { kind: 'block', value: 7 },
    ],
  },
  'rasksasa-batu': {
    name: 'Raksasa Batu Kali',
    color: '#8b93a3',
    glyph: 'batu',
    hp: [52, 58],
    elite: true,
    pattern: [
      { kind: 'attack', value: 12 },
      { kind: 'block', value: 12 },
      { kind: 'buff', value: 2 },
      { kind: 'attack', value: 8, hits: 2 },
    ],
  },
  'naga-rimba': {
    name: 'Naga Rimba',
    color: '#b8452f',
    glyph: 'naga',
    hp: [82, 88],
    boss: true,
    pattern: [
      { kind: 'attack', value: 11 },
      { kind: 'attack-debuff', value: 8, debuff: 'poison', debuffValue: 3 },
      { kind: 'block', value: 14 },
      { kind: 'buff', value: 3 },
      { kind: 'attack', value: 6, hits: 2 },
      { kind: 'attack', value: 15 },
    ],
  },
};

/** Normal enemies that can appear in a battle of the given map column (1-6). */
export const NORMAL_POOL = ['siluman-akar', 'kera-rimba', 'ular-daun', 'jin-sungai', 'babi-hutan'];

/** Short readable label for an intent, shown in the bubble above the enemy. */
export function intentLabel(intent) {
  switch (intent.kind) {
    case 'attack':
      return intent.hits > 1 ? `SERANG ${intent.value}x${intent.hits}` : `SERANG ${intent.value}`;
    case 'attack-debuff':
      return `SERANG ${intent.value} + RACUN`;
    case 'block':
      return `BLOK ${intent.value}`;
    case 'buff':
      return `KUAT +${intent.value}`;
    case 'debuff':
      if (intent.debuff === 'poison') return `RACUN ${intent.value}`;
      if (intent.debuff === 'weak') return 'LEMAH';
      return 'RENTAN';
    default:
      return '?';
  }
}
