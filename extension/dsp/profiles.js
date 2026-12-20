/**
 * CarVibe Acoustic Profiles — Simulated Cabin Models
 *
 * IMPORTANT: All profiles below are carefully engineered acoustic simulations
 * tuned around real automotive cabin geometry, upholstery absorption, and
 * premium factory sound-system philosophies. They are NOT laboratory-measured
 * impulse responses from manufacturer vehicles.
 *
 * Shared identically by the Chrome Extension (offscreen DSP) and the web
 * audition studio.
 */

export const CAR_PROFILES = [
  {
    id: 'sclass',
    name: 'Mercedes S-Class',
    shortName: 'S-Class',
    character: 'Luxurious, spacious, refined',
    soundSystemModel: '4D Lounge Reference (Simulated)',
    cabinDimensions: '2.95 × 1.56 × 1.24 m',
    irFile: 'ir_sclass.wav',
    sourceType: 'Simulated Acoustic Model',
    // Acoustic DSP tuning
    preGain: 0.94,
    wetMix: 0.88,
    irWet: 0.34,
    stereoWidth: 1.18,
    crossfeedMix: 0.26,
    crossfeedDelayMs: 0.72,
    crossfeedLpHz: 3400,
    centerFocus: 0.14,
    saturationDrive: 0.055,
    // Biquad shaping (speaker + cabin transfer)
    eq: {
      highpassHz: 24,
      subShelfHz: 52,
      subShelfDb: 3.4,
      lowMidHz: 185,
      lowMidDb: 0.8,
      lowMidQ: 1.1,
      mudCutHz: 340,
      mudCutDb: -1.6,
      mudCutQ: 1.8,
      presenceHz: 2650,
      presenceDb: 1.2,
      presenceQ: 1.3,
      highShelfHz: 9500,
      highShelfDb: 1.9,
      airLowpassHz: 17500,
    },
    cabinResonance: { freq: 44, q: 3.2, gainDb: 2.2 },
    // Geometry for UI acoustic diagram (normalized 0..1)
    rt60Ms: 145,
    speakers: [
      { label: 'FL', x: 0.18, y: 0.26 },
      { label: 'FR', x: 0.82, y: 0.26 },
      { label: 'C', x: 0.50, y: 0.14 },
      { label: 'RL', x: 0.16, y: 0.68 },
      { label: 'RR', x: 0.84, y: 0.68 },
      { label: 'SUB', x: 0.50, y: 0.86 },
    ],
    listener: { x: 0.50, y: 0.52 },
  },
  {
    id: 'm5',
    name: 'BMW M5',
    shortName: 'M5',
    character: 'Powerful, punchy, sporty',
    soundSystemModel: 'Diamond Dynamic Stage (Simulated)',
    cabinDimensions: '2.68 × 1.50 × 1.18 m',
    irFile: 'ir_m5.wav',
    sourceType: 'Simulated Acoustic Model',
    preGain: 0.94,
    wetMix: 0.86,
    irWet: 0.29,
    stereoWidth: 1.08,
    crossfeedMix: 0.30,
    crossfeedDelayMs: 0.62,
    crossfeedLpHz: 3800,
    centerFocus: 0.18,
    saturationDrive: 0.085,
    eq: {
      highpassHz: 28,
      subShelfHz: 68,
      subShelfDb: 4.1,
      lowMidHz: 135,
      lowMidDb: 1.9,
      lowMidQ: 1.35,
      mudCutHz: 365,
      mudCutDb: -2.1,
      mudCutQ: 1.9,
      presenceHz: 3200,
      presenceDb: 1.8,
      presenceQ: 1.45,
      highShelfHz: 8400,
      highShelfDb: 1.5,
      airLowpassHz: 18200,
    },
    cabinResonance: { freq: 58, q: 3.6, gainDb: 2.6 },
    rt60Ms: 118,
    speakers: [
      { label: 'FL', x: 0.20, y: 0.28 },
      { label: 'FR', x: 0.80, y: 0.28 },
      { label: 'C', x: 0.50, y: 0.15 },
      { label: 'RL', x: 0.18, y: 0.66 },
      { label: 'RR', x: 0.82, y: 0.66 },
      { label: 'SUB', x: 0.34, y: 0.44 },
    ],
    listener: { x: 0.38, y: 0.48 },
  },
  {
    id: 'huracan',
    name: 'Lamborghini Huracan',
    shortName: 'Huracan',
    character: 'Aggressive, immersive',
    soundSystemModel: 'Carbon Cockpit Direct (Simulated)',
    cabinDimensions: '1.86 × 1.44 × 0.98 m',
    irFile: 'ir_huracan.wav',
    sourceType: 'Simulated Acoustic Model',
    preGain: 0.92,
    wetMix: 0.90,
    irWet: 0.31,
    stereoWidth: 0.92,
    crossfeedMix: 0.36,
    crossfeedDelayMs: 0.42,
    crossfeedLpHz: 4600,
    centerFocus: 0.24,
    saturationDrive: 0.125,
    eq: {
      highpassHz: 34,
      subShelfHz: 82,
      subShelfDb: 3.8,
      lowMidHz: 210,
      lowMidDb: 1.4,
      lowMidQ: 1.5,
      mudCutHz: 430,
      mudCutDb: -1.8,
      mudCutQ: 2.1,
      presenceHz: 3600,
      presenceDb: 2.4,
      presenceQ: 1.35,
      highShelfHz: 7800,
      highShelfDb: 2.0,
      airLowpassHz: 17000,
    },
    cabinResonance: { freq: 79, q: 4.1, gainDb: 3.1 },
    rt60Ms: 96,
    speakers: [
      { label: 'FL', x: 0.22, y: 0.30 },
      { label: 'FR', x: 0.78, y: 0.30 },
      { label: 'C', x: 0.50, y: 0.18 },
      { label: 'SUB', x: 0.50, y: 0.72 },
    ],
    listener: { x: 0.36, y: 0.54 },
  },
  {
    id: 'rolls',
    name: 'Rolls-Royce',
    shortName: 'Rolls-Royce',
    character: 'Quiet, soft, elegant cabin',
    soundSystemModel: 'Bespoke Acoustic Sanctuary (Simulated)',
    cabinDimensions: '3.12 × 1.62 × 1.28 m',
    irFile: 'ir_rolls.wav',
    sourceType: 'Simulated Acoustic Model',
    preGain: 0.95,
    wetMix: 0.87,
    irWet: 0.30,
    stereoWidth: 1.14,
    crossfeedMix: 0.28,
    crossfeedDelayMs: 0.84,
    crossfeedLpHz: 2850,
    centerFocus: 0.16,
    saturationDrive: 0.04,
    eq: {
      highpassHz: 21,
      subShelfHz: 48,
      subShelfDb: 3.6,
      lowMidHz: 240,
      lowMidDb: 1.3,
      lowMidQ: 0.95,
      mudCutHz: 390,
      mudCutDb: -1.1,
      mudCutQ: 1.6,
      presenceHz: 2200,
      presenceDb: -0.6,
      presenceQ: 1.1,
      highShelfHz: 9200,
      highShelfDb: -1.4,
      airLowpassHz: 14600,
    },
    cabinResonance: { freq: 38, q: 2.7, gainDb: 1.9 },
    rt60Ms: 132,
    speakers: [
      { label: 'FL', x: 0.17, y: 0.24 },
      { label: 'FR', x: 0.83, y: 0.24 },
      { label: 'C', x: 0.50, y: 0.12 },
      { label: 'RL', x: 0.15, y: 0.72 },
      { label: 'RR', x: 0.85, y: 0.72 },
      { label: 'SUB', x: 0.50, y: 0.88 },
    ],
    listener: { x: 0.50, y: 0.58 },
  },
  {
    id: '911',
    name: 'Porsche 911',
    shortName: '911',
    character: 'Intimate, dynamic sports-car',
    soundSystemModel: 'Nearfield Coupe Precision (Simulated)',
    cabinDimensions: '2.04 × 1.42 × 1.04 m',
    irFile: 'ir_911.wav',
    sourceType: 'Simulated Acoustic Model',
    preGain: 0.94,
    wetMix: 0.86,
    irWet: 0.25,
    stereoWidth: 0.98,
    crossfeedMix: 0.34,
    crossfeedDelayMs: 0.48,
    crossfeedLpHz: 4100,
    centerFocus: 0.22,
    saturationDrive: 0.075,
    eq: {
      highpassHz: 30,
      subShelfHz: 72,
      subShelfDb: 2.8,
      lowMidHz: 165,
      lowMidDb: 0.9,
      lowMidQ: 1.4,
      mudCutHz: 325,
      mudCutDb: -2.0,
      mudCutQ: 2.0,
      presenceHz: 2950,
      presenceDb: 1.6,
      presenceQ: 1.5,
      highShelfHz: 8800,
      highShelfDb: 1.2,
      airLowpassHz: 17800,
    },
    cabinResonance: { freq: 68, q: 3.4, gainDb: 2.1 },
    rt60Ms: 88,
    speakers: [
      { label: 'FL', x: 0.21, y: 0.29 },
      { label: 'FR', x: 0.79, y: 0.29 },
      { label: 'C', x: 0.50, y: 0.17 },
      { label: 'RL', x: 0.24, y: 0.68 },
      { label: 'RR', x: 0.76, y: 0.68 },
      { label: 'SUB', x: 0.50, y: 0.82 },
    ],
    listener: { x: 0.37, y: 0.47 },
  },
  {
    id: 'models',
    name: 'Tesla Model S',
    shortName: 'Model S',
    character: 'Clean, modern, spacious',
    soundSystemModel: 'Glass-Canopy Studio Array (Simulated)',
    cabinDimensions: '2.82 × 1.58 × 1.19 m',
    irFile: 'ir_models.wav',
    sourceType: 'Simulated Acoustic Model',
    preGain: 0.95,
    wetMix: 0.85,
    irWet: 0.36,
    stereoWidth: 1.22,
    crossfeedMix: 0.22,
    crossfeedDelayMs: 0.76,
    crossfeedLpHz: 4250,
    centerFocus: 0.12,
    saturationDrive: 0.025,
    eq: {
      highpassHz: 23,
      subShelfHz: 56,
      subShelfDb: 2.9,
      lowMidHz: 150,
      lowMidDb: 0.2,
      lowMidQ: 1.0,
      mudCutHz: 350,
      mudCutDb: -1.4,
      mudCutQ: 1.8,
      presenceHz: 2800,
      presenceDb: 0.9,
      presenceQ: 1.2,
      highShelfHz: 10200,
      highShelfDb: 1.8,
      airLowpassHz: 19200,
    },
    cabinResonance: { freq: 50, q: 2.9, gainDb: 1.7 },
    rt60Ms: 156,
    speakers: [
      { label: 'FL', x: 0.18, y: 0.26 },
      { label: 'FR', x: 0.82, y: 0.26 },
      { label: 'C', x: 0.50, y: 0.14 },
      { label: 'RL', x: 0.16, y: 0.67 },
      { label: 'RR', x: 0.84, y: 0.67 },
      { label: 'SUB', x: 0.50, y: 0.86 },
    ],
    listener: { x: 0.44, y: 0.48 },
  },
];

