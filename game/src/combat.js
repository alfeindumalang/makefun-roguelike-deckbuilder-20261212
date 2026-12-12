// The combat engine: turn-based card battles, pure logic with no drawing and no DOM, so a
// whole run can be played headlessly by the play-test and by the screenshot autopilot.
// One turn: the hero plays cards with 3 energy, draws 5; then every enemy acts on the intent
// it showed. Statuses: Kekuatan (adds to attacks), Rentan (takes +50%), Lemah (deals -25%),
// Racun (loses HP at the end of its turn, then fades by 1), Duri (reflects damage).
import { HERO } from './config.js';
import { CARD_DEFS, cardStats } from './cards.js';
import { ENEMY_DEFS, intentLabel } from './enemies.js';
import { enemyHp } from './map.js';
import { shuffled } from './random.js';
import { hasRelic } from './state.js';

function makeEnemy(defId, col, rng) {
  const def = ENEMY_DEFS[defId];
  const maxHp = enemyHp(defId, col, rng);
  return {
    defId,
    name: def.name,
    color: def.color,
    glyph: def.glyph,
    hp: maxHp,
    maxHp,
    block: 0,
    strength: 0,
    vulnerable: 0,
    weak: 0,
    poison: 0,
    patternIndex: 0,
    intent: null,
  };
}

/** The enemy's next intent from its pattern, cycling with a small seeded variation. */
function nextIntent(enemy, rng) {
  const def = ENEMY_DEFS[enemy.defId];
  const pattern = def.pattern;
  let intent = pattern[enemy.patternIndex % pattern.length];
  enemy.patternIndex += 1;
  // One in four turns the enemy repeats its attack instead of its next move: less predictable.
  if (intent.kind !== 'attack' && rng() < 0.25) {
    const attack = pattern.find((p) => p.kind === 'attack' || p.kind === 'attack-debuff');
    if (attack) intent = attack;
  }
  return { ...intent };
}

/** Start a combat for `run` in `node` against `enemyIds`. Draws the opening hand. */
export function startCombat(run, node, enemyIds) {
  const rng = run.rng;
  const combat = {
    run,
    nodeId: node.id,
    nodeType: node.type,
    col: node.col,
    turn: 1,
    phase: 'player',
    energy: HERO.energyPerTurn,
    maxEnergy: HERO.energyPerTurn,
    hero: {
      hp: run.hero.hp,
      maxHp: run.hero.maxHp,
      block: 0,
      strength: hasRelic(run, 'taring-naga') ? 2 : 0,
      vulnerable: 0,
      weak: 0,
      poison: 0,
      thorns: 0,
    },
    enemies: enemyIds.map((id) => makeEnemy(id, node.col, rng)),
    drawPile: shuffled(rng, run.deck.slice()),
    discardPile: [],
    hand: [],
    log: [],
  };
  for (const enemy of combat.enemies) enemy.intent = nextIntent(enemy, rng);
  drawCards(combat, HERO.drawPerTurn);
  combat.log.push(`Pertarungan dimulai: ${combat.enemies.map((e) => e.name).join(', ')}`);
  return combat;
}

export function aliveEnemies(combat) {
  return combat.enemies.filter((e) => e.hp > 0);
}

export function combatOver(combat) {
  return combat.phase === 'won' || combat.phase === 'lost';
}

/** How much `base` damage `attacker` deals to `target`, after strength, weak and vulnerable. */
function damageAfterModifiers(base, attacker, target) {
  let amount = base + (attacker.strength || 0);
  if (attacker.weak > 0) amount = Math.max(1, Math.floor(amount * 0.75));
  if (target.vulnerable > 0) amount = Math.floor(amount * 1.5);
  return Math.max(0, amount);
}

/** Damage through block; returns the HP actually lost. */
function applyDamage(target, amount) {
  const blocked = Math.min(target.block, amount);
  target.block -= blocked;
  const hpLost = amount - blocked;
  target.hp = Math.max(0, target.hp - hpLost);
  return hpLost;
}

