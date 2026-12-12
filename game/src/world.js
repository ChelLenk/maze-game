// World state and rules: level construction (exit at the maze's true far
// point, keys placed before their doors, shades spawned away from you),
// smooth cell-to-cell movement, hunting shades, traps, portals, scoring.
import { LEVELS, DIFFICULTIES, SCORE } from './config.js';
import { generateMaze, bfs, pathTo, farthestCell, passable, DIRS } from './maze.js';
import { makeRng, shuffle, randInt } from './random.js';

export function newGame(seed, difficultyIndex, mode) {
  const diff = DIFFICULTIES[difficultyIndex];
  return {
    seed, mode, diff, difficultyIndex,
    screen: 'menu', levelIndex: 0, score: 0, gemsTotal: 0, deaths: 0,
    hearts: diff.hearts, startedAt: 0, elapsed: 0, message: '', messageT: 0,
    level: null, best: loadBest(), shake: 0, flash: 0, particles: [],
  };
}

function loadBest() {
  try { return JSON.parse(localStorage.getItem('ninth-lantern-best') || '{}'); } catch { return {}; }
}
export function saveBest(game) {
  const key = `${game.mode}-${game.diff.id}`;
  if (!game.best[key] || game.score > game.best[key]) {
    game.best[key] = game.score;
    try { localStorage.setItem('ninth-lantern-best', JSON.stringify(game.best)); } catch { /* private mode */ }
  }
}

