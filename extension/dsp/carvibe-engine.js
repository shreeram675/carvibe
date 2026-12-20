/**
 * CarVibe Real-Time Web Audio API DSP Engine
 *
 * Implements physical cabin acoustic simulation:
 *   1. Stereo speaker staging + M/S width + center-dash image lock
 *   2. Binaural crossfeed (ITD delay + head-shadow low-pass)
 *   3. Subtle cabin amp harmonic coloration (soft-knee waveshaper)
 *   4. Cabin transfer EQ (high-pass, sub-bass cabin gain, modal resonance,
 *      mud control, vocal presence, silky air rolloff)
 *   5. Stereo early-reflection ConvolverNode using simulated cabin IR WAVs
 *   6. Subtle tunnel secondary acoustic delay send
 *   7. Seamless looping cabin ambience WAV layer with smooth transitions
 *   8. Equal-power dry/wet master intensity crossfade & transparent safety limiter
 *
 * Zero external dependencies. Runs identically inside Chrome MV3 Offscreen
 * documents and standard web browsers.
 */

import {
  DEFAULT_SETTINGS,
  getAtmosphereProfile,
  getCarProfile,
  getVibeProfile,
} from './profiles.js';

function createWarmSaturationCurve(drive = 0.06, samples = 1024) {
  const curve = new Float32Array(samples);
  const amount = Math.max(0.001, drive * 3.2);
  const norm = Math.tanh(amount);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    // Asymmetric subtle second-order tube/class-AB warmth kept extremely clean
    const shaped = Math.tanh(amount * (x + 0.03 * x * x * Math.min(drive * 2, 0.4)));
    curve[i] = shaped / norm;
  }
  return curve;
}

export class CarVibeEngine {
  /**
   * @param {AudioContext} ctx
   * @param {{ assetBaseUrl?: string, autoGate?: boolean }} options
   */
  constructor(ctx, options = {}) {
    this.ctx = ctx;
    this.assetBaseUrl = (options.assetBaseUrl || './audio/').replace(/\/?$/, '/');
    this.settings = { ...DEFAULT_SETTINGS };

    this.irCache = new Map();
    this.ambCache = new Map();
    this.currentAmbSource = null;
    this.currentAmbId = 'quiet';
    this.ambLoadToken = 0;
    this.irLoadToken = 0;
    this.connected = false;
    this.disposed = false;

    // Signal-activity gate: only engage cabin tuning & ambience while audio is playing
    this.autoGate = options.autoGate !== false;
    this._signalActive = false;
    this._externalPlaybackActive = null; // null = auto-detect via RMS
    this._lastSignalTime = 0;
    this._rmsSamples = new Float32Array(512);
    this._activityTimer = null;
    this._ambStopTimer = null;
    this._lastDrive = -1;

    this._buildGraph();
    if (this.autoGate) {
      this._startActivityMonitor();
    }
  }

