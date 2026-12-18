// The gardens share a D-major scale. Each terrace begins on a different chord.
(() => {
  'use strict';
  const chords = [
    [38, 45, 54, 61, 64], // Dmaj9
    [35, 42, 50, 57, 64], // Bm11
    [31, 43, 50, 59, 66], // Gmaj7
    [33, 40, 52, 59, 62]  // A suspended
  ];
  const hz = note => 440 * Math.pow(2, (note - 69) / 12);
  const random = (a, b) => a + Math.random() * (b - a);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  class GardenAudio {
    constructor() {
      this.ctx = null;
      this.muted = this.paused = false;
      this.listener = { x: 0, y: 0, z: 0 };
      this.yaw = 0;
      this.terrace = this.phrase = this.nextPhrase = 0;
      this.last = Object.create(null);
      this.side = 1;
    }

    // Called from a user gesture. Audio is optional, including in locked-down browsers.
    start() {
      if (this.disabled) return;
      try {
        if (!this.ctx) {
          const Context = window.AudioContext || window.webkitAudioContext;
          if (!Context) return;
          this.ctx = new Context({ latencyHint: 'interactive' });
          this._setup();
        }
        if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
      } catch {
        this.disabled = true;
        this.ctx?.close().catch(() => {});
        this.ctx = null;
      }
    }

    _setup() {
      const c = this.ctx;
      this.master = c.createGain();
      this.master.gain.value = 0;
      const limiter = c.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.ratio.value = 5;
      limiter.knee.value = 6;
      this.master.connect(limiter).connect(c.destination);
      this.mix = c.createGain();
      this.mix.connect(this.master);

      // A single shared stereo impulse. Early arcade reflections precede a diffuse tail.
      const rate = c.sampleRate;
      const ir = c.createBuffer(2, Math.ceil(rate * 1.85), rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = ir.getChannelData(ch);
        let sample = 0;
        const scale = 0.0105 * Math.sqrt(48000 / rate);
        for (let i = Math.floor(rate * 0.039); i < data.length; i++) {
          sample = sample * 0.68 + random(-0.32, 0.32);
          data[i] = sample * scale * Math.exp(-3.9 * i / rate);
        }
        data[Math.round(rate * (0.023 + 0.008 * ch))] = 0.12;
        data[Math.round(rate * (0.069 - 0.01 * ch))] = 0.08;
      }
      const hall = c.createConvolver();
      hall.normalize = false;
      hall.buffer = ir;
      this.mix.connect(hall).connect(this.master);
      this.pad = c.createPeriodicWave(
        new Float32Array(6), new Float32Array([0, 1, 0.24, 0.085, 0.023, 0.01])
      );
      this.noise = c.createBuffer(1, Math.ceil(rate * 3.7), rate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = random(-1, 1);
      this._surf(-0.65, 0.117, 480, 0.138);
      this._surf(0.65, 0.081, 660, 0.12);
      this._volume();
    }

    _volume() {
      if (!this.ctx) return;
      const quiet = this.muted || this.paused;
      this.master.gain.setTargetAtTime(quiet ? 0 : 0.83, this.ctx.currentTime, quiet ? 0.025 : 0.1);
    }

    mute(value) {
      this.muted = !!value;
      this._volume();
    }

    pause(value) {
      this.paused = !!value;
      this._volume();
    }

    room(index) {
      const id = clamp(index | 0, 0, 3);
      if (id === this.terrace) return;
      this.terrace = id;
      this.phrase = 0;
      if (this.ctx) this.nextPhrase = Math.min(this.nextPhrase, this.ctx.currentTime + 3);
    }

    _pan(amount, level = 1, output = this.mix) {
      const node = this.ctx.createStereoPanner();
      node.pan.value = amount;
      node.connect(output);
      if (level === 1) return node;
      const volume = this.ctx.createGain();
      volume.gain.value = level;
      volume.connect(node);
      return volume;
    }

    _source(position) {
      if (!position) return this.mix;
      const x = position.x - this.listener.x, y = position.y - this.listener.y;
      const z = position.z - this.listener.z;
      const distance = Math.hypot(x, y, z);
      if (!(distance > 0)) return this.mix;
      const right = x * Math.cos(this.yaw) - z * Math.sin(this.yaw);
      const gain = 1 / (1 + 0.07 * Math.max(distance - 2, 0));
      return this._pan(0.85 * right / distance, gain);
    }

    // Two independently swelling, low-passed surf layers bypass the stone hall.
    _surf(side, rhythm, cutoff, volume) {
      const c = this.ctx, src = c.createBufferSource(), filter = c.createBiquadFilter();
      src.buffer = this.noise;
      src.loop = true;
      src.playbackRate.value = 1 + side * 0.11;
      filter.frequency.value = cutoff;
      filter.Q.value = 0.4;
      const swell = c.createGain(), depth = c.createGain(), lfo = c.createOscillator();
      lfo.frequency.value = rhythm;
      swell.gain.value = volume;
      depth.gain.value = volume * 0.48;
      lfo.connect(depth).connect(swell.gain);
      src.connect(filter).connect(swell).connect(this._pan(side, 1, this.master));
      lfo.start();
      src.start(0, random(0, 3));
    }

    _tone(out, t, freq, peak, duration, attack = 0.008, slide = 1, pad = false) {
      const c = this.ctx, osc = c.createOscillator(), env = c.createGain();
      if (pad) osc.setPeriodicWave(this.pad);
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * slide, t + duration);
      const g = env.gain;
      g.setValueAtTime(0, t);
      g.linearRampToValueAtTime(peak, t + attack);
      if (pad) {
        g.linearRampToValueAtTime(peak * 0.84, t + duration * 0.62);
        g.linearRampToValueAtTime(0, t + duration);
      } else {
        g.exponentialRampToValueAtTime(0.00001, t + duration);
      }
      osc.connect(env).connect(out);
      osc.start(t);
      osc.stop(t + duration + 0.01);
    }

    _chime(out, t, note, peak, duration) {
      const f = hz(note);
      this._tone(out, t, f, peak, duration, 0.019);
      this._tone(out, t, f * 2.003, peak * 0.34, duration * 0.62, 0.007);
      this._tone(out, t, f * 3.94, peak * 0.09, duration * 0.28, 0.004);
    }

    _noise(out, t, freq, peak, duration, attack = 0.005) {
      const c = this.ctx, src = c.createBufferSource(), filter = c.createBiquadFilter();
      src.buffer = this.noise;
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      filter.Q.value = 0.73;
      const env = c.createGain();
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(peak, t + attack);
      env.gain.exponentialRampToValueAtTime(0.00001, t + duration);
      src.connect(filter).connect(env).connect(out);
      src.start(t, random(0, 2));
      src.stop(t + duration + 0.01);
    }

    update(dt, position, yaw) {
      if (position) this.listener = position;
      if (Number.isFinite(yaw)) this.yaw = yaw;
      if (!this.ctx || this.paused || this.muted) return;
      // Use the audio clock so the tempo survives dropped frames.
      const t = this.ctx.currentTime;
      if (t < this.nextPhrase) return;
      const chord = chords[(this.terrace + this.phrase) % chords.length];
      chord.forEach((note, i) => {
        const out = this._pan([0, 0.24, -0.3, 0.4, -0.45][i]);
        const peak = [0.049, 0.034, 0.025, 0.016, 0.013][i];
        this._tone(out, t + i * 0.19, hz(note), peak, 12.5, 3, random(0.996, 1.004), true);
      });
      const motif = this.phrase % 2 ? [4, 3] : [2, 4, 3];
      motif.forEach((degree, i) => {
        const start = t + 1.6 + i * 1.15 + (i === 2 ? 1.15 : 0);
        this._chime(this._pan(random(-0.55, 0.55)), start, chord[degree] + 12, 0.023, 4.8);
      });
      this.phrase++;
      this.nextPhrase = t + 9.2;
    }

    play(name, position, strength = 1) {
      if (!this.ctx || this.muted || this.paused) return;
      const t = this.ctx.currentTime;
      const cooldown = { hover: 0.32, align: 0.42, step: 0.125, land: 0.08, invalid: 0.21 };
      if (t - this.last[name] < (cooldown[name] || 0.032)) return;
      this.last[name] = t;
      const out = this._source(position);
      const s = clamp(Number(strength) || 0.2, 0.2, 1.6);
      const ring = (note, volume, length, delay = 0) => this._chime(out, t + delay, note, volume, length);
      switch (name) {
        case 'click':
          this._tone(out, t, 795, 0.083, 0.09, 0.003, 0.86);
          this._noise(out, t, 2100, 0.044, 0.07);
          break;
        case 'hover':
          ring(78, 0.033, 0.63);
          break;
        case 'pick':
          this._noise(out, t, 1380, 0.087, 0.52, 0.082);
          this._tone(out, t, 260, 0.071, 0.36, 0.06, 2.15);
          ring(69, 0.094, 1.23);
          ring(76, 0.068, 1.55, 0.095);
          break;
        case 'drop':
          this._tone(out, t, 435, 0.066, 0.33, 0.02, 0.5);
          ring(62, 0.089, 1.04, 0.045);
          break;
        case 'land':
          this._tone(out, t, 160 / Math.sqrt(s), 0.19 * s, 0.41, 0.007, 0.45);
          this._noise(out, t, 680, 0.26 * s, 0.36);
          this._noise(out, t + 0.02, 2600, 0.064 * s, 0.23);
          ring(50, 0.075 * s, 1.15);
          break;
        case 'step':
        case 'foot': {
          const foot = name === 'foot', volume = foot ? 1.5 : random(0.72, 0.94);
          const p = position ? out : this._pan(foot ? 0 : (this.side *= -1) * 0.14);
          this._tone(p, t, random(138, 175), 0.079 * volume, 0.18, 0.006, 0.55);
          this._noise(p, t, random(510, 730), 0.13 * volume, 0.15);
          this._noise(p, t + 0.028, random(1400, 2300), 0.055 * volume, 0.2, 0.018);
          break;
        }
        case 'jump':
          this._noise(out, t, 720, 0.106, 0.38, 0.045);
          this._tone(out, t, 124, 0.063, 0.24, 0.014, 1.44);
          break;
        case 'invalid':
          this._tone(out, t, 189, 0.099, 0.22, 0.02, 0.79);
          this._tone(out, t + 0.096, 150, 0.078, 0.28, 0.014, 0.88);
          break;
        case 'align':
          ring(74, 0.091, 1.75);
          ring(81, 0.066, 1.83, 0.125);
          break;
        case 'solve':
          this._noise(out, t, 356, 0.25, 1.48, 0.22);
          this._tone(out, t, hz(38), 0.147, 2.65, 0.19);
          [57, 62, 66, 76, 81].forEach((n, i) => ring(n, 0.115 - i * 0.011, 3.23, 0.12 * i));
          break;
        case 'exit':
          this._noise(out, t, 1140, 0.166, 1.56, 0.27);
          ring(66, 0.094, 2.35);
          ring(74, 0.064, 3.2, 0.23);
          break;
        case 'reset':
          [74, 69, 62].forEach((n, i) => ring(n, 0.069, 1.26, 0.087 * i));
          break;
        case 'end':
          this._tone(out, t, hz(38), 0.116, 6.5, 0.6, 1, true);
          [50, 57, 62, 64, 69, 78, 81, 86].forEach((n, i) => {
            this._chime(this._pan(Math.sin(i * 2) * 0.5), t + i * 0.25, n, 0.118 - i * 0.009, 5.7);
          });
          break;
      }
    }
  }
  window.GardenAudio = GardenAudio;
})();
