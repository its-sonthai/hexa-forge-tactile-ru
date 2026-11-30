export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _noiseBuffer(duration = 0.25) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * duration);
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  playPickup() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(440, t + 0.05);
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  playSnapTick() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(540, t);
    osc.frequency.exponentialRampToValueAtTime(360, t + 0.022);
    g.gain.setValueAtTime(0.032, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.028);
  }

  playPlaceAndFire(element) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.085);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.11);

    const pew = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    const startFreq = element === 'lightning' ? 920 : element === 'ice' ? 760 : element === 'metal' ? 420 : 620;
    pew.type = element === 'lightning' ? 'sawtooth' : 'sine';
    pew.frequency.setValueAtTime(startFreq, t + 0.015);
    pew.frequency.exponentialRampToValueAtTime(startFreq * 0.42, t + 0.11);
    pg.gain.setValueAtTime(0.09, t + 0.015);
    pg.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    pew.connect(pg).connect(this.ctx.destination);
    pew.start(t + 0.015);
    pew.stop(t + 0.125);
  }

  playBlockHit(shattered = false) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = shattered ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(shattered ? 320 : 210 + Math.random() * 80, t);
    osc.frequency.exponentialRampToValueAtTime(shattered ? 55 : 95, t + (shattered ? 0.14 : 0.05));
    g.gain.setValueAtTime(shattered ? 0.16 : 0.065, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (shattered ? 0.15 : 0.055));
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + (shattered ? 0.16 : 0.06));

    if (shattered) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this._noiseBuffer(0.11);
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(1400, t);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.14, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      noise.connect(flt).connect(ng).connect(this.ctx.destination);
      noise.start(t);
    }
  }

  playClear(comboLevel = 1, lineCount = 1) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.5];
    const baseIdx = Math.min(scale.length - 1, Math.max(0, comboLevel - 1));
    const notes = Math.min(4, lineCount + 1);
    for (let i = 0; i < notes; i++) {
      const freq = scale[Math.min(scale.length - 1, baseIdx + i)];
      const st = t + i * 0.05;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.14, st + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.28);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(st);
      osc.stop(st + 0.30);
    }
  }

  playReaction(type) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    if (type === 'steam') {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this._noiseBuffer(0.45);
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(2200, t);
      flt.frequency.exponentialRampToValueAtTime(480, t + 0.42);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
      noise.connect(flt).connect(g).connect(this.ctx.destination);
      noise.start(t);
    } else if (type === 'overload') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(175, t);
      osc.frequency.exponentialRampToValueAtTime(28, t + 0.34);
      g.gain.setValueAtTime(0.26, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.38);
    } else if (type === 'superconduct') {
      for (let i = 0; i < 3; i++) {
        const st = t + i * 0.055;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(1250 + i * 240, st);
        osc.frequency.exponentialRampToValueAtTime(280, st + 0.08);
        g.gain.setValueAtTime(0.10, st);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.09);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(st);
        osc.stop(st + 0.095);
      }
    }
  }

  playOverheat() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    [220, 330, 440, 660].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f * 0.78, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.25, t + 0.36);
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(1500, t);
      g.gain.setValueAtTime(0.07, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
      osc.connect(flt).connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.55);
    });
  }

  playDangerTick() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(640, t);
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.075);
  }

  playPerkOpen() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      const st = t + i * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.11, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.24);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(st);
      osc.stop(st + 0.26);
    });
  }

  playGameOver() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    [330, 277.18, 220, 164.81].forEach((f, i) => {
      const st = t + i * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, st);
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(750, st);
      g.gain.setValueAtTime(0.10, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.28);
      osc.connect(flt).connect(g).connect(this.ctx.destination);
      osc.start(st);
      osc.stop(st + 0.30);
    });
  }
}
