import { useMemo } from 'react';
import {
  CAR_PROFILES,
  computeCombinedResponseDb,
  getAtmosphereProfile,
  getCarProfile,
  getVibeProfile,
} from '../../extension/dsp/profiles.js';
import type { CarVibeSettings } from '../types/extension-dsp';

interface Props {
  settings: CarVibeSettings;
  onSelectCar: (carId: string) => void;
}

const FREQ_TICKS = [30, 60, 120, 250, 500, 1000, 2000, 4000, 8000, 16000];
const DB_TICKS = [-6, -3, 0, 3, 6];

export function CabinAcousticsSection({ settings, onSelectCar }: Props) {
  const car = getCarProfile(settings.carId);
  const vibe = getVibeProfile(settings.vibeId);
  const atmo = getAtmosphereProfile(settings.atmosphereId);

  const width = 640;
  const height = 220;
  const padL = 40;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const logMin = Math.log10(20);
  const logMax = Math.log10(20000);

  const xOf = (f: number) => padL + ((Math.log10(f) - logMin) / (logMax - logMin)) * plotW;
  const yOf = (db: number) => padT + ((8 - Math.max(-8, Math.min(8, db))) / 16) * plotH;

  const { curvePath, areaPath } = useMemo(() => {
    const pts: Array<[number, number]> = [];
    const steps = 96;
    const effIntensity = settings.enabled ? settings.intensity : 0;
    for (let i = 0; i <= steps; i++) {
      const f = Math.pow(10, logMin + (i / steps) * (logMax - logMin));
      const db = computeCombinedResponseDb(
        settings.carId,
        settings.vibeId,
        settings.atmosphereId,
        effIntensity,
        f
      );
      pts.push([xOf(f), yOf(db)]);
    }
    const line = pts.map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const baseY = yOf(0).toFixed(1);
    const area = `${line} L${pts[pts.length - 1][0].toFixed(1)},${baseY} L${pts[0][0].toFixed(1)},${baseY} Z`;
    return { curvePath: line, areaPath: area };
  }, [settings.carId, settings.vibeId, settings.atmosphereId, settings.intensity, settings.enabled]);

  return (
    <section id="acoustics" className="py-24 border-t border-white/[0.06]">
      <div className="max-w-[1200px] mx-auto px-6">
        {/* Heading */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-14">
          <div className="max-w-2xl">
            <h2 className="text-[clamp(1.75rem,3vw,2.5rem)] font-semibold tracking-[-0.025em] text-[#f4f2ec] leading-[1.15] [text-wrap:balance]">
              Six distinct cabins, not six EQ presets.
            </h2>
            <p className="mt-4 text-[15.5px] leading-[1.65] text-[#9a9da5]">
              Every vehicle pairs unequal door-speaker crossfeed, sealed cabin pressure gain, upholstery damping, and its own stereo early-reflection impulse response. All profiles are transparent simulated acoustic models tuned from cabin geometry—not manufacturer lab measurements.
            </p>
          </div>
          <p className="text-xs font-mono text-[#9a9da5] whitespace-nowrap shrink-0">
            Simulated Acoustic Models · 48 kHz Stereo IR
          </p>
        </div>

        {/* Live Transfer Curve + Top-Down Cabin Geometry */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch mb-12">
          <div className="lg:col-span-8 rounded-xl bg-[#101216] border border-white/[0.07] p-6 flex flex-col justify-between">
            <div className="flex flex-wrap items-baseline justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-semibold text-[#f4f2ec]">{car.name}</h3>
                <p className="text-xs text-[#9a9da5] mt-1">
                  {vibe.name} vibe · {atmo.name} · {settings.enabled ? `${Math.round(settings.intensity * 100)}% cabin blend` : 'Bypassed (flat reference)'}
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-[#d4a853]">
                {car.rt60Ms} ms RT60 · {car.crossfeedDelayMs.toFixed(2)} ms ITD
              </span>
            </div>

            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-auto overflow-visible"
              role="img"
              aria-label={`Simulated cabin frequency response curve for ${car.name}`}
            >
              {/* Horizontal dB gridlines */}
              {DB_TICKS.map((db) => (
                <g key={db}>
                  <line
                    x1={padL}
                    x2={width - padR}
                    y1={yOf(db)}
                    y2={yOf(db)}
                    stroke={db === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.06)'}
                    strokeDasharray={db === 0 ? undefined : '3 4'}
                  />
                  <text
                    x={padL - 8}
                    y={yOf(db) + 4}
                    textAnchor="end"
                    fill="#9a9da5"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {db > 0 ? `+${db}` : db}
                  </text>
                </g>
              ))}

              {/* Vertical frequency labels */}
              {FREQ_TICKS.map((f) => (
                <g key={f}>
                  <line
                    x1={xOf(f)}
                    x2={xOf(f)}
                    y1={padT}
                    y2={height - padB}
                    stroke="rgba(255,255,255,0.04)"
                  />
                  <text
                    x={xOf(f)}
                    y={height - 10}
                    textAnchor="middle"
                    fill="#9a9da5"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {f >= 1000 ? `${f / 1000}k` : f}
                  </text>
                </g>
              ))}

              <defs>
                <linearGradient id="carvibeCurveFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#d4a853" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#d4a853" stopOpacity="0.01" />
                </linearGradient>
              </defs>
              <path d={areaPath} fill="url(#carvibeCurveFill)" />
              <path
                d={curvePath}
                fill="none"
                stroke="#d4a853"
                strokeWidth="2.2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>

            <div className="mt-4 pt-4 border-t border-white/[0.06] flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#9a9da5]">
              <span>Cabin volume <strong className="font-mono font-normal text-[#f4f2ec] tabular-nums">{car.cabinDimensions}</strong></span>
              <span>Resonance <strong className="font-mono font-normal text-[#f4f2ec] tabular-nums">{car.cabinResonance.freq} Hz</strong></span>
              <span>Head-shadow LP <strong className="font-mono font-normal text-[#f4f2ec] tabular-nums">{car.crossfeedLpHz} Hz</strong></span>
            </div>
          </div>

          {/* Top-down Speaker Staging & Early Reflections */}
          <div className="lg:col-span-4 rounded-xl bg-[#101216] border border-white/[0.07] p-6 flex flex-col justify-between">
            <div>
              <h3 className="text-base font-semibold text-[#f4f2ec]">Speaker geometry</h3>
              <p className="text-xs text-[#9a9da5] mt-1">{car.soundSystemModel}</p>
            </div>

            <svg
              viewBox="0 0 220 220"
              className="w-full max-w-[230px] mx-auto my-3"
              role="img"
              aria-label={`Speaker layout diagram for ${car.name}`}
            >
              {/* Stylized car cabin silhouette */}
              <path
                d="M52,44 Q110,18 168,44 L178,108 L174,174 Q110,198 46,174 L42,108 Z"
                fill="rgba(255,255,255,0.025)"
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="1.25"
              />
              {/* Windshield line */}
              <path
                d="M56,64 Q110,48 164,64"
                fill="none"
                stroke="rgba(212,168,83,0.35)"
                strokeWidth="1.2"
              />

              {/* Early-reflection rays from speakers to listener */}
              {car.speakers.map((sp) => (
                <line
                  key={`ray-${sp.label}`}
                  x1={sp.x * 220}
                  y1={sp.y * 220}
                  x2={car.listener.x * 220}
                  y2={car.listener.y * 220}
                  stroke="rgba(212,168,83,0.22)"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
              ))}

              {/* Speaker nodes */}
              {car.speakers.map((sp) => (
                <g key={sp.label}>
                  <circle
                    cx={sp.x * 220}
                    cy={sp.y * 220}
                    r={sp.label === 'SUB' ? 7 : 5}
                    fill="#101216"
                    stroke="#d4a853"
                    strokeWidth="1.5"
                  />
                  <text
                    x={sp.x * 220}
                    y={sp.y * 220 + (sp.y > 0.7 ? 17 : -10)}
                    textAnchor="middle"
                    fill="#9a9da5"
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {sp.label}
                  </text>
                </g>
              ))}

              {/* Listener head marker */}
              <circle
                cx={car.listener.x * 220}
                cy={car.listener.y * 220}
                r="8"
                fill="#d4a853"
                fillOpacity="0.18"
                stroke="#f4f2ec"
                strokeWidth="1.4"
              />
              <circle cx={car.listener.x * 220} cy={car.listener.y * 220} r="2.2" fill="#f4f2ec" />
            </svg>

            <p className="text-xs text-[#9a9da5] leading-relaxed">
              Unequal left-right path delay locks vocals naturally along the windshield while preserving stereo width.
            </p>
          </div>
        </div>

        {/* Interactive 6-Car Profile Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-16">
          {CAR_PROFILES.map((item) => {
            const selected = item.id === settings.carId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectCar(item.id)}
                className={`text-left rounded-xl p-5 border transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#d4a853] ${
                  selected
                    ? 'bg-[#16191f] border-[#d4a853]/50'
                    : 'bg-[#101216] border-white/[0.07] hover:bg-[#14171d] hover:border-white/15'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[15px] font-semibold text-[#f4f2ec]">{item.name}</span>
                  <span className="text-xs font-mono tabular-nums text-[#9a9da5]">
                    {item.rt60Ms} ms
                  </span>
                </div>
                <p className="mt-1.5 text-[13px] text-[#9a9da5]">{item.character}</p>
                <p className="mt-3 text-[11.5px] text-[#9a9da5]">
                  {item.cabinDimensions} · {item.irFile}
                </p>
              </button>
            );
          })}
        </div>

        {/* Tactile Craft Photography Split */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          <figure className="rounded-xl overflow-hidden bg-[#101216] border border-white/[0.07] flex flex-col">
            <div className="aspect-[4/3] w-full overflow-hidden bg-[#14161a]">
              <img
                src="/src/assets/images/car_speaker_grille_1797742805448.jpg"
                alt="Machined brushed aluminum automotive door speaker grille in dark leather"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <figcaption className="p-5 flex-1">
              <p className="text-sm font-semibold text-[#f4f2ec]">Speaker directivity and absorption</p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#9a9da5]">
                Leather, walnut, laminated glass, and thick wool carpets absorb upper frequencies differently. Each IR models those decay curves without adding harsh hall reverb.
              </p>
            </figcaption>
          </figure>

          <figure className="rounded-xl overflow-hidden bg-[#101216] border border-white/[0.07] flex flex-col">
            <div className="aspect-[4/3] w-full overflow-hidden bg-[#14161a]">
              <img
                src="/src/assets/images/car_sport_cockpit_1797742803795.jpg"
                alt="Intimate dark sports car cockpit interior with Alcantara and carbon console"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <figcaption className="p-5 flex-1">
              <p className="text-sm font-semibold text-[#f4f2ec]">Compact cockpit vs. flagship sedan</p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#9a9da5]">
                Smaller cockpits raise cabin pressure gain higher (68–79 Hz) with tighter early reflections; long-wheelbase sedans extend deeper (38–44 Hz) with a calmer soundstage.
              </p>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