export function startLevel(game, levelIndex) {
  const spec = game.mode === 'endless' ? endlessSpec(levelIndex) : LEVELS[levelIndex];
  const rng = makeRng(game.seed + levelIndex * 7919);
  const grid = generateMaze(spec.cols, spec.rows, spec.gen, spec.braid, rng);
  const start = [0, spec.rows - 1];
  const far = farthestCell(grid, null, start[0], start[1]);
  const exit = far.cell;
  const solution = pathTo(bfs(grid, null, start[0], start[1]), start[0], start[1], exit[0], exit[1]) || [];

  const doors = new Map(); const keys = []; const gems = []; const traps = []; const portals = [];
  const occupied = new Set([`${start[0]},${start[1]}`, `${exit[0]},${exit[1]}`]);
  const distFromStart = far.dist;

  // Doors sit ON the solution path; each matching key hides off-path in the
  // region reachable before that door, so a level is always solvable.
  const doorSpots = [];
  for (let i = 0; i < spec.keys; i++) {
    const at = Math.floor(solution.length * (0.3 + 0.55 * (spec.keys === 1 ? 0.5 : i / (spec.keys - 1 || 1))));
    const a = solution[Math.min(at, solution.length - 2)], b = solution[Math.min(at + 1, solution.length - 1)];
    const dir = DIRS.findIndex(d => a[0] + d.dx === b[0] && a[1] + d.dy === b[1]);
    if (dir < 0 || doorSpots.some(s => s.a[0] === a[0] && s.a[1] === a[1])) continue;
    doorSpots.push({ a, b, dir, color: i % 4 });
  }
  for (const s of doorSpots) {
    doors.set(`${s.a[0]},${s.a[1]},${s.dir}`, { locked: true, color: s.color, x: s.a[0], y: s.a[1], dir: s.dir });
    doors.set(`${s.b[0]},${s.b[1]},${DIRS[s.dir].opp}`, { locked: true, color: s.color, x: s.b[0], y: s.b[1], dir: DIRS[s.dir].opp });
  }
  // Reachable region with all doors locked = where keys may live.
  const lockedReach = bfs(grid, doors, start[0], start[1]).dist;
  const keyCandidates = [...lockedReach.keys()]
    .map(k => k.split(',').map(Number))
    .filter(([x, y]) => !occupied.has(`${x},${y}`) && (distFromStart.get(`${x},${y}`) || 0) > 4);
  shuffle(rng, keyCandidates);
  // Prefer dead ends / far cells for keys: sort by distance, sample the far half.
  keyCandidates.sort((p, q) => (distFromStart.get(`${q[0]},${q[1]}`) || 0) - (distFromStart.get(`${p[0]},${p[1]}`) || 0));
  const keyPool = keyCandidates.slice(0, Math.max(6, keyCandidates.length >> 1));
  shuffle(rng, keyPool);
  for (const s of doorSpots) {
    const spot = keyPool.find(([x, y]) => !occupied.has(`${x},${y}`));
    if (!spot) break;
    occupied.add(`${spot[0]},${spot[1]}`);
    keys.push({ x: spot[0], y: spot[1], color: s.color, taken: false });
  }
  // If a key could not be placed, unlock its door rather than soft-lock.
  if (keys.length < doorSpots.length) for (const d of doors.values()) d.locked = false;

  const freeCells = shuffle(rng, grid.cells.map(c => [c.x, c.y]).filter(([x, y]) => !occupied.has(`${x},${y}`)));
  const take = (n, minDist = 0) => {
    const out = [];
    for (const [x, y] of freeCells) {
      if (out.length >= n) break;
      if (occupied.has(`${x},${y}`)) continue;
      if ((distFromStart.get(`${x},${y}`) || 0) < minDist) continue;
      occupied.add(`${x},${y}`); out.push([x, y]);
    }
    return out;
  };
  for (const [x, y] of take(spec.gems, 2)) gems.push({ x, y, taken: false, phase: rng() * 6.28 });
  for (const [x, y] of take(spec.traps, 5)) traps.push({ x, y, sprung: false, phase: rng() * 6.28 });
  const portalCells = take(spec.portals * 2, 6);
  for (let i = 0; i + 1 < portalCells.length; i += 2)
    portals.push({ ax: portalCells[i][0], ay: portalCells[i][1], bx: portalCells[i + 1][0], by: portalCells[i + 1][1], hue: i * 70 });
  const hearts = take(levelIndex % 3 === 2 ? 1 : 0, 8).map(([x, y]) => ({ x, y, taken: false }));
  const oils = take(2, 4).map(([x, y]) => ({ x, y, taken: false })); // lantern oil: wider light

  const shades = [];
  const spawnCells = take(spec.chasers + spec.sentries, Math.floor(spec.cols * 0.55));
  spawnCells.forEach(([x, y], i) => shades.push({
    x, y, px: x, py: y, tx: x, ty: y, t: 1, kind: i < spec.chasers ? 'chaser' : 'sentry',
    speed: (i < spec.chasers ? 2.05 : 1.55) * game.diff.shadeSpeed * (0.92 + rng() * 0.16),
    path: [], repath: rng() * 0.5, phase: rng() * 6.28, home: [x, y],
  }));

  game.levelIndex = levelIndex;
  game.level = {
    spec, grid, doors, keys, gems, traps, portals, hearts, oils, shades,
    start, exit, solutionLength: solution.length,
    player: { x: start[0], y: start[1], px: start[0], py: start[1], tx: start[0], ty: start[1], t: 1, dir: 1, moving: false, dashT: 0, dashCd: 0, invuln: 0, keysHeld: [] },
    timeLeft: Math.round(spec.time * game.diff.timeMul), timeTotal: Math.round(spec.time * game.diff.timeMul),
    gemsGot: 0, hint: null, hintT: 0, showMap: false, portalCd: 0, lanternBoost: 0,
    visited: new Set([`${start[0]},${start[1]}`]), finished: false, winT: 0,
  };
  game.screen = 'play';
  say(game, `${spec.name} — find the ${keys.length ? 'keys, then the' : ''} lantern door.`);
  return game.level;
}

