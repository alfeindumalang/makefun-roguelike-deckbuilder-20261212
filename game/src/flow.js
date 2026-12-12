// The run flow: what happens when the player enters a room, wins a fight, rests, takes an
// event choice or buys in the shop. Pure state transitions, shared by the interactive game
// and by the screenshot autopilot, so the shots show the real flow.
import { CARD_DEFS } from './cards.js';
import { aliveEnemies, startCombat } from './combat.js';
import { availableNodes, encounterFor, goldFor } from './map.js';
import {
  afterCombat,
  awardGold,
  createRun,
  damageHero,
  healHero,
  randomUpgradeableCard,
  rollEvent,
  rollRelicChoices,
  rollRewardCards,
  rollShopStock,
} from './state.js';

/** A fresh session: a run plus the screen the player is looking at and its data. */
export function createSession(seed) {
  return {
    run: createRun(seed),
    screen: 'title',
    combat: null,
    rewardCards: null,
    relicChoices: null,
    shopStock: null,
    event: null,
    message: '',
    selectedTarget: 0,
    deckView: null,
  };
}

export function startRun(session) {
  session.screen = 'map';
  session.message = 'Pilih ruangan pertama di peta.';
}

/** Enter a room the map offers. Starts a fight, a rest, an event or the shop. */
export function chooseNode(session, nodeId) {
  const run = session.run;
  const node = run.map.byId[nodeId];
  if (!node) return;
  const offered = availableNodes(run.map, run.currentNodeId);
  if (!offered.some((n) => n.id === nodeId)) return;
  run.currentNodeId = nodeId;
  node.done = true;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    const enemyIds = encounterFor(node, run.rng);
    session.combat = startCombat(run, node, enemyIds);
    session.screen = 'combat';
    session.selectedTarget = 0;
    session.message = `Musuh: ${session.combat.enemies.map((e) => e.name).join(', ')}`;
  } else if (node.type === 'rest') {
    session.screen = 'rest';
    session.message = 'Api unggun menyala. Pulihkan diri atau asah kartumu.';
  } else if (node.type === 'event') {
    session.event = rollEvent(run);
    session.screen = 'event';
    session.message = session.event.title;
  } else if (node.type === 'shop') {
    session.shopStock = rollShopStock(run);
    session.screen = 'shop';
    session.message = 'Warung rimba: kartu dijual, kartu lama bisa dilepas.';
  }
}

/** Called when a combat ends in victory: gold, a card reward, a relic after an elite. */
export function combatWon(session) {
  const run = session.run;
  const combat = session.combat;
  run.hero.hp = combat.hero.hp;
  run.hero.maxHp = combat.hero.maxHp;
  if (session.combat.nodeType === 'boss') {
    afterCombat(run);
    run.won = true;
    run.over = true;
    run.score += 500;
    session.screen = 'victory';
    session.message = 'Naga Rimba tumbang! Rimba kembali tenang.';
    return;
  }
  const gold = awardGold(run, goldFor(run.map.byId[session.combat.nodeId], run.rng));
  afterCombat(run);
  session.rewardCards = rollRewardCards(run);
  session.relicChoices = session.combat.nodeType === 'elite' ? rollRelicChoices(run) : null;
  session.screen = 'reward';
  session.message = `Menang! Dapat ${gold} emas. Pilih 1 kartu.`;
}

/** Called when a combat ends in defeat. */
export function combatLost(session) {
  const run = session.run;
  run.hero.hp = 0;
  run.over = true;
  run.won = false;
  session.screen = 'defeat';
  session.message = 'Pendekar tumbang di rimba...';
}

/** Take one of the three reward cards after a won fight. */
export function chooseRewardCard(session, index) {
  const card = session.rewardCards && session.rewardCards[index];
  if (!card) return;
  session.run.deck.push(card);
  session.rewardCards = null;
  if (session.relicChoices && session.relicChoices.length > 0) {
    session.screen = 'relic';
    session.message = 'Pilih 1 relik.';
    return;
  }
  session.screen = 'map';
  session.message = 'Pilih ruangan berikutnya.';
}

/** Take one of the relic choices after an elite fight. */
export function chooseRelic(session, index) {
  const relic = session.relicChoices && session.relicChoices[index];
  if (!relic) return;
  session.run.relics.push(relic);
  session.relicChoices = null;
  session.screen = 'map';
  session.message = 'Pilih ruangan berikutnya.';
}

/** Rest-site choice: heal 30% of max HP, or upgrade one random card. */
export function restChoice(session, kind) {
  const run = session.run;
  if (kind === 'heal') {
    const healed = healHero(run, Math.round(run.hero.maxHp * 0.3));
    session.message = `Beristirahat: pulih ${healed} HP.`;
  } else {
    const card = randomUpgradeableCard(run);
    if (card) {
      card.upgraded = true;
      session.message = `${CARD_DEFS[card.id].name} diasah jadi ${CARD_DEFS[card.id].name}+!`;
    } else {
      const healed = healHero(run, 10);
      session.message = `Semua kartu sudah tajam. Pulih ${healed} HP.`;
    }
  }
  session.screen = 'map';
}

/** Apply one of the event's two choices. */
export function eventChoice(session, index) {
  const choice = session.event && session.event.choices[index];
  if (!choice) return;
  choice.apply(session.run);
  session.message = `${session.event.title}: ${choice.label}.`;
  session.event = null;
  session.screen = 'map';
  if (session.run.hero.hp <= 0) {
    session.run.over = true;
    session.screen = 'defeat';
  }
}

/** Buy a card from the shop stock. */
export function shopBuy(session, index) {
  const item = session.shopStock && session.shopStock[index];
  if (!item || session.run.hero.gold < item.price) return;
  session.run.hero.gold -= item.price;
  session.run.deck.push(item.card);
  session.shopStock.splice(index, 1);
  session.message = `Membeli ${CARD_DEFS[item.card.id].name} seharga ${item.price} emas.`;
}

/** Pay 75 gold to remove a random non-starter card, or the weakest starter, from the deck. */
export function shopRemove(session) {
  const run = session.run;
  if (run.hero.gold < 75 || run.deck.length <= 1) return;
  run.hero.gold -= 75;
  const removable = run.deck.map((c, i) => ({ c, i })).filter(({ c }) => c.id !== 'tebas' || run.deck.filter((d) => d.id === 'tebas').length > 1);
  const pick = removable.length > 0 ? removable[run.rng() * removable.length | 0] : { i: 0 };
  const removed = run.deck.splice(pick.i, 1)[0];
  session.message = `Melepas ${CARD_DEFS[removed.id].name} dari deck (75 emas).`;
}

export function shopLeave(session) {
  session.shopStock = null;
  session.screen = 'map';
  session.message = 'Pilih ruangan berikutnya.';
}

/** Keep the hero's live HP in sync after a fight ends (used by the interactive loop). */
export function syncCombatEnd(session) {
  if (!session.combat) return;
  if (session.combat.phase === 'won' && session.screen === 'combat') combatWon(session);
  else if (session.combat.phase === 'lost' && session.screen === 'combat') combatLost(session);
}

/** The rooms the player can click right now. */
export function currentChoices(session) {
  return availableNodes(session.run.map, session.run.currentNodeId);
}
