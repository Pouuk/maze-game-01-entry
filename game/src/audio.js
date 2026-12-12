// Every sound the game makes, synthesized with the Web Audio API — no audio files, no
// network, nothing to load. A tiny ambient pad hums under the game once play starts.

export function createAudio() {
  let ctx = null;
  let master = null;
  let pad = null;
  let muted = false;

  function ensure() {
    if (ctx !== null) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return false;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return true;
  }

  /** One short tone: `freq` in Hz, `seconds` long, shaped like a pluck. */
  function tone(freq, seconds, type, volume, when = 0) {
    if (!ensure() || muted) return;
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  /** A soft noise burst, for bumps and blasts. */
  function noise(seconds, volume, lowpass) {
    if (!ensure() || muted) return;
    const start = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master !== null) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    /** Start the ambient pad: two slow detuned sines, barely there. */
    startPad() {
      if (!ensure() || pad !== null || muted) return;
      const gain = ctx.createGain();
      gain.gain.value = 0.035;
      gain.connect(master);
      const first = ctx.createOscillator();
      first.type = 'sine';
      first.frequency.value = 110;
      const second = ctx.createOscillator();
      second.type = 'sine';
      second.frequency.value = 164.81;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.015;
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      first.connect(gain);
      second.connect(gain);
      first.start();
      second.start();
      lfo.start();
      pad = { gain, first, second, lfo };
    },
    step() {
      tone(190 + Math.random() * 30, 0.07, 'triangle', 0.12);
    },
    bump() {
      noise(0.09, 0.25, 300);
      tone(70, 0.1, 'sine', 0.2);
    },
    pickup() {
      tone(660, 0.12, 'sine', 0.18);
      tone(990, 0.16, 'sine', 0.15, 0.07);
    },
    keyPickup() {
      tone(523, 0.1, 'triangle', 0.18);
      tone(784, 0.18, 'triangle', 0.16, 0.08);
    },
    trap() {
      tone(220, 0.25, 'sawtooth', 0.2);
      tone(110, 0.3, 'sawtooth', 0.18, 0.05);
      noise(0.15, 0.2, 900);
    },
    door() {
      tone(392, 0.08, 'square', 0.12);
      tone(523, 0.12, 'square', 0.12, 0.07);
    },
    blast() {
      noise(0.4, 0.4, 500);
      tone(55, 0.35, 'sine', 0.3);
    },
    oil() {
      tone(440, 0.2, 'sine', 0.14);
      tone(554, 0.2, 'sine', 0.14, 0.1);
      tone(659, 0.25, 'sine', 0.14, 0.2);
    },
    compass() {
      tone(880, 0.12, 'sine', 0.14);
      tone(1174, 0.2, 'sine', 0.12, 0.09);
    },
    deadEnd() {
      tone(311, 0.3, 'sine', 0.16);
      tone(233, 0.4, 'sine', 0.14, 0.12);
    },
    levelWin() {
      [523, 659, 784, 1046].forEach((freq, i) => tone(freq, 0.22, 'triangle', 0.18, i * 0.11));
    },
    gameWin() {
      [523, 659, 784, 1046, 1318, 1568].forEach((freq, i) => tone(freq, 0.3, 'triangle', 0.18, i * 0.12));
    },
    gameOver() {
      [392, 330, 262, 196].forEach((freq, i) => tone(freq, 0.3, 'sine', 0.16, i * 0.14));
    },
    click() {
      tone(520, 0.05, 'square', 0.08);
    },
  };
}
