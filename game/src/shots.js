// Deterministic screenshot scenes (?shot=start|play|deep|end&seed=N):
// stage a real game state, then freeze it, so screenshots/ always shows
// the game as it truly renders.
import { newGame, startLevel } from './world.js';

export function stageShot(name, seed) {
  const game = newGame(seed * 104729 + 7, 1, 'campaign');
  game.ui = { modeIndex: 0, diffIndex: 1 };
  if (name === 'start') { game.screen = 'menu'; return game; }
  if (name === 'deep') {
    startLevel(game, 6);
    game.score = 12450; game.hearts = 2; game.gemsTotal = 41;
    const L = game.level;
    L.player.x = L.player.tx = Math.floor(L.spec.cols / 2);
    L.player.y = L.player.ty = Math.floor(L.spec.rows / 2);
    L.player.px = L.player.x; L.player.py = L.player.y; L.player.keysHeld = [0, 2];
    L.gemsGot = 9; L.gems.slice(0, 9).forEach(g => { g.taken = true; });
    L.timeLeft = 96; L.lanternBoost = 20;
    game.message = 'The Quiet Engine — the shades know your name now.'; game.messageT = 4;
    return game;
  }
  if (name === 'end') {
    startLevel(game, 8);
    game.screen = 'victory'; game.score = 28750; game.gemsTotal = 118; game.deaths = 2; game.elapsed = 1743;
    game.best = { 'campaign-warden': 28750 };
    return game;
  }
  // play: mid first level, some gems taken, a shade closing in
  startLevel(game, 2);
  game.score = 3250; game.gemsTotal = 17;
  const L = game.level;
  L.player.x = L.player.tx = 7; L.player.y = L.player.ty = 6;
  L.player.px = 7; L.player.py = 6; L.player.dir = 1; L.player.keysHeld = [0];
  L.gemsGot = 5; L.gems.slice(0, 5).forEach(g => { g.taken = true; });
  L.timeLeft = 121;
  if (L.shades[0]) { L.shades[0].x = L.shades[0].tx = 10; L.shades[0].y = L.shades[0].ty = 6; L.shades[0].px = 10; L.shades[0].py = 6; }
  game.message = 'A key. Its door is somewhere ahead.'; game.messageT = 4;
  return game;
}
