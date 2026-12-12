// Canvas renderer: the whole labyrinth on one screen, darkness pooled
// around your lantern, walls with lit tops, and every actor drawn as a
// small hand-shaped sprite (no image assets anywhere).
import { W, H, HUD_H, THEMES, LEVELS, DIFFICULTIES, KEY_COLORS } from './config.js';

export function draw(ctx, game, time) {
  ctx.save();
  if (game.shake > 0) ctx.translate((Math.random() - 0.5) * game.shake * 10, (Math.random() - 0.5) * game.shake * 10);
  if (game.screen === 'menu') drawMenu(ctx, game, time);
  else if (game.level) { drawPlay(ctx, game, time); drawHud(ctx, game, time); }
  if (game.screen === 'pause') overlay(ctx, 'Paused', ['The lantern waits.', 'P or Esc to resume · R to restart the level']);
  if (game.screen === 'gameover') drawEnd(ctx, game, false);
  if (game.screen === 'victory') drawEnd(ctx, game, true);
  if (game.flash > 0) { ctx.fillStyle = `rgba(255,60,60,${game.flash * 0.28})`; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
}

function bg(ctx, top = '#0b0e1a', bottom = '#161b33') {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // faint stars / dust
  ctx.fillStyle = 'rgba(200,210,255,0.5)';
  for (let i = 0; i < 90; i++) {
    const x = (i * 173) % W, y = (i * 291) % H;
    ctx.globalAlpha = 0.12 + ((i * 37) % 10) / 40;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function lanternIcon(ctx, x, y, r, time, glow = '255,190,90') {
  const flicker = 1 + Math.sin(time * 9) * 0.06 + Math.sin(time * 23) * 0.04;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4.2 * flicker);
  g.addColorStop(0, `rgba(${glow},0.55)`); g.addColorStop(1, `rgba(${glow},0)`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 4.2 * flicker, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2c2416'; ctx.lineWidth = Math.max(2, r * 0.16);
  ctx.strokeRect(x - r * 0.55, y - r * 0.8, r * 1.1, r * 1.6);
  ctx.beginPath(); ctx.arc(x, y - r * 1.05, r * 0.34, Math.PI, 0); ctx.stroke();
  const fg = ctx.createRadialGradient(x, y + r * 0.1, 0, x, y, r * 0.75);
  fg.addColorStop(0, '#fff6d8'); fg.addColorStop(0.55, '#ffca6a'); fg.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = fg;
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.42 * flicker, r * 0.68 * flicker, 0, 0, 7); ctx.fill();
}

function drawMenu(ctx, game, time) {
  bg(ctx);
  // decorative mini-maze watermark
  ctx.strokeStyle = 'rgba(90,105,170,0.20)'; ctx.lineWidth = 3;
  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    let x = 60 + (i * 71) % 900, y = 90 + (i * 131) % 540;
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) { if (s % 2) y += ((i + s) % 3 - 1) * 46; else x += ((i + s) % 3 - 1) * 62; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  lanternIcon(ctx, W / 2, 128, 30, time);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8'; ctx.font = '54px Georgia, serif';
  ctx.fillText('Labyrinth of the', W / 2, 228);
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('NINTH LANTERN', W / 2, 292);
  ctx.fillStyle = '#b9c2e4'; ctx.font = 'italic 18px Georgia, serif';
  ctx.fillText('Nine lanterns were lit in the drowned city. Eight went out. You carry the ninth.', W / 2, 326);

  const ui = game.ui;
  const modes = [['campaign', 'Campaign — nine labyrinths'], ['daily', 'Daily Lantern — one seeded maze'], ['endless', 'Endless Deep — how far down?']];
  ctx.font = '21px Georgia, serif';
  modes.forEach(([id, label], i) => {
    const y = 382 + i * 40, sel = ui.modeIndex === i;
    if (sel) { ctx.fillStyle = 'rgba(255,209,102,0.13)'; roundRect(ctx, W / 2 - 300, y - 27, 600, 36, 9); ctx.fill(); }
    ctx.fillStyle = sel ? '#ffd166' : '#c9d1ee';
    ctx.fillText(`${sel ? '› ' : ''}${label}`, W / 2, y);
  });
  ctx.font = '17px Georgia, serif'; ctx.fillStyle = '#8f9ac4';
  ctx.fillText('← → choose mode · ↑ ↓ choose difficulty · Enter to light the lantern', W / 2, 512);
  DIFFICULTIES.forEach((d, i) => {
    const x = W / 2 + (i - 1) * 300, sel = ui.diffIndex === i;
    if (sel) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; roundRect(ctx, x - 138, 532, 276, 92, 12); ctx.stroke(); }
    ctx.fillStyle = sel ? '#ffd166' : '#c9d1ee'; ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText(d.label, x, 562);
    ctx.fillStyle = '#9aa3c7'; ctx.font = '14px Georgia, serif';
    wrapText(ctx, d.blurb, x, 586, 250, 18);
    const best = game.best[`${modes[ui.modeIndex][0]}-${d.id}`];
    if (best) { ctx.fillStyle = '#7fd4ff'; ctx.fillText(`best ${best.toLocaleString()}`, x, 618); }
  });
  ctx.fillStyle = '#77819f'; ctx.font = '15px Georgia, serif';
  ctx.fillText('Gems, keys and locked doors · shades hunt by true maze distance · H spends score on a silver thread · N mutes', W / 2, 676);
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(`${line} ${w}`).width > maxW && line) { ctx.fillText(line, x, yy); yy += lh; line = w; }
    else line = line ? `${line} ${w}` : w;
  }
  if (line) ctx.fillText(line, x, yy);
}

