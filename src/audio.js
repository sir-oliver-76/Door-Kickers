/**
 * Action Squad 2: Nightfall — Prozeduraler Web-Audio-Synthesizer
 * Erzeugt Schüsse, Türtritte, Glasbruch, Blendgranaten, Geisel-Rettung,
 * Schild-Abpraller, Schritte und UI-Klicks ohne externe Audiodateien.
 */

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.unlocked = false;

    try {
      const saved = localStorage.getItem('as2_muted');
      if (saved === 'true') this.muted = true;
    } catch {
      // Speicher optional
    }
  }

  unlock() {
    if (this.unlocked && this.ctx && this.ctx.state === 'running') return;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.42;
        this.masterGain.connect(this.ctx.destination);
        this.noiseBuffer = this._createNoiseBuffer(1.5);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.unlocked = true;
    } catch {
      // Audio-API nicht verfügbar
    }
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.015);
    }
    try {
      localStorage.setItem('as2_muted', String(this.muted));
    } catch {
      // ignore
    }
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  _ready() {
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') {
      return false;
    }
    return true;
  }

  _createNoiseBuffer(seconds) {
    const length = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  _noiseBurst(duration, freq, q, gainValue, type = 'bandpass', delay = 0) {
    if (!this._ready() || !this.noiseBuffer) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t);
    filter.Q.setValueAtTime(q, t);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainValue, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + duration + 0.02);
  }

  _tone(freqStart, freqEnd, duration, type = 'square', gainValue = 0.2, delay = 0) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), t + duration);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainValue, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  playShot(weapon = 'rifle') {
    this.unlock();
    if (!this._ready()) return;
    const pitchJitter = 0.92 + Math.random() * 0.16;

    switch (weapon) {
      case 'shotgun':
        this._noiseBurst(0.24, 650 * pitchJitter, 0.7, 0.65, 'lowpass');
        this._noiseBurst(0.11, 2100 * pitchJitter, 0.9, 0.35, 'bandpass');
        this._tone(145 * pitchJitter, 34, 0.16, 'sawtooth', 0.32);
        // Pumpen-Klick verzögert
        this._noiseBurst(0.04, 1800, 3.0, 0.12, 'bandpass', 0.28);
        this._noiseBurst(0.045, 1300, 2.5, 0.14, 'bandpass', 0.36);
        break;
      case 'silenced':
        this._noiseBurst(0.065, 2200 * pitchJitter, 1.4, 0.16, 'bandpass');
        this._tone(240 * pitchJitter, 95, 0.055, 'triangle', 0.12);
        break;
      case 'pistol':
        this._noiseBurst(0.11, 1450 * pitchJitter, 0.9, 0.32, 'bandpass');
        this._tone(190 * pitchJitter, 58, 0.08, 'square', 0.16);
        break;
      case 'enemy':
        this._noiseBurst(0.12, 1150 * pitchJitter, 0.85, 0.26, 'bandpass');
        this._tone(160 * pitchJitter, 52, 0.08, 'sawtooth', 0.14);
        break;
      case 'rifle':
      default:
        this._noiseBurst(0.13, 1280 * pitchJitter, 0.8, 0.38, 'bandpass');
        this._tone(210 * pitchJitter, 48, 0.09, 'sawtooth', 0.2);
        break;
    }
  }

  playDoorKick(heavy = false) {
    this.unlock();
    if (!this._ready()) return;
    this._tone(heavy ? 115 : 135, 32, heavy ? 0.22 : 0.15, 'triangle', heavy ? 0.5 : 0.36);
    this._noiseBurst(heavy ? 0.24 : 0.17, 520, 0.8, heavy ? 0.52 : 0.36, 'lowpass');
    // Holzsplitter
    this._noiseBurst(0.09, 2600, 2.2, 0.18, 'highpass', 0.03);
    this._noiseBurst(0.11, 1900, 2.5, 0.16, 'bandpass', 0.07);
  }

  playLockedDoor() {
    this.unlock();
    if (!this._ready()) return;
    this._tone(180, 120, 0.055, 'square', 0.14);
    this._tone(150, 95, 0.06, 'square', 0.12, 0.08);
  }

  playGlassBreak() {
    this.unlock();
    if (!this._ready()) return;
    const freqs = [4200, 3100, 5400, 2600, 4800];
    freqs.forEach((f, idx) => {
      this._noiseBurst(0.08 + idx * 0.02, f + Math.random() * 400, 4.5, 0.16, 'bandpass', idx * 0.022);
    });
    this._tone(2800, 900, 0.12, 'triangle', 0.07);
  }

  playFlashbang() {
    this.unlock();
    if (!this._ready()) return;
    this._tone(160, 28, 0.35, 'sawtooth', 0.45);
    this._noiseBurst(0.4, 900, 0.5, 0.65, 'lowpass');
    this._noiseBurst(0.28, 3200, 1.0, 0.25, 'highpass');
    // Subtiles Taktik-Piepen (schonend gemischt)
    this._tone(2650, 2400, 0.75, 'sine', 0.045, 0.05);
  }

  playShieldRicochet() {
    this.unlock();
    if (!this._ready()) return;
    const base = 1700 + Math.random() * 550;
    this._tone(base, base * 0.55, 0.09, 'triangle', 0.18);
    this._noiseBurst(0.05, 3600, 4.0, 0.16, 'bandpass');
  }

  playHit(killed = false) {
    this.unlock();
    if (!this._ready()) return;
    if (killed) {
      this._tone(190, 55, 0.14, 'square', 0.22);
      this._noiseBurst(0.11, 800, 1.2, 0.22, 'lowpass');
    } else {
      this._tone(240, 110, 0.06, 'triangle', 0.16);
      this._noiseBurst(0.05, 1100, 1.5, 0.12, 'bandpass');
    }
  }

  playPlayerHurt() {
    this.unlock();
    if (!this._ready()) return;
    this._tone(140, 42, 0.18, 'sawtooth', 0.32);
    this._noiseBurst(0.15, 420, 0.9, 0.26, 'lowpass');
  }

  playHostageRescue() {
    this.unlock();
    if (!this._ready()) return;
    this._tone(523.25, 523.25, 0.09, 'triangle', 0.2, 0);
    this._tone(659.25, 659.25, 0.11, 'triangle', 0.2, 0.085);
    this._tone(783.99, 783.99, 0.22, 'triangle', 0.24, 0.17);
  }

  playReload() {
    this.unlock();
    if (!this._ready()) return;
    this._noiseBurst(0.04, 1800, 3.0, 0.14, 'bandpass', 0);
    this._tone(420, 280, 0.045, 'square', 0.08, 0.08);
    this._noiseBurst(0.05, 2200, 3.2, 0.16, 'bandpass', 0.22);
  }

  playDash() {
    this.unlock();
    if (!this._ready()) return;
    this._noiseBurst(0.16, 750, 0.9, 0.2, 'bandpass');
    this._tone(280, 110, 0.12, 'sine', 0.1);
  }

  playAlert() {
    this.unlock();
    if (!this._ready()) return;
    this._tone(680, 880, 0.065, 'square', 0.09);
  }

  playUi(type = 'move') {
    this.unlock();
    if (!this._ready()) return;
    if (type === 'confirm') {
      this._tone(520, 740, 0.08, 'triangle', 0.16);
      this._tone(780, 920, 0.09, 'triangle', 0.12, 0.05);
    } else if (type === 'back') {
      this._tone(360, 210, 0.09, 'triangle', 0.14);
    } else if (type === 'error') {
      this._tone(190, 140, 0.12, 'square', 0.14);
    } else {
      this._tone(440, 500, 0.035, 'square', 0.06);
    }
  }

  playVictory() {
    this.unlock();
    if (!this._ready()) return;
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((n, i) => {
      this._tone(n, n, i === 3 ? 0.45 : 0.13, 'triangle', 0.22, i * 0.11);
    });
  }

  playDefeat() {
    this.unlock();
    if (!this._ready()) return;
    const notes = [261.63, 220.0, 185.0, 146.83];
    notes.forEach((n, i) => {
      this._tone(n, n * 0.96, i === 3 ? 0.5 : 0.16, 'sawtooth', 0.16, i * 0.13);
    });
  }
}