function endlessSpec(n) {
  const base = LEVELS[Math.min(n, LEVELS.length - 1)];
  const grow = Math.max(0, n - LEVELS.length + 1);
  return { ...base, name: `Endless Deep ${n + 1}`, cols: Math.min(39, base.cols + grow * 2), rows: Math.min(23, base.rows + grow),
    chasers: Math.min(8, base.chasers + Math.floor(grow / 2)), time: base.time + grow * 15 };
}

export function say(game, text) { game.message = text; game.messageT = 4.2; }

function burst(game, x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, s = 0.6 + Math.random() * 2.2;
    game.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.6, life: 0.7 + Math.random() * 0.5, color, r: 2 + Math.random() * 3 });
  }
}

// One fixed-step update. input: {dir:-1|0..3, dash, hint, map} edge flags
// are consumed by main.js; held direction is read every step.
export function update(game, input, dt, sfx) {
  for (const p of game.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 3.2 * dt; p.life -= dt; }
  game.particles = game.particles.filter(p => p.life > 0);
  if (game.messageT > 0) game.messageT -= dt;
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 2.4);
  if (game.flash > 0) game.flash = Math.max(0, game.flash - dt * 2);
  if (game.screen !== 'play' || !game.level) return;
  const L = game.level, P = L.player;
  game.elapsed += dt;
  L.timeLeft -= dt;
  if (L.hintT > 0) L.hintT -= dt;
  if (L.portalCd > 0) L.portalCd -= dt;
  if (L.lanternBoost > 0) L.lanternBoost -= dt;
  if (P.invuln > 0) P.invuln -= dt;
  if (P.dashCd > 0) P.dashCd -= dt;
  if (L.timeLeft <= 0) { hurt(game, sfx, 'The lantern guttered out.'); L.timeLeft = Math.max(30, L.timeTotal * 0.35); }

  if (input.hint) useHint(game, sfx);
  if (input.map) L.showMap = !L.showMap;

  // --- player movement: glide cell to cell, queue turns like a good maze game
  const speed = (P.dashT > 0 ? 9.5 : 5.4);
  if (P.dashT > 0) P.dashT -= dt;
  if (input.dash && P.dashCd <= 0 && P.t >= 1) { P.dashT = 0.22; P.dashCd = 1.1; sfx.dash(); }
  if (P.t < 1) {
    P.t = Math.min(1, P.t + dt * speed);
    P.px = P.x + (P.tx - P.x) * ease(P.t); P.py = P.y + (P.ty - P.y) * ease(P.t);
    if (P.t >= 1) { P.x = P.tx; P.y = P.ty; arrive(game, sfx); }
  }
  if (P.t >= 1 && input.dir >= 0 && !L.finished) {
    const dir = input.dir;
    const door = L.doors.get(`${P.x},${P.y},${dir}`);
    if (door && door.locked) {
      const ki = P.keysHeld.indexOf(door.color);
      if (ki >= 0) {
        P.keysHeld.splice(ki, 1);
        for (const d of L.doors.values()) if (d.color === door.color) d.locked = false;
        addScore(game, SCORE.door); say(game, 'The lock sighs open.'); sfx.door();
        burst(game, P.x + DIRS[dir].dx * 0.5, P.y + DIRS[dir].dy * 0.5, '#ffd98a', 18);
      } else if (!P.bumpT || P.bumpT <= 0) { P.bumpT = 0.6; say(game, 'Locked. A key of that colour is hidden nearby.'); sfx.bump(); }
    }
    if (passable(L.grid, L.doors, P.x, P.y, dir)) {
      P.tx = P.x + DIRS[dir].dx; P.ty = P.y + DIRS[dir].dy; P.t = 0; P.dir = dir; P.moving = true;
    } else P.moving = false;
  }
  if (P.bumpT > 0) P.bumpT -= dt;

  // --- shades
  for (const s of L.shades) updateShade(game, s, dt, sfx);
  // collision in continuous space
  if (P.invuln <= 0 && !L.finished) {
    for (const s of L.shades) {
      const dx = s.px - P.px, dy = s.py - P.py;
      if (dx * dx + dy * dy < 0.22) { hurt(game, sfx, s.kind === 'chaser' ? 'A shade drank your light!' : 'The sentry caught you!'); break; }
    }
  }
  if (L.finished) { L.winT += dt; }
}

