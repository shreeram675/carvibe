/**
 * CarVibe MV3 Service Worker
 *
 * Manages persistent settings, Chrome's tabCapture MediaStreamId grant,
 * and lifecycle of the single offscreen Web Audio DSP document.
 *
 * Persists live capture metadata in chrome.storage.session AND verifies live
 * status directly with the offscreen document so MV3 service-worker restarts
 * or tab reloads never disable cabin tuning or leave orphaned ambience playing.
 */

import { DEFAULT_SETTINGS } from './dsp/profiles.js';

const OFFSCREEN_URL = 'offscreen.html';
const STORAGE_KEY = 'carvibe_settings';
const SESSION_KEY = 'carvibe_session';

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

async function getSession() {
  try {
    const result = await chrome.storage.session.get(SESSION_KEY);
    return result[SESSION_KEY] || { isCapturing: false, capturedTabId: null };
  } catch {
    return { isCapturing: false, capturedTabId: null };
  }
}

async function saveSession(state) {
  try {
    await chrome.storage.session.set({ [SESSION_KEY]: state });
  } catch {
    // Ignore session storage errors in older contexts
  }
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

async function getLiveCaptureState() {
  if (!(await hasOffscreenDocument())) {
    const session = await getSession();
    if (session.isCapturing) {
      await saveSession({ isCapturing: false, capturedTabId: null });
    }
    return { isCapturing: false, capturedTabId: null };
  }

  try {
    const status = await chrome.runtime.sendMessage({
      target: 'offscreen',
      type: 'GET_STATUS',
    });
    const next = {
      isCapturing: Boolean(status?.isCapturing),
      capturedTabId: status?.isCapturing ? (status.tabId ?? null) : null,
    };
    await saveSession(next);
    return next;
  } catch {
    await saveSession({ isCapturing: false, capturedTabId: null });
    return { isCapturing: false, capturedTabId: null };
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

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function closeOffscreenSafely() {
  if (await hasOffscreenDocument()) {
    try {
      await chrome.offscreen.closeDocument();
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

async function stopCapture() {
  let hadDoc = false;
  if (await hasOffscreenDocument()) {
    hadDoc = true;
    await chrome.runtime.sendMessage({ target: 'offscreen', type: 'STOP_CAPTURE' }).catch(() => {});
    // Closing the offscreen document guarantees Chrome releases the tabCapture stream lock
    // and halts all Web Audio ambience loops immediately.
    await closeOffscreenSafely();
  }
  await saveSession({ isCapturing: false, capturedTabId: null });
  return hadDoc;
}

async function startCaptureForTab(tabId, settings) {
  const tab = await chrome.tabs.get(tabId);
  if (isRestrictedUrl(tab.url)) {
    throw new Error('Switch to a regular audio tab (Chrome blocks capture on system pages).');
  }

  // If this exact tab is already actively captured in the offscreen document,
  // re-sync tuning cleanly instead of calling getMediaStreamId twice.
  const liveState = await getLiveCaptureState();
  if (liveState.isCapturing && liveState.capturedTabId === tabId) {
    await chrome.runtime.sendMessage({
      target: 'offscreen',
      type: 'SET_TAB_RELOADING',
      reloading: false,
      settings: { ...settings, enabled: true },
    }).catch(() => {});
    await saveSession({ isCapturing: true, capturedTabId: tabId });
    return;
  }

  // Otherwise release any existing capture and close the offscreen doc so Chrome
  // drops the previous stream lock before we request a fresh MediaStreamId.
  const hadPreviousDoc = await stopCapture();
  if (hadPreviousDoc) {
    await delay(140);
  }

  let streamId;
  try {
    streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('active stream')) {
      // Force-clear any lingering offscreen document and retry once after brief settle
      await closeOffscreenSafely();
      await delay(250);
      try {
        streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId });
      } catch {
        throw new Error('Reload this tab once (an older capture stream is still active), then toggle On.');
      }
    } else {
      throw err;
    }
  }

  await ensureOffscreenDocument();

  const resp = await sendToOffscreen({
    type: 'START_CAPTURE',
    streamId,
    tabId,
    settings: { ...settings, enabled: true },
  });

  if (resp && resp.error) {
    await stopCapture();
    throw new Error(resp.error);
  }

  await saveSession({ isCapturing: true, capturedTabId: tabId });
}

// Keep capture synced when a captured tab reloads or closes
chrome.tabs.onRemoved.addListener(async (tabId) => {
  const state = await getLiveCaptureState();
  if (state.isCapturing && state.capturedTabId === tabId) {
    await stopCapture();
  }
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
  if (changeInfo.status !== 'loading' && changeInfo.status !== 'complete') return;

  const state = await getLiveCaptureState();
  if (!state.isCapturing || state.capturedTabId !== tabId) return;

  const settings = await getSettings();
  const resp = await chrome.runtime.sendMessage({
    target: 'offscreen',
    type: 'SET_TAB_RELOADING',
    reloading: changeInfo.status === 'loading',
    settings,
  }).catch(() => null);

  if (!resp || resp.ended || !resp.isCapturing) {
    await saveSession({ isCapturing: false, capturedTabId: null });
    await saveSettings({ enabled: false });
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.target === 'offscreen') return false;

  (async () => {
    try {
      if (message.type === 'GET_STATE') {
        const [settings, liveState, activeTabs] = await Promise.all([
          getSettings(),
          getLiveCaptureState(),
          chrome.tabs.query({ active: true, currentWindow: true }),
        ]);
        const activeTab = activeTabs[0];
        const isActiveHere = liveState.isCapturing && liveState.capturedTabId === activeTab?.id;
        sendResponse({
          ok: true,
          settings: {
            ...settings,
            enabled: isActiveHere,
          },
          isCapturing: liveState.isCapturing,
          capturedTabId: liveState.capturedTabId,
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
        // Always check real offscreen state instead of relying on ephemeral worker memory
        const [liveState, activeTabs] = await Promise.all([
          getLiveCaptureState(),
          chrome.tabs.query({ active: true, currentWindow: true }),
        ]);
        const isActiveHere = liveState.isCapturing && liveState.capturedTabId === activeTabs[0]?.id;
        if (liveState.isCapturing) {
          await chrome.runtime.sendMessage({
            target: 'offscreen',
            type: 'UPDATE_SETTINGS',
            settings,
          }).catch(() => {});
        }
        sendResponse({ ok: true, settings: { ...settings, enabled: isActiveHere } });
        return;
      }

      if (message.type === 'CAPTURE_ENDED') {
        await saveSession({ isCapturing: false, capturedTabId: null });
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
