// Thornwood Garden — synthesized sounds: no audio files, no network.
// One file, one job: every beep and chime the game makes, all WebAudio.

let ctx = null;
let muted = false;

function ensure() {
  if (ctx !== null) return ctx;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    ctx = new AudioContext();
  } catch {
    ctx = null;
  }
  return ctx;
}

function tone(freq, ms, type, gain) {
  if (muted) return;
  const ac = ensure();
  if (ac === null) return;
  try {
    if (ac.state === 'suspended') ac.resume();
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain || 0.08, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + ms / 1000);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + ms / 1000);
  } catch {
    // Sound is garnish: a failure here must never break the game.
  }
}

export const sfx = {
  setMuted(value) {
    muted = !!value;
  },
  step() {
    tone(520, 60, 'sine', 0.04);
  },
  shard() {
    tone(880, 90, 'sine', 0.07);
    tone(1320, 120, 'sine', 0.05);
  },
  trap() {
    tone(160, 180, 'sawtooth', 0.08);
  },
  portal() {
    tone(660, 100, 'sine', 0.06);
    tone(990, 140, 'sine', 0.06);
  },
  key() {
    tone(1040, 80, 'triangle', 0.07);
  },
  door() {
    tone(300, 120, 'triangle', 0.07);
  },
  tool() {
    tone(740, 90, 'triangle', 0.06);
  },
  deny() {
    tone(220, 90, 'square', 0.05);
  },
  warden() {
    tone(110, 260, 'sawtooth', 0.09);
  },
  clear() {
    tone(523, 140, 'sine', 0.08);
    tone(659, 140, 'sine', 0.08);
    tone(784, 220, 'sine', 0.08);
  },
  over() {
    tone(392, 200, 'sine', 0.07);
    tone(311, 300, 'sine', 0.07);
  },
};
