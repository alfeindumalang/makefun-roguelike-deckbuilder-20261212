// The run: everything that survives between rooms — the hero, the deck, gold, relics, the map
// and where the player stands on it. Pure data and small helpers; no drawing, no DOM.
import { HERO } from './config.js';
import { CARD_DEFS, REWARD_POOL, STARTER_DECK, makeCard } from './cards.js';
import { createRandom, randInt, randPick, shuffled } from './random.js';
import { generateMap } from './map.js';

export const RELIC_DEFS = {
  'kalung-daun': {
    name: 'Kalung Daun',
    text: 'Pulih 5 HP setelah tiap pertarungan.',
  },
  'taring-naga': {
    name: 'Taring Naga',
    text: 'Mulai tiap pertarungan dengan Kekuatan +2.',
  },
  'kantung-emas': {
    name: 'Kantung Emas',
    text: 'Dapat 15 emas setelah tiap pertarungan.',
  },
};

/** A fresh run for `seed`: hero, starter deck, gold, an empty relic shelf and a fresh map. */
export function createRun(seed) {
  const rng = createRandom(seed);
  return {
    seed,
    rng,
    hero: { hp: HERO.maxHp, maxHp: HERO.maxHp, block: 0, gold: HERO.startGold },
    deck: STARTER_DECK.map((id) => makeCard(id)),
    relics: [],
    map: generateMap(rng),
    currentNodeId: null,
    roomsCleared: 0,
    score: 0,
    log: [],
    over: false,
    won: false,
  };
}

export function hasRelic(run, id) {
  return run.relics.includes(id);
}

export function healHero(run, amount) {
  const before = run.hero.hp;
  run.hero.hp = Math.min(run.hero.maxHp, run.hero.hp + amount);
  return run.hero.hp - before;
}

export function damageHero(run, amount) {
  run.hero.hp = Math.max(0, run.hero.hp - amount);
  if (run.hero.hp === 0) run.over = true;
  return run.hero.hp;
}

/** Gold the run scores when a fight is won: the fight's gold plus the relic bonus. */
export function awardGold(run, amount) {
  let total = amount;
  if (hasRelic(run, 'kantung-emas')) total += 15;
  run.hero.gold += total;
  return total;
}

/** What the run scores after a fight: relic heal, then the score ticks up by rooms cleared. */
export function afterCombat(run) {
  if (hasRelic(run, 'kalung-daun')) healHero(run, 5);
  run.roomsCleared += 1;
  run.score = run.roomsCleared * 100 + run.hero.gold;
}

/** Three different cards offered as the reward for winning a fight. */
export function rollRewardCards(run) {
  const pool = shuffled(run.rng, REWARD_POOL);
  return pool.slice(0, 3).map((id) => makeCard(id));
}

/** Two different relics offered after an elite fight (only ones the run does not own yet). */
export function rollRelicChoices(run) {
  const owned = new Set(run.relics);
  const pool = shuffled(run.rng, Object.keys(RELIC_DEFS).filter((id) => !owned.has(id)));
  return pool.slice(0, 2);
}

/** A random card from the deck that is not upgraded yet, or null when all are upgraded. */
export function randomUpgradeableCard(run) {
  const candidates = run.deck.filter((c) => !c.upgraded);
  if (candidates.length === 0) return null;
  return randPick(run.rng, candidates);
}

/** Five cards the shop sells, each with a price that grows with the card's cost. */
export function rollShopStock(run) {
  const pool = shuffled(run.rng, REWARD_POOL);
  return pool.slice(0, 5).map((id) => ({
    card: makeCard(id),
    price: 35 + CARD_DEFS[id].cost * 18 + randInt(run.rng, 0, 10),
  }));
}

/** The three events, each with two choices the player picks between. */
export function rollEvent(run) {
  const events = [
    {
      id: 'mata-air',
      title: 'Mata Air Suci',
      text: 'Air jernih berkilau di antara akar. Minumlah, atau bawa pulang sebotol untuk nanti.',
      choices: [
        { label: 'Minum sekarang', detail: 'Pulih 12 HP', apply: (r) => healHero(r, 12) },
        { label: 'Bawa bekal', detail: 'Max HP +6', apply: (r) => { r.hero.maxHp += 6; r.hero.hp += 6; return 6; } },
      ],
    },
    {
      id: 'bisik-hutan',
      title: 'Hutan Berbisik',
      text: 'Suara dari balik semak menawarkan sekantung emas — dengan harga setetes darah.',
      choices: [
        { label: 'Terima tawaran', detail: 'Kehilangan 6 HP, dapat 40 emas', apply: (r) => { damageHero(r, 6); r.hero.gold += 40; return 40; } },
        { label: 'Tolak dan pergi', detail: 'Tidak terjadi apa-apa', apply: () => 0 },
      ],
    },
    {
      id: 'pedagang',
      title: 'Pedagang Keliling',
      text: 'Seorang pedagang tua membuka tikarnya: satu kartu langka, harga pas, tanpa tawar-menawar.',
      choices: [
        { label: 'Beli kartu (30 emas)', detail: 'Dapat 1 kartu acak', apply: (r) => {
          if (r.hero.gold < 30) return 0;
          r.hero.gold -= 30;
          const card = makeCard(randPick(r.rng, REWARD_POOL));
          r.deck.push(card);
          return 1;
        } },
        { label: 'Lanjutkan jalan', detail: 'Tidak terjadi apa-apa', apply: () => 0 },
      ],
    },
  ];
  return randPick(run.rng, events);
}
