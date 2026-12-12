// Every card in Rimba Kartu. A definition holds the base numbers and the upgraded numbers;
// a card instance is just { id, upgraded } and the combat engine reads the right row.
// Types: attack (deals damage), skill (block, draw, heal, status), power (lasting strength/thorns).
// `icon` names the little vector glyph the renderer draws on the card face.
export const CARD_DEFS = {
  tebas: {
    name: 'Tebas',
    cost: 1,
    type: 'attack',
    icon: 'sword',
    text: 'Serang 6.',
    damage: 6,
    upgraded: { damage: 9, text: 'Serang 9.' },
  },
  'tebas-berat': {
    name: 'Tebas Berat',
    cost: 2,
    type: 'attack',
    icon: 'axe',
    text: 'Serang 12.',
    damage: 12,
    upgraded: { damage: 16, text: 'Serang 16.' },
  },
  'tusuk-akar': {
    name: 'Tusuk Akar',
    cost: 1,
    type: 'attack',
    icon: 'root',
    text: 'Serang 4. Musuh jadi Rentan 1.',
    damage: 4,
    vulnerable: 1,
    upgraded: { damage: 6, vulnerable: 2, text: 'Serang 6. Musuh jadi Rentan 2.' },
  },
  'serbu-daun': {
    name: 'Serbu Daun',
    cost: 1,
    type: 'attack',
    icon: 'leaf',
    text: 'Serang 3, dua kali.',
    damage: 3,
    hits: 2,
    upgraded: { damage: 4, hits: 2, text: 'Serang 4, dua kali.' },
  },
  'pukul-beruntun': {
    name: 'Pukul Beruntun',
    cost: 2,
    type: 'attack',
    icon: 'fist',
    text: 'Serang 4, tiga kali.',
    damage: 4,
    hits: 3,
    upgraded: { damage: 5, hits: 3, text: 'Serang 5, tiga kali.' },
  },
  'tendang-badai': {
    name: 'Tendang Badai',
    cost: 2,
    type: 'attack',
    icon: 'storm',
    text: 'Serang 9. Musuh jadi Lemah 1.',
    damage: 9,
    weak: 1,
    upgraded: { damage: 12, weak: 2, text: 'Serang 12. Musuh jadi Lemah 2.' },
  },
  'serang-balik': {
    name: 'Serang Balik',
    cost: 1,
    type: 'attack',
    icon: 'counter',
    text: 'Serang 5. Dapat Blok 5.',
    damage: 5,
    block: 5,
    upgraded: { damage: 7, block: 7, text: 'Serang 7. Dapat Blok 7.' },
  },
  'tusuk-kilau': {
    name: 'Tusuk Kilau',
    cost: 0,
    type: 'attack',
    icon: 'spark',
    text: 'Serang 3.',
    damage: 3,
    upgraded: { damage: 5, text: 'Serang 5.' },
  },
  'perisai-daun': {
    name: 'Perisai Daun',
    cost: 1,
    type: 'skill',
    icon: 'shield',
    text: 'Dapat Blok 7.',
    block: 7,
    upgraded: { block: 10, text: 'Dapat Blok 10.' },
  },
  'kulit-kayu': {
    name: 'Kulit Kayu',
    cost: 1,
    type: 'skill',
    icon: 'bark',
    text: 'Dapat Blok 10.',
    block: 10,
    upgraded: { block: 14, text: 'Dapat Blok 14.' },
  },
  'angin-segar': {
    name: 'Angin Segar',
    cost: 0,
    type: 'skill',
    icon: 'wind',
    text: 'Ambil 2 kartu.',
    draw: 2,
    upgraded: { draw: 3, text: 'Ambil 3 kartu.' },
  },
  fokus: {
    name: 'Fokus',
    cost: 1,
    type: 'skill',
    icon: 'eye',
    text: 'Ambil 2 kartu. Dapat Blok 3.',
    draw: 2,
    block: 3,
    upgraded: { draw: 3, block: 3, text: 'Ambil 3 kartu. Dapat Blok 3.' },
  },
  'racun-rimba': {
    name: 'Racun Rimba',
    cost: 1,
    type: 'skill',
    icon: 'drop',
    text: 'Musuh kena Racun 4.',
    poison: 4,
    upgraded: { poison: 6, text: 'Musuh kena Racun 6.' },
  },
  duri: {
    name: 'Duri Pelindung',
    cost: 1,
    type: 'power',
    icon: 'thorn',
    text: 'Dapat Duri 3.',
    thorns: 3,
    upgraded: { thorns: 5, text: 'Dapat Duri 5.' },
  },
  'semangat-rimba': {
    name: 'Semangat Rimba',
    cost: 1,
    type: 'power',
    icon: 'flame',
    text: 'Dapat Kekuatan 2.',
    strength: 2,
    upgraded: { strength: 3, text: 'Dapat Kekuatan 3.' },
  },
  sembuh: {
    name: 'Sembuh',
    cost: 1,
    type: 'skill',
    icon: 'heal',
    text: 'Pulih 6 HP.',
    heal: 6,
    upgraded: { heal: 9, text: 'Pulih 9 HP.' },
  },
};

/** The ids a fresh run starts with: 5 attacks, 4 blocks, 1 vulnerable applier. */
export const STARTER_DECK = [
  'tebas', 'tebas', 'tebas', 'tebas', 'tebas',
  'perisai-daun', 'perisai-daun', 'perisai-daun', 'perisai-daun',
  'tusuk-akar',
];

/** The ids the card reward can offer (the whole pool, starter cards included). */
export const REWARD_POOL = Object.keys(CARD_DEFS);

/** A fresh card instance for `id`. */
export function makeCard(id) {
  return { id, upgraded: false };
}

/** The effective numbers of a card instance: base row, or the upgraded row merged over it. */
export function cardStats(card) {
  const def = CARD_DEFS[card.id];
  if (!card.upgraded || !def.upgraded) return def;
  return { ...def, ...def.upgraded };
}

/** One-line summary used by the deck viewer and the log. */
export function cardLabel(card) {
  const def = CARD_DEFS[card.id];
  return def.name + (card.upgraded ? '+' : '');
}