  _buildGraph() {
    const ctx = this.ctx;

    // Input & master output
    this.input = ctx.createGain();
    this.input.gain.value = 1.0;

    // Zero-latency passive tap for detecting whether tab audio is actively playing
    this.inputAnalyser = ctx.createAnalyser();
    this.inputAnalyser.fftSize = 512;
    this.input.connect(this.inputAnalyser);

    this.output = ctx.createGain();
    this.output.gain.value = 1.0;

    // Transparent safety limiter at output to prevent clipping across hot tracks
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -2.2;
    this.limiter.knee.value = 8;
    this.limiter.ratio.value = 6;
    this.limiter.attack.value = 0.004;
    this.limiter.release.value = 0.085;

    // Dry bypass path (equal-power crossfade with processed cabin path)
    this.dryGain = ctx.createGain();
    this.dryGain.gain.value = 0.0;

    // Wet processed cabin path
    this.wetGain = ctx.createGain();
    this.wetGain.gain.value = 1.0;

    // --- Stage 1: Speaker Pre-Gain & High-Pass Protection ---
    this.preGain = ctx.createGain();
    this.highpass = ctx.createBiquadFilter();
    this.highpass.type = 'highpass';
    this.highpass.Q.value = 0.707;

    // --- Stage 2: Stereo Cabin Stage Matrix (M/S width + ITD crossfeed) ---
    this.splitter = ctx.createChannelSplitter(2);
    this.merger = ctx.createChannelMerger(2);

    this.llGain = ctx.createGain();
    this.rrGain = ctx.createGain();
    this.lrGain = ctx.createGain();
    this.rlGain = ctx.createGain();

    this.centerSumGain = ctx.createGain();
    this.lrDelay = ctx.createDelay(0.02);
    this.rlDelay = ctx.createDelay(0.02);
    this.lrShadow = ctx.createBiquadFilter();
    this.rlShadow = ctx.createBiquadFilter();
    this.lrShadow.type = 'lowpass';
    this.rlShadow.type = 'lowpass';
    this.lrShadow.Q.value = 0.65;
    this.rlShadow.Q.value = 0.65;

    // Direct L/R
    this.splitter.connect(this.llGain, 0);
    this.splitter.connect(this.rrGain, 1);
    this.llGain.connect(this.merger, 0, 0);
    this.rrGain.connect(this.merger, 0, 1);

    // Opposite-ear crossfeed (delayed + head-shadow filtered)
    this.splitter.connect(this.lrDelay, 0);
    this.lrDelay.connect(this.lrShadow);
    this.lrShadow.connect(this.lrGain);
    this.lrGain.connect(this.merger, 0, 1);

    this.splitter.connect(this.rlDelay, 1);
    this.rlDelay.connect(this.rlShadow);
    this.rlShadow.connect(this.rlGain);
    this.rlGain.connect(this.merger, 0, 0);

    // Dash center-fill blend (anchors vocals naturally on windshield line)
    this.splitter.connect(this.centerSumGain, 0);
    this.splitter.connect(this.centerSumGain, 1);
    this.centerSumGain.connect(this.merger, 0, 0);
    this.centerSumGain.connect(this.merger, 0, 1);

    // --- Stage 3: Cabin Transfer EQ & Modal Resonance ---
    this.subShelf = ctx.createBiquadFilter();
    this.subShelf.type = 'lowshelf';

    this.cabinRes = ctx.createBiquadFilter();
    this.cabinRes.type = 'peaking';

    this.lowMid = ctx.createBiquadFilter();
    this.lowMid.type = 'peaking';

    this.mudCut = ctx.createBiquadFilter();
    this.mudCut.type = 'peaking';

    this.presence = ctx.createBiquadFilter();
    this.presence.type = 'peaking';

    this.highShelf = ctx.createBiquadFilter();
    this.highShelf.type = 'highshelf';

    this.airLowpass = ctx.createBiquadFilter();
    this.airLowpass.type = 'lowpass';
    this.airLowpass.Q.value = 0.6;

    // --- Stage 4: Subtle Amplifier / Speaker Micro-Coloration ---
    this.saturator = ctx.createWaveShaper();
    this.saturator.oversample = '2x';
    this.saturator.curve = createWarmSaturationCurve(0.055);

    // --- Stage 5: Early-Reflection Cabin Convolver ---
    this.directBus = ctx.createGain();
    this.directBus.gain.value = 0.88;

    this.convolver = ctx.createConvolver();
    this.convolver.normalize = false;
    this.irHp = ctx.createBiquadFilter();
    this.irHp.type = 'highpass';
    this.irHp.frequency.value = 110;
    this.irLp = ctx.createBiquadFilter();
    this.irLp.type = 'lowpass';
    this.irLp.frequency.value = 7200;
    this.irWetGain = ctx.createGain();
    this.irWetGain.gain.value = 0.30;

    // --- Stage 6: Tunnel Concrete Echo Send (only active in Tunnel atmosphere) ---
    this.tunnelDelayL = ctx.createDelay(0.25);
    this.tunnelDelayR = ctx.createDelay(0.25);
    this.tunnelDelayL.delayTime.value = 0.068;
    this.tunnelDelayR.delayTime.value = 0.094;
    this.tunnelFbL = ctx.createGain();
    this.tunnelFbR = ctx.createGain();
    this.tunnelFbL.gain.value = 0.34;
    this.tunnelFbR.gain.value = 0.31;
    this.tunnelFilter = ctx.createBiquadFilter();
    this.tunnelFilter.type = 'bandpass';
    this.tunnelFilter.frequency.value = 540;
    this.tunnelFilter.Q.value = 0.55;
    this.tunnelGain = ctx.createGain();
    this.tunnelGain.gain.value = 0.0;
    this.tunnelMerger = ctx.createChannelMerger(2);

    // --- Stage 7: Cabin Atmosphere Ambience Layer ---
    this.ambGain = ctx.createGain();
    this.ambGain.gain.value = 0.0;
    this.ambFilter = ctx.createBiquadFilter();
    this.ambFilter.type = 'lowpass';
    this.ambFilter.frequency.value = 5200;
    this.ambFilter.Q.value = 0.55;

    // Connect Dry Path
    this.input.connect(this.dryGain);
    this.dryGain.connect(this.limiter);

    // Connect Wet DSP Chain
    this.input.connect(this.preGain);
    this.preGain.connect(this.highpass);
    this.highpass.connect(this.splitter);

    this.merger.connect(this.subShelf);
    this.subShelf.connect(this.cabinRes);
    this.cabinRes.connect(this.lowMid);
    this.lowMid.connect(this.mudCut);
    this.mudCut.connect(this.presence);
    this.presence.connect(this.highShelf);
    this.highShelf.connect(this.airLowpass);
    this.airLowpass.connect(this.saturator);

    // Split direct + cabin reflections + tunnel echo
    this.saturator.connect(this.directBus);
    this.directBus.connect(this.wetGain);

    this.saturator.connect(this.irHp);
    this.irHp.connect(this.irLp);
    this.irLp.connect(this.convolver);
    this.convolver.connect(this.irWetGain);
    this.irWetGain.connect(this.wetGain);

    this.saturator.connect(this.tunnelDelayL);
    this.saturator.connect(this.tunnelDelayR);
    this.tunnelDelayL.connect(this.tunnelFbL);
    this.tunnelFbL.connect(this.tunnelDelayR);
    this.tunnelDelayR.connect(this.tunnelFbR);
    this.tunnelFbR.connect(this.tunnelDelayL);
    this.tunnelDelayL.connect(this.tunnelMerger, 0, 0);
    this.tunnelDelayR.connect(this.tunnelMerger, 0, 1);
    this.tunnelMerger.connect(this.tunnelFilter);
    this.tunnelFilter.connect(this.tunnelGain);
    this.tunnelGain.connect(this.wetGain);

    // Wet + Ambience -> Limiter -> Output
    this.wetGain.connect(this.limiter);
    this.ambGain.connect(this.ambFilter);
    this.ambFilter.connect(this.limiter);

    this.limiter.connect(this.output);
    this.connected = true;

    // Apply initial parameters immediately
    this.applySettings(this.settings, { immediate: true });
  }