export function cellGeom(level) {
  const { cols, rows } = level.spec;
  const cell = Math.min((W - 32) / cols, (H - HUD_H - 24) / rows);
  return { cell, ox: (W - cell * cols) / 2, oy: HUD_H + (H - HUD_H - cell * rows) / 2 };
}

function drawPlay(ctx, game, time) {
  const L = game.level, theme = THEMES[L.spec.theme];
  bg(ctx, '#0a0d18', '#12172b');
  const { cell, ox, oy } = cellGeom(L);
  const cx = x => ox + (x + 0.5) * cell, cy = y => oy + (y + 0.5) * cell;

  // floor
  for (let y = 0; y < L.spec.rows; y++) for (let x = 0; x < L.spec.cols; x++) {
    ctx.fillStyle = (x + y) % 2 ? theme.floor : theme.floorAlt;
    ctx.fillRect(ox + x * cell, oy + y * cell, cell + 1, cell + 1);
  }
  // visited trail
  ctx.fillStyle = 'rgba(255,220,150,0.07)';
  for (const k of L.visited) { const [x, y] = k.split(',').map(Number); ctx.fillRect(ox + x * cell + 2, oy + y * cell + 2, cell - 4, cell - 4); }

  // hint thread
  if (L.hint && L.hintT > 0) {
    ctx.strokeStyle = `rgba(220,230,255,${Math.min(0.9, L.hintT)})`; ctx.lineWidth = 3; ctx.setLineDash([2, 7]); ctx.lineCap = 'round';
    ctx.beginPath();
    L.hint.forEach(([x, y], i) => i ? ctx.lineTo(cx(x), cy(y)) : ctx.moveTo(cx(x), cy(y)));
    ctx.stroke(); ctx.setLineDash([]);
  }

  // exit: the lantern door
  const [ex, ey] = L.exit;
  lanternIcon(ctx, cx(ex), cy(ey), cell * 0.34, time, theme.glow);
  ctx.strokeStyle = theme.accent; ctx.lineWidth = 2;
  ctx.strokeRect(ox + ex * cell + 3, oy + ey * cell + 3, cell - 6, cell - 6);

  for (const p of L.portals) for (const [x, y] of [[p.ax, p.ay], [p.bx, p.by]]) {
    ctx.strokeStyle = `hsl(${265 + p.hue + Math.sin(time * 3) * 18} 85% 78%)`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx(x), cy(y), cell * 0.3, cell * 0.38, Math.sin(time * 2 + x) * 0.25, 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(160,120,255,0.20)';
    ctx.beginPath(); ctx.ellipse(cx(x), cy(y), cell * 0.26, cell * 0.34, 0, 0, 7); ctx.fill();
  }
  for (const t of L.traps) {
    ctx.fillStyle = t.sprung ? 'rgba(120,90,70,0.5)' : 'rgba(255,157,127,0.85)';
    const r = cell * 0.1, bob = t.sprung ? 0 : Math.sin(time * 4 + t.phase) * 1.5;
    for (const [dx, dy] of [[-0.18, 0.14], [0, -0.12], [0.18, 0.14]]) {
      ctx.beginPath(); ctx.moveTo(cx(t.x) + dx * cell - r, cy(t.y) + dy * cell + r);
      ctx.lineTo(cx(t.x) + dx * cell, cy(t.y) + dy * cell - r * 1.7 + bob);
      ctx.lineTo(cx(t.x) + dx * cell + r, cy(t.y) + dy * cell + r); ctx.fill();
    }
  }
  for (const g of L.gems) if (!g.taken) {
    const bob = Math.sin(time * 3.4 + g.phase) * cell * 0.06, r = cell * 0.17;
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath();
    ctx.moveTo(cx(g.x), cy(g.y) - r + bob); ctx.lineTo(cx(g.x) + r * 0.75, cy(g.y) + bob);
    ctx.lineTo(cx(g.x), cy(g.y) + r + bob); ctx.lineTo(cx(g.x) - r * 0.75, cy(g.y) + bob); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(cx(g.x) - 1.5, cy(g.y) - r * 0.5 + bob, 3, 3);
  }
  for (const k of L.keys) if (!k.taken) drawKey(ctx, cx(k.x), cy(k.y) + Math.sin(time * 3 + k.x) * 2, cell * 0.3, KEY_COLORS[k.color]);
  for (const h of L.hearts) if (!h.taken) drawHeart(ctx, cx(h.x), cy(h.y), cell * 0.26 + Math.sin(time * 5) * 1.5);
  for (const o of L.oils) if (!o.taken) {
    ctx.fillStyle = '#c98f3d'; roundRect(ctx, cx(o.x) - cell * 0.14, cy(o.y) - cell * 0.2, cell * 0.28, cell * 0.4, 4); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(cx(o.x), cy(o.y) - cell * 0.28, cell * 0.09, 0, 7); ctx.fill();
  }

  // walls (two passes: shadow body, lit top edge)
  ctx.lineCap = 'round';
  for (const pass of [0, 1]) {
    ctx.strokeStyle = pass ? theme.wallTop : theme.wall;
    ctx.lineWidth = pass ? Math.max(2, cell * 0.1) : Math.max(4, cell * 0.2);
    ctx.beginPath();
    for (const c of L.grid.cells) {
      const x0 = ox + c.x * cell, y0 = oy + c.y * cell;
      if (c.walls[0]) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cell, y0); }
      if (c.walls[3]) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cell); }
      if (c.y === L.spec.rows - 1 && c.walls[2]) { ctx.moveTo(x0, y0 + cell); ctx.lineTo(x0 + cell, y0 + cell); }
      if (c.x === L.spec.cols - 1 && c.walls[1]) { ctx.moveTo(x0 + cell, y0); ctx.lineTo(x0 + cell, y0 + cell); }
    }
    ctx.stroke();
  }
  // doors
  const drawn = new Set();
  for (const d of L.doors.values()) {
    const key = [d.x, d.y, d.dir].join(',');
    const mirror = `${d.x + [0, 1, 0, -1][d.dir]},${d.y + [-1, 0, 1, 0][d.dir]},${(d.dir + 2) % 4}`;
    if (drawn.has(mirror)) continue; drawn.add(key);
    const x0 = ox + d.x * cell, y0 = oy + d.y * cell;
    ctx.strokeStyle = d.locked ? KEY_COLORS[d.color] : 'rgba(160,170,200,0.35)';
    ctx.lineWidth = Math.max(4, cell * 0.18); ctx.setLineDash(d.locked ? [] : [4, 5]);
    ctx.beginPath();
    if (d.dir === 0) { ctx.moveTo(x0 + 2, y0); ctx.lineTo(x0 + cell - 2, y0); }
    if (d.dir === 2) { ctx.moveTo(x0 + 2, y0 + cell); ctx.lineTo(x0 + cell - 2, y0 + cell); }
    if (d.dir === 3) { ctx.moveTo(x0, y0 + 2); ctx.lineTo(x0, y0 + cell - 2); }
    if (d.dir === 1) { ctx.moveTo(x0 + cell, y0 + 2); ctx.lineTo(x0 + cell, y0 + cell - 2); }
    ctx.stroke(); ctx.setLineDash([]);
    if (d.locked) drawKey(ctx, cx(d.x) + [0, cell / 2, 0, -cell / 2][d.dir], cy(d.y) + [-cell / 2, 0, cell / 2, 0][d.dir], cell * 0.2, KEY_COLORS[d.color]);
  }

  for (const s of L.shades) drawShade(ctx, cx(s.px), cy(s.py), cell, s, time);
  drawPlayer(ctx, game, cx(L.player.px), cy(L.player.py), cell, time);

  // darkness: a radial pool of lantern light, soft at the rim
  const P = L.player;
  const radius = cell * (game.diff.lantern + (L.lanternBoost > 0 ? 1.5 : 0)) * (1 + Math.sin(time * 7) * 0.02);
  const dark = ctx.createRadialGradient(cx(P.px), cy(P.py), radius * 0.35, cx(P.px), cy(P.py), radius);
  dark.addColorStop(0, 'rgba(4,5,14,0)');
  dark.addColorStop(0.72, 'rgba(4,5,14,0.28)');
  dark.addColorStop(1, 'rgba(4,5,14,0.74)');
  ctx.fillStyle = dark; ctx.fillRect(0, HUD_H, W, H - HUD_H);
  // warm tint inside the light
  const warm = ctx.createRadialGradient(cx(P.px), cy(P.py), 0, cx(P.px), cy(P.py), radius * 0.8);
  warm.addColorStop(0, `rgba(${theme.glow},0.14)`); warm.addColorStop(1, `rgba(${theme.glow},0)`);
  ctx.fillStyle = warm; ctx.fillRect(0, HUD_H, W, H - HUD_H);

  // particles above the dark, like sparks
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(cx(p.x), cy(p.y), p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (L.showMap) drawMap(ctx, game);
  if (L.finished) {
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 40px Georgia, serif';
    ctx.fillText('✦ Lantern Lit ✦', W / 2, H / 2 - 8);
  }
}