const ease = t => t * t * (3 - 2 * t);

function arrive(game, sfx) {
  const L = game.level, P = L.player;
  L.visited.add(`${P.x},${P.y}`);
  for (const g of L.gems) if (!g.taken && g.x === P.x && g.y === P.y) {
    g.taken = true; L.gemsGot++; game.gemsTotal++; addScore(game, SCORE.gem); sfx.gem();
    burst(game, P.x, P.y, '#7fd4ff', 10);
    if (L.gemsGot === L.gems.length) say(game, 'Every gem in the labyrinth — beautifully done.');
  }
  for (const k of L.keys) if (!k.taken && k.x === P.x && k.y === P.y) {
    k.taken = true; P.keysHeld.push(k.color); addScore(game, SCORE.key); sfx.key();
    say(game, 'A key. Its door is somewhere ahead.'); burst(game, P.x, P.y, '#ffd166', 16);
  }
  for (const h of L.hearts) if (!h.taken && h.x === P.x && h.y === P.y) {
    h.taken = true; game.hearts = Math.min(6, game.hearts + 1); addScore(game, SCORE.heart); sfx.heart();
    say(game, 'Warmth returns. +1 heart.'); burst(game, P.x, P.y, '#ff8fab', 16);
  }
  for (const o of L.oils) if (!o.taken && o.x === P.x && o.y === P.y) {
    o.taken = true; L.lanternBoost = 25; sfx.oil(); say(game, 'Lantern oil — your light swells.');
    burst(game, P.x, P.y, '#ffe9a8', 16);
  }
  for (const t of L.traps) if (!t.sprung && t.x === P.x && t.y === P.y) {
    t.sprung = true; addScore(game, SCORE.trap); game.shake = 0.7; sfx.trap();
    say(game, 'A drowned bell-trap! The shades heard that.');
    for (const s of L.shades) s.repath = 0; // noise draws every shade
    burst(game, P.x, P.y, '#ff9d7f', 14);
  }
  if (L.portalCd <= 0) for (const p of L.portals) {
    const hit = (P.x === p.ax && P.y === p.ay) ? [p.bx, p.by] : (P.x === p.bx && P.y === p.by) ? [p.ax, p.ay] : null;
    if (hit) {
      P.x = P.tx = hit[0]; P.y = P.ty = hit[1]; P.px = hit[0]; P.py = hit[1]; P.t = 1;
      L.portalCd = 1.2; addScore(game, SCORE.portal); sfx.portal();
      say(game, 'The mirror-water takes you elsewhere.'); burst(game, P.x, P.y, '#b48cff', 22);
      break;
    }
  }
  if (P.x === L.exit[0] && P.y === L.exit[1] && !L.finished) {
    L.finished = true; L.winT = 0;
    const bonus = SCORE.level + Math.max(0, Math.floor(L.timeLeft)) * SCORE.secondLeft
      + (L.gemsGot === L.gems.length ? 300 : 0);
    addScore(game, bonus); sfx.win();
    burst(game, P.x, P.y, '#ffe9a8', 42);
    say(game, `Lantern lit. +${bonus} — time, gems and nerve counted.`);
  }
}

