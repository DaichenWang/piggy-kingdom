/**
 * Cozy ASMR & Sleep-Aid Procedural Soundscape Engine for 猪猪国.
 * Combines:
 *  - Soft felt-piano / warm Rhodes lullaby chord progressions + delicate music-box droplets
 *  - Continuous ASMR ambient layers synthesized cleanly via filtered pink/brown noise:
 *      * Gentle River Brook / Soft Rain ASMR texture
 *      * Soft Swaying Mountain Breeze / Cozy Fireplace Crackle
 *  - 4 curated sleep/idle presets + individual mixer volumes (zero external audio files needed!).
 */

export const AUDIO_PRESETS = {
  brook: {
    id: 'brook',
    name: '🌙 溪流轻音',
    desc: '轻柔钢琴摇篮曲 + 潺潺溪水声 + 微风',
    music: 0.72,
    water: 0.55,
    wind: 0.28,
    crackle: 0.0,
    waterFreq: 920,
    tempoMs: 3600,
  },
  rain: {
    id: 'rain',
    name: '🌧️ 雨夜助眠',
    desc: '细密 ASMR 绵绵雨声 + 极缓八音盒',
    music: 0.52,
    water: 0.78,
    wind: 0.34,
    crackle: 0.0,
    waterFreq: 1650,
    tempoMs: 4400,
  },
  hearth: {
    id: 'hearth',
    name: '🔥 炉火微风',
    desc: '温暖木柴噼啪 ASMR + 柔风 + 暖电钢',
    music: 0.62,
    water: 0.12,
    wind: 0.30,
    crackle: 0.72,
    waterFreq: 760,
    tempoMs: 4000,
  },
  pure: {
    id: 'pure',
    name: '✨ 纯净摇篮',
    desc: '纯净温暖轻音乐 + 几乎无环境白噪',
    music: 0.85,
    water: 0.0,
    wind: 0.08,
    crackle: 0.0,
    waterFreq: 900,
    tempoMs: 3200,
  },
};

