// A simple autopilot that plays the real combat engine: it scores every playable card in the
// hand, plays the best one, repeats until nothing worth playing is left, then ends the turn.
// The same pilot drives the screenshot scenes and the headless play-test, so what the shots
// show is what the rules really produce. `aggressive` plays attacks first and skips blocks;
// the plain pilot balances damage and defence.
import { cardStats } from './cards.js';
import { aliveEnemies, endTurn, playCard } from './combat.js';

function scoreCard(combat, card, aggressive) {
  const stats = cardStats(card);
  const hero = combat.hero;
  const alive = aliveEnemies(combat);
  if (alive.length === 0) return -1;
  const target = alive[0];
  const incoming = alive.reduce((sum, e) => {
    if (!e.intent) return sum;
    if (e.intent.kind === 'attack') return sum + e.intent.value * (e.intent.hits || 1);
    if (e.intent.kind === 'attack-debuff') return sum + e.intent.value;
    return sum;
  }, 0);
  const needBlock = Math.max(0, incoming - hero.block);

  let score = 0;
  if (stats.draw) score += 30 + stats.draw * 8;
  if (stats.damage) {
    const expected = Math.min(target.hp, stats.damage * (stats.hits || 1));
    score += expected * 2 + (target.hp <= expected ? 25 : 0);
    if (aggressive) score += 10;
  }
  if (stats.block) {
    score += Math.min(stats.block, needBlock) * 2 + (needBlock > 0 ? 6 : 1);
    if (aggressive) score -= 8;
  }
  if (stats.poison) score += stats.poison * 2;
  if (stats.vulnerable) score += 12;
  if (stats.weak) score += 10;
  if (stats.strength) score += 14;
  if (stats.thorns) score += 8;
  if (stats.heal) score += hero.hp < hero.maxHp * 0.6 ? 16 : 2;
  score -= stats.cost * 2;
  return score;
}

/** Play one whole player turn with the greedy policy, then end it. */
export function playTurn(combat, aggressive) {
  let guard = 0;
  while (combat.phase === 'player' && guard < 40) {
    guard += 1;
    let bestIndex = -1;
    let bestScore = 0;
    for (let i = 0; i < combat.hand.length; i += 1) {
      const card = combat.hand[i];
      if (cardStats(card).cost > combat.energy) continue;
      const score = scoreCard(combat, card, aggressive);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    }
    if (bestIndex < 0) break;
    const result = playCard(combat, bestIndex, 0);
    if (!result.ok) break;
  }
  if (combat.phase === 'player') endTurn(combat);
}

/** Play a combat to the end. Returns 'won' or 'lost'. */
export function playCombat(combat, aggressive, maxTurns) {
  const limit = maxTurns || 80;
  while (!combat.phase.startsWith('won') && !combat.phase.startsWith('lost') && combat.turn <= limit) {
    playTurn(combat, aggressive);
  }
  return combat.phase;
}
