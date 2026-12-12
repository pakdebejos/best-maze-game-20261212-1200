// Procedural WebAudio: soft steps, shard chimes, flare whoosh, win arpeggio.
export class Sound {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }
  tone(freq, dur = 0.12, type = 'sine', gain = 0.05, when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  step() { this.tone(180 + Math.random() * 40, 0.05, 'triangle', 0.012); }
  shard() { this.tone(880, 0.16, 'sine', 0.06); this.tone(1318, 0.22, 'sine', 0.05, 0.07); }
  star() { this.tone(1174, 0.14, 'triangle', 0.05); }
  flare() { this.tone(392, 0.3, 'sawtooth', 0.02); this.tone(784, 0.3, 'sine', 0.04, 0.05); }
  hit() { this.tone(140, 0.28, 'square', 0.05); }
  clear() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.06, i * 0.11)); }
  over() { [392, 330, 262].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.05, i * 0.14)); }
}
