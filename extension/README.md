# CarVibe — In-Car Listening Experience for Chrome

[![Download CarVibe Extension ZIP](https://img.shields.io/badge/Download-CarVibe_Extension_ZIP-d4a853?style=for-the-badge&logo=googlechrome&logoColor=0b0c0e)](./downloads/carvibe-extension.zip)

CarVibe is a lightweight, zero-dependency Google Chrome extension (Manifest V3) that transforms browser tab audio into a realistic in-car listening experience using real-time Web Audio API DSP, simulated cabin impulse responses, binaural crossfeed, and seamless local road ambience.

## Download

- **Ready-to-Install ZIP:** [`downloads/carvibe-extension.zip`](./downloads/carvibe-extension.zip)
- Contains the complete Manifest V3 extension, DSP engine, 6 stereo simulated cabin impulse responses, 7 seamless cabin ambience loops, popup UI, and extension icons.
- Works **100% offline** with zero external network calls or tracking.

## Quick Installation (Load Unpacked)

1. Download **`carvibe-extension.zip`** using the badge above.
2. Extract the ZIP archive to a permanent folder on your computer.
3. Open Google Chrome and navigate to `chrome://extensions`.
4. Enable **Developer mode** using the toggle in the top-right corner.
5. Click **Load unpacked** and select the extracted folder (the folder containing `manifest.json`).
6. Open any tab playing audio (YouTube, Spotify Web, SoundCloud, Apple Music Web, podcasts, etc.), click the **CarVibe** icon in the toolbar, and toggle **On**.

## Acoustic Profiles

> **Honest Acoustic Note:** All vehicle profiles and impulse responses included in CarVibe are **simulated acoustic models** engineered from approximate cabin dimensions, speaker geometry, and upholstery absorption characteristics—they are **not** laboratory-measured impulse responses recorded inside manufacturer vehicles.

### Cars
| Car Profile | Character | Modeled Cabin Volume | Simulated RT60 |
| --- | --- | --- | --- |
| **Mercedes S-Class** | Luxurious, spacious, refined | 2.95 × 1.56 × 1.24 m | 145 ms |
| **BMW M5** | Powerful, punchy, sporty | 2.68 × 1.50 × 1.18 m | 118 ms |
| **Lamborghini Huracan** | Aggressive, immersive | 1.86 × 1.44 × 0.98 m | 96 ms |
| **Rolls-Royce** | Quiet, soft, elegant cabin | 3.12 × 1.62 × 1.28 m | 132 ms |
| **Porsche 911** | Intimate, dynamic sports-car | 2.04 × 1.42 × 1.04 m | 88 ms |
| **Tesla Model S** | Clean, modern, spacious | 2.82 × 1.58 × 1.19 m | 156 ms |

### Atmospheres
- **Quiet cabin** — sealed parked cabin (zero ambience CPU load)
- **Highway** — smooth tire roll and aerodynamic wind at cruise
- **Rainy drive** — gentle rain tapping acoustic glass and roof
- **Heavy rain** — steady downpour softened by laminated glass
- **City drive** — muted urban wash and subtle passing traffic
- **Night drive** — low-traffic midnight cruising hush
- **Tunnel** — enclosed concrete echo send and rolling resonance
- **Windows open** — open-air breeze with reduced cabin pressure seal

### Vibes
- **Luxury** · **Bass Boost** · **Cinematic** · **Midnight** · **Audiophile**

All three dimensions (**Car**, **Atmosphere**, and **Vibe**) combine independently and transition smoothly via exponential parameter ramping with zero zipper noise.

## How the DSP Engine Works

Instead of a simple EQ preset or heavy hall reverb, CarVibe models the acoustic chain of music playing inside a car cabin:

1. **Stereo Cabin Staging & Crossfeed** — models unequal driver-to-speaker distances with interaural time delay (0.42–0.84 ms), head-shadow low-pass filtering, and a subtle dash center-fill image.
2. **Cabin Transfer & Modal Resonance** — sealed-cabin low-frequency pressure gain paired with controlled low-mid warmth, mud reduction around 325–430 Hz, and vocal presence tuning.
3. **Micro Amplifier Coloration** — subtle oversampled soft-knee waveshaping tuned per profile for natural warmth without distortion.
4. **Early-Reflection Convolution** — short stereo impulse response WAVs (`ir_*.wav`, 48 kHz 16-bit PCM) modeling windshield, side glass, roof headliner, and rear shelf reflections.
5. **Tunnel Acoustic Send** — subtle secondary bandpass-filtered delay network engaged only for the Tunnel atmosphere.
6. **Seamless Ambience Layer** — circular-crossfaded 24 kHz stereo WAV loops filtered to sit naturally behind the music, automatically fading out and idling whenever playback is paused or silent.
7. **Signal-Activity Gate** — monitors incoming tab audio RMS (with a 650 ms hold) so cabin tuning and ambience only engage while audio is actually playing.
8. **Equal-Power Intensity & Safety Limiter** — smooth wet/dry blending with a transparent limiter to protect hot tracks from clipping.

## Chrome Manifest V3 Audio Capture Notes

CarVibe uses Chrome's official **`chrome.tabCapture` + `offscreen` document** architecture—the most reliable practical approach permitted by Manifest V3:

- **User Gesture Required:** Chrome blocks silent background capture across every tab without user interaction. Click the CarVibe toolbar icon and switch it **On** to route the active tab.
- **Restricted Pages:** Chrome does not allow audio capture on system pages (`chrome://`, `edge://`, `about:`) or the Chrome Web Store.
- **DRM Streams:** Certain hardware-protected DRM video/audio streams may output silence when captured via browser APIs. Standard YouTube, Spotify Web, SoundCloud, podcasts, and HTML5 audio tabs work seamlessly.
- **Privacy:** CarVibe requests only `tabCapture`, `offscreen`, `storage`, and `activeTab`. No `<all_urls>` host permissions, no external requests, and no analytics.

## Repository Structure

```
extension/
├── manifest.json           # Chrome Manifest V3 configuration
├── background.js           # Service worker (tabCapture + settings + offscreen lifecycle)
├── offscreen.html          # Offscreen document host
├── offscreen.js            # Live MediaStream → CarVibeEngine router
├── dsp/
│   ├── profiles.js         # 6 car, 8 atmosphere, and 5 vibe simulated profiles
│   └── carvibe-engine.js   # Real-time Web Audio API DSP engine
├── popup/
│   ├── popup.html          # Minimal dark automotive popup (6 core controls)
│   ├── popup.css           # Scoped obsidian + brushed-gold theme
│   └── popup.js            # Popup state & chrome.runtime messaging
├── audio/                  # Local WAV assets (6 IRs + 7 seamless ambience loops)
├── icons/                  # PNG icons (16, 32, 48, 128 px)
└── README.md               # Extension documentation
```

## Regenerating Local Assets & Package

```bash
node scripts/generate-assets.mjs
node scripts/package-extension.mjs
```

## License

MIT
