/**
 * Built-in musical audition synthesizer (Web Audio API)
 *
 * Generates three warm, full-range stereo loops with deep sub bass,
 * wide electric piano voicings, crisp percussion transients, and vocal-range
 * melody lines — designed specifically to reveal cabin bass gain, stereo
 * crossfeed, upholstery damping, and early reflections without relying on
 * external audio URLs.
 */

export interface DemoTrack {
  id: 'rhodes' | 'pulse' | 'velvet';
  title: string;
  subtitle: string;
  bpm: number;
}

export const DEMO_TRACKS: DemoTrack[] = [
  { id: 'rhodes', title: 'Midnight Rhodes', subtitle: 'Warm chords · 88 BPM', bpm: 88 },
  { id: 'pulse', title: 'Autobahn Pulse', subtitle: 'Deep bass · 116 BPM', bpm: 116 },
  { id: 'velvet', title: 'Velvet Groove', subtitle: 'Wide stereo · 98 BPM', bpm: 98 },
];

const CHORD_PROGRESSIONS: Record<DemoTrack['id'], number[][]> = {
  rhodes: [
    [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
    [164.81, 196.0, 246.94, 293.66, 392.0], // Em7
    [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9
    [130.81, 196.0, 246.94, 293.66, 329.63], // Cmaj9
  ],
  pulse: [
    [110.0, 164.81, 220.0, 261.63, 329.63], // Am
    [87.31, 130.81, 174.61, 220.0, 261.63], // Fmaj7
    [130.81, 196.0, 246.94, 329.63, 392.0], // Cmaj7
    [98.0, 146.83, 196.0, 246.94, 293.66], // G
  ],
  velvet: [
    [146.83, 220.0, 261.63, 329.63, 392.0], // Dm11
    [196.0, 246.94, 293.66, 349.23, 440.0], // G9
    [130.81, 164.81, 246.94, 293.66, 329.63], // Cmaj9
    [164.81, 196.0, 246.94, 293.66, 392.0], // Em7
  ],
};

const BASS_LINES: Record<DemoTrack['id'], number[]> = {
  rhodes: [87.31, 82.41, 73.42, 65.41],
  pulse: [55.0, 43.65, 65.41, 49.0],
  velvet: [73.42, 49.0, 65.41, 82.41],
};

export class DemoSynthLoop {
  private ctx: AudioContext;
  private out: GainNode;
  private noiseBuffer: AudioBuffer;
  private timer: number | null = null;
  private step = 0;
  private trackId: DemoTrack['id'] = 'rhodes';
  private isPlaying = false;

  constructor(ctx: AudioContext, destination: AudioNode) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0.68;
    this.out.connect(destination);
    this.noiseBuffer = this.createNoiseBuffer();
  }

  private createNoiseBuffer(): AudioBuffer {
    const len = this.ctx.sampleRate * 0.4;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  public setTrack(id: DemoTrack['id']) {
    this.trackId = id;
    if (this.isPlaying) {
      this.stop();
      this.start();
    }
  }

  public start() {
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.step = 0;
    const track = DEMO_TRACKS.find((t) => t.id === this.trackId) || DEMO_TRACKS[0];
    const stepMs = (60 / track.bpm / 2) * 1000; // eighth notes

    const tick = () => {
      if (!this.isPlaying) return;
      const now = this.ctx.currentTime + 0.02;
      this.scheduleStep(this.step, now, stepMs / 1000);
      this.step = (this.step + 1) % 32;
      this.timer = window.setTimeout(tick, stepMs);
    };
    tick();
  }

  public stop() {
    this.isPlaying = false;
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
  }

  public dispose() {
    this.stop();
    try {
      this.out.disconnect();
    } catch {
      // safe cleanup
    }
  }

  private scheduleStep(step: number, time: number, stepDur: number) {
    const bar = Math.floor(step / 8); // 4 bars of 8 eighth notes
    const beatInBar = step % 8;
    const chords = CHORD_PROGRESSIONS[this.trackId][bar];
    const bassFreq = BASS_LINES[this.trackId][bar];

    // Kick
    const kickHits =
      this.trackId === 'pulse'
        ? [0, 2, 4, 6]
        : this.trackId === 'velvet'
          ? [0, 3, 4]
          : [0, 4, 6];
    if (kickHits.includes(beatInBar)) {
      this.playKick(time, this.trackId === 'pulse' ? 0.62 : 0.48);
    }

    // Soft rim / snare
    if (beatInBar === 2 || beatInBar === 6) {
      this.playSnare(time, this.trackId === 'pulse' ? 0.22 : 0.16);
    }

    // Crisp hi-hat (stereo panned gently)
    const hatAmp = beatInBar % 2 === 0 ? 0.075 : 0.048;
    this.playHat(time, hatAmp, beatInBar % 2 === 0 ? -0.35 : 0.35);

    // Sub & warm bass
    if (beatInBar === 0 || (this.trackId === 'pulse' && beatInBar % 2 === 1) || (this.trackId === 'velvet' && beatInBar === 5)) {
      const f = this.trackId === 'pulse' && beatInBar % 2 === 1 ? bassFreq * 2 : bassFreq;
      this.playBass(time, f, this.trackId === 'pulse' ? stepDur * 1.4 : stepDur * 4.5);
    }

    // Stereo electric piano / pad chord
    if (beatInBar === 0 || (this.trackId === 'velvet' && beatInBar === 3)) {
      this.playChord(time, chords, stepDur * (this.trackId === 'velvet' ? 4.2 : 7.6));
    }

    // Subtle vocal-range topline melody to highlight dash center imaging & clarity
    if ((this.trackId === 'rhodes' && (beatInBar === 1 || beatInBar === 5)) ||
        (this.trackId === 'velvet' && (beatInBar === 2 || beatInBar === 6)) ||
        (this.trackId === 'pulse' && beatInBar % 2 === 0)) {
      const note = chords[(beatInBar + bar) % chords.length] * 2;
      this.playPluck(time, note, stepDur * 1.9);
    }
  }

  private playKick(time: number, amp: number) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);

    g.gain.setValueAtTime(amp, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.28);

    osc.connect(g);
    g.connect(this.out);
    osc.start(time);
    osc.stop(time + 0.30);
  }

  private playSnare(time: number, amp: number) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1850, time);
    bp.Q.value = 1.2;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(amp, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.12);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.out);
    src.start(time);
    src.stop(time + 0.14);
  }

  private playHat(time: number, amp: number, panVal: number) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(7600, time);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(amp, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.048);

    const pan = this.ctx.createStereoPanner();
    pan.pan.value = panVal;

    src.connect(hp);
    hp.connect(g);
    g.connect(pan);
    pan.connect(this.out);
    src.start(time);
    src.stop(time + 0.055);
  }

  private playBass(time: number, freq: number, dur: number) {
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'sine';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq, time);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(this.trackId === 'pulse' ? 380 : 260, time);

    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.32, time + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(lp);
    osc2.connect(lp);
    lp.connect(g);
    g.connect(this.out);

    osc.start(time);
    osc2.start(time);
    osc.stop(time + dur + 0.04);
    osc2.stop(time + dur + 0.04);
  }

  private playChord(time: number, freqs: number[], dur: number) {
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, time);
    lp.frequency.exponentialRampToValueAtTime(820, time + dur);
    lp.connect(this.out);

    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const pan = this.ctx.createStereoPanner();

      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, time);
      osc.detune.setValueAtTime((idx - 2) * 3.5, time);

      // Spread voices nicely across stereo field
      pan.pan.value = ((idx / Math.max(1, freqs.length - 1)) - 0.5) * 1.1;

      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(0.072, time + 0.035);
      g.gain.exponentialRampToValueAtTime(0.001, time + dur);

      osc.connect(g);
      g.connect(pan);
      pan.connect(lp);
      osc.start(time);
      osc.stop(time + dur + 0.05);
    });
  }

  private playPluck(time: number, freq: number, dur: number) {
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    const pan = this.ctx.createStereoPanner();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3400, time);

    pan.pan.value = Math.sin(time * 1.7) * 0.25;

    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.068, time + 0.014);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(lp);
    lp.connect(g);
    g.connect(pan);
    pan.connect(this.out);
    osc.start(time);
    osc.stop(time + dur + 0.04);
  }
}
