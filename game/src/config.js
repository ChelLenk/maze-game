// Labyrinth of the Ninth Lantern — campaign and tuning data.
// Nine lanterns were lit in the drowned city; eight went out. You carry the ninth.

export const W = 1024, H = 720;
export const HUD_H = 64;

// Each level: grid size (cells), generator, braiding (loop fraction), hazards.
export const LEVELS = [
  { name: 'The Drowned Gate',    cols: 15, rows: 11, gen: 'backtracker', braid: 0.10, chasers: 1, sentries: 0, keys: 1, gems: 8,  traps: 2,  portals: 0, theme: 0, time: 150 },
  { name: 'Saltmarket Rows',     cols: 17, rows: 12, gen: 'prim',        braid: 0.14, chasers: 1, sentries: 1, keys: 1, gems: 10, traps: 3,  portals: 1, theme: 1, time: 165 },
  { name: 'The Cartographer',    cols: 19, rows: 13, gen: 'kruskal',     braid: 0.12, chasers: 2, sentries: 1, keys: 2, gems: 12, traps: 4,  portals: 1, theme: 2, time: 180 },
  { name: 'Flooded Archive',     cols: 21, rows: 14, gen: 'backtracker', braid: 0.18, chasers: 2, sentries: 2, keys: 2, gems: 14, traps: 5,  portals: 1, theme: 0, time: 195 },
  { name: 'The Glass Warren',    cols: 23, rows: 15, gen: 'prim',        braid: 0.16, chasers: 3, sentries: 2, keys: 2, gems: 16, traps: 6,  portals: 2, theme: 3, time: 210 },
  { name: 'Ember Stair',         cols: 25, rows: 16, gen: 'kruskal',     braid: 0.20, chasers: 3, sentries: 3, keys: 3, gems: 18, traps: 8,  portals: 2, theme: 4, time: 225 },
  { name: 'The Quiet Engine',    cols: 27, rows: 17, gen: 'backtracker', braid: 0.22, chasers: 4, sentries: 3, keys: 3, gems: 20, traps: 9,  portals: 2, theme: 2, time: 240 },
  { name: 'Widow’s Orchard',     cols: 29, rows: 18, gen: 'prim',        braid: 0.24, chasers: 4, sentries: 4, keys: 3, gems: 22, traps: 11, portals: 3, theme: 1, time: 255 },
  { name: 'The Ninth Lantern',   cols: 31, rows: 19, gen: 'kruskal',     braid: 0.26, chasers: 5, sentries: 4, keys: 4, gems: 26, traps: 13, portals: 3, theme: 5, time: 300 },
];

export const THEMES = [
  { name: 'drowned',  floor: '#1b2340', floorAlt: '#202a4d', wall: '#46548c', wallTop: '#6d80bd', accent: '#7fd4ff', glow: '255,190,90' },
  { name: 'salt',     floor: '#2a2338', floorAlt: '#332b47', wall: '#6b5a8c', wallTop: '#9a84c2', accent: '#ffd98a', glow: '255,200,110' },
  { name: 'archive',  floor: '#1d2b26', floorAlt: '#24362f', wall: '#4c7263', wallTop: '#74a38d', accent: '#a8e6b0', glow: '255,214,140' },
  { name: 'glass',    floor: '#16283a', floorAlt: '#1c3249', wall: '#4f7ea3', wallTop: '#84b8d9', accent: '#bfe9ff', glow: '200,230,255' },
  { name: 'ember',    floor: '#2e1c1c', floorAlt: '#3a2422', wall: '#8c5546', wallTop: '#bd826d', accent: '#ffb37f', glow: '255,160,80' },
  { name: 'ninth',    floor: '#141126', floorAlt: '#1b1736', wall: '#584a96', wallTop: '#8d7ad9', accent: '#ffe9a8', glow: '255,220,150' },
];

export const DIFFICULTIES = [
  { id: 'keeper',  label: 'Lantern Keeper', blurb: 'A forgiving light. 5 hearts, slow shades, generous time.', hearts: 5, shadeSpeed: 0.72, timeMul: 1.35, lantern: 4.6, scoreMul: 1 },
  { id: 'warden',  label: 'Warden',         blurb: 'The intended walk. 3 hearts, shades that hunt.',          hearts: 3, shadeSpeed: 1.0,  timeMul: 1.0,  lantern: 3.9, scoreMul: 2 },
  { id: 'eclipse', label: 'Eclipse',        blurb: 'Two hearts, a candle stub, shades at full speed.',        hearts: 2, shadeSpeed: 1.28, timeMul: 0.8,  lantern: 3.1, scoreMul: 4 },
];

export const SCORE = { gem: 50, key: 150, door: 100, portal: 25, level: 500, heart: 200, secondLeft: 5, hintCost: 75, trap: -40 };
export const KEY_COLORS = ['#ffd166', '#7fd4ff', '#ff8fab', '#a8e6b0'];
export const KEY_NAMES = ['brass', 'tide', 'rose', 'moss'];
