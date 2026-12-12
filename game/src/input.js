// Keyboard + touch input. Held direction is state; one-shot actions queue
// as edge flags the game loop consumes once per frame.
export function makeInput(canvas, onAnyKey) {
  const held = new Set();
  const edges = { dash: false, hint: false, map: false, pause: false, restart: false, confirm: false, mute: false, up: false, down: false, left: false, right: false };
  const KEY_DIR = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
  let lastDir = -1;

  window.addEventListener('keydown', e => {
    onAnyKey();
    if (e.code in KEY_DIR) {
      held.add(KEY_DIR[e.code]); lastDir = KEY_DIR[e.code];
      edges[['up', 'right', 'down', 'left'][KEY_DIR[e.code]]] = true;
      e.preventDefault();
    }
    if (e.repeat) return;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Space') { edges.dash = true; edges.confirm = true; e.preventDefault(); }
    if (e.code === 'KeyH') edges.hint = true;
    if (e.code === 'KeyM') edges.map = true;
    if (e.code === 'KeyP' || e.code === 'Escape') edges.pause = true;
    if (e.code === 'KeyR') edges.restart = true;
    if (e.code === 'KeyN') edges.mute = true;
    if (e.code === 'Enter') edges.confirm = true;
  });
  window.addEventListener('keyup', e => { if (e.code in KEY_DIR) held.delete(KEY_DIR[e.code]); });

  // Touch: swipe to steer, tap to dash/confirm.
  let touchStart = null;
  canvas.addEventListener('touchstart', e => { onAnyKey(); const t = e.changedTouches[0]; touchStart = [t.clientX, t.clientY, performance.now()]; e.preventDefault(); }, { passive: false });
  canvas.addEventListener('touchmove', e => {
    if (!touchStart) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart[0], dy = t.clientY - touchStart[1];
    if (Math.hypot(dx, dy) > 24) {
      lastDir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
      held.clear(); held.add(lastDir);
      touchStart = [t.clientX, t.clientY, performance.now()];
    }
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchend', e => {
    if (touchStart && performance.now() - touchStart[2] < 220) { edges.dash = true; edges.confirm = true; }
    touchStart = null; e.preventDefault();
  }, { passive: false });

  return {
    get dir() { return held.size ? lastDir : -1; },
    take() { const out = { ...edges }; for (const k in edges) edges[k] = false; return out; },
    clearHeld() { held.clear(); lastDir = -1; },
  };
}