export const ATMOSPHERE_PROFILES = [
  {
    id: 'quiet',
    name: 'Quiet cabin',
    description: 'Sealed parked cabin with subtle floor hush',
    file: null,
    baseGain: 0.0,
    filterHz: 20000,
    cabinBassDelta: 0.0,
    cabinIrDelta: 0.0,
    tunnelEcho: 0.0,
  },
  {
    id: 'highway',
    name: 'Highway',
    description: 'Smooth tire roll and aerodynamic wind at cruise',
    file: 'amb_highway.wav',
    baseGain: 0.17,
    filterHz: 2200,
    cabinBassDelta: 0.6,
    cabinIrDelta: 0.0,
    tunnelEcho: 0.0,
  },
  {
    id: 'rainy',
    name: 'Rainy drive',
    description: 'Gentle rain tapping acoustic glass and roof',
    file: 'amb_rainy.wav',
    baseGain: 0.21,
    filterHz: 5200,
    cabinBassDelta: 0.2,
    cabinIrDelta: 0.03,
    tunnelEcho: 0.0,
  },
  {
    id: 'heavy_rain',
    name: 'Heavy rain',
    description: 'Steady downpour muffled by double-pane cabin glass',
    file: 'amb_heavy_rain.wav',
    baseGain: 0.25,
    filterHz: 6000,
    cabinBassDelta: 0.4,
    cabinIrDelta: 0.04,
    tunnelEcho: 0.0,
  },
  {
    id: 'city',
    name: 'City drive',
    description: 'Soft urban wash and passing traffic murmurs',
    file: 'amb_city.wav',
    baseGain: 0.18,
    filterHz: 2600,
    cabinBassDelta: 0.2,
    cabinIrDelta: 0.01,
    tunnelEcho: 0.0,
  },
  {
    id: 'night',
    name: 'Night drive',
    description: 'Low-traffic midnight glide with velvety hush',
    file: 'amb_night.wav',
    baseGain: 0.15,
    filterHz: 1800,
    cabinBassDelta: 0.4,
    cabinIrDelta: 0.02,
    tunnelEcho: 0.0,
  },
  {
    id: 'tunnel',
    name: 'Tunnel',
    description: 'Enclosed concrete echo and low rolling resonance',
    file: 'amb_tunnel.wav',
    baseGain: 0.22,
    filterHz: 3400,
    cabinBassDelta: 1.5,
    cabinIrDelta: 0.16,
    tunnelEcho: 0.24,
  },
  {
    id: 'windows_open',
    name: 'Windows open',
    description: 'Open-air breeze, road rush, lighter cabin seal',
    file: 'amb_windows_open.wav',
    baseGain: 0.22,
    filterHz: 7800,
    cabinBassDelta: -1.6,
    cabinIrDelta: -0.10,
    tunnelEcho: 0.0,
  },
];

