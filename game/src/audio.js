// All sound is synthesized here: short WebAudio envelopes, no audio files.

export function makeAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = Ctx ? new Ctx() : null;
  const master = ctx ? ctx.createGain() : null;
  if (master) {
    master.gain.value = 0.32;
    master.connect(ctx.destination);
  }
  let muted = false;
  let noiseBuffer = null;
  if (ctx) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  const tone = (type, f0, f1, dur, gain = 0.5, delay = 0) => {
    if (!ctx || muted) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  };

  const noise = (dur, gain, filterFrom, filterTo, delay = 0) => {
    if (!ctx || muted) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFrom, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, filterTo), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(g).connect(master);
    src.start(t);
    src.stop(t + dur + 0.02);
  };

  return {
    unlock() {
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    shoot() {
      tone('square', 620, 300, 0.07, 0.16);
    },
    bounce(bounces) {
      tone('sine', 480 + bounces * 260, 700 + bounces * 320, 0.08, 0.22);
    },
    kill() {
      noise(0.14, 0.5, 2400, 200);
      tone('sawtooth', 200, 55, 0.16, 0.3);
    },
    bigKill() {
      noise(0.3, 0.7, 1800, 90);
      tone('sawtooth', 130, 40, 0.35, 0.4);
    },
    pickup() {
      tone('triangle', 880, 880, 0.06, 0.2);
      tone('triangle', 1180, 1180, 0.07, 0.2, 0.05);
      tone('triangle', 1480, 1480, 0.09, 0.2, 0.1);
    },
    hit() {
      noise(0.2, 0.6, 700, 60);
      tone('sine', 110, 40, 0.25, 0.5);
    },
    dash() {
      noise(0.16, 0.3, 300, 3200);
    },
    wave() {
      tone('square', 523, 523, 0.1, 0.2);
      tone('square', 784, 784, 0.14, 0.2, 0.11);
    },
    upgrade() {
      tone('triangle', 660, 660, 0.12, 0.25);
      tone('triangle', 830, 830, 0.12, 0.25, 0.08);
      tone('triangle', 990, 990, 0.2, 0.25, 0.16);
    },
    gameOver() {
      tone('sawtooth', 392, 392, 0.18, 0.25);
      tone('sawtooth', 311, 311, 0.18, 0.25, 0.2);
      tone('sawtooth', 233, 233, 0.4, 0.3, 0.4);
    },
  };
}
