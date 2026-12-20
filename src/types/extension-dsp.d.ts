export interface CarSpeaker {
  label: string;
  x: number;
  y: number;
}

export interface CarProfile {
  id: string;
  name: string;
  shortName: string;
  character: string;
  soundSystemModel: string;
  cabinDimensions: string;
  irFile: string;
  sourceType: string;
  preGain: number;
  wetMix: number;
  irWet: number;
  stereoWidth: number;
  crossfeedMix: number;
  crossfeedDelayMs: number;
  crossfeedLpHz: number;
  centerFocus: number;
  saturationDrive: number;
  eq: {
    highpassHz: number;
    subShelfHz: number;
    subShelfDb: number;
    lowMidHz: number;
    lowMidDb: number;
    lowMidQ: number;
    mudCutHz: number;
    mudCutDb: number;
    mudCutQ: number;
    presenceHz: number;
    presenceDb: number;
    presenceQ: number;
    highShelfHz: number;
    highShelfDb: number;
    airLowpassHz: number;
  };
  cabinResonance: {
    freq: number;
    q: number;
    gainDb: number;
  };
  rt60Ms: number;
  speakers: CarSpeaker[];
  listener: { x: number; y: number };
}

export interface AtmosphereProfile {
  id: string;
  name: string;
  description: string;
  file: string | null;
  baseGain: number;
  filterHz: number;
  cabinBassDelta: number;
  cabinIrDelta: number;
  tunnelEcho: number;
}

export interface VibeProfile {
  id: string;
  name: string;
  description: string;
  subDb: number;
  lowMidDb: number;
  presenceDb: number;
  highShelfDb: number;
  irScale: number;
  widthScale: number;
  driveDelta: number;
  lowpassOffset: number;
}

export interface CarVibeSettings {
  enabled: boolean;
  carId: string;
  atmosphereId: string;
  vibeId: string;
  intensity: number;
  ambienceVolume: number;
}

declare module '../../extension/dsp/profiles.js' {
  export const CAR_PROFILES: CarProfile[];
  export const ATMOSPHERE_PROFILES: AtmosphereProfile[];
  export const VIBE_PROFILES: VibeProfile[];
  export const DEFAULT_SETTINGS: CarVibeSettings;
  export function getCarProfile(id: string): CarProfile;
  export function getAtmosphereProfile(id: string): AtmosphereProfile;
  export function getVibeProfile(id: string): VibeProfile;
  export function computeCombinedResponseDb(
    carId: string,
    vibeId: string,
    atmosphereId: string,
    intensity: number,
    freqHz: number
  ): number;
}

declare module '../../extension/dsp/carvibe-engine.js' {
  export class CarVibeEngine {
    input: GainNode;
    output: GainNode;
    settings: CarVibeSettings;
    constructor(ctx: AudioContext, options?: { assetBaseUrl?: string; autoGate?: boolean });
    connectSource(node: AudioNode): void;
    connectDestination(node: AudioNode): void;
    setPlaybackActive(playing: boolean | null): void;
    applySettings(next: Partial<CarVibeSettings>, opts?: { immediate?: boolean }): Promise<void>;
    dispose(): void;
  }
}

declare module '*.js?raw' {
  const content: string;
  export default content;
}
declare module '*.json?raw' {
  const content: string;
  export default content;
}
declare module '*.html?raw' {
  const content: string;
  export default content;
}
declare module '*.css?raw' {
  const content: string;
  export default content;
}
declare module '*.md?raw' {
  const content: string;
  export default content;
}