export class CozyAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.started = false;
    this.presetId = 'brook';

    this.levels = {
      music: AUDIO_PRESETS.brook.music,
      water: AUDIO_PRESETS.brook.water,
      wind: AUDIO_PRESETS.brook.wind,
      crackle: AUDIO_PRESETS.brook.crackle,
      sfx: 0.85,
    };
    this.sfxEnabled = true;
    this.rainIntensity = 0.0;

    // Dreamy warm Maj7 / Add9 lullaby chord progression (Fmaj7 -> Em7 -> Dm9 -> Cmaj7)
    this.chords = [
      [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
      [164.81, 196.0, 246.94, 293.66, 392.0], // Em7
      [146.83, 220.0, 261.63, 329.63, 349.23], // Dm9
      [130.81, 196.0, 246.94, 293.66, 329.63], // Cmaj9
    ];
    this.chordIndex = 0;
    this.musicTimer = null;
    this.crackleTimer = null;
    this.dropTimer = null;
  }

  _createPinkNoiseBuffer(seconds = 4) {
    const sr = this.ctx.sampleRate;
    const len = sr * seconds;
    const buf = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
        b6 = white * 0.115926;
      }
    }
    return buf;
  }

  unlock() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.72;
    this.master.connect(this.ctx.destination);

    // Warm subtle echo/reverb bus for sleep-aid felt piano & music box
    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = this.levels.music * 0.48;
    const delayL = this.ctx.createDelay(1.0);
    delayL.delayTime.value = 0.38;
    const fb = this.ctx.createGain();
    fb.gain.value = 0.32;
    const wetFilter = this.ctx.createBiquadFilter();
    wetFilter.type = 'lowpass';
    wetFilter.frequency.value = 1100;
    const wetGain = this.ctx.createGain();
    wetGain.gain.value = 0.35;

    this.musicBus.connect(this.master);
    this.musicBus.connect(delayL);
    delayL.connect(wetFilter);
    wetFilter.connect(fb);
    fb.connect(delayL);
    wetFilter.connect(wetGain);
    wetGain.connect(this.master);

    // ASMR Continuous Noise Bed 1: Gentle Brook / Rain
    const noiseBuf = this._createPinkNoiseBuffer(5);
    const waterSrc = this.ctx.createBufferSource();
    waterSrc.buffer = noiseBuf;
    waterSrc.loop = true;

    this.waterFilter = this.ctx.createBiquadFilter();
    this.waterFilter.type = 'bandpass';
    this.waterFilter.frequency.value = AUDIO_PRESETS[this.presetId].waterFreq;
    this.waterFilter.Q.value = 0.65;

    this.waterGain = this.ctx.createGain();
    this.waterGain.gain.value = this.levels.water * 0.24;

    waterSrc.connect(this.waterFilter);
    this.waterFilter.connect(this.waterGain);
    this.waterGain.connect(this.master);
    waterSrc.start();

    // ASMR Continuous Noise Bed 2: Soft Breathing Breeze (slowly modulated lowpass)
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;

    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 0.9;

    const windLfo = this.ctx.createOscillator();
    windLfo.frequency.value = 0.11; // Gentle 9-second breathing wave!
    const windLfoGain = this.ctx.createGain();
    windLfoGain.gain.value = 140;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windLfo.start();

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = this.levels.wind * 0.22;

    windSrc.connect(windFilter);
    windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    windSrc.start();

    // Dedicated SFX & ASMR Footstep Bus (clear, crisp, independently adjustable in the menu!)
    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = this.sfxEnabled ? this.levels.sfx : 0;
    this.sfxBus.connect(this.master);

    // Full-scale crisp foley noise buffer for unmistakable 4-surface ASMR footsteps!
    const foleySr = this.ctx.sampleRate;
    const foleyLen = foleySr * 3;
    const foleyBuf = this.ctx.createBuffer(2, foleyLen, foleySr);
    for (let ch = 0; ch < 2; ch++) {
      const data = foleyBuf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < foleyLen; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.055;
        b1 = 0.985 * b1 + w * 0.125;
        b2 = 0.950 * b2 + w * 0.240;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.38) * 0.42));
      }
    }
    this.foleyNoiseBuf = foleyBuf;

    // Dedicated Weather Rain ASMR Bed (silky warm rain on leaves & rooftops — fades in smoothly when raining!)
    this.noiseBuf = noiseBuf;
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = noiseBuf;
    rainSrc.loop = true;

    const rainWarmFilter = this.ctx.createBiquadFilter();
    rainWarmFilter.type = 'lowpass';
    rainWarmFilter.frequency.value = 1750;
    rainWarmFilter.Q.value = 0.5;

    const rainAirFilter = this.ctx.createBiquadFilter();
    rainAirFilter.type = 'highpass';
    rainAirFilter.frequency.value = 320;

    this.weatherRainGain = this.ctx.createGain();
    // Preserve any rainIntensity already set before AudioContext unlocked!
    this.weatherRainGain.gain.value = (this.rainIntensity || 0) * 0.30;

    rainSrc.connect(rainWarmFilter);
    rainWarmFilter.connect(rainAirFilter);
    rainAirFilter.connect(this.weatherRainGain);
    this.weatherRainGain.connect(this.master);
    rainSrc.start();

    this.started = true;
    this._scheduleLullaby();
    this._scheduleASMRMicroSounds();
  }

  /**
   * Smoothly fades the dedicated ASMR Rain Soundscape in/out with the Rainy Weather toggle!
   */
  setRainWeather(intensity = 0) {
    this.rainIntensity = Math.max(0, Math.min(1, intensity));
    if (!this.ctx || !this.started || !this.weatherRainGain) return;
    const now = this.ctx.currentTime;
    // Silky, soothing level (never harsh or loud!)
    this.weatherRainGain.gain.setTargetAtTime(this.rainIntensity * 0.30, now, 0.45);
  }

  applyPreset(presetId) {
    const p = AUDIO_PRESETS[presetId];
    if (!p) return;
    this.presetId = presetId;
    this.levels.music = p.music;
    this.levels.water = p.water;
    this.levels.wind = p.wind;
    this.levels.crackle = p.crackle;
    this.unlock();
    this._syncGains(p.waterFreq);
  }

  setChannelVolume(channel, value) {
    this.levels[channel] = Math.max(0, Math.min(1, value));
    if (channel === 'sfx') {
      this.sfxEnabled = this.levels.sfx > 0.01;
    }
    this.unlock();
    this._syncGains();
  }

  toggleSfx() {
    this.unlock();
    this.sfxEnabled = !this.sfxEnabled;
    if (this.sfxEnabled && this.levels.sfx < 0.05) this.levels.sfx = 0.85;
    this._syncGains();
    return this.sfxEnabled;
  }

  _syncGains(targetWaterFreq = null) {
    if (!this.ctx || !this.started) return;
    const now = this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(this.levels.music * 0.48, now, 0.25);
    this.waterGain.gain.setTargetAtTime(this.levels.water * 0.24, now, 0.35);
    this.windGain.gain.setTargetAtTime(this.levels.wind * 0.22, now, 0.35);
    if (this.sfxBus) {
      this.sfxBus.gain.setTargetAtTime(this.sfxEnabled ? this.levels.sfx : 0, now, 0.12);
    }
    if (targetWaterFreq) {
      this.waterFilter.frequency.setTargetAtTime(targetWaterFreq, now, 0.45);
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.15);
    }
  }

  toggleMute() {
    this.unlock();
    this.setMuted(!this.muted);
    return this.muted;
  }

  // Soft felt-piano / warm Rhodes voice with gentle attack & long cozy decay
  _playFeltNote(freq, duration = 4.5, gainVal = 0.11, delay = 0, isBell = false) {
    if (!this.ctx || !this.musicBus || this.muted || this.levels.music <= 0.01) return;
    if ((typeof document !== 'undefined' && document.hidden) || this.ctx.state !== 'running') return;
    const t0 = this.ctx.currentTime + delay;

    const osc = this.ctx.createOscillator();
    const oscSub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc.type = isBell ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, t0);
    oscSub.type = 'sine';
    oscSub.frequency.setValueAtTime(isBell ? freq * 2 : freq * 0.5, t0);

    const subGain = this.ctx.createGain();
    subGain.gain.value = isBell ? 0.12 : 0.28;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isBell ? 2200 : 980, t0);
    filter.frequency.exponentialRampToValueAtTime(280, t0 + duration);

    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(gainVal, t0 + (isBell ? 0.02 : 0.09));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(filter);
    oscSub.connect(subGain);
    subGain.connect(filter);
    filter.connect(env);
    env.connect(this.musicBus);

    osc.start(t0);
    oscSub.start(t0);
    osc.stop(t0 + duration + 0.08);
    oscSub.stop(t0 + duration + 0.08);
  }

  // Soft ASMR water droplet / hearth crackle micro-detail
  _playCracklePop() {
    if (!this.ctx || !this.master || this.muted || this.levels.crackle <= 0.05) return;
    if ((typeof document !== 'undefined' && document.hidden) || this.ctx.state !== 'running') return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1600 + Math.random() * 2400, t0);
    osc.frequency.exponentialRampToValueAtTime(280, t0 + 0.025);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(0.032 * this.levels.crackle * (0.4 + Math.random() * 0.8), t0 + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.028);
    osc.connect(env);
    env.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + 0.032);
  }

  _playWaterDroplet() {
    const rainBoost = this.rainIntensity || 0;
    if (!this.ctx || !this.master || this.muted || (this.levels.water <= 0.15 && rainBoost <= 0.1)) return;
    if ((typeof document !== 'undefined' && document.hidden) || this.ctx.state !== 'running') return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const base = 750 + Math.random() * 680;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, t0);
    osc.frequency.exponentialRampToValueAtTime(base * 1.48, t0 + 0.065);
    const vol = Math.max(this.levels.water, rainBoost * 0.85);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(0.013 * vol, t0 + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.075);
    osc.connect(env);
    env.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + 0.08);
  }

  /**
   * Rich, unmistakably distinct yet soothing ASMR Surface-Specific Footstep Synthesizer:
   *  - 'grass': Velvety clover/grass brush swish + soft damp turf thump
   *  - 'dirt' : Tactile sandy-pebble footpath tap + dry micro-gravel grit
   *  - 'wood' : Warm resonant hollow oak plank knock ("tok-tok" on bridges & inside Piggy Home!)
   *  - 'snow' : Crisp powdery marshmallow snow crunch-squeak on Frostcrown Snow Mountain!
   */
  playFootstep(surface = 'grass') {
    if (!this.ctx || !this.started || !this.sfxBus || this.muted || !this.sfxEnabled || this.levels.sfx <= 0.01) return;
    const t0 = this.ctx.currentTime;
    const rand = 0.90 + Math.random() * 0.20;
    const fBuf = this.foleyNoiseBuf || this.noiseBuf;
    if (!fBuf) return;

    if (surface === 'wood') {
      // 1. Hollow resonant wooden plank knock ("tok"!) — dual resonant wood-block tones
      for (const [freq, endF, gainVal, dur] of [
        [240 * rand, 125 * rand, 0.26, 0.075],
        [520 * rand, 340 * rand, 0.14, 0.042],
      ]) {
        const osc = this.ctx.createOscillator();
        const lpf = this.ctx.createBiquadFilter();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.exponentialRampToValueAtTime(endF, t0 + dur);
        lpf.type = 'lowpass';
        lpf.frequency.value = 1200;
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.linearRampToValueAtTime(gainVal, t0 + 0.004);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(lpf);
        lpf.connect(env);
        env.connect(this.sfxBus);
        osc.start(t0);
        osc.stop(t0 + dur + 0.01);
      }
      // Subtle crisp sole tap transient
      const tap = this.ctx.createBufferSource();
      tap.buffer = fBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1450 * rand;
      bp.Q.value = 1.6;
      const tEnv = this.ctx.createGain();
      tEnv.gain.setValueAtTime(0.0001, t0);
      tEnv.gain.linearRampToValueAtTime(0.11, t0 + 0.003);
      tEnv.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.028);
      tap.connect(bp);
      bp.connect(tEnv);
      tEnv.connect(this.sfxBus);
      tap.start(t0, Math.random() * 2.2, 0.035);
      return;
    }

    if (surface === 'snow') {
      // Classic ultra-satisfying ASMR snowy crunch-squeak (2 crisp granular bursts!)
      for (const [delay, freq, q, dur, peak] of [
        [0.0, 1950 * rand, 1.4, 0.085, 0.24],
        [0.022, 3450 * rand, 2.2, 0.075, 0.19],
      ]) {
        const src = this.ctx.createBufferSource();
        src.buffer = fBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(freq, t0 + delay);
        bp.frequency.exponentialRampToValueAtTime(freq * 0.72, t0 + delay + dur);
        bp.Q.value = q;
        const env = this.ctx.createGain();
        env.gain.setValueAtTime(0.0001, t0 + delay);
        env.gain.linearRampToValueAtTime(peak, t0 + delay + 0.012);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + dur);
        src.connect(bp);
        bp.connect(env);
        env.connect(this.sfxBus);
        src.start(t0 + delay, Math.random() * 2.2, dur + 0.02);
      }
      return;
    }

    if (surface === 'dirt') {
      // Tactile dry-earth footpath pat + crisp tiny pebble crunch!
      const thud = this.ctx.createOscillator();
      const thudEnv = this.ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(155 * rand, t0);
      thud.frequency.exponentialRampToValueAtTime(68 * rand, t0 + 0.048);
      thudEnv.gain.setValueAtTime(0.0001, t0);
      thudEnv.gain.linearRampToValueAtTime(0.16, t0 + 0.005);
      thudEnv.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.052);
      thud.connect(thudEnv);
      thudEnv.connect(this.sfxBus);
      thud.start(t0);
      thud.stop(t0 + 0.058);

      for (const [delay, freq, peak, dur] of [
        [0.0, 920 * rand, 0.22, 0.055],
        [0.016, 2500 * rand, 0.12, 0.042],
      ]) {
        const src = this.ctx.createBufferSource();
        src.buffer = fBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = freq;
        bp.Q.value = 1.2;
        const env = this.ctx.createGain();
        env.gain.setValueAtTime(0.0001, t0 + delay);
        env.gain.linearRampToValueAtTime(peak, t0 + delay + 0.008);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + dur);
        src.connect(bp);
        bp.connect(env);
        env.connect(this.sfxBus);
        src.start(t0 + delay, Math.random() * 2.2, dur + 0.02);
      }
      return;
    }

    // Default: 'grass' — lush velvety clover rustle swish + ultra-soft damp turf step!
    const turf = this.ctx.createOscillator();
    const turfEnv = this.ctx.createGain();
    turf.type = 'sine';
    turf.frequency.setValueAtTime(112 * rand, t0);
    turf.frequency.exponentialRampToValueAtTime(58 * rand, t0 + 0.055);
    turfEnv.gain.setValueAtTime(0.0001, t0);
    turfEnv.gain.linearRampToValueAtTime(0.10, t0 + 0.008);
    turfEnv.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06);
    turf.connect(turfEnv);
    turfEnv.connect(this.sfxBus);
    turf.start(t0);
    turf.stop(t0 + 0.065);

    for (const [delay, freq, peak, dur] of [
      [0.0, 1750 * rand, 0.21, 0.092],
      [0.026, 3200 * rand, 0.11, 0.070],
    ]) {
      const src = this.ctx.createBufferSource();
      src.buffer = fBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(freq, t0 + delay);
      bp.frequency.exponentialRampToValueAtTime(freq * 1.18, t0 + delay + dur);
      bp.Q.value = 1.05;
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0 + delay);
      env.gain.linearRampToValueAtTime(peak, t0 + delay + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + dur);
      src.connect(bp);
      bp.connect(env);
      env.connect(this.sfxBus);
      src.start(t0 + delay, Math.random() * 2.2, dur + 0.02);
    }
  }

  playUmbrellaToggle(opening = true) {
    this.unlock();
    if (!this.ctx || !this.sfxBus || this.muted || !this.sfxEnabled) return;
    const t0 = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.foleyNoiseBuf || this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(opening ? 620 : 1200, t0);
    bp.frequency.exponentialRampToValueAtTime(opening ? 1480 : 520, t0 + 0.14);
    bp.Q.value = 1.2;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(0.18, t0 + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
    src.connect(bp);
    bp.connect(env);
    env.connect(this.sfxBus);
    src.start(t0, Math.random() * 1.5, 0.18);
  }

  playNaiwaBlessingChime() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const notes = [440.0, 554.37, 659.25, 880.0, 1108.73, 1318.51];
    notes.forEach((f, i) => {
      this._playFeltNote(f, 3.0, 0.12, i * 0.095, true);
    });
  }

  _scheduleLullaby() {
    const step = () => {
      if (this.started && !this.muted && this.ctx && this.ctx.state === 'running') {
        const chord = this.chords[this.chordIndex % this.chords.length];
        this.chordIndex++;

        // Gentle arpeggiated warm felt-piano chord
        chord.slice(0, 4).forEach((freq, idx) => {
          this._playFeltNote(freq, 5.2, 0.085, idx * 0.24, false);
        });

        // Delicate high music-box / kalimba melody note drifting on top
        const topFreq = chord[2 + Math.floor(Math.random() * 3)] * 2;
        this._playFeltNote(topFreq, 3.6, 0.065, 1.35 + Math.random() * 0.6, true);
        if (Math.random() > 0.45) {
          const topFreq2 = chord[1 + Math.floor(Math.random() * 3)] * 2;
          this._playFeltNote(topFreq2, 3.2, 0.05, 2.35 + Math.random() * 0.4, true);
        }
      }
      const p = AUDIO_PRESETS[this.presetId] || AUDIO_PRESETS.brook;
      this.musicTimer = setTimeout(step, p.tempoMs + Math.random() * 900);
    };
    this.musicTimer = setTimeout(step, 550);
  }

  _scheduleASMRMicroSounds() {
    const crackleLoop = () => {
      if (this.started && !this.muted && this.ctx && this.ctx.state === 'running') {
        this._playCracklePop();
      }
      this.crackleTimer = setTimeout(crackleLoop, 140 + Math.random() * 520);
    };
    const dropLoop = () => {
      if (this.started && !this.muted && this.ctx && this.ctx.state === 'running') {
        this._playWaterDroplet();
      }
      this.dropTimer = setTimeout(dropLoop, 900 + Math.random() * 2100);
    };
    this.crackleTimer = setTimeout(crackleLoop, 600);
    this.dropTimer = setTimeout(dropLoop, 1200);
  }

  playWonderChime() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const notes = [523.25, 659.25, 783.99, 987.77, 1318.51];
    notes.forEach((f, i) => {
      this._playFeltNote(f, 2.8, 0.13, i * 0.12, true);
    });
  }

  playSoftClick() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    this._playFeltNote(587.33, 0.55, 0.07, 0, true);
  }

  playJump() {
    this.unlock();
    if (!this.ctx || this.muted || !this.sfxEnabled) return;
    this._playFeltNote(392.0, 0.28, 0.055, 0, true);
    this._playFeltNote(523.25, 0.28, 0.05, 0.05, true);
  }

  /** Soft Apex-style slide whoosh foley (silky fabric/grass glide!) */
  playSlideWhoosh() {
    if (!this.ctx || !this.started || !this.sfxBus || this.muted || !this.sfxEnabled) return;
    const fBuf = this.foleyNoiseBuf || this.noiseBuf;
    if (!fBuf) return;
    const t0 = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = fBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1450, t0);
    bp.frequency.exponentialRampToValueAtTime(420, t0 + 0.36);
    bp.Q.value = 1.1;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(0.24, t0 + 0.04);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.38);
    src.connect(bp);
    bp.connect(env);
    env.connect(this.sfxBus);
    src.start(t0, Math.random() * 1.5, 0.42);
  }

  /** Crisp soft landing impact + surface footstep layer */
  playLandingThud(surface = 'grass') {
    if (!this.ctx || !this.started || !this.sfxBus || this.muted || !this.sfxEnabled) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(130, t0);
    osc.frequency.exponentialRampToValueAtTime(52, t0 + 0.075);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(0.22, t0 + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.085);
    osc.connect(env);
    env.connect(this.sfxBus);
    osc.start(t0);
    osc.stop(t0 + 0.09);
    this.playFootstep(surface);
  }

  /** Snappy Apex wall-bounce kick cue */
  playWallBounce() {
    this.unlock();
    if (!this.ctx || !this.started || !this.sfxBus || this.muted || !this.sfxEnabled) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, t0);
    osc.frequency.exponentialRampToValueAtTime(520, t0 + 0.09);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(0.18, t0 + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
    osc.connect(env);
    env.connect(this.sfxBus);
    osc.start(t0);
    osc.stop(t0 + 0.12);
  }

  /** Whimsical cozy Ghibli swirling breeze + ascending harp chime for the Whirlwind Umbrella-Glide wonder! */
  playWhirlwindBreeze() {
    this.unlock();
    if (!this.ctx || !this.started || !this.sfxBus || this.muted || !this.sfxEnabled) return;
    const fBuf = this.foleyNoiseBuf || this.noiseBuf;
    const t0 = this.ctx.currentTime;
    if (fBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = fBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(340, t0);
      bp.frequency.exponentialRampToValueAtTime(1180, t0 + 1.2);
      bp.frequency.exponentialRampToValueAtTime(480, t0 + 2.6);
      bp.Q.value = 2.6;
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.20, t0 + 0.55);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.7);
      src.connect(bp);
      bp.connect(env);
      env.connect(this.sfxBus);
      src.start(t0, 0.2, 2.8);
    }
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, i) => {
      this._playFeltNote(f, 2.2, 0.085, 0.18 + i * 0.11, true);
    });
  }

  /** Cozy soft bamboo-copter spin-up or storybook jetpack ignition puff (ASMR gentle!) */
  playGadgetToggle(mode = 'copter', takeoff = true) {
    this.unlock();
    if (!this.ctx || !this.started || !this.sfxBus || this.muted || !this.sfxEnabled) return;
    const t0 = this.ctx.currentTime;
    const fBuf = this.foleyNoiseBuf || this.noiseBuf;

    if (mode === 'jetpack') {
      if (fBuf) {
        const src = this.ctx.createBufferSource();
        src.buffer = fBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(takeoff ? 240 : 620, t0);
        bp.frequency.exponentialRampToValueAtTime(takeoff ? 920 : 210, t0 + 0.42);
        bp.Q.value = 1.4;
        const env = this.ctx.createGain();
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.linearRampToValueAtTime(0.18, t0 + 0.06);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.48);
        src.connect(bp);
        bp.connect(env);
        env.connect(this.sfxBus);
        src.start(t0, 0.1, 0.52);
      }
      const notes = takeoff ? [392.0, 523.25, 659.25] : [587.33, 440.0];
      notes.forEach((f, i) => this._playFeltNote(f, 1.4, 0.075, i * 0.08, true));
    } else if (mode === 'cloud') {
      // Soft dreamy nimbus cloud harp arpeggio
      const notes = takeoff ? [392.0, 493.88, 587.33, 783.99] : [587.33, 493.88, 392.0];
      notes.forEach((f, i) => this._playFeltNote(f, 2.0, 0.075, i * 0.085, true));
    } else if (mode === 'broom') {
      // Whimsical Kiki starlight celesta glissando
      const notes = takeoff ? [523.25, 659.25, 783.99, 1046.5, 1174.66] : [783.99, 659.25, 523.25];
      notes.forEach((f, i) => this._playFeltNote(f, 1.8, 0.072, i * 0.065, true));
    } else {
      // Gentle playful bamboo-copter flutter + ascending wooden chime
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(takeoff ? 280 : 540, t0);
      osc.frequency.exponentialRampToValueAtTime(takeoff ? 620 : 260, t0 + 0.32);
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.12, t0 + 0.05);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
      osc.connect(env);
      env.connect(this.sfxBus);
      osc.start(t0);
      osc.stop(t0 + 0.38);
      const notes = takeoff ? [523.25, 659.25, 783.99] : [659.25, 523.25];
      notes.forEach((f, i) => this._playFeltNote(f, 1.5, 0.07, i * 0.07, true));
    }
  }
}
