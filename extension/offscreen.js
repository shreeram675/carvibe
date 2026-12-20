/**
 * CarVibe Offscreen Audio Processor
 *
 * Hosts the live MediaStream obtained from chrome.tabCapture and routes it
 * through the CarVibeEngine Web Audio API DSP graph with minimal latency.
 */

import { CarVibeEngine } from './dsp/carvibe-engine.js';

let audioCtx = null;
let engine = null;
let mediaStream = null;
let mediaSource = null;

async function stopActiveCapture() {
  if (mediaSource) {
    try {
      mediaSource.disconnect();
    } catch {
      // Ignore already-disconnected source
    }
    mediaSource = null;
  }

  if (mediaStream) {
    for (const track of mediaStream.getTracks()) {
      track.stop();
    }
    mediaStream = null;
  }

  if (engine) {
    engine.dispose();
    engine = null;
  }

  if (audioCtx) {
    try {
      await audioCtx.close();
    } catch {
      // Ignore close race
    }
    audioCtx = null;
  }
}

async function startCapture(streamId, settings) {
  await stopActiveCapture();

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      mandatory: {
        chromeMediaSource: 'tab',
        chromeMediaSourceId: streamId,
      },
    },
    video: false,
  });

  mediaStream = stream;
  audioCtx = new AudioContext({ latencyHint: 'interactive' });
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }

  engine = new CarVibeEngine(audioCtx, {
    assetBaseUrl: chrome.runtime.getURL('audio/'),
  });

  mediaSource = audioCtx.createMediaStreamSource(stream);
  engine.connectSource(mediaSource);
  engine.connectDestination(audioCtx.destination);
  await engine.applySettings(settings, { immediate: true });

  const [audioTrack] = stream.getAudioTracks();
  if (audioTrack) {
    audioTrack.addEventListener('ended', async () => {
      await stopActiveCapture();
      chrome.runtime.sendMessage({ type: 'CAPTURE_ENDED' }).catch(() => {});
    });
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.target !== 'offscreen') return false;

  (async () => {
    try {
      if (message.type === 'START_CAPTURE') {
        await startCapture(message.streamId, message.settings);
        sendResponse({ ok: true });
        return;
      }

      if (message.type === 'UPDATE_SETTINGS') {
        if (engine) {
          await engine.applySettings(message.settings);
        }
        sendResponse({ ok: true });
        return;
      }

      if (message.type === 'STOP_CAPTURE') {
        await stopActiveCapture();
        sendResponse({ ok: true });
        return;
      }

      sendResponse({ ok: false, error: 'Unknown offscreen action' });
    } catch (err) {
      await stopActiveCapture();
      sendResponse({
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  })();

  return true;
});