export const VIBE_PROFILES = [
  {
    id: 'luxury',
    name: 'Luxury',
    description: 'Balanced warmth, silk treble, poised depth',
    subDb: 0.8,
    lowMidDb: 0.5,
    presenceDb: -0.3,
    highShelfDb: 0.4,
    irScale: 1.08,
    widthScale: 1.06,
    driveDelta: 0.01,
    lowpassOffset: -600,
  },
  {
    id: 'bass_boost',
    name: 'Bass Boost',
    description: 'Controlled subwoofer authority without mud',
    subDb: 3.6,
    lowMidDb: 0.6,
    presenceDb: 0.2,
    highShelfDb: 0.3,
    irScale: 0.96,
    widthScale: 1.0,
    driveDelta: 0.04,
    lowpassOffset: 0,
  },
  {
    id: 'cinematic',
    name: 'Cinematic',
    description: 'Expansive dashboard soundstage and deeper air',
    subDb: 1.8,
    lowMidDb: 0.2,
    presenceDb: 0.8,
    highShelfDb: 1.2,
    irScale: 1.28,
    widthScale: 1.18,
    driveDelta: 0.015,
    lowpassOffset: 400,
  },
  {
    id: 'midnight',
    name: 'Midnight',
    description: 'Soft late-night warmth, zero listening fatigue',
    subDb: 1.2,
    lowMidDb: 0.8,
    presenceDb: -1.2,
    highShelfDb: -1.8,
    irScale: 1.12,
    widthScale: 1.02,
    driveDelta: 0.02,
    lowpassOffset: -2400,
  },
  {
    id: 'audiophile',
    name: 'Audiophile',
    description: 'Transparent imaging, minimal coloration',
    subDb: -0.4,
    lowMidDb: -0.4,
    presenceDb: 0.4,
    highShelfDb: 0.7,
    irScale: 0.78,
    widthScale: 0.96,
    driveDelta: -0.02,
    lowpassOffset: 1000,
  },
];

