// Original sound effects made with the Web Audio API. No audio files.
// The AudioContext is created only inside unlock(), which must run from a user click.

let ctx = null;
let master = null;
let noiseBuf = null;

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

// Each sound is a short synthesized event.
const SOUNDS = {
  footstep(c, out, t) {
    noise(c, out, { t0: t, dur: 0.06, peak: 0.35, freq: 500 + Math.random() * 300, q: 1.2 });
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
  evidence(c, out, t) {
    [880, 1175, 1568].forEach((f, i) => tone(c, out, { type: 'sine', f0: f, t0: t + i * 0.12, dur: 0.35, peak: 0.16 }));
  },
};

const EVENT_TO_SOUND = {
  footstep: 'footstep',
  door: 'door',
  tick: 'tick',
  warning: 'warning',
  chasePulse: 'chasePulse',
  chaseStart: 'chaseStart',
  evidence: 'evidence',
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
    }
    if (ctx.state === 'suspended') ctx.resume();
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

  play(eventType) {
    if (!ctx || this.muted || ctx.state !== 'running') return;
    const name = EVENT_TO_SOUND[eventType];
    if (name) SOUNDS[name](ctx, master, ctx.currentTime + 0.01);
  },
};
