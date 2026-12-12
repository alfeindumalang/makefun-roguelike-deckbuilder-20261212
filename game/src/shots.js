// The screenshot scenes behind ?shot=start|play|reward|end. Each one plays the real rules
// forward from a fresh run for a fixed seed, steered by the same autopilot that plays the
// game, so every frame is what a real game looks like and the same seed always gives the
// same frame. No scene is drawn by hand: the renderer paints the staged session.
import { playCombat, playTurn } from './autopilot.js';
import { cardStats } from './cards.js';
import { startCombat } from './combat.js';
import {
  chooseNode,
  chooseRelic,
  chooseRewardCard,
  combatLost,
  combatWon,
  createSession,
  eventChoice,
  restChoice,
  shopLeave,
  startRun,
} from './flow.js';

/** Which reward card the autopilot takes: the one that adds the most to the deck. */
function pickRewardCard(session) {
  let best = 0;
  let bestScore = -Infinity;
  for (let i = 0; i < session.rewardCards.length; i += 1) {
    const stats = cardStats(session.rewardCards[i]);
    const score = (stats.damage || 0) * 2 + (stats.block || 0) + (stats.draw || 0) * 6
      + (stats.poison || 0) * 2 + (stats.strength || 0) * 10 + (stats.thorns || 0) * 3
      + (stats.heal || 0) - stats.cost * 3;
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}

/** Play one whole run with the autopilot. Returns 'victory' or 'defeat'. */
export function playFullRun(session) {
  startRun(session);
  let guard = 0;
  while (!session.run.over && guard < 40) {
    guard += 1;
    if (session.screen === 'map') {
      const current = session.run.currentNodeId ? session.run.map.byId[session.run.currentNodeId] : null;
      const choices = session.run.map.nodes.filter((n) => {
        if (!current) return n.col === 1;
        return n.col === current.col + 1 && current.next.includes(n.id);
      });
      if (choices.length === 0) break;
      // Prefer fights on the way to the boss; rest when hurt, event and shop when offered.
      const node = choices.find((n) => n.type === 'battle')
        || choices.find((n) => n.type === 'elite')
        || choices.find((n) => n.type === 'boss')
        || choices.find((n) => n.type === 'rest' && session.run.hero.hp < session.run.hero.maxHp * 0.6)
        || choices[0];
      chooseNode(session, node.id);
    } else if (session.screen === 'combat') {
      playCombat(session.combat, false);
      if (session.combat.phase === 'won') combatWon(session);
      else combatLost(session);
    } else if (session.screen === 'reward') {
      chooseRewardCard(session, pickRewardCard(session));
    } else if (session.screen === 'relic') {
      chooseRelic(session, 0);
    } else if (session.screen === 'rest') {
      restChoice(session, session.run.hero.hp < session.run.hero.maxHp * 0.7 ? 'heal' : 'upgrade');
    } else if (session.screen === 'event') {
      eventChoice(session, 0);
    } else if (session.screen === 'shop') {
      shopLeave(session);
    } else {
      break;
    }
  }
  return session.run.won ? 'victory' : 'defeat';
}

/**
 * Set a fresh session to the named scene (start, play, reward or end; any other name is
 * start) and return it. `seed` fixes every draw, map and enemy roll in the scene.
 */
export function stageShot(name, seed) {
  if (name === 'play') {
    const session = createSession(seed);
    startRun(session);
    // Two sturdy enemies, so one real turn of play cannot finish the fight: the frame
    // freezes at the start of turn 2 with a full hand, full energy and both intents showing.
    session.combat = startCombat(session.run, { id: 'c1r0', type: 'battle', col: 1 }, ['babi-hutan', 'siluman-akar']);
    session.screen = 'combat';
    session.selectedTarget = 0;
    session.message = 'Musuh: Babi Hutan, Siluman Akar';
    playTurn(session.combat, false);
    return session;
  }
  if (name === 'reward') {
    const session = createSession(seed);
    startRun(session);
    const first = session.run.map.nodes.find((n) => n.col === 1);
    chooseNode(session, first.id);
    playCombat(session.combat, false);
    if (session.combat.phase === 'won') combatWon(session);
    return session;
  }
  if (name === 'end') {
    // The first seed (from `seed` upward) whose autopilot wins the whole run.
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const session = createSession(seed + attempt);
      if (playFullRun(session) === 'victory') return session;
    }
    const session = createSession(seed);
    playFullRun(session);
    return session;
  }
  const session = createSession(seed);
  startRun(session);
  return session;
}
