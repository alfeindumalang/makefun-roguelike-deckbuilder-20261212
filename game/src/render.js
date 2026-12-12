// Drawing only: the session and the current screen in, pixels out. The 1280x720 playfield is
// scaled to fit the window and centred, the margin filled with the backdrop colour. Every
// screen is drawn from the real session, and every clickable region is registered in the
// `ui.clickables` list the input layer reads, so what you see is what you can click.
import { FIELD, FONT, PALETTE } from './config.js';
import { CARD_DEFS, cardLabel, cardStats } from './cards.js';
import { enemyIntentLabel } from './combat.js';
import { RELIC_DEFS } from './state.js';

const NODE_LABEL = {
  battle: '⚔',
  elite: 'ELITE',
  rest: 'API',
  event: '?',
  shop: 'TOKO',
  boss: 'BOSS',
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** A small vector glyph for a card icon or an enemy, drawn with canvas paths only. */
function drawIcon(ctx, name, cx, cy, size, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.09);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const s = size / 2;
  ctx.beginPath();
  if (name === 'sword' || name === 'axe') {
    ctx.moveTo(cx - s * 0.6, cy + s * 0.7);
    ctx.lineTo(cx + s * 0.5, cy - s * 0.6);
    ctx.moveTo(cx - s * 0.2, cy + s * 0.2);
    ctx.lineTo(cx + s * 0.7, cy - s * 0.1);
    ctx.moveTo(cx + s * 0.5, cy - s * 0.6);
    ctx.lineTo(cx + s * 0.9, cy - s * 0.9);
    ctx.stroke();
  } else if (name === 'shield' || name === 'bark') {
    ctx.moveTo(cx, cy - s);
    ctx.lineTo(cx + s * 0.8, cy - s * 0.5);
    ctx.lineTo(cx + s * 0.8, cy + s * 0.2);
    ctx.quadraticCurveTo(cx + s * 0.8, cy + s * 0.8, cx, cy + s);
    ctx.quadraticCurveTo(cx - s * 0.8, cy + s * 0.8, cx - s * 0.8, cy + s * 0.2);
    ctx.lineTo(cx - s * 0.8, cy - s * 0.5);
    ctx.closePath();
    ctx.stroke();
  } else if (name === 'leaf' || name === 'root') {
    ctx.moveTo(cx, cy - s);
    ctx.quadraticCurveTo(cx + s, cy - s * 0.2, cx, cy + s);
    ctx.quadraticCurveTo(cx - s, cy - s * 0.2, cx, cy - s);
    ctx.moveTo(cx, cy - s * 0.6);
    ctx.lineTo(cx, cy + s * 0.7);
    ctx.stroke();
  } else if (name === 'wind') {
    for (let i = -1; i <= 1; i += 1) {
      ctx.moveTo(cx - s, cy + i * s * 0.55);
      ctx.quadraticCurveTo(cx, cy + i * s * 0.55 - s * 0.4, cx + s, cy + i * s * 0.55);
    }
    ctx.stroke();
  } else if (name === 'drop') {
    ctx.moveTo(cx, cy - s);
    ctx.quadraticCurveTo(cx + s * 0.8, cy + s * 0.1, cx + s * 0.5, cy + s * 0.6);
    ctx.quadraticCurveTo(cx, cy + s, cx - s * 0.5, cy + s * 0.6);
    ctx.quadraticCurveTo(cx - s * 0.8, cy + s * 0.1, cx, cy - s);
    ctx.fill();
  } else if (name === 'flame') {
    ctx.moveTo(cx, cy - s);
    ctx.quadraticCurveTo(cx + s * 0.7, cy - s * 0.2, cx + s * 0.5, cy + s * 0.5);
    ctx.quadraticCurveTo(cx + s * 0.2, cy + s, cx - s * 0.5, cy + s * 0.6);
    ctx.quadraticCurveTo(cx - s * 0.9, cy + s * 0.1, cx, cy - s);
    ctx.fill();
  } else if (name === 'heal' || name === 'eye') {
    ctx.fillRect(cx - s * 0.25, cy - s, s * 0.5, s * 2);
    ctx.fillRect(cx - s, cy - s * 0.25, s * 2, s * 0.5);
  } else if (name === 'spark' || name === 'storm' || name === 'thorn') {
    ctx.moveTo(cx, cy - s);
    ctx.lineTo(cx + s * 0.35, cy - s * 0.3);
    ctx.lineTo(cx + s, cy - s * 0.1);
    ctx.lineTo(cx + s * 0.4, cy + s * 0.3);
    ctx.lineTo(cx + s * 0.5, cy + s);
    ctx.lineTo(cx, cy + s * 0.45);
    ctx.lineTo(cx - s * 0.5, cy + s);
    ctx.lineTo(cx - s * 0.4, cy + s * 0.3);
    ctx.lineTo(cx - s, cy - s * 0.1);
    ctx.lineTo(cx - s * 0.35, cy - s * 0.3);
    ctx.closePath();
    ctx.fill();
  } else if (name === 'fist' || name === 'counter') {
    ctx.arc(cx, cy, s * 0.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.35, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.arc(cx, cy, s * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(String(value), x, y);
  }

  function panel(x, y, w, h, fill) {
    context.fillStyle = fill || PALETTE.panel;
    roundRect(context, x, y, w, h, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
  }

  function button(ui, x, y, w, h, label, action, data, enabled) {
    const on = enabled !== false;
    context.fillStyle = on ? PALETTE.gold : '#5a5344';
    roundRect(context, x, y, w, h, 10);
    context.fill();
    text(label, x + w / 2, y + h / 2 + 7, 20, on ? '#241d08' : '#cfc8b4', 'center', true);
    if (on) ui.clickables.push({ x, y, w, h, action, data });
  }

  function hpBar(x, y, w, hp, maxHp, block) {
    context.fillStyle = PALETTE.hpDark;
    roundRect(context, x, y, w, 16, 8);
    context.fill();
    if (maxHp > 0) {
      context.fillStyle = PALETTE.hp;
      roundRect(context, x, y, Math.max(0, (w * hp) / maxHp), 16, 8);
      context.fill();
    }
    text(`${hp}/${maxHp}`, x + w / 2, y + 13, 12, PALETTE.text, 'center', true);
    if (block > 0) {
      context.fillStyle = PALETTE.block;
      context.beginPath();
      context.arc(x - 14, y + 8, 13, 0, Math.PI * 2);
      context.fill();
      text(block, x - 14, y + 12, 13, '#0a1a10', 'center', true);
    }
  }

  function statusLine(x, y, unit) {
    const bits = [];
    if (unit.strength > 0) bits.push(`Kekuatan ${unit.strength}`);
    if (unit.vulnerable > 0) bits.push(`Rentan ${unit.vulnerable}`);
    if (unit.weak > 0) bits.push(`Lemah ${unit.weak}`);
    if (unit.poison > 0) bits.push(`Racun ${unit.poison}`);
    if (unit.thorns > 0) bits.push(`Duri ${unit.thorns}`);
    if (bits.length > 0) text(bits.join('  ·  '), x, y, 14, PALETTE.muted, 'center');
  }

  function drawCard(ui, card, x, y, w, h, action, data, hover) {
    const def = CARD_DEFS[card.id];
    const stats = cardStats(card);
    context.save();
    if (hover) {
      context.shadowColor = 'rgba(232, 193, 90, 0.7)';
      context.shadowBlur = 18;
    }
    context.fillStyle = PALETTE.card;
    roundRect(context, x, y, w, h, 10);
    context.fill();
    context.restore();
    context.strokeStyle = def.type === 'attack' ? '#b8452f' : def.type === 'power' ? '#7a5fd0' : PALETTE.cardEdge;
    context.lineWidth = 2;
    roundRect(context, x, y, w, h, 10);
    context.stroke();
    // Cost orb.
    context.fillStyle = PALETTE.energy;
    context.beginPath();
    context.arc(x + 20, y + 20, 15, 0, Math.PI * 2);
    context.fill();
    text(stats.cost, x + 20, y + 25, 18, '#0a1a10', 'center', true);
    // Name (shifted right of the cost orb).
    text(def.name + (card.upgraded ? '+' : ''), x + w / 2 + 10, y + 30, 17, PALETTE.cardText, 'center', true);
    // Icon art.
    const artY = y + h * 0.42;
    context.fillStyle = '#e6dcc0';
    roundRect(context, x + 12, y + 44, w - 24, h * 0.34, 8);
    context.fill();
    drawIcon(context, def.icon, x + w / 2, artY, 44, def.type === 'attack' ? '#b8452f' : def.type === 'power' ? '#7a5fd0' : '#2e5a3a');
    // Type + text.
    text(def.type === 'attack' ? 'SERANGAN' : def.type === 'power' ? 'KEKUATAN' : 'KEAHLIAN', x + w / 2, y + h * 0.66, 11, '#8a7a52', 'center', true);
    context.font = `14px ${FONT}`;
    const lines = wrapText(context, stats.text, w - 24);
    lines.forEach((line, i) => text(line, x + w / 2, y + h * 0.66 + 20 + i * 17, 14, PALETTE.cardText, 'center'));
    if (action) ui.clickables.push({ x, y, w, h, action, data });
  }

  function drawForest() {
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Layered jungle hills and a big moon.
    context.fillStyle = '#e8c15a';
    context.beginPath();
    context.arc(1050, 130, 62, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#123524';
    context.beginPath();
    context.moveTo(0, 520);
    context.quadraticCurveTo(320, 380, 640, 500);
    context.quadraticCurveTo(960, 620, 1280, 470);
    context.lineTo(1280, 720);
    context.lineTo(0, 720);
    context.closePath();
    context.fill();
    context.fillStyle = '#0f2a1b';
    context.beginPath();
    context.moveTo(0, 600);
    context.quadraticCurveTo(420, 480, 860, 580);
    context.quadraticCurveTo(1080, 630, 1280, 560);
    context.lineTo(1280, 720);
    context.lineTo(0, 720);
    context.closePath();
    context.fill();
    // A few palm silhouettes.
    context.strokeStyle = '#0a1a10';
    context.lineWidth = 8;
    for (const [tx, ty, th] of [[120, 620, 130], [1160, 630, 150], [240, 660, 100]]) {
      context.beginPath();
      context.moveTo(tx, ty);
      context.quadraticCurveTo(tx + 10, ty - th * 0.6, tx - 6, ty - th);
      context.stroke();
      for (let i = 0; i < 5; i += 1) {
        const a = -Math.PI * (0.15 + i * 0.17);
        context.beginPath();
        context.moveTo(tx - 6, ty - th);
        context.quadraticCurveTo(tx - 6 + Math.cos(a) * 55, ty - th + Math.sin(a) * 55 - 18, tx - 6 + Math.cos(a) * 95, ty - th + Math.sin(a) * 95 + 22);
        context.stroke();
      }
    }
  }

  function drawTopBar(session, ui) {
    const run = session.run;
    context.fillStyle = 'rgba(10, 26, 16, 0.92)';
    context.fillRect(0, 0, FIELD.width, 56);
    text('RIMBA KARTU', 24, 36, 22, PALETTE.gold, 'left', true);
    hpBar(210, 20, 200, run.hero.hp, run.hero.maxHp, 0);
    text(`Emas ${run.hero.gold}`, 470, 36, 20, PALETTE.gold, 'left', true);
    text(`Ruangan ${run.roomsCleared}`, 620, 36, 20, PALETTE.text, 'left');
    text(`Deck ${run.deck.length} kartu`, 780, 36, 20, PALETTE.text, 'left');
    if (ui) ui.clickables.push({ x: 770, y: 8, w: 150, h: 40, action: 'deck-view' });
    if (run.relics.length > 0) {
      text(`Relik: ${run.relics.map((r) => RELIC_DEFS[r].name).join(', ')}`, 960, 36, 16, PALETTE.muted, 'left');
    }
  }

  function drawMessage(session, y) {
    if (!session.message) return;
    text(session.message, FIELD.width / 2, y || 84, 18, PALETTE.muted, 'center');
  }

  function drawTitle(session, best, ui) {
    drawForest();
    text('RIMBA KARTU', FIELD.width / 2, 210, 84, PALETTE.gold, 'center', true);
    text('Deckbuilder Nusantara — susun dekmu, taklukkan rimba', FIELD.width / 2, 258, 24, PALETTE.text, 'center');
    text('Deck · Hand · Energi · Musuh dengan Intent · Peta Ruangan', FIELD.width / 2, 296, 18, PALETTE.muted, 'center');
    button(ui, FIELD.width / 2 - 130, 350, 260, 60, 'MULAI PETUALANGAN', 'start');
    text('Klik kartu untuk memainkannya · Angka 1-9 pilih kartu · Spasi akhiri giliran · M suara', FIELD.width / 2, 460, 16, PALETTE.muted, 'center');
    text(`Menangkan pertarungan, pilih kartu hadiah, kalahkan Naga Rimba di ujung peta.`, FIELD.width / 2, 488, 16, PALETTE.muted, 'center');
    if (best > 0) text(`Skor terbaik: ${best}`, FIELD.width / 2, 540, 18, PALETTE.gold, 'center', true);
    text('Seed: ' + session.run.seed, FIELD.width / 2, 690, 14, PALETTE.dim, 'center');
  }

  function nodePos(node) {
    const x = node.col === 7 ? 1170 : 150 + (node.col - 1) * 150;
    const y = node.row === 0 ? 210 : node.row === 1 ? 370 : 530;
    return { x, y };
  }

  function drawMap(session, ui) {
    drawForest();
    drawTopBar(session, ui);
    text('PETA RIMBA — pilih ruangan berikutnya', FIELD.width / 2, 100, 24, PALETTE.text, 'center', true);
    drawMessage(session, 132);
    const run = session.run;
    const offered = session.screen === 'map'
      ? (run.currentNodeId ? run.map.byId[run.currentNodeId].next : run.map.nodes.filter((n) => n.col === 1).map((n) => n.id))
      : [];
    // Links.
    context.strokeStyle = '#2e5a3a';
    context.lineWidth = 3;
    for (const node of run.map.nodes) {
      const a = nodePos(node);
      for (const nextId of node.next) {
        const b = nodePos(run.map.byId[nextId]);
        context.beginPath();
        context.moveTo(a.x, a.y);
        context.lineTo(b.x, b.y);
        context.stroke();
      }
    }
    // Nodes.
    for (const node of run.map.nodes) {
      const p = nodePos(node);
      const isOffered = offered.includes(node.id);
      const isCurrent = run.currentNodeId === node.id;
      const fill = node.type === 'boss' ? '#b8452f' : node.type === 'elite' ? '#8a5fd0' : node.type === 'rest' ? '#7ddc8a' : node.type === 'shop' ? '#e8c15a' : node.type === 'event' ? '#5aa9e6' : '#1e4229';
      if (isOffered) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 4;
        context.beginPath();
        context.arc(p.x, p.y, 44, 0, Math.PI * 2);
        context.stroke();
      }
      context.fillStyle = node.done && !isCurrent ? '#3a4a3e' : fill;
      context.beginPath();
      context.arc(p.x, p.y, 36, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = isCurrent ? PALETTE.gold : PALETTE.panelEdge;
      context.lineWidth = isCurrent ? 4 : 2;
      context.stroke();
      if (node.type === 'battle') {
        // A drawn sword: the ⚔ glyph has no font in headless Chrome and shows as an X.
        drawIcon(context, 'sword', p.x, p.y, 34, '#f2ead8');
      } else {
        text(NODE_LABEL[node.type], p.x, p.y + 6, node.type === 'elite' || node.type === 'boss' ? 15 : 18, '#f2ead8', 'center', true);
      }
      if (isCurrent) text('KAMU', p.x, p.y - 48, 14, PALETTE.gold, 'center', true);
      if (isOffered) ui.clickables.push({ x: p.x - 40, y: p.y - 40, w: 80, h: 80, action: 'node', data: node.id });
    }
    // Legend.
    text('Pedang = Pertarungan   ELITE = Musuh kuat   API = Istirahat   ? = Kejadian   TOKO = Belanja   BOSS = Naga Rimba', FIELD.width / 2, 668, 16, PALETTE.muted, 'center');
  }

  function drawEnemy(ui, combat, enemy, index, total, selected) {
    const x = total === 1 ? 640 : 440 + index * 400;
    const y = 250;
    // Intent bubble above the enemy.
    const label = enemyIntentLabel(enemy);
    const kind = enemy.intent ? enemy.intent.kind : '';
    const bubbleColor = kind === 'attack' || kind === 'attack-debuff' ? '#b8452f' : kind === 'block' ? '#2f6fb8' : kind === 'buff' ? '#c97a1e' : '#7a5fd0';
    context.font = `700 17px ${FONT}`;
    const labelWidth = context.measureText(label).width + 28;
    context.fillStyle = bubbleColor;
    roundRect(context, x - labelWidth / 2, y - 148, labelWidth, 36, 18);
    context.fill();
    text(label, x, y - 124, 17, '#ffffff', 'center', true);
    // Body: a coloured creature with eyes.
    context.fillStyle = enemy.color;
    context.beginPath();
    context.ellipse(x, y, 72, 62, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath();
    context.ellipse(x, y + 46, 72, 16, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(x - 24, y - 12, 11, 0, Math.PI * 2);
    context.arc(x + 24, y - 12, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#1a1a1a';
    context.beginPath();
    context.arc(x - 24, y - 12, 5, 0, Math.PI * 2);
    context.arc(x + 24, y - 12, 5, 0, Math.PI * 2);
    context.fill();
    drawIcon(context, enemy.glyph, x, y + 34, 30, 'rgba(255,255,255,0.85)');
    if (selected) {
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 4;
      context.beginPath();
      context.ellipse(x, y, 82, 72, 0, 0, Math.PI * 2);
      context.stroke();
    }
    text(enemy.name, x, y + 96, 20, PALETTE.text, 'center', true);
    hpBar(x - 80, y + 108, 160, enemy.hp, enemy.maxHp, enemy.block);
    statusLine(x, y + 146, enemy);
    ui.clickables.push({ x: x - 85, y: y - 80, w: 170, h: 170, action: 'target', data: index });
  }

  function drawHero(combat) {
    const x = 150;
    const y = 470;
    // The pendekar: a standing figure with a headband and a blade.
    context.fillStyle = '#3d6b4f';
    context.beginPath();
    context.arc(x, y - 58, 26, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#e8c15a';
    context.fillRect(x - 28, y - 78, 56, 8);
    context.fillStyle = '#2e5a3a';
    context.beginPath();
    context.moveTo(x - 22, y - 34);
    context.lineTo(x + 22, y - 34);
    context.lineTo(x + 30, y + 40);
    context.lineTo(x - 30, y + 40);
    context.closePath();
    context.fill();
    context.strokeStyle = '#d8d8d8';
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(x + 30, y - 20);
    context.lineTo(x + 78, y - 70);
    context.stroke();
    text('PENDEKAR RIMBA', x, y + 66, 16, PALETTE.text, 'center', true);
    hpBar(x - 80, y + 78, 160, combat.hero.hp, combat.hero.maxHp, combat.hero.block);
    statusLine(x, y + 116, combat.hero);
  }

  function drawCombat(session, ui) {
    const combat = session.combat;
    drawForest();
    drawTopBar(session, ui);
    drawMessage(session);
    const alive = combat.enemies.filter((e) => e.hp > 0);
    combat.enemies.forEach((enemy, i) => {
      if (enemy.hp > 0) drawEnemy(ui, combat, enemy, alive.indexOf(enemy), alive.length, session.selectedTarget === alive.indexOf(enemy));
    });
    drawHero(combat);
    // Energy orb, between the draw pile and the hand so no card covers it.
    context.fillStyle = '#12324a';
    context.beginPath();
    context.arc(170, 632, 34, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.energy;
    context.lineWidth = 3;
    context.stroke();
    text(`${combat.energy}/${combat.maxEnergy}`, 170, 640, 22, PALETTE.energy, 'center', true);
    text('ENERGI', 170, 684, 12, PALETTE.muted, 'center', true);
    // Draw pile and discard pile.
    context.fillStyle = PALETTE.panel2;
    roundRect(context, 24, 560, 92, 120, 10);
    context.fill();
    text('AMBIL', 70, 610, 14, PALETTE.text, 'center', true);
    text(combat.drawPile.length, 70, 646, 24, PALETTE.gold, 'center', true);
    ui.clickables.push({ x: 24, y: 560, w: 92, h: 120, action: 'deck-view', data: 'draw' });
    context.fillStyle = PALETTE.panel2;
    roundRect(context, 1164, 560, 92, 120, 10);
    context.fill();
    text('BUANG', 1210, 610, 14, PALETTE.text, 'center', true);
    text(combat.discardPile.length, 1210, 646, 24, PALETTE.gold, 'center', true);
    ui.clickables.push({ x: 1164, y: 560, w: 92, h: 120, action: 'deck-view', data: 'discard' });
    // End turn.
    button(ui, 1090, 470, 166, 54, 'AKHIRI GILIRAN', 'end-turn');
    text(`Giliran ${combat.turn}`, 1173, 456, 15, PALETTE.muted, 'center');
    // Hand.
    const n = combat.hand.length;
    const cardW = 148;
    const cardH = 196;
    const gap = n > 1 ? Math.min(158, (FIELD.width - 460) / (n - 1)) : 0;
    const startX = FIELD.width / 2 - ((n - 1) * gap) / 2 - cardW / 2;
    combat.hand.forEach((card, i) => {
      const playable = cardStats(card).cost <= combat.energy;
      const y = 500 + (i % 2 === 0 ? 0 : 6);
      if (!playable) context.globalAlpha = 0.55;
      drawCard(ui, card, startX + i * gap, y, cardW, cardH, 'card', i);
      context.globalAlpha = 1;
    });
    text('Klik kartu untuk memainkannya · klik musuh untuk memilih target · Spasi akhiri giliran', FIELD.width / 2, 716, 13, PALETTE.dim, 'center');
  }

  function drawChoicePanel(session, ui, title, lines, choices) {
    drawForest();
    drawTopBar(session, ui);
    panel(340, 150, 600, 380, PALETTE.panel);
    text(title, 640, 215, 34, PALETTE.gold, 'center', true);
    context.font = `18px ${FONT}`;
    const wrapped = wrapText(context, lines, 520);
    wrapped.forEach((line, i) => text(line, 640, 260 + i * 26, 18, PALETTE.text, 'center'));
    choices.forEach((choice, i) => {
      const y = 330 + i * 70;
      button(ui, 400, y, 480, 52, `${choice.label} — ${choice.detail}`, choice.action, choice.data);
    });
  }

  function drawReward(session, ui) {
    drawForest();
    drawTopBar(session, ui);
    text('HADIAH PERTARUNGAN', FIELD.width / 2, 130, 34, PALETTE.gold, 'center', true);
    drawMessage(session);
    const cards = session.rewardCards || [];
    cards.forEach((card, i) => {
      drawCard(ui, card, 400 + i * 220, 220, 190, 250, 'reward', i);
    });
    text('Pilih 1 kartu untuk masuk ke deckmu', FIELD.width / 2, 520, 20, PALETTE.text, 'center');
    if (session.relicChoices) text('Setelah ini: pilih 1 relik.', FIELD.width / 2, 552, 16, PALETTE.muted, 'center');
  }

  function drawRelic(session, ui) {
    drawForest();
    drawTopBar(session, ui);
    text('PILIH RELIK', FIELD.width / 2, 130, 34, PALETTE.gold, 'center', true);
    drawMessage(session);
    (session.relicChoices || []).forEach((id, i) => {
      const x = 440 + i * 280;
      panel(x, 220, 220, 220, PALETTE.panel2);
      drawIcon(context, 'spark', x + 110, 290, 56, PALETTE.gold);
      text(RELIC_DEFS[id].name, x + 110, 350, 20, PALETTE.text, 'center', true);
      context.font = `15px ${FONT}`;
      wrapText(context, RELIC_DEFS[id].text, 190).forEach((line, j) => text(line, x + 110, 384 + j * 20, 15, PALETTE.muted, 'center'));
      ui.clickables.push({ x, y: 220, w: 220, h: 220, action: 'relic', data: i });
    });
    text('Klik satu relik untuk mengambilnya', FIELD.width / 2, 500, 18, PALETTE.text, 'center');
  }

  function drawRest(session, ui) {
    drawChoicePanel(session, ui, 'API UNGGUN', 'Api berderak hangat. Istirahatlah sejenak sebelum melangkah lebih dalam ke rimba.', [
      { label: 'Beristirahat', detail: `Pulih ${Math.round(session.run.hero.maxHp * 0.3)} HP`, action: 'rest', data: 'heal' },
      { label: 'Asah Kartu', detail: 'Upgrade 1 kartu acak di deck', action: 'rest', data: 'upgrade' },
    ]);
  }

  function drawEvent(session, ui) {
    const event = session.event;
    if (!event) return;
    drawChoicePanel(session, ui, event.title, event.text, event.choices.map((c, i) => ({
      label: c.label, detail: c.detail, action: 'event', data: i,
    })));
  }

  function drawShop(session, ui) {
    drawForest();
    drawTopBar(session, ui);
    text('WARUNG RIMBA', FIELD.width / 2, 110, 34, PALETTE.gold, 'center', true);
    drawMessage(session);
    const stock = session.shopStock || [];
    stock.forEach((item, i) => {
      const x = 130 + i * 210;
      drawCard(ui, item.card, x, 170, 180, 240, 'shop-buy', i, session.run.hero.gold >= item.price);
      text(`${item.price} emas`, x + 90, 448, 20, session.run.hero.gold >= item.price ? PALETTE.gold : PALETTE.danger, 'center', true);
    });
    button(ui, 420, 500, 200, 52, 'Lepas Kartu (75 emas)', 'shop-remove', null, session.run.hero.gold >= 75 && session.run.deck.length > 1);
    button(ui, 660, 500, 200, 52, 'Lanjutkan Jalan', 'shop-leave');
    text('Klik kartu untuk membelinya', FIELD.width / 2, 590, 16, PALETTE.muted, 'center');
  }

  function drawEnd(session, best, ui, won) {
    drawForest();
    const run = session.run;
    panel(340, 150, 600, 400, PALETTE.panel);
    text(won ? 'MENANG! NAGA RIMBA TUMBANG' : 'KALAH DI RIMBA', 640, 225, 32, won ? PALETTE.gold : PALETTE.danger, 'center', true);
    text(won ? 'Rimba kembali tenang. Pendekar pulang membawa legenda.' : 'Pendekar tumbang... tapi rimba selalu memberi kesempatan kedua.', 640, 268, 17, PALETTE.text, 'center');
    text(`Skor: ${run.score}`, 640, 330, 26, PALETTE.gold, 'center', true);
    text(`Ruangan dilewati: ${run.roomsCleared}   ·   Emas: ${run.hero.gold}   ·   Deck: ${run.deck.length} kartu`, 640, 372, 18, PALETTE.muted, 'center');
    if (run.relics.length > 0) text(`Relik: ${run.relics.map((r) => RELIC_DEFS[r].name).join(', ')}`, 640, 404, 16, PALETTE.muted, 'center');
    text(`Skor terbaik: ${Math.max(best, run.score)}`, 640, 442, 18, PALETTE.text, 'center');
    button(ui, 490, 470, 300, 56, 'MAIN LAGI', 'restart');
    text('Seed run ini: ' + run.seed, 640, 690, 14, PALETTE.dim, 'center');
  }

  function drawDeckView(session, ui) {
    drawForest();
    context.fillStyle = 'rgba(6, 15, 10, 0.85)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text(session.deckView === 'draw' ? 'TUMPUKAN AMBIL' : session.deckView === 'discard' ? 'TUMPUKAN BUANG' : 'DECKMU', FIELD.width / 2, 90, 32, PALETTE.gold, 'center', true);
    let cards = session.run.deck;
    if (session.combat && session.deckView === 'draw') cards = session.combat.drawPile;
    if (session.combat && session.deckView === 'discard') cards = session.combat.discardPile;
    const counts = {};
    const order = [];
    for (const card of cards) {
      const key = card.id + (card.upgraded ? '+' : '');
      if (!counts[key]) { counts[key] = 0; order.push(card); }
      counts[key] += 1;
    }
    order.forEach((card, i) => {
      const x = 140 + (i % 6) * 180;
      const y = 130 + Math.floor(i / 6) * 230;
      drawCard(ui, card, x, y, 150, 200, null);
      if (counts[card.id + (card.upgraded ? '+' : '')] > 1) {
        text(`x${counts[card.id + (card.upgraded ? '+' : '')]}`, x + 150, y + 218, 16, PALETTE.gold, 'right', true);
      }
    });
    if (order.length === 0) text('Kosong.', FIELD.width / 2, 300, 20, PALETTE.muted, 'center');
    button(ui, FIELD.width / 2 - 90, 640, 180, 50, 'TUTUP', 'deck-close');
  }

  /** Paint one frame and register this frame's clickable regions in `ui.clickables`. */
  function draw(session, best, ui) {
    ui.clickables.length = 0;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (session.deckView) {
      drawDeckView(session, ui);
      return;
    }
    if (session.screen === 'title') drawTitle(session, best, ui);
    else if (session.screen === 'map') drawMap(session, ui);
    else if (session.screen === 'combat') drawCombat(session, ui);
    else if (session.screen === 'reward') drawReward(session, ui);
    else if (session.screen === 'relic') drawRelic(session, ui);
    else if (session.screen === 'rest') drawRest(session, ui);
    else if (session.screen === 'event') drawEvent(session, ui);
    else if (session.screen === 'shop') drawShop(session, ui);
    else if (session.screen === 'victory') drawEnd(session, best, ui, true);
    else if (session.screen === 'defeat') drawEnd(session, best, ui, false);
    else drawTitle(session, best, ui);
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** Window pixels to logical playfield pixels. */
    toLogical(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left) / rect.width * canvas.width / view.scale - view.x / view.scale,
        y: (clientY - rect.top) / rect.height * canvas.height / view.scale - view.y / view.scale,
      };
    },
  };
}
