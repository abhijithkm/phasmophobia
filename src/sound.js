// Original sound effects made with the Web Audio API. No audio files.
// The AudioContext is created only inside unlock(), which must run from a user click.

let ctx = null;
let master = null;
let noiseBuf = null;
let bed = null; // background atmosphere

function makeNoise(c) {
  const len = c.sampleRate; // one second of white noise
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function env(g, t0, attack, dur, peak) {
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + dur);
}

function tone(c, out, { type = 'sine', f0, f1, t0, dur, peak }) {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  const g = c.createGain();
  env(g, t0, 0.01, dur, peak);
  o.connect(g).connect(out);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function noise(c, out, { t0, dur, peak, filter = 'bandpass', freq = 800, q = 1 }) {
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = filter;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  env(g, t0, 0.003, dur, peak);
  src.connect(f).connect(g).connect(out);
  src.start(t0, Math.random() * 0.5, dur + 0.05);
}

// Two dull knuckle taps on a wall. The answer comes back lower and as if through plaster.
function taps(c, out, t, { f0, peak, gaps }) {
  for (const gap of gaps) {
    tone(c, out, { type: 'triangle', f0, f1: f0 * 0.6, t0: t + gap, dur: 0.11, peak });
    noise(c, out, { t0: t + gap, dur: 0.05, peak: peak * 0.6, freq: f0 * 4, q: 0.8 });
  }
}

// Wind in the building and a low hum under it. It never stops; setScene() only changes how loud it is.
function makeBed(c, out) {
  const level = c.createGain();
  level.gain.value = 0;
  level.connect(out);
  const wind = c.createBufferSource();
  wind.buffer = noiseBuf;
  wind.loop = true;
  const band = c.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 320;
  band.Q.value = 1.4;
  const gust = c.createOscillator();
  gust.frequency.value = 0.07;
  const depth = c.createGain();
  depth.gain.value = 130;
  gust.connect(depth).connect(band.frequency);
  const windLevel = c.createGain();
  windLevel.gain.value = 0.5;
  wind.connect(band).connect(windLevel).connect(level);
  for (const f of [82, 82.6, 123.4]) {
    const o = c.createOscillator();
    o.frequency.value = f;
    const g = c.createGain();
    g.gain.value = 0.22;
    o.connect(g).connect(level);
    o.start();
  }
  wind.start();
  gust.start();
  return level;
}

const SCENES = { off: 0, quiet: 0.09, hunt: 0.17 };

// Each sound is a short synthesized event. Its name is the event type sent by game.js or App.jsx.
const SOUNDS = {
  footstep(c, out, t) {
    noise(c, out, { t0: t, dur: 0.06, peak: 0.6, freq: 500 + Math.random() * 300, q: 1.2 });
  },
  door(c, out, t) {
    tone(c, out, { type: 'triangle', f0: 170, f1: 80, t0: t, dur: 0.4, peak: 0.25 });
    noise(c, out, { t0: t, dur: 0.25, peak: 0.12, filter: 'lowpass', freq: 500 });
  },
  tick(c, out, t) {
    tone(c, out, { type: 'square', f0: 2200, t0: t, dur: 0.012, peak: 0.08 });
  },
  warning(c, out, t) {
    tone(c, out, { type: 'sine', f0: 620, t0: t, dur: 0.25, peak: 0.22 });
    tone(c, out, { type: 'sine', f0: 470, t0: t + 0.3, dur: 0.35, peak: 0.22 });
  },
  chasePulse(c, out, t) {
    tone(c, out, { type: 'sine', f0: 70, f1: 45, t0: t, dur: 0.4, peak: 0.45 });
    noise(c, out, { t0: t, dur: 0.15, peak: 0.12, filter: 'lowpass', freq: 220 });
  },
  chaseStart(c, out, t) {
    SOUNDS.warning(c, out, t);
    SOUNDS.chasePulse(c, out, t + 0.7);
  },
  entityStep(c, out, t, { near, side, muffled }) {
    const pan = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
    if (pan.pan) pan.pan.value = side * 0.8;
    pan.connect(out);
    const peak = 0.12 + 0.5 * near * near;
    tone(c, pan, { type: 'triangle', f0: muffled ? 95 : 125, f1: 55, t0: t, dur: 0.17, peak });
    noise(c, pan, { t0: t, dur: 0.09, peak: peak * (muffled ? 0.5 : 0.9), filter: 'lowpass', freq: muffled ? 260 : 900 });
  },
  knock(c, out, t, { answer }) {
    taps(c, out, t, { f0: 210, peak: 0.4, gaps: [0, 0.17] });
    if (answer) taps(c, out, t + 0.85, { f0: 130, peak: 0.34, gaps: [0, 0.2, 0.4] });
  },
  bell(c, out, t) {
    [[1320, 0.14], [2640 * 1.19, 0.05]].forEach(([f0, peak]) => [0, 0.16].forEach((d) => tone(c, out, { f0, t0: t + d, dur: 0.5, peak })));
  },
  switch(c, out, t) {
    noise(c, out, { t0: t, dur: 0.02, peak: 0.22, freq: 2400, q: 1.5 });
  },
  tray(c, out, t) {
    noise(c, out, { t0: t, dur: 0.22, peak: 0.14, filter: 'highpass', freq: 3500 });
    tone(c, out, { type: 'triangle', f0: 240, f1: 160, t0: t, dur: 0.08, peak: 0.2 });
  },
  huntEnd(c, out, t) {
    tone(c, out, { f0: 330, f1: 220, t0: t, dur: 1.1, peak: 0.16 });
    tone(c, out, { f0: 247, f1: 165, t0: t + 0.1, dur: 1.4, peak: 0.12 });
  },
  won(c, out, t) {
    [392, 494, 587, 784].forEach((f0, i) => tone(c, out, { type: 'triangle', f0, t0: t + i * 0.16, dur: i === 3 ? 1.6 : 0.6, peak: 0.2 }));
  },
  lost(c, out, t) {
    [220, 207, 147, 98].forEach((f0, i) => tone(c, out, { type: 'triangle', f0, f1: f0 * 0.94, t0: t + i * 0.32, dur: i === 3 ? 2 : 0.7, peak: 0.26 }));
  },
  evidence(c, out, t) {
    [880, 1175, 1568].forEach((f, i) => tone(c, out, { type: 'sine', f0: f, t0: t + i * 0.12, dur: 0.35, peak: 0.16 }));
  },
};

export const sound = {
  started: false, // true after the first click
  muted: true,
  volume: 0.6,

  // Call from a click handler only.
  unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.connect(ctx.destination);
      noiseBuf = makeNoise(ctx);
      bed = makeBed(ctx, master);
    }
    if (ctx.state !== 'running') ctx.resume();
    this.started = true;
    this.muted = false;
    this.apply();
    return true;
  },

  setVolume(v) {
    this.volume = v;
    this.apply();
  },

  setMuted(m) {
    this.muted = m;
    this.apply();
  },

  apply() {
    if (master) master.gain.value = this.muted ? 0 : this.volume * 0.6;
  },

  // Background atmosphere: 'off', 'quiet' or 'hunt'. Fades, so changes are never sudden.
  scene: 'off',
  setScene(name) {
    if (!bed || this.scene === name) return;
    this.scene = name;
    bed.gain.setTargetAtTime(SCENES[name], ctx.currentTime, 0.6);
  },

  // A hidden tab goes silent.
  setHidden(hidden) {
    if (ctx) hidden ? ctx.suspend() : ctx.resume();
  },

  play(event) {
    if (!ctx || this.muted || ctx.state !== 'running') return;
    SOUNDS[event.type]?.(ctx, master, ctx.currentTime + 0.01, event);
  },
};