  /**
   * Connects an input AudioNode into the CarVibe engine.
   */
  connectSource(sourceNode) {
    sourceNode.connect(this.input);
  }

  /**
   * Connects the CarVibe engine output to a destination node (e.g. ctx.destination).
   */
  connectDestination(destinationNode) {
    this.output.connect(destinationNode);
  }

  /**
   * Smoothly transitions engine parameters to match updated settings.
   */
  async applySettings(nextSettings, opts = {}) {
    if (this.disposed) return;
    this.settings = { ...this.settings, ...nextSettings };

    const { enabled, carId, atmosphereId, vibeId, intensity, ambienceVolume } = this.settings;
    const car = getCarProfile(carId);
    const vibe = getVibeProfile(vibeId);
    const atmo = getAtmosphereProfile(atmosphereId);

    const now = this.ctx.currentTime;
    const tc = opts.immediate ? 0.005 : 0.065;
    const ramp = (param, target) => {
      param.setTargetAtTime(target, now, tc);
    };

    // Signal-gated activation: only engage tuning & ambience when enabled AND audio is playing
    const audioPlaying = this._isAudioPlaying();
    const active = enabled && audioPlaying;

    // Equal-power dry/wet blend for smooth Master Intensity control
    const effIntensity = active ? Math.max(0, Math.min(1, intensity)) : 0;
    const dryTarget = active ? Math.cos(effIntensity * Math.PI * 0.5) : 1.0;
    const wetTarget = active
      ? Math.sin(effIntensity * Math.PI * 0.5) * car.wetMix + (1 - car.wetMix) * effIntensity
      : 0.0;

    ramp(this.dryGain.gain, dryTarget);
    ramp(this.wetGain.gain, wetTarget);

    // Speaker pre-gain & protection
    ramp(this.preGain.gain, car.preGain);
    ramp(this.highpass.frequency, car.eq.highpassHz);

    // Stereo cabin staging & head-shadow crossfeed
    const width = Math.max(0.75, Math.min(1.32, car.stereoWidth * vibe.widthScale));
    const directLR = 0.78 + (width - 1.0) * 0.28;
    const cross = Math.max(0.08, Math.min(0.42, car.crossfeedMix / width));
    const center = car.centerFocus * 0.35;

    ramp(this.llGain.gain, directLR);
    ramp(this.rrGain.gain, directLR);
    ramp(this.lrGain.gain, cross);
    ramp(this.rlGain.gain, cross);
    ramp(this.centerSumGain.gain, center);

    const delaySec = Math.max(0.0002, Math.min(0.0025, car.crossfeedDelayMs / 1000));
    ramp(this.lrDelay.delayTime, delaySec);
    ramp(this.rlDelay.delayTime, delaySec * 1.06);
    ramp(this.lrShadow.frequency, car.crossfeedLpHz);
    ramp(this.rlShadow.frequency, car.crossfeedLpHz);

    // Cabin EQ & Modal Transfer Function
    ramp(this.subShelf.frequency, car.eq.subShelfHz);
    ramp(this.subShelf.gain, car.eq.subShelfDb + vibe.subDb + atmo.cabinBassDelta);

    ramp(this.cabinRes.frequency, car.cabinResonance.freq);
    ramp(this.cabinRes.Q, car.cabinResonance.q);
    ramp(this.cabinRes.gain, car.cabinResonance.gainDb);

    ramp(this.lowMid.frequency, car.eq.lowMidHz);
    ramp(this.lowMid.Q, car.eq.lowMidQ);
    ramp(this.lowMid.gain, car.eq.lowMidDb + vibe.lowMidDb);

    ramp(this.mudCut.frequency, car.eq.mudCutHz);
    ramp(this.mudCut.Q, car.eq.mudCutQ);
    ramp(this.mudCut.gain, car.eq.mudCutDb);

    ramp(this.presence.frequency, car.eq.presenceHz);
    ramp(this.presence.Q, car.eq.presenceQ);
    ramp(this.presence.gain, car.eq.presenceDb + vibe.presenceDb);

    ramp(this.highShelf.frequency, car.eq.highShelfHz);
    ramp(this.highShelf.gain, car.eq.highShelfDb + vibe.highShelfDb);

    const lpHz = Math.max(8500, Math.min(20000, car.eq.airLowpassHz + vibe.lowpassOffset));
    ramp(this.airLowpass.frequency, lpHz);

    // Gentle amplifier micro-saturation (skip regenerating identical curves)
    const drive = Math.max(0.01, Math.min(0.22, car.saturationDrive + vibe.driveDelta));
    if (Math.abs(drive - this._lastDrive) > 0.002) {
      this.saturator.curve = createWarmSaturationCurve(drive);
      this._lastDrive = drive;
    }

    // Cabin reflection wet send
    const targetIrWet = Math.max(0.08, Math.min(0.55, (car.irWet + atmo.cabinIrDelta) * vibe.irScale));
    ramp(this.irWetGain.gain, targetIrWet);
    ramp(this.directBus.gain, 1.0 - targetIrWet * 0.34);

    // Tunnel echo send
    ramp(this.tunnelGain.gain, active ? atmo.tunnelEcho * effIntensity : 0.0);

    // Ambience volume & glass filtering (fades cleanly to zero when paused/disabled/silent)
    const ambTarget = active && atmo.file
      ? Math.max(0, Math.min(1, ambienceVolume)) * atmo.baseGain * 1.65
      : 0.0;
    const ambTc = active
      ? (opts.immediate ? 0.01 : 0.11)
      : (!enabled || opts.immediate ? 0.02 : 0.12);
    this.ambGain.gain.cancelScheduledValues(now);
    this.ambGain.gain.setTargetAtTime(ambTarget, now, ambTc);
    ramp(this.ambFilter.frequency, atmo.filterHz);

    // Load IR & Ambience WAV buffers asynchronously without interrupting audio
    await Promise.all([
      this._ensureCarIR(car),
      this._ensureAtmosphere(atmo, active),
    ]);
  }

