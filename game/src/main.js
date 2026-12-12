// Boot and the one loop: input is read every frame and the renderer paints the session.
// The game moves between screens — title, map, combat, reward, relic, rest, event, shop,
// victory and defeat — all driven by the flow module. Combat is turn-based, so the loop has
// no simulation step: it reacts to clicks and keys, checks whether a fight just ended, and
// repaints.
//
// ?seed=N fixes the run's map, draws and enemy rolls. ?shot=start|play|reward|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY } from './config.js';
import { endTurn, playCard } from './combat.js';
import {
  ACTION_CONFIRM,
  ACTION_END_TURN,
  ACTION_MUTE,
  createInput,
} from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import {
  chooseNode,
  chooseRelic,
  chooseRewardCard,
  combatLost,
  combatWon,
  createSession,
  eventChoice,
  restChoice,
  shopBuy,
  shopLeave,
  shopRemove,
  startRun,
  syncCombatEnd,
} from './flow.js';
import { sounds, toggleMute } from './audio.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const ui = { clickables: [] };

window.__errors = [];
window.addEventListener('error', (event) => {
  window.__errors.push(String(event.message || event.error));
});

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const session = stageShot(name, seed);
  let painted = 0;
  function paint() {
    renderer.draw(session, 0, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let session = createSession(seed);
  let best = readBest();
  // Debug handle for automated play-tests: the live session, read-only from the console.
  window.__session = session;
  const input = createInput(canvas, (x, y) => renderer.toLogical(x, y), handleClick);

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function finishRun() {
    if (session.run.score > best) {
      best = session.run.score;
      saveBest(best);
    }
    if (session.run.won) sounds.win();
    else sounds.lose();
    announce(session.message);
  }

  function handleClick(x, y) {
    if (session.deckView) {
      session.deckView = null;
      sounds.click();
      return;
    }
    for (let i = ui.clickables.length - 1; i >= 0; i -= 1) {
      const region = ui.clickables[i];
      if (x >= region.x && x <= region.x + region.w && y >= region.y && y <= region.y + region.h) {
        handleAction(region.action, region.data);
        return;
      }
    }
    // Clicking empty space in combat clears the target back to the first living enemy.
    if (session.screen === 'combat') session.selectedTarget = 0;
  }

  function handleAction(action, data) {
    if (action === 'start') {
      startRun(session);
      sounds.click();
      announce('Peta rimba. Pilih ruangan pertama.');
    } else if (action === 'restart') {
      session = createSession(Math.floor(Math.random() * 4294967296));
      window.__session = session;
      sounds.click();
      announce('Rimba Kartu. Klik untuk mulai.');
    } else if (action === 'node') {
      chooseNode(session, data);
      sounds.click();
      announce(session.message);
    } else if (action === 'card') {
      if (session.screen !== 'combat' || !session.combat) return;
      const result = playCard(session.combat, data, session.selectedTarget);
      if (result.ok) {
        sounds.play();
        session.message = result.message;
        syncCombatEnd(session);
        if (session.screen !== 'combat') finishRun();
      } else {
        session.message = result.message;
      }
    } else if (action === 'target') {
      session.selectedTarget = data;
      sounds.click();
    } else if (action === 'end-turn') {
      if (session.screen !== 'combat' || !session.combat) return;
      const before = session.combat.hero.hp;
      endTurn(session.combat);
      if (session.combat.hero.hp < before) sounds.hurt();
      else sounds.click();
      session.message = session.combat.log[session.combat.log.length - 1] || '';
      syncCombatEnd(session);
      if (session.screen !== 'combat') finishRun();
    } else if (action === 'reward') {
      chooseRewardCard(session, data);
      sounds.coin();
      announce(session.message);
    } else if (action === 'relic') {
      chooseRelic(session, data);
      sounds.coin();
      announce(session.message);
    } else if (action === 'rest') {
      restChoice(session, data);
      sounds.click();
      announce(session.message);
    } else if (action === 'event') {
      eventChoice(session, data);
      sounds.click();
      announce(session.message);
      if (session.screen === 'defeat') finishRun();
    } else if (action === 'shop-buy') {
      shopBuy(session, data);
      sounds.coin();
      announce(session.message);
    } else if (action === 'shop-remove') {
      shopRemove(session);
      sounds.click();
      announce(session.message);
    } else if (action === 'shop-leave') {
      shopLeave(session);
      sounds.click();
      announce(session.message);
    } else if (action === 'deck-view') {
      session.deckView = typeof data === 'string' ? data : 'deck';
      sounds.click();
    } else if (action === 'deck-close') {
      session.deckView = null;
      sounds.click();
    }
  }

  function handleKeys() {
    const actions = input.takeActions();
    const cardKey = input.takeCardKey();
    if (actions & ACTION_MUTE) {
      const muted = toggleMute();
      session.message = muted ? 'Suara mati.' : 'Suara hidup.';
    }
    if (session.screen === 'title' && (actions & ACTION_CONFIRM)) {
      handleAction('start');
    } else if ((session.screen === 'victory' || session.screen === 'defeat') && (actions & ACTION_CONFIRM)) {
      handleAction('restart');
    } else if (session.screen === 'combat') {
      if (cardKey >= 0) handleAction('card', cardKey);
      if (actions & (ACTION_CONFIRM | ACTION_END_TURN)) handleAction('end-turn');
    }
  }

  function frame() {
    requestAnimationFrame(frame);
    handleKeys();
    renderer.draw(session, best, ui);
  }

  announce('Rimba Kartu. Klik MULAI PETUALANGAN atau tekan Spasi.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
