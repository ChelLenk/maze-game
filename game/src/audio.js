// All sound is synthesised live with WebAudio — no audio files, works offline.
// A soft music-box arpeggio in D dorian under the action; effects are small
// pitched blips that never fight the music.
export function makeAudio() {
  let ctx = null, master = null, musicTimer = null, step = 0, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
      startMusic();
      return true;
    } catch { return false; }
  }
  function tone(freq, dur = 0.18, type = 'sine', vol = 0.16, slide = 0, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noise(dur = 0.2, vol = 0.12, freq = 900) {
    if (!ctx || muted) return;
    const n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(master); src.start();
  }
  const SCALE = [293.66, 329.63, 349.23, 392, 440, 493.88, 523.25, 587.33]; // D dorian
  const PATTERN = [0, 2, 4, 7, 4, 2, 5, 4, 0, 2, 4, 6, 7, 6, 4, 2];
  function startMusic() {
    if (musicTimer) return;
    musicTimer = setInterval(() => {
      if (muted || !ctx) return;
      const note = SCALE[PATTERN[step % PATTERN.length]];
      tone(note, 0.9, 'triangle', 0.045);
      if (step % 8 === 0) tone(note / 2, 2.4, 'sine', 0.05);
      if (step % 4 === 2) tone(note * 2, 0.5, 'sine', 0.018);
      step++;
    }, 460);
  }
  return {
    unlock: ensure,
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    gem() { tone(1318, 0.16, 'sine', 0.12); tone(1975, 0.22, 'sine', 0.07, 0, 0.05); },
    key() { [880, 1174, 1568].forEach((f, i) => tone(f, 0.2, 'triangle', 0.13, 0, i * 0.07)); },
    door() { noise(0.35, 0.1, 300); tone(196, 0.4, 'triangle', 0.14, 60, 0.05); },
    bump() { tone(140, 0.1, 'square', 0.05, -40); },
    dash() { noise(0.16, 0.07, 1600); },
    trap() { tone(1568, 0.5, 'sine', 0.14); tone(1568, 0.7, 'sine', 0.08, 0, 0.16); noise(0.2, 0.08, 2400); },
    portal() { tone(440, 0.45, 'sine', 0.12, 660); tone(880, 0.45, 'sine', 0.07, 660, 0.06); },
    heart() { [523, 659, 784].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, 0, i * 0.09)); },
    oil() { tone(392, 0.4, 'triangle', 0.12, 196); },
    hint() { tone(1046, 0.35, 'sine', 0.09, 523); },
    hurt() { tone(220, 0.4, 'sawtooth', 0.12, -130); noise(0.25, 0.1, 500); },
    win() { [587, 740, 880, 1174, 1479].forEach((f, i) => tone(f, 0.55, 'triangle', 0.13, 0, i * 0.11)); },
    select() { tone(740, 0.12, 'triangle', 0.1); },
  };
}
