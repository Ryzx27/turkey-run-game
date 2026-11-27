// audio.js — all sound is synthesized with WebAudio (no audio files): a
// gobble, a jump boing, corn pops, a thud, the farmer's alarm and a win fanfare.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, dur, type, vol, slideTo, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(gain).connect(this.ctx.destination);
    src.start(t0);
  }

  jump() {
    this.tone(280, 0.18, 'sine', 0.25, 620);
  }

  dash() {
    this.noise(0.16, 0.18);
    this.tone(500, 0.12, 'sawtooth', 0.08, 900);
  }

  corn() {
    this.tone(880, 0.09, 'sine', 0.22, 1320);
    this.tone(1320, 0.12, 'sine', 0.15, 1760, 0.06);
  }

  thud() {
    this.noise(0.18, 0.3);
    this.tone(140, 0.2, 'square', 0.18, 60);
  }

  gobble() {
    // The turkey's signature: a quick low warble.
    for (let i = 0; i < 4; i++) {
      this.tone(320 - i * 30, 0.09, 'square', 0.14, 180, i * 0.09);
    }
    this.tone(520, 0.16, 'sine', 0.12, 300, 0.38);
  }

  alarm() {
    this.tone(660, 0.14, 'square', 0.16, 880);
    this.tone(660, 0.14, 'square', 0.16, 880, 0.18);
  }

  caught() {
    this.tone(392, 0.25, 'sawtooth', 0.2, 300);
    this.tone(311, 0.25, 'sawtooth', 0.2, 240, 0.25);
    this.tone(233, 0.5, 'sawtooth', 0.2, 150, 0.5);
  }

  win() {
    const notes = [523, 659, 784, 1047, 784, 1047];
    notes.forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.22, null, i * 0.14));
  }

  click() {
    this.tone(700, 0.05, 'sine', 0.15);
  }
}
