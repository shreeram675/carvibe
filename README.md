# CarVibe — In-Car Listening Experience for Chrome

[![Download CarVibe Extension ZIP](https://img.shields.io/badge/Download-CarVibe_Extension_ZIP-d4a853?style=for-the-badge&logo=googlechrome&logoColor=0b0c0e)](./public/downloads/carvibe-extension.zip)

CarVibe transforms browser audio into a realistic in-car listening experience using real-time Web Audio API DSP, simulated stereo cabin impulse responses, binaural crossfeed, and seamless road ambience.

## Download Ready-to-Install Extension

- **ZIP Archive:** [`public/downloads/carvibe-extension.zip`](./public/downloads/carvibe-extension.zip) (also served at `/downloads/carvibe-extension.zip` in the web audition studio)
- **Contents:** Complete Chrome Manifest V3 extension source, 6 simulated stereo cabin IR WAVs, 7 seamless looping ambience WAVs, icons, and README.

## Install in Google Chrome

1. Download and extract **`carvibe-extension.zip`**.
2. Open `chrome://extensions` in Google Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the extracted folder containing `manifest.json`.
5. Play audio in any regular browser tab, open **CarVibe**, and toggle **On**.

## Interactive Web Audition Studio

This repository also includes a live web studio powered by the exact same `CarVibeEngine` Web Audio DSP module and local `.wav` assets so you can audition every car, atmosphere, and vibe immediately in the browser before installing—using either built-in synthesized demo tracks or any local MP3/WAV/OGG file.

See [`extension/README.md`](./extension/README.md) for the full acoustic specification and Chrome Manifest V3 audio capture details.