function updateShade(game, s, dt, sfx) {
  const L = game.level, P = L.player;
  if (s.t < 1) {
    s.t = Math.min(1, s.t + dt * s.speed);
    s.px = s.x + (s.tx - s.x) * s.t; s.py = s.y + (s.ty - s.y) * s.t;
    if (s.t >= 1) { s.x = s.tx; s.y = s.ty; }
    return;
  }
  s.repath -= dt;
  if (s.repath <= 0 || !s.path.length) {
    s.repath = 0.45;
    const from = bfs(L.grid, L.doors, s.x, s.y);
    let target = null;
    if (s.kind === 'chaser') {
      // Hunt by true maze distance; if the player is behind a locked door,
      // stalk the nearest reachable cell to them instead of freezing.
      target = from.dist.has(`${P.x},${P.y}`) ? [P.x, P.y] : nearestTo(from, P.x, P.y);
    } else {
      // Sentry: patrols between its home and the exit approach, charges
      // only when the player is within 6 maze-steps.
      const pd = from.dist.get(`${P.x},${P.y}`);
      if (pd !== undefined && pd <= 6) target = [P.x, P.y];
      else target = (s.x === s.home[0] && s.y === s.home[1]) ? nearestTo(from, L.exit[0], L.exit[1]) : s.home;
    }
    const path = target && pathTo(from, s.x, s.y, target[0], target[1]);
    s.path = path ? path.slice(1) : [];
  }
  const next = s.path.shift();
  if (next) { s.tx = next[0]; s.ty = next[1]; s.t = 0; }
}

function nearestTo(bfsResult, tx, ty) {
  let best = null, bestD = 1e9;
  for (const k of bfsResult.dist.keys()) {
    const [x, y] = k.split(',').map(Number);
    const d = Math.abs(x - tx) + Math.abs(y - ty);
    if (d < bestD) { bestD = d; best = [x, y]; }
  }
  return best;
}

function useHint(game, sfx) {
  const L = game.level, P = L.player;
  // Thread to the nearest thing you still need: an unheld key, else the exit.
  const from = bfs(L.grid, L.doors, P.x, P.y);
  let target = null;
  const needed = L.keys.filter(k => !k.taken && !P.keysHeld.includes(k.color));
  const lockedLeft = [...L.doors.values()].some(d => d.locked);
  if (lockedLeft && needed.length) {
    needed.sort((a, b) => (from.dist.get(`${a.x},${a.y}`) ?? 1e9) - (from.dist.get(`${b.x},${b.y}`) ?? 1e9));
    target = [needed[0].x, needed[0].y];
  } else target = L.exit;
  const path = pathTo(from, P.x, P.y, target[0], target[1]);
  if (!path) { say(game, 'No thread leads there yet — a locked door bars the way.'); sfx.bump(); return; }
  L.hint = path; L.hintT = 3.2; addScore(game, -SCORE.hintCost); sfx.hint();
  say(game, `A silver thread unspools… (−${SCORE.hintCost})`);
}

function hurt(game, sfx, why) {
  const L = game.level, P = L.player;
  game.hearts--; game.deaths++; game.shake = 1; game.flash = 0.8; sfx.hurt();
  burst(game, P.px, P.py, '#ff6b6b', 24);
  if (game.hearts <= 0) { game.screen = 'gameover'; saveBest(game); return; }
  say(game, `${why} ${game.hearts} heart${game.hearts === 1 ? '' : 's'} left.`);
  P.x = P.tx = L.start[0]; P.y = P.ty = L.start[1]; P.px = L.start[0]; P.py = L.start[1]; P.t = 1; P.invuln = 2.5;
  for (const s of L.shades) { s.x = s.tx = s.home[0]; s.y = s.ty = s.home[1]; s.px = s.home[0]; s.py = s.home[1]; s.t = 1; s.path = []; }
}

function addScore(game, n) { game.score = Math.max(0, game.score + n * game.diff.scoreMul); }

export function levelComplete(game) {
  return game.level && game.level.finished && game.level.winT > 1.6;
}
export function advance(game) {
  const next = game.levelIndex + 1;
  if (game.mode === 'campaign' && next >= LEVELS.length) { game.screen = 'victory'; saveBest(game); return; }
  if (game.mode === 'daily') { game.screen = 'victory'; saveBest(game); return; }
  startLevel(game, next);
}
