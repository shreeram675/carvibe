import { ChevronDown } from 'lucide-react';
import {
  ATMOSPHERE_PROFILES,
  CAR_PROFILES,
  VIBE_PROFILES,
  getCarProfile,
} from '../../extension/dsp/profiles.js';
import type { CarVibeSettings } from '../types/extension-dsp';

interface Props {
  settings: CarVibeSettings;
  onChange: (partial: Partial<CarVibeSettings>) => void;
}

/**
 * Exact visual and functional mirror of the shipped Chrome Extension popup:
 * strictly contains only Enable/Disable toggle, Car selection, Atmosphere
 * selection, Vibe selection, Cabin intensity slider, and Ambience volume slider.
 */
export function ExtensionPopupPreview({ settings, onChange }: Props) {
  const activeCar = getCarProfile(settings.carId);
  const intPct = Math.round(settings.intensity * 100);
  const ambPct = Math.round(settings.ambienceVolume * 100);

  return (
    <div
      className="w-full max-w-[348px] rounded-xl bg-[#0b0c0e]/95 border border-white/10 shadow-[0_28px_70px_-20px_rgba(0,0,0,0.85)] backdrop-blur-md p-[18px] flex flex-col gap-4"
      aria-label="Interactive CarVibe Chrome extension popup"
    >
      {/* 1. Header + Enable/Disable Toggle */}
      <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
        <span className="text-[16px] font-semibold tracking-[-0.02em] text-[#f4f2ec]">
          CarVibe
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={settings.enabled}
          aria-label="Toggle CarVibe audio processing"
          onClick={() => onChange({ enabled: !settings.enabled })}
          className="inline-flex items-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#d4a853] focus-visible:outline-offset-2 rounded-md"
        >
          <span
            className={`relative w-[38px] h-[22px] rounded-full border transition-colors duration-150 ${
              settings.enabled
                ? 'bg-[#d4a853]/15 border-[#d4a853]/55'
                : 'bg-[#23262c] border-white/10'
            }`}
          >
            <span
              className={`absolute top-[2px] left-[2px] w-4 h-4 rounded-full transition-transform duration-150 ease-out ${
                settings.enabled
                  ? 'translate-x-4 bg-[#d4a853]'
                  : 'translate-x-0 bg-[#8c8f96]'
              }`}
            />
          </span>
          <span
            className={`text-xs font-medium min-w-[22px] text-right ${
              settings.enabled ? 'text-[#d4a853]' : 'text-[#989aa0]'
            }`}
          >
            {settings.enabled ? 'On' : 'Off'}
          </span>
        </button>
      </div>

      {/* 2. Car Selection */}
      <div className="flex flex-col gap-2">
        <label htmlFor="preview-car-select" className="text-xs font-medium text-[#9a9da5]">
          Car
        </label>
        <div className="relative">
          <select
            id="preview-car-select"
            value={settings.carId}
            onChange={(e) => onChange({ carId: e.target.value })}
            className="w-full h-[38px] pl-3 pr-9 rounded-lg bg-[#14161a] border border-white/[0.09] text-[13px] font-medium text-[#f4f2ec] appearance-none cursor-pointer hover:bg-[#1b1e24] focus-visible:outline-none focus-visible:border-[#d4a853]/60 transition-colors"
          >
            {CAR_PROFILES.map((car) => (
              <option key={car.id} value={car.id} className="bg-[#14161a] text-[#f4f2ec]">
                {car.name}
              </option>
            ))}
          </select>
          <ChevronDown className="w-4 h-4 text-[#9a9da5] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
        <p className="text-[11.5px] text-[#9a9da5] leading-snug">
          {activeCar.character} · Simulated acoustic model
        </p>
      </div>

      {/* 3. Atmosphere Selection */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-[#9a9da5]">Atmosphere</span>
        <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Atmosphere">
          {ATMOSPHERE_PROFILES.map((atmo) => {
            const active = atmo.id === settings.atmosphereId;
            return (
              <button
                key={atmo.id}
                type="button"
                role="radio"
                aria-checked={active}
                title={atmo.description}
                onClick={() => onChange({ atmosphereId: atmo.id })}
                className={`h-8 px-2 rounded-[7px] border text-xs font-medium whitespace-nowrap truncate transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#d4a853] focus-visible:outline-offset-1 ${
                  active
                    ? 'bg-[#d4a853]/15 border-[#d4a853]/55 text-[#f4f2ec]'
                    : 'bg-[#14161a] border-white/[0.08] text-[#9a9da5] hover:bg-[#1b1e24] hover:text-[#f4f2ec]'
                }`}
              >
                {atmo.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Vibe Selection */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-[#9a9da5]">Vibe</span>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Vibe">
          {VIBE_PROFILES.map((vibe) => {
            const active = vibe.id === settings.vibeId;
            return (
              <button
                key={vibe.id}
                type="button"
                role="radio"
                aria-checked={active}
                title={vibe.description}
                onClick={() => onChange({ vibeId: vibe.id })}
                className={`flex-1 h-[30px] px-2.5 rounded-[7px] border text-[11.5px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#d4a853] focus-visible:outline-offset-1 ${
                  active
                    ? 'bg-[#d4a853]/15 border-[#d4a853]/55 text-[#f4f2ec]'
                    : 'bg-[#14161a] border-white/[0.08] text-[#9a9da5] hover:bg-[#1b1e24] hover:text-[#f4f2ec]'
                }`}
              >
                {vibe.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* 5 & 6. Master Intensity + Ambience Volume Sliders */}
      <div className="flex flex-col gap-3.5 pt-3 border-t border-white/[0.08]">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="preview-intensity" className="text-xs font-medium text-[#9a9da5]">
              Cabin intensity
            </label>
            <span className="text-xs font-mono tabular-nums text-[#f4f2ec]">{intPct}%</span>
          </div>
          <input
            id="preview-intensity"
            type="range"
            min={0}
            max={100}
            step={1}
            value={intPct}
            onChange={(e) => onChange({ intensity: Number(e.target.value) / 100 })}
            className="carvibe-range"
            style={{
              background: `linear-gradient(to right, #d4a853 0%, #d4a853 ${intPct}%, #23262c ${intPct}%, #23262c 100%)`,
            }}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="preview-ambience" className="text-xs font-medium text-[#9a9da5]">
              Ambience volume
            </label>
            <span className="text-xs font-mono tabular-nums text-[#f4f2ec]">{ambPct}%</span>
          </div>
          <input
            id="preview-ambience"
            type="range"
            min={0}
            max={100}
            step={1}
            value={ambPct}
            onChange={(e) => onChange({ ambienceVolume: Number(e.target.value) / 100 })}
            className="carvibe-range"
            style={{
              background: `linear-gradient(to right, #d4a853 0%, #d4a853 ${ambPct}%, #23262c ${ambPct}%, #23262c 100%)`,
            }}
          />
        </div>
      </div>
    </div>
  );
}
