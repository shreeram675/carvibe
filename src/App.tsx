import { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, Upload } from 'lucide-react';
import { CarVibeEngine } from '../extension/dsp/carvibe-engine.js';
import {
  ATMOSPHERE_PROFILES,
  DEFAULT_SETTINGS,
  getAtmosphereProfile,
  getCarProfile,
} from '../extension/dsp/profiles.js';
import { DEMO_TRACKS, DemoSynthLoop, type DemoTrack } from './audio/demoSynth';
import { CabinAcousticsSection } from './components/CabinAcousticsSection';
import { ExtensionPopupPreview } from './components/ExtensionPopupPreview';
import { InstallAndLimitsSection } from './components/InstallAndLimitsSection';
import { SourceInspectorSection } from './components/SourceInspectorSection';
import type { CarVibeSettings } from './types/extension-dsp';

const STORAGE_KEY = 'carvibe_studio_settings';

function loadInitialSettings(): CarVibeSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {
    // Ignore storage read errors
  }
  return { ...DEFAULT_SETTINGS };
}

export default function App() {
  const [settings, setSettings] = useState<CarVibeSettings>(loadInitialSettings);
  const [isPlaying, setIsPlaying] = useState(false);
  const [sourceMode, setSourceMode] = useState<'synth' | 'file'>('synth');
  const [trackId, setTrackId] = useState<DemoTrack['id']>('rhodes');
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const engineRef = useRef<CarVibeEngine | null>(null);
  const synthRef = useRef<DemoSynthLoop | null>(null);
  const fileElRef = useRef<HTMLAudioElement | null>(null);
  const fileSourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const fileUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sourceModeRef = useRef<'synth' | 'file'>('synth');

  useEffect(() => {
    sourceModeRef.current = sourceMode;
  }, [sourceMode]);

  // Persist user preferences locally
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
    if (engineRef.current) {
      engineRef.current.applySettings(settings).catch(() => {});
    }
  }, [settings]);

  // Keep cabin tuning & ambience strictly synced to active audio playback
  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.setPlaybackActive(isPlaying);
    }
  }, [isPlaying]);

  // Clean up Web Audio resources on unmount
  useEffect(() => {
    return () => {
      synthRef.current?.dispose();
      engineRef.current?.dispose();
      if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current);
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const ensureAudioGraph = async () => {
    if (!audioCtxRef.current) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx({ latencyHint: 'interactive' });
      const engine = new CarVibeEngine(ctx, { assetBaseUrl: '/audio/', autoGate: true });
      engine.connectDestination(ctx.destination);
      engine.setPlaybackActive(false);
      const synth = new DemoSynthLoop(ctx, engine.input as GainNode);

      audioCtxRef.current = ctx;
      engineRef.current = engine;
      synthRef.current = synth;

      await engine.applySettings(settings, { immediate: true });
    }
    if (audioCtxRef.current.state === 'suspended') {
      await audioCtxRef.current.resume();
    }
    return {
      ctx: audioCtxRef.current,
      engine: engineRef.current!,
      synth: synthRef.current!,
    };
  };

  const handleUpdateSettings = (partial: Partial<CarVibeSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  };

  const handleTogglePlay = async () => {
    setAudioError(null);
    try {
      const { synth } = await ensureAudioGraph();
      if (isPlaying) {
        if (sourceMode === 'synth') {
          synth.stop();
        } else {
          fileElRef.current?.pause();
        }
        engineRef.current?.setPlaybackActive(false);
        setIsPlaying(false);
        return;
      }

      if (sourceMode === 'synth') {
        fileElRef.current?.pause();
        synth.setTrack(trackId);
        synth.start();
      } else if (fileElRef.current) {
        synth.stop();
        await fileElRef.current.play();
      }
      engineRef.current?.setPlaybackActive(true);
      setIsPlaying(true);
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : 'Unable to start browser audio playback.');
      setIsPlaying(false);
    }
  };

  const handleSelectTrack = async (nextTrack: DemoTrack['id']) => {
    const wasFile = sourceModeRef.current === 'file';
    sourceModeRef.current = 'synth';
    setTrackId(nextTrack);
    setSourceMode('synth');
    setAudioError(null);
    fileElRef.current?.pause();

    if (isPlaying) {
      const { synth } = await ensureAudioGraph();
      synth.setTrack(nextTrack);
      if (wasFile) {
        synth.start();
      }
      engineRef.current?.setPlaybackActive(true);
    } else if (synthRef.current) {
      synthRef.current.setTrack(nextTrack);
    }
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setAudioError(null);
    try {
      const { ctx, engine, synth } = await ensureAudioGraph();
      synth.stop();

      if (fileUrlRef.current) {
        URL.revokeObjectURL(fileUrlRef.current);
      }
      const nextUrl = URL.createObjectURL(file);
      fileUrlRef.current = nextUrl;

      let el = fileElRef.current;
      if (!el) {
        el = new Audio();
        el.loop = true;
        el.crossOrigin = 'anonymous';
        el.addEventListener('pause', () => {
          if (sourceModeRef.current === 'file') {
            engineRef.current?.setPlaybackActive(false);
            setIsPlaying(false);
          }
        });
        el.addEventListener('ended', () => {
          if (sourceModeRef.current === 'file') {
            engineRef.current?.setPlaybackActive(false);
            setIsPlaying(false);
          }
        });
        fileElRef.current = el;
      }
      el.src = nextUrl;

      if (!fileSourceRef.current) {
        const node = ctx.createMediaElementSource(el);
        engine.connectSource(node);
        fileSourceRef.current = node;
      }

      sourceModeRef.current = 'file';
      setUploadedName(file.name);
      setSourceMode('file');
      await el.play();
      engine.setPlaybackActive(true);
      setIsPlaying(true);
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : 'Could not decode the selected audio file.');
    }
  };

  const activeCar = getCarProfile(settings.carId);
  const activeAtmo = getAtmosphereProfile(settings.atmosphereId);

  return (
    <div className="min-h-screen bg-[#08090b] text-[#f4f2ec] flex flex-col">
      {/* Top Bar Contract: strictly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-[#08090b]/85 backdrop-blur-md border-b border-white/[0.06]">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#audition"
            className="text-[17px] font-semibold tracking-[-0.025em] text-[#f4f2ec] whitespace-nowrap shrink-0"
          >
            CarVibe
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#9a9da5]">
            <a href="#audition" className="hover:text-[#f4f2ec] transition-colors whitespace-nowrap shrink-0">
              Audition
            </a>
            <a href="#acoustics" className="hover:text-[#f4f2ec] transition-colors whitespace-nowrap shrink-0">
              Acoustics
            </a>
            <a href="#install" className="hover:text-[#f4f2ec] transition-colors whitespace-nowrap shrink-0">
              Install
            </a>
            <a href="#source" className="hover:text-[#f4f2ec] transition-colors whitespace-nowrap shrink-0">
              Source
            </a>
          </nav>

          <a
            href="/downloads/carvibe-extension.zip"
            download="carvibe-extension.zip"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#d4a853] hover:bg-[#e4be73] text-[#08090b] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#f4f2ec] focus-visible:outline-offset-2"
          >
            <Download className="w-3.5 h-3.5" />
            Download ZIP
          </a>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Live Audition Studio */}
        <section id="audition" className="relative overflow-hidden">
          {/* Background Cabin Photography + Measured Contrast Scrim */}
          <div className="absolute inset-0 bg-[#0b0c0e]">
            <img
              src="/src/assets/images/hero_cabin_twilight_1797742804137.jpg"
              alt="Luxury dark sedan interior at twilight with warm ambient light"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#08090b] via-[#08090b]/82 to-[#08090b]/55" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#08090b] via-transparent to-[#08090b]/45" />
          </div>

          <div className="relative max-w-[1200px] mx-auto px-6 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Copy & Live Audio Source Controls */}
            <div className="lg:col-span-7">
              <p className="text-xs font-medium text-[#d4a853] tracking-[0.01em] mb-4">
                Chrome Manifest V3 extension · Real-time Web Audio DSP
              </p>

              <h1 className="text-[clamp(2.25rem,4.2vw,3.75rem)] font-semibold tracking-[-0.03em] leading-[1.08] text-[#f4f2ec] [text-wrap:balance] max-w-[15ch]">
                Any browser tab, inside a real cabin.
              </h1>

              <p className="mt-5 text-[16px] leading-[1.65] text-[#c7c6c0] max-w-[54ch]">
                CarVibe models speaker placement, binaural crossfeed, cabin pressure gain, upholstery damping, and subtle road ambience so your music sounds physically present inside the car—never like cheap reverb.
              </p>

              {/* Audition Playback Controls */}
              <div className="mt-9 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg bg-[#f4f2ec] hover:bg-white text-[#08090b] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#d4a853] focus-visible:outline-offset-2"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {isPlaying ? 'Pause preview' : 'Listen live'}
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-lg bg-[#14161a]/90 hover:bg-[#1c1f26] border border-white/15 text-sm font-medium text-[#f4f2ec] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#d4a853]"
                >
                  <Upload className="w-4 h-4 text-[#d4a853]" />
                  Upload audio
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files?.[0])}
                />
              </div>

              {/* Demo Track Selection */}
              <div className="mt-6 flex flex-wrap items-center gap-2">
                {DEMO_TRACKS.map((track) => {
                  const active = sourceMode === 'synth' && track.id === trackId;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => handleSelectTrack(track.id)}
                      className={`px-3 py-1.5 rounded-md border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#d4a853] ${
                        active
                          ? 'bg-[#d4a853]/15 border-[#d4a853]/50 text-[#f4f2ec]'
                          : 'bg-[#0b0c0e]/70 border-white/10 text-[#9a9da5] hover:text-[#f4f2ec]'
                      }`}
                    >
                      {track.title}
                    </button>
                  );
                })}
                {sourceMode === 'file' && uploadedName && (
                  <span className="text-xs text-[#d4a853] truncate max-w-[220px] pl-1">
                    Playing: {uploadedName}
                  </span>
                )}
              </div>

              {audioError && (
                <p className="mt-4 text-xs text-[#f3c68f]">{audioError}</p>
              )}

              <p className="mt-8 text-xs text-[#9a9da5]">
                Best heard on headphones · Now auditioning <span className="text-[#f4f2ec]">{activeCar.name}</span> · {activeAtmo.name} · Toggle On/Off in the popup to A/B compare
              </p>
            </div>

            {/* Right Live Interactive Chrome Extension Popup */}
            <div className="lg:col-span-5 flex lg:justify-end justify-center">
              <ExtensionPopupPreview settings={settings} onChange={handleUpdateSettings} />
            </div>
          </div>
        </section>

        {/* Acoustics Breakdown & Live Transfer Curve */}
        <CabinAcousticsSection
          settings={settings}
          onSelectCar={(carId) => handleUpdateSettings({ carId })}
        />

        {/* Atmosphere Interlude */}
        <section className="relative overflow-hidden border-t border-white/[0.06]">
          <div className="absolute inset-0 bg-[#0b0c0e]">
            <img
              src="/src/assets/images/atmosphere_rain_drive_1797742805284.jpg"
              alt="Raindrops glowing across a dark luxury car windshield at night"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center opacity-50"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#08090b] via-[#08090b]/70 to-[#08090b]/60" />
          </div>

          <div className="relative max-w-[1200px] mx-auto px-6 py-24">
            <div className="max-w-xl">
              <h2 className="text-[clamp(1.75rem,3vw,2.5rem)] font-semibold tracking-[-0.025em] text-[#f4f2ec] leading-[1.15] [text-wrap:balance]">
                Road ambience that sits behind the music.
              </h2>
              <p className="mt-4 text-[15.5px] leading-[1.65] text-[#c7c6c0]">
                Seven seamless, circular-crossfaded stereo WAV loops are filtered to sound muffled through laminated cabin glass—never overpowering vocals or stereo imaging. Tunnel adds a subtle concrete reflection send; Windows open relaxes cabin pressure seal.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {ATMOSPHERE_PROFILES.map((atmo) => {
                const active = atmo.id === settings.atmosphereId;
                return (
                  <button
                    key={atmo.id}
                    type="button"
                    onClick={() => handleUpdateSettings({ atmosphereId: atmo.id })}
                    className={`text-left p-4 rounded-xl border transition-colors cursor-pointer backdrop-blur-sm focus-visible:outline-2 focus-visible:outline-[#d4a853] ${
                      active
                        ? 'bg-[#101216]/90 border-[#d4a853]/55 text-[#f4f2ec]'
                        : 'bg-[#0b0c0e]/75 border-white/10 text-[#c7c6c0] hover:border-white/25 hover:text-[#f4f2ec]'
                    }`}
                  >
                    <p className="text-sm font-semibold">{atmo.name}</p>
                    <p className="mt-1 text-xs leading-snug text-[#9a9da5]">{atmo.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Download ZIP + Install Instructions + Honest MV3 Platform Notes */}
        <InstallAndLimitsSection />

        {/* Complete Source Code & README Browser */}
        <SourceInspectorSection />
      </main>

      <footer className="border-t border-white/[0.06] py-10">
        <div className="max-w-[1200px] mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#9a9da5]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-sm font-semibold text-[#f4f2ec]">CarVibe</span>
            <span>Simulated acoustic models · Offline Web Audio API extension</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#audition" className="hover:text-[#f4f2ec] transition-colors whitespace-nowrap">
              Audition
            </a>
            <a href="#acoustics" className="hover:text-[#f4f2ec] transition-colors whitespace-nowrap">
              Acoustics
            </a>
            <a
              href="/downloads/carvibe-extension.zip"
              download="carvibe-extension.zip"
              className="text-[#d4a853] hover:text-[#e4be73] transition-colors whitespace-nowrap"
            >
              Download ZIP
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
