// All sound is synthesised here with WebAudio: no samples, no external files.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ambient = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.42;
    this.master.connect(this.ctx.destination);
    this.noiseBuffer = this.makeNoise();
    return this.ctx;
  }

  makeNoise() {
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  tone({ freq = 440, end = freq, dur = 0.15, type = 'sine', gain = 0.2, delay = 0, attack = 0.005, detune = 0 }) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
    if (detune) osc.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
    osc.onended = () => { osc.disconnect(); g.disconnect(); };
  }

  noise({ dur = 0.18, gain = 0.16, freq = 900, q = 0.8, delay = 0, type = 'lowpass' }) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
    src.onended = () => { src.disconnect(); filter.disconnect(); g.disconnect(); };
  }

  mineTick() {
    this.tone({ freq: 150, end: 92, dur: 0.07, type: 'square', gain: 0.09 });
    this.noise({ dur: 0.06, gain: 0.09, freq: 1500 });
  }

  breakBlock() {
    this.noise({ dur: 0.24, gain: 0.22, freq: 780 });
    this.tone({ freq: 120, end: 55, dur: 0.18, type: 'triangle', gain: 0.16 });
  }

  place() {
    this.tone({ freq: 210, end: 130, dur: 0.1, type: 'triangle', gain: 0.16 });
    this.noise({ dur: 0.05, gain: 0.08, freq: 500 });
  }

  jump() {
    this.tone({ freq: 320, end: 470, dur: 0.1, type: 'sine', gain: 0.06 });
  }

  chest() {
    const notes = [392, 523.25, 659.25, 783.99];
    notes.forEach((n, i) => this.tone({ freq: n, dur: 0.28, type: 'triangle', gain: 0.16, delay: i * 0.07 }));
  }

  star() {
    [880, 1174.7, 1568, 2093].forEach((n, i) => {
      this.tone({ freq: n, dur: 0.5, type: 'sine', gain: 0.13, delay: i * 0.055 });
    });
    this.noise({ dur: 0.3, gain: 0.06, freq: 6000, type: 'highpass' });
  }

  wanted() {
    this.tone({ freq: 540, end: 760, dur: 0.22, type: 'square', gain: 0.08 });
    this.tone({ freq: 760, end: 540, dur: 0.22, type: 'square', gain: 0.07, delay: 0.2 });
  }

  hurt() {
    this.tone({ freq: 190, end: 80, dur: 0.22, type: 'sawtooth', gain: 0.2 });
    this.noise({ dur: 0.16, gain: 0.12, freq: 420 });
  }

  guardAlert() {
    this.tone({ freq: 300, end: 900, dur: 0.35, type: 'sawtooth', gain: 0.1 });
    this.tone({ freq: 900, end: 300, dur: 0.35, type: 'sawtooth', gain: 0.08, delay: 0.32 });
  }

  stormPulse() {
    this.tone({ freq: 60, end: 42, dur: 0.6, type: 'sine', gain: 0.12 });
  }

  stormClose() {
    this.noise({ dur: 1.1, gain: 0.18, freq: 2200, q: 1.2 });
    this.tone({ freq: 90, end: 38, dur: 1.0, type: 'sawtooth', gain: 0.1 });
  }

  win() {
    const seq = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    seq.forEach((n, i) => this.tone({ freq: n, dur: 0.6, type: 'triangle', gain: 0.17, delay: i * 0.11 }));
    seq.forEach((n, i) => this.tone({ freq: n / 2, dur: 0.8, type: 'sine', gain: 0.09, delay: i * 0.11 }));
  }

  lose() {
    [392, 349.23, 293.66, 220].forEach((n, i) => {
      this.tone({ freq: n, end: n * 0.94, dur: 0.55, type: 'sawtooth', gain: 0.11, delay: i * 0.18 });
    });
    this.noise({ dur: 0.9, gain: 0.08, freq: 500 });
  }

  ui() {
    this.tone({ freq: 660, end: 880, dur: 0.09, type: 'square', gain: 0.07 });
  }

  startAmbience() {
    const ctx = this.ensure();
    if (!ctx || this.ambient) return;
    const bed = ctx.createGain();
    bed.gain.value = 0.0001;
    bed.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 2.5);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 280;
    const oscA = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.value = 55;
    const oscB = ctx.createOscillator();
    oscB.type = 'sine';
    oscB.frequency.value = 82.4;
    const oscC = ctx.createOscillator();
    oscC.type = 'sine';
    oscC.frequency.value = 110.2;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 40;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer;
    noiseSrc.loop = true;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.018;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 900;
    noiseFilter.Q.value = 0.6;
    oscA.connect(filter);
    oscB.connect(filter);
    oscC.connect(filter);
    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    filter.connect(bed);
    noiseGain.connect(bed);
    bed.connect(this.master);
    oscA.start();
    oscB.start();
    oscC.start();
    lfo.start();
    noiseSrc.start();
    this.ambient = { bed, filter, oscA, oscB, oscC, lfo, noiseSrc, noiseGain };
  }

  stopAmbience() {
    if (!this.ambient) return;
    const ctx = this.ctx;
    const { bed, oscA, oscB, oscC, lfo, noiseSrc } = this.ambient;
    try {
      bed.gain.cancelScheduledValues(ctx.currentTime);
      bed.gain.setValueAtTime(bed.gain.value, ctx.currentTime);
      bed.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
      oscA.stop(ctx.currentTime + 0.55);
      oscB.stop(ctx.currentTime + 0.55);
      oscC.stop(ctx.currentTime + 0.55);
      lfo.stop(ctx.currentTime + 0.55);
      noiseSrc.stop(ctx.currentTime + 0.55);
    } catch { /* already stopped */ }
    this.ambient = null;
  }

  setTension(amount) {
    if (!this.ambient) return;
    const t = this.ctx.currentTime;
    this.ambient.noiseGain.gain.linearRampToValueAtTime(0.018 + amount * 0.05, t + 0.4);
    this.ambient.filter.frequency.linearRampToValueAtTime(280 + amount * 900, t + 0.4);
  }
}
