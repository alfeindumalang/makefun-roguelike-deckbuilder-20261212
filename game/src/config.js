// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const HERO = {
  maxHp: 70,
  energyPerTurn: 3,
  drawPerTurn: 5,
  handMax: 10,
  startGold: 40,
};

export const MAP = { columns: 8, rows: 3 };

export const PALETTE = {
  backdrop: '#0c1f14',
  backdrop2: '#0a1a10',
  panel: '#16301f',
  panel2: '#1e4229',
  panelEdge: '#2e5a3a',
  gold: '#e8c15a',
  goldDark: '#a8842f',
  text: '#f2ead8',
  muted: '#9db8a4',
  dim: '#6d8a76',
  hp: '#e5534b',
  hpDark: '#7a2b26',
  block: '#5aa9e6',
  energy: '#7fd4ff',
  poison: '#9be15d',
  strength: '#ff9a3d',
  enemy: '#c96a4a',
  boss: '#b8452f',
  card: '#f7f0dc',
  cardEdge: '#c9b98a',
  cardText: '#2a2118',
  danger: '#ff6b5e',
  heal: '#7ddc8a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'rimba-kartu.best';
