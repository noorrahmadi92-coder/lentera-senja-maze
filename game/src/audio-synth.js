// audio-synth.js — tiny WebAudio synth: footsteps, pickups, the gate, the win.
// No audio files, no network; everything is oscillators and envelopes.

export class AudioSynth {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.stepFlip = false;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  tone(freq, dur, { type = 'sine', gain = 0.12, slideTo = null, delay = 0 } = {}) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  step(sprinting) {
    this.stepFlip = !this.stepFlip;
    this.tone(this.stepFlip ? 190 : 165, 0.07, { type: 'triangle', gain: sprinting ? 0.05 : 0.035 });
  }
  click() { this.tone(660, 0.06, { type: 'triangle', gain: 0.06 }); }
  shard() {
    [880, 1174.7, 1568].forEach((f, i) =>
      this.tone(f, 0.28, { type: 'sine', gain: 0.11, delay: i * 0.07 }));
  }
  oil() { this.tone(420, 0.22, { type: 'sine', gain: 0.1, slideTo: 760 }); }
  unlock() {
    [523.3, 659.3, 784, 1046.5].forEach((f, i) =>
      this.tone(f, 0.4, { type: 'triangle', gain: 0.12, delay: i * 0.1 }));
  }
  locked() { this.tone(196, 0.2, { type: 'square', gain: 0.05, slideTo: 147 }); }
  caught() { this.tone(392, 0.5, { type: 'sawtooth', gain: 0.07, slideTo: 98 }); }
  win() {
    [523.3, 659.3, 784, 1046.5, 1318.5, 1568].forEach((f, i) =>
      this.tone(f, 0.55, { type: 'triangle', gain: 0.13, delay: i * 0.12 }));
  }
}
