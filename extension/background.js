/**
 * CarVibe MV3 Service Worker
 *
 * Manages persistent settings, Chrome's tabCapture MediaStreamId grant,
 * and lifecycle of the single offscreen Web Audio DSP document.
 *
 * Platform note: Chrome Manifest V3 requires a user gesture (opening the popup
 * and enabling CarVibe on the active tab) before tabCapture can route audio.
 * Restricted pages (chrome://, Chrome Web Store, etc.) cannot be captured.
 */

import { DEFAULT_SETTINGS } from './dsp/profiles.js';

const OFFSCREEN_URL = 'offscreen.html';
const STORAGE_KEY = 'carvibe_settings';

let capturedTabId = null;
let isCapturing = false;
let creatingOffscreen = null;

async function getSettings() {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  return { ...DEFAULT_SETTINGS, ...(result[STORAGE_KEY] || {}) };
}

async function saveSettings(partial) {
  const current = await getSettings();
  const next = { ...current, ...partial };
  await chrome.storage.local.set({ [STORAGE_KEY]: next });
  return next;
}

async function hasOffscreenDocument() {
  if ('getContexts' in chrome.runtime) {
    const contexts = await chrome.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT'],
      documentUrls: [chrome.runtime.getURL(OFFSCREEN_URL)],
    });
    return contexts.length > 0;
  }
  return false;
}

async function ensureOffscreenDocument() {
  if (await hasOffscreenDocument()) return;
  if (creatingOffscreen) {
    await creatingOffscreen;
    return;
  }
  creatingOffscreen = chrome.offscreen.createDocument({
    url: OFFSCREEN_URL,
    reasons: [chrome.offscreen.Reason.USER_MEDIA, chrome.offscreen.Reason.AUDIO_PLAYBACK],
    justification: 'Process captured tab audio through the real-time CarVibe Web Audio cabin acoustics engine.',
  });
  try {
    await creatingOffscreen;
  } finally {
    creatingOffscreen = null;
  }
}

async function sendToOffscreen(message) {
  await ensureOffscreenDocument();
  return chrome.runtime.sendMessage({ target: 'offscreen', ...message });
}

function isRestrictedUrl(url = '') {
  return (
    !url ||
    url.startsWith('chrome://') ||
    url.startsWith('chrome-extension://') ||
    url.startsWith('edge://') ||
    url.startsWith('about:') ||
    url.startsWith('https://chromewebstore.google.com') ||
    url.startsWith('https://chrome.google.com/webstore')
  );
}

async function startCaptureForTab(tabId, settings) {
  const tab = await chrome.tabs.get(tabId);
  if (isRestrictedUrl(tab.url)) {
    throw new Error('Switch to a regular audio tab (Chrome blocks capture on system pages).');
  }

  await ensureOffscreenDocument();

  const streamId = await chrome.tabCapture.getMediaStreamId({
    targetTabId: tabId,
  });

  const resp = await sendToOffscreen({
    type: 'START_CAPTURE',
    streamId,
    tabId,
    settings: { ...settings, enabled: true },
  });

  if (resp && resp.error) {
    throw new Error(resp.error);
  }

  capturedTabId = tabId;
  isCapturing = true;
}

async function stopCapture() {
  if (await hasOffscreenDocument()) {
    await chrome.runtime.sendMessage({ target: 'offscreen', type: 'STOP_CAPTURE' }).catch(() => {});
  }
  capturedTabId = null;
  isCapturing = false;
}

chrome.tabs.onRemoved.addListener((tabId) => {
  if (tabId === capturedTabId) {
    stopCapture();
  }
});

// Handle toolbar/action icon click fallback or popup messaging
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.target === 'offscreen') return false;

  (async () => {
    try {
      if (message.type === 'GET_STATE') {
        const settings = await getSettings();
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        sendResponse({
          ok: true,
          settings: {
            ...settings,
            enabled: isCapturing && capturedTabId === activeTab?.id,
          },
          isCapturing,
          capturedTabId,
          activeTabId: activeTab?.id ?? null,
        });
        return;
      }

      if (message.type === 'SET_ENABLED') {
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!activeTab?.id) {
          throw new Error('No active browser tab found.');
        }

        if (message.enabled) {
          const settings = await saveSettings({ enabled: true });
          await startCaptureForTab(activeTab.id, settings);
          sendResponse({ ok: true, enabled: true, capturedTabId: activeTab.id });
        } else {
          await saveSettings({ enabled: false });
          await stopCapture();
          sendResponse({ ok: true, enabled: false, capturedTabId: null });
        }
        return;
      }

      if (message.type === 'UPDATE_SETTINGS') {
        const settings = await saveSettings(message.settings || {});
        if (isCapturing && (await hasOffscreenDocument())) {
          await chrome.runtime.sendMessage({
            target: 'offscreen',
            type: 'UPDATE_SETTINGS',
            settings,
          }).catch(() => {});
        }
        sendResponse({ ok: true, settings });
        return;
      }

      if (message.type === 'CAPTURE_ENDED') {
        capturedTabId = null;
        isCapturing = false;
        await saveSettings({ enabled: false });
        sendResponse({ ok: true });
        return;
      }

      sendResponse({ ok: false, error: 'Unknown command' });
    } catch (err) {
      sendResponse({
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  })();

  return true; // keep async response channel open
});
