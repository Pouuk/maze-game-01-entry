// Frostvale Maze — synthesized sound effects, no audio files.
// One file, one job: every blip and chime the game plays.

let audioCtx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function context() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AC();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function tone(freq, start, duration, type, volume) {
  const ctx = context();
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
  gain.gain.setValueAtTime(0, ctx.currentTime + start);
  gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + duration + 0.05);
}

const SOUNDS = {
  step: () => tone(520, 0, 0.06, 'sine', 0.08),
  bump: () => tone(140, 0, 0.08, 'square', 0.06),
  shard: () => {
    tone(880, 0, 0.08, 'sine', 0.1);
    tone(1320, 0.06, 0.1, 'sine', 0.08);
  },
  key: () => {
    tone(660, 0, 0.09, 'triangle', 0.12);
    tone(990, 0.08, 0.12, 'triangle', 0.1);
  },
  trap: () => {
    tone(220, 0, 0.15, 'sawtooth', 0.12);
    tone(110, 0.1, 0.2, 'sawtooth', 0.1);
  },
  door: () => {
    tone(392, 0, 0.1, 'triangle', 0.12);
    tone(523, 0.09, 0.14, 'triangle', 0.12);
  },
  blast: () => {
    tone(90, 0, 0.25, 'sawtooth', 0.14);
    tone(180, 0.05, 0.15, 'square', 0.08);
  },
  prism: () => {
    tone(1046, 0, 0.12, 'sine', 0.1);
    tone(1568, 0.1, 0.16, 'sine', 0.08);
  },
  compass: () => tone(784, 0, 0.14, 'triangle', 0.1),
  portal: () => {
    tone(440, 0, 0.1, 'sine', 0.1);
    tone(880, 0.07, 0.14, 'sine', 0.1);
    tone(1760, 0.14, 0.12, 'sine', 0.06);
  },
  clear: () => {
    tone(523, 0, 0.12, 'triangle', 0.12);
    tone(659, 0.1, 0.12, 'triangle', 0.12);
    tone(784, 0.2, 0.18, 'triangle', 0.12);
    tone(1046, 0.3, 0.24, 'triangle', 0.12);
  },
  fail: () => {
    tone(330, 0, 0.2, 'sawtooth', 0.1);
    tone(220, 0.18, 0.3, 'sawtooth', 0.1);
  },
  deadend: () => tone(311, 0, 0.12, 'sine', 0.09),
  deny: () => tone(160, 0, 0.09, 'square', 0.07),
};

export function playSound(name) {
  const fn = SOUNDS[name];
  if (fn) fn();
}