function drawKey(ctx, x, y, r, color) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = Math.max(2, r * 0.28);
  ctx.beginPath(); ctx.arc(x - r * 0.45, y, r * 0.5, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + r * 1.15, y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + r * 0.8, y); ctx.lineTo(x + r * 0.8, y + r * 0.45);
  ctx.moveTo(x + r * 1.12, y); ctx.lineTo(x + r * 1.12, y + r * 0.55); ctx.stroke();
}
function drawHeart(ctx, x, y, r) {
  ctx.fillStyle = '#ff8fab';
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.9);
  ctx.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.7, y - r * 1.25, x, y - r * 0.4);
  ctx.bezierCurveTo(x + r * 0.7, y - r * 1.25, x + r * 1.5, y - r * 0.1, x, y + r * 0.9);
  ctx.fill();
}
function drawShade(ctx, x, y, cell, s, time) {
  const r = cell * 0.34, wob = Math.sin(time * 5 + s.phase) * cell * 0.03;
  ctx.fillStyle = s.kind === 'chaser' ? 'rgba(24,16,44,0.94)' : 'rgba(34,26,58,0.94)';
  ctx.beginPath();
  ctx.arc(x, y - r * 0.25 + wob, r, Math.PI, 0);
  for (let i = 0; i <= 4; i++) {
    const px = x + r - (i / 4) * r * 2;
    ctx.lineTo(px, y + r * (i % 2 ? 0.55 : 0.95) + wob);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = s.kind === 'chaser' ? 'rgba(180,140,255,0.65)' : 'rgba(140,160,255,0.55)';
  ctx.lineWidth = 1.6; ctx.stroke();
  // eyes track the hunt
  ctx.fillStyle = s.kind === 'chaser' ? '#ff9d7f' : '#bfe9ff';
  for (const dx of [-0.36, 0.36]) { ctx.beginPath(); ctx.arc(x + dx * r, y - r * 0.3 + wob, r * 0.15, 0, 7); ctx.fill(); }
}
function drawPlayer(ctx, game, x, y, cell, time) {
  const P = game.level.player, r = cell * 0.32;
  if (P.invuln > 0 && Math.floor(time * 10) % 2 === 0) ctx.globalAlpha = 0.35;
  const bob = P.moving && P.t < 1 ? Math.abs(Math.sin(time * 14)) * cell * 0.05 : Math.sin(time * 2.4) * cell * 0.02;
  // cloak
  ctx.fillStyle = '#31517d';
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.25 - bob);
  ctx.quadraticCurveTo(x + r * 1.05, y - r * 0.2, x + r * 0.8, y + r * 1.05);
  ctx.quadraticCurveTo(x, y + r * 0.75, x - r * 0.8, y + r * 1.05);
  ctx.quadraticCurveTo(x - r * 1.05, y - r * 0.2, x, y - r * 1.25 - bob);
  ctx.fill();
  ctx.strokeStyle = '#7fb0e0'; ctx.lineWidth = 1.6; ctx.stroke();
  // hood + face
  ctx.fillStyle = '#f2d7b6';
  ctx.beginPath(); ctx.arc(x, y - r * 0.55 - bob, r * 0.52, 0, 7); ctx.fill();
  ctx.fillStyle = '#24344f';
  ctx.beginPath(); ctx.arc(x, y - r * 0.72 - bob, r * 0.58, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillStyle = '#1c2438';
  const look = [[0, -1], [1, 0], [0, 1], [-1, 0]][P.dir];
  for (const dx of [-0.2, 0.2]) { ctx.beginPath(); ctx.arc(x + dx * r + look[0] * r * 0.14, y - r * 0.52 - bob + look[1] * r * 0.1, r * 0.09, 0, 7); ctx.fill(); }
  // carried lantern, swinging ahead
  lanternIcon(ctx, x + look[0] * r * 1.15 + Math.sin(time * 6) * 2, y + r * 0.25 + look[1] * r * 0.5, r * 0.55, time);
  ctx.globalAlpha = 1;
}

function drawMap(ctx, game) {
  const L = game.level, theme = THEMES[L.spec.theme];
  const mw = 380, mh = mw * L.spec.rows / L.spec.cols, x0 = W - mw - 18, y0 = HUD_H + 14;
  ctx.fillStyle = 'rgba(8,10,22,0.92)'; roundRect(ctx, x0 - 8, y0 - 8, mw + 16, mh + 34, 10); ctx.fill();
  ctx.strokeStyle = theme.wallTop; ctx.lineWidth = 1.5; roundRect(ctx, x0 - 8, y0 - 8, mw + 16, mh + 34, 10); ctx.stroke();
  const c = mw / L.spec.cols;
  ctx.strokeStyle = 'rgba(170,185,235,0.75)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (const cellObj of L.grid.cells) {
    const x = x0 + cellObj.x * c, y = y0 + cellObj.y * c;
    if (cellObj.walls[0]) { ctx.moveTo(x, y); ctx.lineTo(x + c, y); }
    if (cellObj.walls[3]) { ctx.moveTo(x, y); ctx.lineTo(x, y + c); }
  }
  ctx.stroke();
  const dot = (x, y, color, r = 3.4) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x0 + (x + 0.5) * c, y0 + (y + 0.5) * c, r, 0, 7); ctx.fill(); };
  dot(L.exit[0], L.exit[1], '#ffd166', 4.5);
  for (const k of L.keys) if (!k.taken) dot(k.x, k.y, KEY_COLORS[k.color]);
  for (const s of L.shades) dot(s.px, s.py, '#ff8fab', 3);
  dot(L.player.px, L.player.py, '#ffffff', 4.5);
  ctx.fillStyle = '#c9d1ee'; ctx.font = '13px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('Cartographer’s map — you are white, shades are rose', x0, y0 + mh + 20);
}