  _isAudioPlaying() {
    if (this._externalPlaybackActive !== null) {
      return this._externalPlaybackActive;
    }
    return this.autoGate ? this._signalActive : true;
  }

  /**
   * Explicitly notifies the engine whether source playback is active (e.g. from
   * a known Play/Pause transport). Pass null to return to automatic RMS detection.
   * @param {boolean | null} playing
   */
  setPlaybackActive(playing) {
    if (this.disposed) return;
    const nextVal = playing === null ? null : Boolean(playing);
    if (this._externalPlaybackActive === nextVal) return;
    this._externalPlaybackActive = nextVal;
    this._signalActive = Boolean(nextVal);
    if (nextVal) {
      this._lastSignalTime = performance.now();
    }
    this.applySettings(this.settings).catch(() => {});
  }

  _startActivityMonitor() {
    if (this._activityTimer !== null) return;
    const THRESHOLD = 0.0012; // ~ -58 dBFS
    const HOLD_MS = 650;

    this._activityTimer = setInterval(() => {
      if (this.disposed || this._externalPlaybackActive !== null || !this.settings.enabled) {
        return;
      }
      if (this.ctx.state !== 'running') {
        if (this._signalActive) {
          this._signalActive = false;
          this.applySettings(this.settings).catch(() => {});
        }
        return;
      }

      this.inputAnalyser.getFloatTimeDomainData(this._rmsSamples);
      let sumSq = 0;
      for (let i = 0; i < this._rmsSamples.length; i++) {
        const s = this._rmsSamples[i];
        sumSq += s * s;
      }
      const rms = Math.sqrt(sumSq / this._rmsSamples.length);
      const nowMs = performance.now();

      if (rms > THRESHOLD) {
        this._lastSignalTime = nowMs;
        if (!this._signalActive) {
          this._signalActive = true;
          this.applySettings(this.settings).catch(() => {});
        }
      } else if (this._signalActive && nowMs - this._lastSignalTime > HOLD_MS) {
        this._signalActive = false;
        this.applySettings(this.settings).catch(() => {});
      }
    }, 120);
  }