function dealDamageToEnemy(combat, enemy, base, hits) {
  let total = 0;
  for (let hit = 0; hit < hits; hit += 1) {
    if (enemy.hp <= 0) break;
    total += applyDamage(enemy, damageAfterModifiers(base, combat.hero, enemy));
  }
  return total;
}

function dealDamageToHero(combat, base, hits) {
  let total = 0;
  for (let hit = 0; hit < hits; hit += 1) {
    if (combat.hero.hp <= 0) break;
    const amount = damageAfterModifiers(base, combat._currentAttacker || { strength: 0, weak: 0 }, combat.hero);
    const lost = applyDamage(combat.hero, amount);
    total += lost;
    // Thorns reflect each hit back at the attacker.
    if (combat.hero.thorns > 0 && combat._currentAttacker) {
      const attacker = combat._currentAttacker;
      attacker.hp = Math.max(0, attacker.hp - combat.hero.thorns);
      combat.log.push(`Duri memantulkan ${combat.hero.thorns} ke ${attacker.name}.`);
    }
  }
  return total;
}

/** Draw `count` cards, reshuffling the discard pile when the draw pile runs out. */
export function drawCards(combat, count) {
  for (let i = 0; i < count; i += 1) {
    if (combat.hand.length >= HERO.handMax) return;
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) return;
      combat.drawPile = shuffled(combat.run.rng, combat.discardPile);
      combat.discardPile = [];
      combat.log.push('Tumpukan buang dikocok jadi tumpukan ambil.');
    }
    combat.hand.push(combat.drawPile.pop());
  }
}

/**
 * Play the card at `handIndex` on the enemy at `targetIndex` (first living enemy when the
 * index is out of range). Returns { ok, message }.
 */
export function playCard(combat, handIndex, targetIndex) {
  if (combat.phase !== 'player') return { ok: false, message: 'Bukan giliranmu.' };
  const card = combat.hand[handIndex];
  if (!card) return { ok: false, message: 'Tidak ada kartu di sana.' };
  const stats = cardStats(card);
  if (stats.cost > combat.energy) return { ok: false, message: 'Energi tidak cukup.' };
  const def = CARD_DEFS[card.id];
  const alive = aliveEnemies(combat);
  if (alive.length === 0) return { ok: false, message: 'Tidak ada musuh.' };
  const target = alive[Math.min(Math.max(0, targetIndex || 0), alive.length - 1)];

  combat.energy -= stats.cost;
  combat.hand.splice(handIndex, 1);
  combat.discardPile.push(card);

  const bits = [];
  if (stats.damage) {
    const dealt = dealDamageToEnemy(combat, target, stats.damage, stats.hits || 1);
    bits.push(`${def.name} mengenai ${target.name} ${dealt} damage`);
  }
  if (stats.block) {
    combat.hero.block += stats.block;
    bits.push(`Blok +${stats.block}`);
  }
  if (stats.draw) {
    drawCards(combat, stats.draw);
    bits.push(`Ambil ${stats.draw} kartu`);
  }
  if (stats.vulnerable) {
    target.vulnerable += stats.vulnerable;
    bits.push(`${target.name} Rentan ${stats.vulnerable}`);
  }
  if (stats.weak) {
    target.weak += stats.weak;
    bits.push(`${target.name} Lemah ${stats.weak}`);
  }
  if (stats.poison) {
    target.poison += stats.poison;
    bits.push(`${target.name} Racun ${stats.poison}`);
  }
  if (stats.strength) {
    combat.hero.strength += stats.strength;
    bits.push(`Kekuatan +${stats.strength}`);
  }
  if (stats.thorns) {
    combat.hero.thorns += stats.thorns;
    bits.push(`Duri +${stats.thorns}`);
  }
  if (stats.heal) {
    const healed = Math.min(combat.hero.maxHp - combat.hero.hp, stats.heal);
    combat.hero.hp += healed;
    bits.push(`Pulih ${healed} HP`);
  }
  combat.log.push(bits.join(' · ') + '.');
  if (aliveEnemies(combat).length === 0) {
    combat.phase = 'won';
    combat.log.push('Semua musuh kalah!');
  }
  return { ok: true, message: bits.join(' · ') };
}

