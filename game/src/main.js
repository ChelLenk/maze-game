// Boot and game loop: fixed-step simulation, menu navigation, pause,
// restart, daily seed, and the screenshot staging hook.
import { newGame, startLevel, update, levelComplete, advance, say } from './world.js';
import { draw } from './render.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { stageShot } from './shots.js';
import { hashSeed } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const sfx = makeAudio();
const input = makeInput(canvas, () => sfx.unlock());

const MODES = ['campaign', 'daily', 'endless'];
let game;
if (params.has('shot')) {
  game = stageShot(params.get('shot') || 'play', Number(params.get('seed') || 7));
} else {
  game = newGame(hashSeed('ninth-lantern'), 1, 'campaign');
  game.ui = { modeIndex: 0, diffIndex: 1 };
  game.screen = 'menu';
}

function beginRun() {
  const mode = MODES[game.ui.modeIndex];
  const today = new Date().toISOString().slice(0, 10);
  const seed = mode === 'daily' ? hashSeed(`daily-${today}`)
    : mode === 'endless' ? (Math.random() * 1e9) | 0
    : hashSeed('ninth-lantern-campaign');
  const ui = game.ui;
  game = newGame(seed, ui.diffIndex, mode);
  game.ui = ui;
  // Daily is one rich maze: start at campaign depth 5 with its own seed.
  startLevel(game, mode === 'daily' ? 4 : 0);
  if (mode === 'daily') say(game, `Daily Lantern ${today} — same maze for every keeper today.`);
  input.clearHeld();
  sfx.select();
}

function handleEdges(edges) {
  if (edges.mute) { const m = sfx.toggleMute(); if (game.screen === 'play') say(game, m ? 'Sound off.' : 'Sound on.'); }
  if (game.screen === 'menu') {
    if (edges.left || edges.right) { game.ui.modeIndex = (game.ui.modeIndex + (edges.right ? 1 : MODES.length - 1)) % MODES.length; sfx.select(); }
    if (edges.up || edges.down) { game.ui.diffIndex = (game.ui.diffIndex + (edges.down ? 1 : 2)) % 3; sfx.select(); }
    if (edges.confirm) beginRun();
    return;
  }
  if (game.screen === 'gameover' || game.screen === 'victory') {
    if (edges.confirm) { const ui = game.ui; game = newGame(hashSeed('ninth-lantern'), ui.diffIndex, MODES[ui.modeIndex]); game.ui = ui; game.screen = 'menu'; }
    return;
  }
  if (edges.pause) game.screen = game.screen === 'pause' ? 'play' : 'pause';
  if (edges.restart && (game.screen === 'play' || game.screen === 'pause')) {
    game.screen = 'play';
    const idx = game.levelIndex, scoreBefore = game.score;
    startLevel(game, idx);
    game.score = Math.max(0, scoreBefore - 100);
    say(game, 'Back to the gate of this labyrinth. (−100)');
  }
}

let last = performance.now(), acc = 0;
const STEP = 1 / 60;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const edges = input.take();
  if (!params.has('shot')) {
    handleEdges(edges);
    if (game.screen === 'play') {
      acc += dt;
      let first = true;
      while (acc >= STEP) {
        update(game, {
          dir: input.dir,
          dash: first && edges.dash, hint: first && edges.hint, map: first && edges.map,
        }, STEP, sfx);
        first = false; acc -= STEP;
        if (levelComplete(game)) { advance(game); input.clearHeld(); break; }
      }
    } else acc = 0;
  }
  draw(ctx, game, now / 1000);
}
requestAnimationFrame(frame);