export const DEFAULT_SETTINGS = {
  enabled: true,
  carId: 'sclass',
  atmosphereId: 'rainy',
  vibeId: 'luxury',
  intensity: 0.78,
  ambienceVolume: 0.42,
};

export function getCarProfile(id) {
  return CAR_PROFILES.find((c) => c.id === id) || CAR_PROFILES[0];
}

export function getAtmosphereProfile(id) {
  return ATMOSPHERE_PROFILES.find((a) => a.id === id) || ATMOSPHERE_PROFILES[0];
}

export function getVibeProfile(id) {
  return VIBE_PROFILES.find((v) => v.id === id) || VIBE_PROFILES[0];
}

/**
 * Computes combined biquad frequency response in dB for UI curves / telemetry.
 * Accurately mirrors the DSP engine filter math.
 */
export function computeCombinedResponseDb(carId, vibeId, atmosphereId, intensity, freqHz) {
  const car = getCarProfile(carId);
  const vibe = getVibeProfile(vibeId);
  const atmo = getAtmosphereProfile(atmosphereId);

  const subDb = (car.eq.subShelfDb + vibe.subDb + atmo.cabinBassDelta) * intensity;
  const lowMidDb = (car.eq.lowMidDb + vibe.lowMidDb) * intensity;
  const mudCutDb = car.eq.mudCutDb * intensity;
  const presenceDb = (car.eq.presenceDb + vibe.presenceDb) * intensity;
  const highShelfDb = (car.eq.highShelfDb + vibe.highShelfDb) * intensity;
  const resDb = car.cabinResonance.gainDb * intensity;
  const lpHz = Math.max(8500, Math.min(20000, car.eq.airLowpassHz + vibe.lowpassOffset));

  const logRatio = (f, fc) => Math.log2(f / fc);

  const shelfLow = (f, fc, db) => db * (1 / (1 + Math.pow(f / fc, 2.2)));
  const shelfHigh = (f, fc, db) => db * (1 / (1 + Math.pow(fc / f, 2.2)));
  const bell = (f, fc, q, db) => {
    const x = logRatio(f, fc) * q * 1.45;
    return db * Math.exp(-x * x);
  };
  const hp = (f, fc) => -12 * Math.log10(1 + Math.pow(fc / Math.max(f, 1), 4));
  const lp = (f, fc) => -12 * Math.log10(1 + Math.pow(f / fc, 3.2)) * intensity;

  return (
    hp(freqHz, car.eq.highpassHz) +
    shelfLow(freqHz, car.eq.subShelfHz, subDb) +
    bell(freqHz, car.cabinResonance.freq, car.cabinResonance.q, resDb) +
    bell(freqHz, car.eq.lowMidHz, car.eq.lowMidQ, lowMidDb) +
    bell(freqHz, car.eq.mudCutHz, car.eq.mudCutQ, mudCutDb) +
    bell(freqHz, car.eq.presenceHz, car.eq.presenceQ, presenceDb) +
    shelfHigh(freqHz, car.eq.highShelfHz, highShelfDb) +
    lp(freqHz, lpHz)
  );
}