/** One enemy acts on its shown intent. */
function enemyAct(combat, enemy) {
  const intent = enemy.intent;
  if (!intent) return;
  // Block from the enemy's last turn fades as it acts: the block it gains now protects it
  // through the hero's next turn.
  enemy.block = 0;
  combat._currentAttacker = enemy;
  if (intent.kind === 'attack' || intent.kind === 'attack-debuff') {
    const dealt = dealDamageToHero(combat, intent.value, intent.hits || 1);
    combat.log.push(`${enemy.name} menyerang: ${dealt} damage.`);
    if (intent.kind === 'attack-debuff' && combat.hero.hp > 0) {
      applyDebuffToHero(combat, intent.debuff, intent.debuffValue || 1);
    }
  } else if (intent.kind === 'block') {
    enemy.block += intent.value;
    combat.log.push(`${enemy.name} bertahan: Blok +${intent.value}.`);
  } else if (intent.kind === 'buff') {
    enemy.strength += intent.value;
    combat.log.push(`${enemy.name} menguat: Kekuatan +${intent.value}.`);
  } else if (intent.kind === 'debuff') {
    applyDebuffToHero(combat, intent.debuff, intent.value);
  }
  combat._currentAttacker = null;
  // Poison ticks at the end of the enemy's own turn, then fades by 1.
  if (enemy.poison > 0 && enemy.hp > 0) {
    enemy.hp = Math.max(0, enemy.hp - enemy.poison);
    combat.log.push(`${enemy.name} kehilangan ${enemy.poison} HP karena Racun.`);
    enemy.poison -= 1;
  }
  // A defeated enemy drops out before it can act again; a living one picks its next intent.
  if (enemy.hp <= 0) {
    combat.log.push(`${enemy.name} tumbang.`);
  } else {
    enemy.intent = nextIntent(enemy, combat.run.rng);
  }
}

function applyDebuffToHero(combat, debuff, value) {
  if (debuff === 'weak') {
    combat.hero.weak += value;
    combat.log.push(`Kamu jadi Lemah ${value}.`);
  } else if (debuff === 'vulnerable') {
    combat.hero.vulnerable += value;
    combat.log.push(`Kamu jadi Rentan ${value}.`);
  } else if (debuff === 'poison') {
    combat.hero.poison += value;
    combat.log.push(`Kamu kena Racun ${value}.`);
  }
}

/**
 * End the hero's turn: discard the hand, run every living enemy's intent, then start the
 * next turn with fresh energy and a fresh hand. Returns { ok }.
 */
export function endTurn(combat) {
  if (combat.phase !== 'player') return { ok: false, message: 'Bukan giliranmu.' };
  combat.discardPile.push(...combat.hand);
  combat.hand = [];
  // The hero's poison ticks at the end of the hero's turn.
  if (combat.hero.poison > 0) {
    const lost = Math.min(combat.hero.hp, combat.hero.poison);
    combat.hero.hp -= lost;
    combat.log.push(`Kamu kehilangan ${lost} HP karena Racun.`);
    combat.hero.poison -= 1;
  }
  for (const enemy of aliveEnemies(combat)) {
    if (combat.hero.hp <= 0) break;
    enemyAct(combat, enemy);
  }
  if (aliveEnemies(combat).length === 0) {
    combat.phase = 'won';
    combat.log.push('Semua musuh kalah!');
    return { ok: true };
  }
  if (combat.hero.hp <= 0) {
    combat.phase = 'lost';
    combat.log.push('Kamu tumbang...');
    return { ok: true };
  }
  // Next player turn: block fades, statuses tick down, energy refills, draw 5.
  combat.turn += 1;
  combat.hero.block = 0;
  combat.hero.vulnerable = Math.max(0, combat.hero.vulnerable - 1);
  combat.hero.weak = Math.max(0, combat.hero.weak - 1);
  combat.energy = combat.maxEnergy;
  drawCards(combat, HERO.drawPerTurn);
  combat.log.push(`Giliran ${combat.turn}.`);
  return { ok: true };
}

/** Human-readable intent of an enemy, for the bubble above it. */
export function enemyIntentLabel(enemy) {
  return enemy.intent ? intentLabel(enemy.intent) : '';
}
