/**
 * The menu's enemy settings: the switch between the roles, attack slots,
 * both and OLD systems, the role mix sliders, the chasers slider and the
 * route-finding and drone-height checkboxes. Changes are saved at
 * once and apply from the next PLAY.
 */
import { settings, saveSettings, resetMix } from '../settings.js';
import { byId } from '../util/dom.js';

const container = byId('enemy-settings');
const modeButtons = [...container.querySelectorAll('[data-mode]')];
const panels = [...container.querySelectorAll('[data-panel]')];
const mixSliders = [...container.querySelectorAll('[data-mix]')];
const chasersSlider = byId('chasers');
/** Checkbox id → the settings flag it controls. */
const CHECKBOXES = { 'new-routing': 'newRouting', 'new-drone-heights': 'newDroneHeights' };

/** Shows each role's share of the total as a percentage next to its slider. */
function showMixShares() {
  const total = mixSliders.reduce((sum, slider) => sum + Number(slider.value), 0);
  for (const slider of mixSliders) {
    const share = total > 0 ? Math.round((Number(slider.value) / total) * 100) : 0;
    slider.nextElementSibling.textContent = total > 0 ? share + '%' : '—';
  }
}

function showAll() {
  for (const button of modeButtons) {
    const isActive = button.dataset.mode === settings.mode;
    button.classList.toggle('active', isActive);
    button.setAttribute('aria-checked', String(isActive));
  }
  for (const panel of panels) {
    const isShown = panel.dataset.panel === settings.mode
      || (settings.mode === 'both' && panel.dataset.panel !== 'old');
    panel.style.display = isShown ? '' : 'none';
  }
  for (const slider of mixSliders) slider.value = settings.mix[slider.dataset.mix];
  chasersSlider.value = settings.chasers;
  for (const [id, flag] of Object.entries(CHECKBOXES)) byId(id).checked = settings[flag];
  chasersSlider.nextElementSibling.textContent = settings.chasers;
  showMixShares();
}

export function setUpEnemySettings() {
  for (const button of modeButtons) {
    button.addEventListener('click', () => {
      settings.mode = button.dataset.mode;
      saveSettings();
      showAll();
    });
  }
  for (const slider of mixSliders) {
    slider.addEventListener('input', () => {
      settings.mix[slider.dataset.mix] = Number(slider.value);
      saveSettings();
      showMixShares();
    });
  }
  chasersSlider.addEventListener('input', () => {
    settings.chasers = Number(chasersSlider.value);
    chasersSlider.nextElementSibling.textContent = settings.chasers;
    saveSettings();
  });
  for (const [id, flag] of Object.entries(CHECKBOXES)) {
    byId(id).addEventListener('change', (event) => {
      settings[flag] = event.target.checked;
      saveSettings();
    });
  }
  byId('mix-reset').addEventListener('click', () => {
    resetMix();
    saveSettings();
    showAll();
  });
  showAll();
}
