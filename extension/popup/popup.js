import {
  ATMOSPHERE_PROFILES,
  CAR_PROFILES,
  DEFAULT_SETTINGS,
  VIBE_PROFILES,
  getCarProfile,
} from '../dsp/profiles.js';

const powerToggle = document.getElementById('powerToggle');
const powerLabel = document.getElementById('powerLabel');
const errorBanner = document.getElementById('errorBanner');
const carSelect = document.getElementById('carSelect');
const carMeta = document.getElementById('carMeta');
const atmosphereGrid = document.getElementById('atmosphereGrid');
const vibeRow = document.getElementById('vibeRow');
const intensitySlider = document.getElementById('intensitySlider');
const intensityValue = document.getElementById('intensityValue');
const ambienceSlider = document.getElementById('ambienceSlider');
const ambienceValue = document.getElementById('ambienceValue');

let state = { ...DEFAULT_SETTINGS };

function showError(msg) {
  if (!msg) {
    errorBanner.hidden = true;
    errorBanner.textContent = '';
    return;
  }
  errorBanner.textContent = msg;
  errorBanner.hidden = false;
}

function updateRangeTrack(input) {
  const pct = Number(input.value);
  input.style.background = `linear-gradient(to right, #d4a853 0%, #d4a853 ${pct}%, #23262c ${pct}%, #23262c 100%)`;
}

function renderStaticOptions() {
  carSelect.innerHTML = '';
  for (const car of CAR_PROFILES) {
    const opt = document.createElement('option');
    opt.value = car.id;
    opt.textContent = car.name;
    carSelect.appendChild(opt);
  }

  atmosphereGrid.innerHTML = '';
  for (const atmo of ATMOSPHERE_PROFILES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'option-btn';
    btn.setAttribute('role', 'radio');
    btn.dataset.id = atmo.id;
    btn.textContent = atmo.name;
    btn.title = atmo.description;
    btn.addEventListener('click', () => {
      updateSetting({ atmosphereId: atmo.id });
    });
    atmosphereGrid.appendChild(btn);
  }

  vibeRow.innerHTML = '';
  for (const vibe of VIBE_PROFILES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'option-btn';
    btn.setAttribute('role', 'radio');
    btn.dataset.id = vibe.id;
    btn.textContent = vibe.name;
    btn.title = vibe.description;
    btn.addEventListener('click', () => {
      updateSetting({ vibeId: vibe.id });
    });
    vibeRow.appendChild(btn);
  }
}

function renderState() {
  powerToggle.setAttribute('aria-checked', String(Boolean(state.enabled)));
  powerLabel.textContent = state.enabled ? 'On' : 'Off';

  carSelect.value = state.carId;
  const car = getCarProfile(state.carId);
  carMeta.textContent = `${car.character} · Simulated acoustic model`;

  for (const btn of atmosphereGrid.querySelectorAll('.option-btn')) {
    btn.setAttribute('aria-checked', String(btn.dataset.id === state.atmosphereId));
  }

  for (const btn of vibeRow.querySelectorAll('.option-btn')) {
    btn.setAttribute('aria-checked', String(btn.dataset.id === state.vibeId));
  }

  const intPct = Math.round(state.intensity * 100);
  intensitySlider.value = String(intPct);
  intensityValue.textContent = `${intPct}%`;
  updateRangeTrack(intensitySlider);

  const ambPct = Math.round(state.ambienceVolume * 100);
  ambienceSlider.value = String(ambPct);
  ambienceValue.textContent = `${ambPct}%`;
  updateRangeTrack(ambienceSlider);
}

async function sendMessage(payload) {
  return chrome.runtime.sendMessage(payload);
}

async function updateSetting(partial) {
  state = { ...state, ...partial };
  renderState();
  showError('');
  const resp = await sendMessage({ type: 'UPDATE_SETTINGS', settings: partial });
  if (resp && resp.error) {
    showError(resp.error);
  }
}

powerToggle.addEventListener('click', async () => {
  const nextEnabled = !state.enabled;
  showError('');
  powerToggle.disabled = true;
  try {
    const resp = await sendMessage({ type: 'SET_ENABLED', enabled: nextEnabled });
    if (resp && resp.ok) {
      state.enabled = Boolean(resp.enabled);
    } else {
      state.enabled = false;
      showError(resp?.error || 'Could not capture audio on this tab.');
    }
  } catch (err) {
    state.enabled = false;
    showError(err instanceof Error ? err.message : 'Capture failed.');
  } finally {
    powerToggle.disabled = false;
    renderState();
  }
});

carSelect.addEventListener('change', () => {
  updateSetting({ carId: carSelect.value });
});

intensitySlider.addEventListener('input', () => {
  const val = Number(intensitySlider.value) / 100;
  updateSetting({ intensity: val });
});

ambienceSlider.addEventListener('input', () => {
  const val = Number(ambienceSlider.value) / 100;
  updateSetting({ ambienceVolume: val });
});

async function init() {
  renderStaticOptions();
  try {
    const resp = await sendMessage({ type: 'GET_STATE' });
    if (resp && resp.ok && resp.settings) {
      state = { ...DEFAULT_SETTINGS, ...resp.settings };
    }
  } catch {
    // Fallback to defaults if opened standalone
  }
  renderState();
}

init();
