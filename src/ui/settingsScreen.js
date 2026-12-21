/**
 * The SETTINGS screen: options that apply in every enemy mode (drone height,
 * charging in the bunker, route-finding). It replaces the menu while open,
 * over the same background. Changes are saved at once and apply from the
 * next PLAY.
 */
import { settings, saveSettings } from '../settings.js';
import { byId } from '../util/dom.js';

const menu = byId('menu');
const screen = byId('settings-screen');
const heightButtons = [...screen.querySelectorAll('[data-height]')];
/** Checkbox id → the settings flag it controls. */
const CHECKBOXES = { 'charge-indoors': 'chargeIndoors', 'new-routing': 'newRouting' };

function showAll() {
  for (const button of heightButtons) {
    const isActive = button.dataset.height === settings.droneHeights;
    button.classList.toggle('active', isActive);
    button.setAttribute('aria-checked', String(isActive));
  }
  for (const [id, flag] of Object.entries(CHECKBOXES)) byId(id).checked = settings[flag];
}

function open() {
  showAll();
  menu.classList.add('hidden');
  screen.classList.remove('hidden');
}

function close() {
  screen.classList.add('hidden');
  menu.classList.remove('hidden');
}

export function setUpSettingsScreen() {
  byId('settings-button').addEventListener('click', open);
  byId('settings-back').addEventListener('click', close);
  for (const button of heightButtons) {
    button.addEventListener('click', () => {
      settings.droneHeights = button.dataset.height;
      saveSettings();
      showAll();
    });
  }
  for (const [id, flag] of Object.entries(CHECKBOXES)) {
    byId(id).addEventListener('change', (event) => {
      settings[flag] = event.target.checked;
      saveSettings();
    });
  }
  showAll();
}
