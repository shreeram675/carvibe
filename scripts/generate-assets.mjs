/**
 * CarVibe Local Asset Generator
 *
 * Deterministically synthesizes:
 *   1. Six stereo Simulated Cabin Impulse Response WAV files (48 kHz, 16-bit PCM)
 *      using image-source early reflections modeled on each vehicle's cabin geometry
 *      and upholstery absorption.
 *   2. Seven seamless looping cabin ambience WAV files (24 kHz, 16-bit PCM,
 *      circular overlap crossfaded) for offline, zero-latency playback inside the
 *      Chrome extension and web audition studio.
 *   3. Crisp dark automotive Chrome extension PNG icons (16, 32, 48, 128 px).
 *
 * Outputs to /extension/audio/, /extension/icons/, and mirrors /public/audio/.
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const EXT_AUDIO = path.join(ROOT, 'extension', 'audio');
const PUB_AUDIO = path.join(ROOT, 'public', 'audio');
const EXT_ICONS = path.join(ROOT, 'extension', 'icons');

fs.mkdirSync(EXT_AUDIO, { recursive: true });
fs.mkdirSync(PUB_AUDIO, { recursive: true });
fs.mkdirSync(EXT_ICONS, { recursive: true });

// --- Deterministic PRNG (Mulberry32) ---
function createRng(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- WAV Writer (16-bit stereo PCM) ---
function writeStereoWav(filePath, sampleRate, left, right) {
  const numFrames = left.length;
  const numChannels = 2;
  const bytesPerSample = 2;
  const dataSize = numFrames * numChannels * bytesPerSample;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20); // PCM format
  buf.writeUInt16LE(numChannels, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * numChannels * bytesPerSample, 28);
  buf.writeUInt16LE(numChannels * bytesPerSample, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    buf.writeInt16LE(Math.round(l * 32767), offset);
    buf.writeInt16LE(Math.round(r * 32767), offset + 2);
    offset += 4;
  }

  fs.writeFileSync(filePath, buf);
}

// --- One-pole filters for natural absorption ---
function lowpass(arr, sampleRate, cutoffHz) {
  const rc = 1 / (2 * Math.PI * cutoffHz);
  const dt = 1 / sampleRate;
  const alpha = dt / (rc + dt);
  let y = 0;
  const out = new Float32Array(arr.length);
  for (let i = 0; i < arr.length; i++) {
    y = y + alpha * (arr[i] - y);
    out[i] = y;
  }
  return out;
}

function highpass(arr, sampleRate, cutoffHz) {
  const rc = 1 / (2 * Math.PI * cutoffHz);
  const dt = 1 / sampleRate;
  const alpha = rc / (rc + dt);
  let y = 0;
  let prevX = 0;
  const out = new Float32Array(arr.length);
  for (let i = 0; i < arr.length; i++) {
    y = alpha * (y + arr[i] - prevX);
    prevX = arr[i];
    out[i] = y;
  }
  return out;
}

// --- Generate Simulated Car Cabin Impulse Responses ---
const IR_SPECS = [
  {
    file: 'ir_sclass.wav',
    seed: 101,
    durationSec: 0.44,
    rt60Sec: 0.145,
    hfDampHz: 5400,
    tailLpHz: 3200,
    earlyTaps: [
      // [ms, ampL, ampR] — windshield, side acoustic glass, roof, rear shelf
      [2.8, 0.34, 0.22],
      [3.9, 0.24, 0.33],
      [5.6, 0.29, 0.27],
      [8.2, 0.20, 0.18],
      [11.4, 0.17, 0.21],
      [14.8, 0.15, 0.14],
      [19.2, 0.12, 0.11],
      [24.5, 0.09, 0.10],
    ],
  },
  {
    file: 'ir_m5.wav',
    seed: 202,
    durationSec: 0.36,
    rt60Sec: 0.118,
    hfDampHz: 6200,
    tailLpHz: 3900,
    earlyTaps: [
      [2.3, 0.36, 0.20],
      [3.4, 0.22, 0.35],
      [4.9, 0.26, 0.24],
      [7.1, 0.19, 0.17],
      [9.8, 0.16, 0.19],
      [13.2, 0.13, 0.12],
      [17.5, 0.09, 0.09],
    ],
  },
  {
    file: 'ir_huracan.wav',
    seed: 303,
    durationSec: 0.30,
    rt60Sec: 0.096,
    hfDampHz: 7100,
    tailLpHz: 4600,
    earlyTaps: [
      [1.6, 0.40, 0.24],
      [2.5, 0.26, 0.38],
      [3.8, 0.29, 0.27],
      [5.4, 0.22, 0.20],
      [7.5, 0.17, 0.18],
      [10.4, 0.13, 0.11],
      [13.6, 0.08, 0.09],
    ],
  },
  {
    file: 'ir_rolls.wav',
    seed: 404,
    durationSec: 0.46,
    rt60Sec: 0.132,
    hfDampHz: 4100,
    tailLpHz: 2450,
    earlyTaps: [
      [3.1, 0.30, 0.20],
      [4.4, 0.21, 0.29],
      [6.3, 0.25, 0.23],
      [9.1, 0.18, 0.16],
      [12.7, 0.15, 0.17],
      [16.8, 0.11, 0.11],
      [22.0, 0.08, 0.08],
    ],
  },
  {
    file: 'ir_911.wav',
    seed: 505,
    durationSec: 0.29,
    rt60Sec: 0.088,
    hfDampHz: 6000,
    tailLpHz: 3700,
    earlyTaps: [
      [1.9, 0.35, 0.21],
      [2.9, 0.22, 0.33],
      [4.3, 0.24, 0.22],
      [6.2, 0.16, 0.15],
      [8.6, 0.13, 0.14],
      [11.8, 0.09, 0.08],
    ],
  },
  {
    file: 'ir_models.wav',
    seed: 606,
    durationSec: 0.44,
    rt60Sec: 0.156,
    hfDampHz: 6900,
    tailLpHz: 4200,
    earlyTaps: [
      [2.7, 0.32, 0.22],
      [3.8, 0.23, 0.32],
      [5.5, 0.28, 0.27],
      [8.0, 0.21, 0.22],
      [11.2, 0.18, 0.19],
      [15.4, 0.14, 0.14],
      [20.8, 0.10, 0.10],
      [26.2, 0.07, 0.08],
    ],
  },
];

function generateIR(spec) {
  const sr = 48000;
  const len = Math.floor(sr * spec.durationSec);
  const rand = createRng(spec.seed);
  const left = new Float32Array(len);
  const right = new Float32Array(len);

  // Subtle initial direct impulse smear for natural grille/cabinet transient
  left[0] = 0.08;
  right[0] = 0.08;

  // Image-source early reflections
  for (const [ms, ampL, ampR] of spec.earlyTaps) {
    const idx = Math.floor((ms / 1000) * sr);
    if (idx < len - 2) {
      const signL = rand() > 0.35 ? 1 : -1;
      const signR = rand() > 0.35 ? 1 : -1;
      left[idx] += ampL * signL;
      left[idx + 1] += ampL * signL * 0.28;
      right[idx] += ampR * signR;
      right[idx + 1] += ampR * signR * 0.28;
    }
  }

  // Diffused cabin late tail with frequency-dependent exponential decay
  const tailStart = Math.floor(0.004 * sr);
  const k = Math.log(1000) / (spec.rt60Sec * sr); // -60 dB at rt60
  const tailL = new Float32Array(len);
  const tailR = new Float32Array(len);
  for (let i = tailStart; i < len; i++) {
    const t = i - tailStart;
    const rampIn = Math.min(1, t / (0.009 * sr));
    const env = Math.exp(-k * t) * rampIn;
    tailL[i] = (rand() * 2 - 1) * env * 0.16;
    tailR[i] = (rand() * 2 - 1) * env * 0.16;
  }

  const dampTailL = lowpass(tailL, sr, spec.tailLpHz);
  const dampTailR = lowpass(tailR, sr, spec.tailLpHz);
  const earlyFiltL = lowpass(left, sr, spec.hfDampHz);
  const earlyFiltR = lowpass(right, sr, spec.hfDampHz);

  const outL = new Float32Array(len);
  const outR = new Float32Array(len);
  let peak = 0;
  for (let i = 0; i < len; i++) {
    // Cosine fade-out on final 12ms
    const endDist = len - 1 - i;
    const fade = endDist < 576 ? endDist / 576 : 1;
    outL[i] = (earlyFiltL[i] + dampTailL[i]) * fade;
    outR[i] = (earlyFiltR[i] + dampTailR[i]) * fade;
    peak = Math.max(peak, Math.abs(outL[i]), Math.abs(outR[i]));
  }

  // RMS-aware normalization so switching cars preserves consistent perceived loudness
  let sumSq = 0;
  for (let i = 0; i < len; i++) sumSq += 0.5 * (outL[i] * outL[i] + outR[i] * outR[i]);
  const rms = Math.sqrt(sumSq);
  const targetRms = 0.42;
  const gain = Math.min(0.9 / Math.max(peak, 0.001), targetRms / Math.max(rms, 0.001));
  for (let i = 0; i < len; i++) {
    outL[i] *= gain;
    outR[i] *= gain;
  }

  const extPath = path.join(EXT_AUDIO, spec.file);
  const pubPath = path.join(PUB_AUDIO, spec.file);
  writeStereoWav(extPath, sr, outL, outR);
  fs.copyFileSync(extPath, pubPath);
}

// --- Seamless Pink-ish Noise Helper ---
function makePinkNoise(len, rand) {
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const w = rand() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.96900 * b2 + w * 0.1538520;
    b3 = 0.86650 * b3 + w * 0.3104856;
    b4 = 0.55000 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.0168980;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
  }
  return out;
}

function makeBrownNoise(len, rand) {
  let last = 0;
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const w = rand() * 2 - 1;
    last = (last + 0.025 * w) / 1.025;
    out[i] = last * 3.1;
  }
  return out;
}

// Crossfade tail into head for click-free seamless looping
function makeSeamlessLoop(rawL, rawR, crossfadeSamples) {
  const loopLen = rawL.length - crossfadeSamples;
  const outL = new Float32Array(loopLen);
  const outR = new Float32Array(loopLen);
  for (let i = 0; i < loopLen; i++) {
    if (i < crossfadeSamples) {
      const t = i / crossfadeSamples;
      const a = Math.sin(t * Math.PI * 0.5);
      const b = Math.cos(t * Math.PI * 0.5);
      outL[i] = rawL[i] * a + rawL[loopLen + i] * b;
      outR[i] = rawR[i] * a + rawR[loopLen + i] * b;
    } else {
      outL[i] = rawL[i];
      outR[i] = rawR[i];
    }
  }
  return [outL, outR];
}

function normalizeTrack(left, right, targetRms = 0.18) {
  let sumSq = 0;
  let peak = 0;
  for (let i = 0; i < left.length; i++) {
    sumSq += 0.5 * (left[i] * left[i] + right[i] * right[i]);
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  }
  const rms = Math.sqrt(sumSq / left.length);
  const gain = Math.min(0.85 / Math.max(peak, 0.001), targetRms / Math.max(rms, 0.001));
  for (let i = 0; i < left.length; i++) {
    left[i] *= gain;
    right[i] *= gain;
  }
}

function addRaindrops(left, right, sr, count, intensity, seed, glassCutoff = 3400) {
  const rand = createRng(seed);
  const len = left.length;
  for (let d = 0; d < count; d++) {
    const start = Math.floor(rand() * (len - 900));
    const pan = 0.15 + rand() * 0.70;
    const dropAmp = (0.18 + rand() * 0.55) * intensity;
    const decayRate = 180 + rand() * 480;
    const resFreq = 650 + rand() * 1900;
    const dropLen = Math.floor(sr * (0.012 + rand() * 0.025));
    for (let i = 0; i < dropLen && start + i < len; i++) {
      const t = i / sr;
      const sig =
        (Math.sin(2 * Math.PI * resFreq * t) * 0.55 + (rand() * 2 - 1) * 0.45) *
        Math.exp(-t * decayRate) *
        dropAmp;
      left[start + i] += sig * Math.cos(pan * Math.PI * 0.5);
      right[start + i] += sig * Math.sin(pan * Math.PI * 0.5);
    }
  }
  return [lowpass(left, sr, glassCutoff), lowpass(right, sr, glassCutoff)];
}

function generateAmbience(name) {
  const sr = 24000;
  const dur = 4.6;
  const xfade = Math.floor(sr * 0.6);
  const totalLen = Math.floor(sr * dur) + xfade;
  const seedBase = name.split('').reduce((s, c) => s + c.charCodeAt(0) * 31, 900);
  const randL = createRng(seedBase + 1);
  const randR = createRng(seedBase + 2);

  let L = new Float32Array(totalLen);
  let R = new Float32Array(totalLen);

  if (name === 'amb_highway.wav') {
    const bL = lowpass(makeBrownNoise(totalLen, randL), sr, 190);
    const bR = lowpass(makeBrownNoise(totalLen, randR), sr, 190);
    const pL = lowpass(highpass(makePinkNoise(totalLen, randL), sr, 240), sr, 1300);
    const pR = lowpass(highpass(makePinkNoise(totalLen, randR), sr, 240), sr, 1300);
    for (let i = 0; i < totalLen; i++) {
      const mod = 0.90 + 0.10 * Math.sin((2 * Math.PI * i) / (totalLen - xfade) * 2);
      L[i] = bL[i] * 0.72 + pL[i] * 0.24 * mod;
      R[i] = bR[i] * 0.72 + pR[i] * 0.24 * (2 - mod);
    }
    [L, R] = makeSeamlessLoop(L, R, xfade);
    normalizeTrack(L, R, 0.22);
  } else if (name === 'amb_rainy.wav') {
    const pL = lowpass(highpass(makePinkNoise(totalLen, randL), sr, 280), sr, 3600);
    const pR = lowpass(highpass(makePinkNoise(totalLen, randR), sr, 280), sr, 3600);
    const bL = lowpass(makeBrownNoise(totalLen, randL), sr, 150);
    const bR = lowpass(makeBrownNoise(totalLen, randR), sr, 150);
    for (let i = 0; i < totalLen; i++) {
      L[i] = pL[i] * 0.45 + bL[i] * 0.35;
      R[i] = pR[i] * 0.45 + bR[i] * 0.35;
    }
    [L, R] = addRaindrops(L, R, sr, 95, 0.34, seedBase + 11, 3800);
    [L, R] = makeSeamlessLoop(L, R, xfade);
    normalizeTrack(L, R, 0.19);
  } else if (name === 'amb_heavy_rain.wav') {
    const pL = lowpass(highpass(makePinkNoise(totalLen, randL), sr, 220), sr, 4600);
    const pR = lowpass(highpass(makePinkNoise(totalLen, randR), sr, 220), sr, 4600);
    const bL = lowpass(makeBrownNoise(totalLen, randL), sr, 210);
    const bR = lowpass(makeBrownNoise(totalLen, randR), sr, 210);
    for (let i = 0; i < totalLen; i++) {
      const gust = 0.88 + 0.12 * Math.sin((2 * Math.PI * i) / (totalLen - xfade) * 3);
      L[i] = (pL[i] * 0.65 + bL[i] * 0.40) * gust;
      R[i] = (pR[i] * 0.65 + bR[i] * 0.40) * gust;
    }
    [L, R] = addRaindrops(L, R, sr, 240, 0.55, seedBase + 21, 4700);
    [L, R] = makeSeamlessLoop(L, R, xfade);
    normalizeTrack(L, R, 0.21);
  } else if (name === 'amb_city.wav') {
    const bL = lowpass(makeBrownNoise(totalLen, randL), sr, 180);
    const bR = lowpass(makeBrownNoise(totalLen, randR), sr, 180);
    const pL = lowpass(highpass(makePinkNoise(totalLen, randL), sr, 180), sr, 1100);
    const pR = lowpass(highpass(makePinkNoise(totalLen, randR), sr, 180), sr, 1100);
    const loopLen = totalLen - xfade;
    for (let i = 0; i < totalLen; i++) {
      // Soft passing car whoosh envelope left-to-right
      const phase1 = ((i % loopLen) / loopLen);
      const pass1 = Math.exp(-Math.pow((phase1 - 0.34) * 9.5, 2));
      const pass2 = Math.exp(-Math.pow((phase1 - 0.78) * 8.0, 2));
      L[i] = bL[i] * 0.52 + pL[i] * (0.18 + 0.48 * pass1 + 0.18 * pass2);
      R[i] = bR[i] * 0.52 + pR[i] * (0.18 + 0.22 * pass1 + 0.48 * pass2);
    }
    [L, R] = makeSeamlessLoop(L, R, xfade);
    normalizeTrack(L, R, 0.20);
  } else if (name === 'amb_night.wav') {
    const bL = lowpass(makeBrownNoise(totalLen, randL), sr, 120);
    const bR = lowpass(makeBrownNoise(totalLen, randR), sr, 120);
    const pL = lowpass(highpass(makePinkNoise(totalLen, randL), sr, 160), sr, 720);
    const pR = lowpass(highpass(makePinkNoise(totalLen, randR), sr, 160), sr, 720);
    for (let i = 0; i < totalLen; i++) {
      const t = i / sr;
      // Whisper-soft EV/cruising harmonic floor
      const hum = Math.sin(2 * Math.PI * 56 * t) * 0.012 + Math.sin(2 * Math.PI * 84 * t) * 0.005;
      L[i] = bL[i] * 0.65 + pL[i] * 0.16 + hum;
      R[i] = bR[i] * 0.65 + pR[i] * 0.16 + hum;
    }
    [L, R] = makeSeamlessLoop(L, R, xfade);
    normalizeTrack(L, R, 0.18);
  } else if (name === 'amb_tunnel.wav') {
    const bL = lowpass(makeBrownNoise(totalLen, randL), sr, 260);
    const bR = lowpass(makeBrownNoise(totalLen, randR), sr, 260);
    const pL = lowpass(highpass(makePinkNoise(totalLen, randL), sr, 180), sr, 1900);
    const pR = lowpass(highpass(makePinkNoise(totalLen, randR), sr, 180), sr, 1900);
    for (let i = 0; i < totalLen; i++) {
      const t = i / sr;
      const flutter = 0.80 + 0.20 * Math.sin(2 * Math.PI * 3.1 * t);
      const res = Math.sin(2 * Math.PI * 78 * t) * 0.03 + Math.sin(2 * Math.PI * 118 * t) * 0.018;
      L[i] = (bL[i] * 0.72 + pL[i] * 0.34) * flutter + res;
      R[i] = (bR[i] * 0.72 + pR[i] * 0.34) * flutter + res * 0.9;
    }
    [L, R] = makeSeamlessLoop(L, R, xfade);
    normalizeTrack(L, R, 0.22);
  } else if (name === 'amb_windows_open.wav') {
    const pL = lowpass(highpass(makePinkNoise(totalLen, randL), sr, 110), sr, 4900);
    const pR = lowpass(highpass(makePinkNoise(totalLen, randR), sr, 110), sr, 4900);
    const bL = lowpass(makeBrownNoise(totalLen, randL), sr, 95);
    const bR = lowpass(makeBrownNoise(totalLen, randR), sr, 95);
    const loopLen = totalLen - xfade;
    for (let i = 0; i < totalLen; i++) {
      // Gentle open-window wind buffeting (slow LFO)
      const buffet = 0.74 + 0.26 * Math.sin((2 * Math.PI * i) / loopLen * 4);
      const thump = 0.86 + 0.14 * Math.sin((2 * Math.PI * i) / loopLen * 9);
      L[i] = bL[i] * 0.55 * thump + pL[i] * 0.52 * buffet;
      R[i] = bR[i] * 0.55 * thump + pR[i] * 0.48 * (1.75 - buffet);
    }
    [L, R] = makeSeamlessLoop(L, R, xfade);
    normalizeTrack(L, R, 0.20);
  }

  const extPath = path.join(EXT_AUDIO, name);
  const pubPath = path.join(PUB_AUDIO, name);
  writeStereoWav(extPath, sr, L, R);
  fs.copyFileSync(extPath, pubPath);
}

// --- Pure Node PNG Icon Generator (minimal obsidian + brushed champagne wave) ---
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function writeIconPng(filePath, size) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;
  const radius = size * 0.21;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      // Rounded square SDF
      const qx = Math.abs(x - cx) - (size * 0.5 - radius - 0.5);
      const qy = Math.abs(y - cy) - (size * 0.5 - radius - 0.5);
      const dist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius;

      if (dist > 0.75) {
        raw[idx] = 0; raw[idx + 1] = 0; raw[idx + 2] = 0; raw[idx + 3] = 0;
        continue;
      }

      const alpha = Math.max(0, Math.min(1, 0.75 - dist));
      // Subtle dark obsidian radial gradient
      const nd = Math.hypot(x - cx, y - cy) / (size * 0.72);
      let r = Math.round(18 - nd * 8);
      let g = Math.round(19 - nd * 8);
      let b = Math.round(23 - nd * 8);

      // Subtle hairline border
      if (dist > -1.3 && dist <= 0.1) {
        r = 56; g = 52; b = 46;
      }

      // Draw crisp champagne-gold acoustic cabin wave bars (5 symmetric bars)
      const bars = [-0.28, -0.14, 0.0, 0.14, 0.28];
      const heights = [0.16, 0.30, 0.42, 0.30, 0.16];
      const barHalfW = Math.max(0.55, size * 0.036);
      let drawGold = 0;
      for (let i = 0; i < bars.length; i++) {
        const bx = cx + bars[i] * size;
        const bh = heights[i] * size * 0.58;
        const dx = Math.abs(x - bx) - barHalfW;
        const dy = Math.abs(y - cy) - bh;
        const bd = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0);
        if (bd < 0.7) {
          drawGold = Math.max(drawGold, Math.max(0, Math.min(1, 0.7 - bd)));
        }
      }

      if (drawGold > 0) {
        r = Math.round(r * (1 - drawGold) + 218 * drawGold);
        g = Math.round(g * (1 - drawGold) + 178 * drawGold);
        b = Math.round(b * (1 - drawGold) + 102 * drawGold);
      }

      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = Math.round(alpha * 255);
    }
  }

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 9 });
  const png = Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
  fs.writeFileSync(filePath, png);
}

// Run generation
console.log('Generating CarVibe simulated cabin IR WAVs...');
for (const spec of IR_SPECS) generateIR(spec);

console.log('Generating CarVibe seamless cabin ambience WAVs...');
const AMB_FILES = [
  'amb_highway.wav',
  'amb_rainy.wav',
  'amb_heavy_rain.wav',
  'amb_city.wav',
  'amb_night.wav',
  'amb_tunnel.wav',
  'amb_windows_open.wav',
];
for (const f of AMB_FILES) generateAmbience(f);

console.log('Generating CarVibe extension icons...');
for (const sz of [16, 32, 48, 128]) {
  writeIconPng(path.join(EXT_ICONS, `icon${sz}.png`), sz);
}

console.log('Done! Generated 6 IRs, 7 ambience loops, and 4 PNG icons.');