  async _fetchAudioBuffer(filename, cache) {
    if (!filename) return null;
    if (cache.has(filename)) return cache.get(filename);

    const url = `${this.assetBaseUrl}${filename}`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`CarVibe audio asset failed to load: ${filename} (${res.status})`);
    }
    const arrayBuf = await res.arrayBuffer();
    const audioBuf = await this.ctx.decodeAudioData(arrayBuf);
    cache.set(filename, audioBuf);
    return audioBuf;
  }

  async _ensureCarIR(car) {
    const token = ++this.irLoadToken;
    if (this._activeIrFile === car.irFile) return;

    try {
      const buffer = await this._fetchAudioBuffer(car.irFile, this.irCache);
      if (this.disposed || token !== this.irLoadToken || !buffer) return;
      this.convolver.buffer = buffer;
      this._activeIrFile = car.irFile;
    } catch {
      // Fallback: keep previous IR or procedural short cabin IR
      if (!this.convolver.buffer && token === this.irLoadToken) {
        this.convolver.buffer = this._buildFallbackCabinIR(car.rt60Ms / 1000);
        this._activeIrFile = car.irFile;
      }
    }
  }

  async _ensureAtmosphere(atmo, active) {
    const token = ++this.ambLoadToken;
    if (this._ambStopTimer !== null) {
      clearTimeout(this._ambStopTimer);
      this._ambStopTimer = null;
    }

    if (!active || !atmo.file) {
      // Allow brief fade-out before halting the buffer source to prevent clicks
      const stopDelayMs = !this.settings.enabled ? 140 : 620;
      if (this.currentAmbSource) {
        this._ambStopTimer = setTimeout(() => {
          this._ambStopTimer = null;
          if (!this._isAudioPlaying() || !this.settings.enabled || !getAtmosphereProfile(this.settings.atmosphereId).file) {
            this._stopAmbienceSource();
          }
        }, stopDelayMs);
      }
      if (!atmo.file) {
        this.currentAmbId = atmo.id;
      }
      return;
    }
    if (this.currentAmbId === atmo.id && this.currentAmbSource) return;

    try {
      const buffer = await this._fetchAudioBuffer(atmo.file, this.ambCache);
      if (this.disposed || token !== this.ambLoadToken || !buffer) return;
      if (!this.settings.enabled || !this._isAudioPlaying()) return;

      this._stopAmbienceSource();
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.connect(this.ambGain);
      src.start();
      this.currentAmbSource = src;
      this.currentAmbId = atmo.id;
    } catch {
      this._stopAmbienceSource();
    }
  }

  _stopAmbienceSource() {
    if (this.currentAmbSource) {
      try {
        this.currentAmbSource.stop();
        this.currentAmbSource.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      this.currentAmbSource = null;
    }
  }

  _buildFallbackCabinIR(rt60Sec = 0.13) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * Math.max(0.18, rt60Sec * 3.1));
    const buf = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      const decay = 6.9 / (rt60Sec * sr);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i * decay) * (i < 48 ? i / 48 : 1);
      }
    }
    return buf;
  }

  dispose() {
    this.disposed = true;
    if (this._activityTimer !== null) {
      clearInterval(this._activityTimer);
      this._activityTimer = null;
    }
    if (this._ambStopTimer !== null) {
      clearTimeout(this._ambStopTimer);
      this._ambStopTimer = null;
    }
    try {
      const now = this.ctx.currentTime;
      this.ambGain.gain.cancelScheduledValues(now);
      this.ambGain.gain.setValueAtTime(0, now);
      this.wetGain.gain.cancelScheduledValues(now);
      this.wetGain.gain.setValueAtTime(0, now);
      this.tunnelGain.gain.cancelScheduledValues(now);
      this.tunnelGain.gain.setValueAtTime(0, now);
    } catch {
      // Safe cleanup if context already closed
    }
    this._stopAmbienceSource();
    try {
      this.input.disconnect();
      this.output.disconnect();
    } catch {
      // Safe cleanup
    }
  }
}
