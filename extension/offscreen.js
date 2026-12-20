/**
 * CarVibe Offscreen Audio Processor
 *
 * Hosts the live MediaStream obtained from chrome.tabCapture and routes it
 * through the CarVibeEngine Web Audio API DSP graph with minimal latency.
 *
 * Single source of truth for whether a tab is currently captured so MV3
 * service-worker sleep/restarts or page reloads can never leave ambience
 * running while cabin tuning is disabled.
 */

import { CarVibeEngine } from './dsp/carvibe-engine.js';

let audioCtx = null;
let engine = null;
let mediaStream = null;
let mediaSource = null;
let activeTabId = null;
let activeCapturing = false;
let lastSettings = null;
let tabReloading = false;

function getLiveAudioTrack() {
  if (!mediaStream) return null;
  const [track] = mediaStream.getAudioTracks();
  return track && track.readyState === 'live' ? track : null;
}

async function stopActiveCapture() {
  activeCapturing = false;
  activeTabId = null;
  tabReloading = false;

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

async function startCapture(streamId, tabId, settings) {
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

  lastSettings = { ...settings, enabled: true };
  engine = new CarVibeEngine(audioCtx, {
    assetBaseUrl: chrome.runtime.getURL('audio/'),
    autoGate: true,
  });

  mediaSource = audioCtx.createMediaStreamSource(stream);
  engine.connectSource(mediaSource);
  engine.connectDestination(audioCtx.destination);
  await engine.applySettings(lastSettings, { immediate: true });

  activeTabId = tabId ?? null;
  activeCapturing = true;
  tabReloading = false;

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
      if (message.type === 'GET_STATUS') {
        const track = getLiveAudioTrack();
        const isLive = Boolean(activeCapturing && engine && audioCtx && track);
        if (!isLive && activeCapturing) {
          await stopActiveCapture();
        }
        sendResponse({
          ok: true,
          isCapturing: isLive,
          tabId: isLive ? activeTabId : null,
          ctxState: audioCtx?.state ?? 'closed',
        });
        return;
      }

      if (message.type === 'START_CAPTURE') {
        await startCapture(message.streamId, message.tabId, message.settings);
        sendResponse({ ok: true, isCapturing: true, tabId: activeTabId });
        return;
      }

      if (message.type === 'UPDATE_SETTINGS') {
        const merged = { ...(lastSettings || {}), ...(message.settings || {}) };
        // Never allow a stale enabled:false from a restarted worker to disable tuning
        // while the offscreen document is actively capturing a live tab.
        if (activeCapturing && engine && getLiveAudioTrack()) {
          lastSettings = { ...merged, enabled: !tabReloading };
          if (audioCtx && audioCtx.state === 'suspended') {
            await audioCtx.resume().catch(() => {});
          }
          await engine.applySettings(lastSettings);
        } else {
          lastSettings = merged;
        }
        sendResponse({ ok: true, isCapturing: activeCapturing, tabId: activeTabId });
        return;
      }

      if (message.type === 'SET_TAB_RELOADING') {
        if (!activeCapturing || !engine || !getLiveAudioTrack()) {
          await stopActiveCapture();
          sendResponse({ ok: true, isCapturing: false, ended: true });
          return;
        }

        tabReloading = Boolean(message.reloading);
        if (message.settings) {
          lastSettings = { ...lastSettings, ...message.settings };
        }

        if (tabReloading) {
          // Put both ambience and DSP tuning on quiet standby while the page reloads
          await engine.applySettings({ ...lastSettings, enabled: false }, { immediate: true });
          sendResponse({ ok: true, isCapturing: true, tabReloading: true });
        } else {
          // Page finished reloading: ensure context is running and re-engage full tuning
          // (autoGate still keeps ambience silent until reloaded page actually plays audio)
          if (audioCtx && audioCtx.state === 'suspended') {
            await audioCtx.resume().catch(() => {});
          }
          lastSettings = { ...lastSettings, enabled: true };
          engine.setPlaybackActive(null); // confirm automatic RMS activity gating is active
          await engine.applySettings(lastSettings, { immediate: true });
          sendResponse({ ok: true, isCapturing: true, tabReloading: false });
        }
        return;
      }

      if (message.type === 'STOP_CAPTURE') {
        await stopActiveCapture();
        sendResponse({ ok: true, isCapturing: false });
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
