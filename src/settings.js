/**
 * Player-chosen options from the start menu, kept between visits in
 * localStorage. Read anywhere; only the menu (ui/enemySettings.js and
 * ui/settingsScreen.js) changes them.
 */
import { ENEMY_AI } from './config.js';

const STORAGE_KEY = 'wildlands.enemySettings';
/** Bumped when the SETTINGS screen came, so its new defaults apply once. */
const SETTINGS_VERSION = 2;

function defaults() {
  return { mode: ENEMY_AI.DEFAULT_MODE, mix: { ...ENEMY_AI.DEFAULT_MIX }, chasers: ENEMY_AI.DEFAULT_CHASERS,
    droneHeights: 'low', newRouting: false, chargeIndoors: false };
}

function load() {
  const result = defaults();
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    if (['roles', 'slots', 'both', 'old'].includes(saved.mode)) result.mode = saved.mode;
    for (const role of Object.keys(result.mix)) {
      if (Number.isFinite(saved.mix?.[role])) result.mix[role] = saved.mix[role];
    }
    if (saved.version === SETTINGS_VERSION) {
      if (['old', 'low'].includes(saved.droneHeights)) result.droneHeights = saved.droneHeights;
      if (typeof saved.chargeIndoors === 'boolean') result.chargeIndoors = saved.chargeIndoors;
      if (typeof saved.newRouting === 'boolean') result.newRouting = saved.newRouting;
    }
    if (Number.isFinite(saved.chasers)) result.chasers = saved.chasers;
  } catch (error) {
    // Storage can be unavailable (private modes); the defaults are fine.
  }
  return result;
}

/**
 * mode: 'roles' | 'slots' | 'both' | 'old'; mix: role → weight; chasers:
 * attack slots; droneHeights: 'old' (ground + 4.5 m) or 'low' (ground +
 * 2.3 m, as indoors); chargeIndoors: enemies charge straight at you when both
 * are in the bunker; newRouting: chasers use the nav grid (else the old door
 * waypoints). Wave 1 always charges and uses the old waypoints.
 */
export const settings = load();

export function saveSettings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...settings, version: SETTINGS_VERSION }));
  } catch (error) {
    // Not saved, but still used for this visit.
  }
}

export function resetMix() {
  settings.mix = { ...ENEMY_AI.DEFAULT_MIX };
}
