// Synthesised sound effects with WebAudio — no audio files, everything is
// generated. All calls are safe when audio is unavailable (headless shots).
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.crowdGain = null;
    this.crowdSrc = null;
  }

  ensure() {
    if (this.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      return true;
    } catch {
      return false;
    }
  }

  resume() {
    if (this.ensure() && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled) this.stopCrowd();
    return this.enabled;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.enabled || !this.ensure()) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      g.gain.setValueAtTime(vol || 0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch { /* audio is decoration */ }
  }

  noise(dur, vol, lowpass) {
    if (!this.enabled || !this.ensure()) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = lowpass || 1200;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol || 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filt).connect(g).connect(this.ctx.destination);
      src.start(t);
    } catch { /* audio is decoration */ }
  }

  kick(power) {
    this.tone(140, 0.12, 'sine', 0.25 + power * 0.25, 55);
    this.noise(0.06, 0.12, 900);
  }

  pass() {
    this.tone(220, 0.07, 'triangle', 0.12, 160);
  }

  whistle(long) {
    const d = long ? 0.7 : 0.28;
    this.tone(2350, d, 'square', 0.06);
    this.tone(2450, d, 'square', 0.05);
    if (long) setTimeout(() => this.tone(2350, 0.4, 'square', 0.06), 350);
  }

  click() {
    this.tone(660, 0.05, 'triangle', 0.1);
  }

  goalJingle() {
    if (!this.enabled || !this.ensure()) return;
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => setTimeout(() => this.tone(f, 0.22, 'triangle', 0.16), i * 110));
  }

  cheer(big) {
    this.noise(big ? 2.2 : 1.1, big ? 0.4 : 0.22, 1600);
    if (big) this.goalJingle();
  }

  groan() {
    this.noise(0.9, 0.14, 700);
  }

  startCrowd() {
    if (!this.enabled || !this.ensure() || this.crowdSrc) return;
    try {
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 500;
      filt.Q.value = 0.6;
      const g = this.ctx.createGain();
      g.gain.value = 0.028;
      src.connect(filt).connect(g).connect(this.ctx.destination);
      src.start();
      this.crowdSrc = src;
      this.crowdGain = g;
    } catch { /* ignore */ }
  }

  stopCrowd() {
    try { this.crowdSrc?.stop(); } catch { /* ignore */ }
    this.crowdSrc = null;
    this.crowdGain = null;
  }
}