function drawHud(ctx, game, time) {
  const L = game.level;
  ctx.fillStyle = 'rgba(10,13,26,0.94)'; ctx.fillRect(0, 0, W, HUD_H);
  ctx.strokeStyle = '#3a4066'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, HUD_H); ctx.lineTo(W, HUD_H); ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 20px Georgia, serif';
  const label = game.mode === 'campaign' ? `Lantern ${game.levelIndex + 1} of ${LEVELS.length}` : game.mode === 'daily' ? 'Daily Lantern' : `Deep ${game.levelIndex + 1}`;
  ctx.fillText(`${label} · ${L.spec.name}`, 18, 28);
  ctx.fillStyle = '#9aa3c7'; ctx.font = '14px Georgia, serif';
  ctx.fillText(`${game.diff.label} · solution ${L.solutionLength} steps · ${L.spec.gen} maze`, 18, 50);
  // hearts
  for (let i = 0; i < game.hearts; i++) drawHeart(ctx, 430 + i * 26, 24, 9);
  // keys held
  L.player.keysHeld.forEach((color, i) => drawKey(ctx, 436 + i * 34, 48, 9, KEY_COLORS[color]));
  ctx.textAlign = 'right';
  ctx.fillStyle = '#7fd4ff'; ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(`◆ ${L.gemsGot}/${L.gems.length}`, W - 250, 28);
  const t = Math.max(0, Math.ceil(L.timeLeft));
  ctx.fillStyle = t <= 20 ? '#ff8fab' : '#c9d1ee';
  ctx.fillText(`${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, W - 150, 28);
  ctx.fillStyle = '#ffd166';
  ctx.fillText(game.score.toLocaleString(), W - 18, 28);
  ctx.fillStyle = '#9aa3c7'; ctx.font = '13px Georgia, serif';
  ctx.fillText('gems          time        score', W - 18, 50);
  if (game.messageT > 0 && game.message) {
    ctx.textAlign = 'center'; ctx.globalAlpha = Math.min(1, game.messageT);
    ctx.fillStyle = 'rgba(10,13,26,0.82)';
    const w = ctx.measureText(game.message).width + 44;
    ctx.font = 'italic 17px Georgia, serif';
    roundRect(ctx, W / 2 - w / 2, H - 46, w, 32, 9); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.fillText(game.message, W / 2, H - 24);
    ctx.globalAlpha = 1;
  }
}

function overlay(ctx, title, lines) {
  ctx.fillStyle = 'rgba(6,8,18,0.72)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText(title, W / 2, H / 2 - 30);
  ctx.fillStyle = '#c9d1ee'; ctx.font = '19px Georgia, serif';
  lines.forEach((l, i) => ctx.fillText(l, W / 2, H / 2 + 14 + i * 30));
}

function drawEnd(ctx, game, won) {
  ctx.fillStyle = 'rgba(6,8,18,0.78)'; ctx.fillRect(0, 0, W, H);
  lanternIcon(ctx, W / 2, 170, won ? 34 : 20, performance.now() / 1000);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd166' : '#ff8fab'; ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(won ? 'All Nine Lanterns Burn' : 'The Light Goes Out', W / 2, 290);
  ctx.fillStyle = '#c9d1ee'; ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText(won ? 'The drowned city can see its own streets again.' : 'The labyrinth keeps your lantern. For now.', W / 2, 330);
  ctx.font = '21px Georgia, serif'; ctx.fillStyle = '#e8e4d8';
  const rows = [
    ['Score', game.score.toLocaleString()],
    ['Gems gathered', String(game.gemsTotal)],
    ['Times caught', String(game.deaths)],
    ['Time in the deep', `${Math.floor(game.elapsed / 60)}:${String(Math.floor(game.elapsed % 60)).padStart(2, '0')}`],
    ['Best (' + game.diff.label + ')', (game.best[`${game.mode}-${game.diff.id}`] || game.score).toLocaleString()],
  ];
  rows.forEach(([k, v], i) => {
    ctx.textAlign = 'right'; ctx.fillStyle = '#9aa3c7'; ctx.fillText(k, W / 2 - 16, 392 + i * 34);
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffe9a8'; ctx.fillText(v, W / 2 + 16, 392 + i * 34);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = '#8f9ac4'; ctx.font = '17px Georgia, serif';
  ctx.fillText('Enter — back to the gate', W / 2, 600);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
