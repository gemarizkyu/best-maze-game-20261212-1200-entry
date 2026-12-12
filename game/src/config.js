// Lantern Labyrinth tuning: one place for every number the game balances on.
// The logical stage is 1280x720; the maze board sits left, the ledger panel right.

export const STAGE = { width: 1280, height: 720 };
export const BOARD = { x: 28, y: 64, width: 856, height: 628 };
export const PANEL = { x: 912, y: 28, width: 340, height: 664 };

// Three depths. Each grows wider, braids more loops into the maze, and wakes
// another wisp. Par is the time a clean run beats for a score bonus.
export const DEPTHS = [
  { name: 'The Moss Steps', cols: 19, rows: 13, braid: 0.10, wisps: 2, gems: 7, par: 95 },
  { name: 'The Drowned Arcade', cols: 25, rows: 17, braid: 0.14, wisps: 3, gems: 9, par: 150 },
  { name: 'The Moonless Deep', cols: 31, rows: 21, braid: 0.18, wisps: 4, gems: 11, par: 220 },
];

export const SHARDS_PER_DEPTH = 3;
export const HEARTS = 3;
export const PLAYER_SPEED = 5.4; // cells per second
export const LANTERN_RADIUS = 4.6; // cells of full light around the keeper
export const EXPLORE_RADIUS = 3.4; // cells the map inks in as you pass
export const STEP_SECONDS = 1 / 60;

export const SCORE = { gem: 50, shard: 250, depth: 1000, parSecond: 8, heart: 300 };

// Night-garden palette: ink blue stone, moss, lantern amber, moon silver.
export const PALETTE = {
  ink: '#070b16',
  deep: '#0d1526',
  stone: '#2b3a55',
  stoneLight: '#46587a',
  stoneDark: '#1a2438',
  floorA: '#16213a',
  floorB: '#131d33',
  floorSeen: '#1d2c4c',
  moss: '#3f7d5a',
  amber: '#ffb84d',
  amberSoft: '#ffd28a',
  moon: '#e8eefc',
  shard: '#9fd8ff',
  gem: '#ff7eb6',
  wisp: '#8ef2d2',
  heart: '#ff5d73',
  panel: '#101a30',
  panelEdge: '#2e4066',
  text: '#eef2fb',
  muted: '#93a4c4',
  gold: '#f2c94c',
};

export const FONT_DISPLAY = 'Georgia, "Times New Roman", serif';
export const FONT_UI = '"Segoe UI", system-ui, -apple-system, sans-serif';
export const BEST_KEY = 'lantern-labyrinth.best';
