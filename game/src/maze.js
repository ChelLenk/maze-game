// Maze generation: three real algorithms (recursive backtracker, randomized
// Prim, randomized Kruskal) plus braiding, so each campaign level genuinely
// feels different — long rivers, many short branches, or even scatter.
// Cells hold walls [N,E,S,W]. Doors later replace some open passages.
import { shuffle, randInt } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, wall: 0, opp: 2 },
  { dx: 1, dy: 0, wall: 1, opp: 3 },
  { dx: 0, dy: 1, wall: 2, opp: 0 },
  { dx: -1, dy: 0, wall: 3, opp: 1 },
];

export function makeGrid(cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++)
    cells.push({ x, y, walls: [true, true, true, true], visited: false });
  return { cols, rows, cells, at: (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x] };
}

function carve(grid, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = DIRS.findIndex(v => v.dx === dx && v.dy === dy);
  if (d >= 0) { a.walls[d] = false; b.walls[DIRS[d].opp] = false; }
}
function neighbours(grid, c) {
  const out = [];
  for (const d of DIRS) { const n = grid.at(c.x + d.dx, c.y + d.dy); if (n) out.push(n); }
  return out;
}

function backtracker(grid, rng) {
  const stack = [grid.at(0, 0)]; stack[0].visited = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const next = neighbours(grid, cur).filter(n => !n.visited);
    if (!next.length) { stack.pop(); continue; }
    const n = next[randInt(rng, next.length)];
    carve(grid, cur, n); n.visited = true; stack.push(n);
  }
}

function prim(grid, rng) {
  const start = grid.at(randInt(rng, grid.cols), randInt(rng, grid.rows));
  start.visited = true;
  let frontier = neighbours(grid, start).map(n => [start, n]);
  while (frontier.length) {
    const i = randInt(rng, frontier.length);
    const [from, to] = frontier[i];
    frontier.splice(i, 1);
    if (to.visited) continue;
    carve(grid, from, to); to.visited = true;
    for (const n of neighbours(grid, to)) if (!n.visited) frontier.push([to, n]);
  }
}

function kruskal(grid, rng) {
  const parent = new Map(grid.cells.map(c => [c, c]));
  const find = c => { while (parent.get(c) !== c) { parent.set(c, parent.get(parent.get(c))); c = parent.get(c); } return c; };
  const edges = [];
  for (const c of grid.cells) {
    const e = grid.at(c.x + 1, c.y), s = grid.at(c.x, c.y + 1);
    if (e) edges.push([c, e]); if (s) edges.push([c, s]);
  }
  shuffle(rng, edges);
  for (const [a, b] of edges) {
    const ra = find(a), rb = find(b);
    if (ra !== rb) { carve(grid, a, b); parent.set(ra, rb); }
  }
  grid.cells.forEach(c => { c.visited = true; });
}

// Braiding removes a fraction of dead-end walls, creating loops: essential
// once shades hunt you, so a corridor is never a guaranteed death sentence.
function braid(grid, rng, fraction) {
  const dead = grid.cells.filter(c => c.walls.filter(Boolean).length === 3);
  shuffle(rng, dead);
  const count = Math.floor(dead.length * fraction * 2);
  let done = 0;
  for (const c of dead) {
    if (done >= count) break;
    if (c.walls.filter(Boolean).length !== 3) continue;
    const options = DIRS.filter(d => c.walls[d.wall] && grid.at(c.x + d.dx, c.y + d.dy));
    if (!options.length) continue;
    const d = options[randInt(rng, options.length)];
    carve(grid, c, grid.at(c.x + d.dx, c.y + d.dy)); done++;
  }
}

export function generateMaze(cols, rows, gen, braidFraction, rng) {
  const grid = makeGrid(cols, rows);
  ({ backtracker, prim, kruskal }[gen] || backtracker)(grid, rng);
  braid(grid, rng, braidFraction);
  return grid;
}

// Passable test honouring locked doors: doors is a Map keyed "x,y,dir" with
// {locked}. A locked door blocks; an unlocked one is just a passage.
export function passable(grid, doors, x, y, dir) {
  const c = grid.at(x, y); if (!c || c.walls[dir]) return false;
  const d = doors && doors.get(`${x},${y},${dir}`);
  return !(d && d.locked);
}

// Breadth-first distances / parent map from a cell. The workhorse behind
// shade hunting, hint threads, spawn placement and solution length.
export function bfs(grid, doors, sx, sy) {
  const dist = new Map([[`${sx},${sy}`, 0]]);
  const prev = new Map();
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    const d0 = dist.get(`${x},${y}`);
    for (let dir = 0; dir < 4; dir++) {
      if (!passable(grid, doors, x, y, dir)) continue;
      const nx = x + DIRS[dir].dx, ny = y + DIRS[dir].dy, k = `${nx},${ny}`;
      if (dist.has(k)) continue;
      dist.set(k, d0 + 1); prev.set(k, `${x},${y}`); queue.push([nx, ny]);
    }
  }
  return { dist, prev };
}

export function pathTo(bfsResult, sx, sy, tx, ty) {
  const { dist, prev } = bfsResult;
  if (!dist.has(`${tx},${ty}`)) return null;
  const path = [[tx, ty]];
  let k = `${tx},${ty}`;
  while (k !== `${sx},${sy}`) { k = prev.get(k); if (!k) return null; path.push(k.split(',').map(Number)); }
  return path.reverse();
}

// The farthest reachable cell from a start — used for the exit so the walk
// is always the longest the maze honestly offers.
export function farthestCell(grid, doors, sx, sy) {
  const { dist } = bfs(grid, doors, sx, sy);
  let best = [sx, sy], bestD = -1;
  for (const [k, d] of dist) if (d > bestD) { bestD = d; best = k.split(',').map(Number); }
  return { cell: best, distance: bestD, dist };
}
