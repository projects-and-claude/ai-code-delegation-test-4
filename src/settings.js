/**
 * Player-chosen options from the start menu, kept between visits in
 * localStorage. Read anywhere; only ui/enemySettings.js changes them.
 */
import { ENEMY_AI } from './config.js';

const STORAGE_KEY = 'wildlands.enemySettings';

function defaults() {
  return { mode: ENEMY_AI.DEFAULT_MODE, mix: { ...ENEMY_AI.DEFAULT_MIX }, chasers: ENEMY_AI.DEFAULT_CHASERS,
    droneHeights: 'new', newRouting: true, chargeIndoors: true };
}

function load() {
  const result = defaults();
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    if (['roles', 'slots', 'both', 'old'].includes(saved.mode)) result.mode = saved.mode;
    for (const role of Object.keys(result.mix)) {
      if (Number.isFinite(saved.mix?.[role])) result.mix[role] = saved.mix[role];
    }
    if (['new', 'old', 'low'].includes(saved.droneHeights)) result.droneHeights = saved.droneHeights;
    else if (saved.newDroneHeights === false) result.droneHeights = 'old';
    if (typeof saved.chargeIndoors === 'boolean') result.chargeIndoors = saved.chargeIndoors;
    if (typeof saved.newRouting === 'boolean') result.newRouting = saved.newRouting;
    if (Number.isFinite(saved.chasers)) result.chasers = saved.chasers;
  } catch (error) {
    // Storage can be unavailable (private modes); the defaults are fine.
  }
  return result;
}

/**
 * mode: 'roles' | 'slots' | 'both' | 'old'; mix: role → weight; chasers:
 * attack slots; droneHeights: 'new' (level flight outside), 'old' (ground + 4.5 m)
 * or 'low' (ground + 2.3 m, as indoors); chargeIndoors: enemies charge
 * straight at you when both are in the bunker (always on in wave 1);
 * newRouting: OLD mode only, nav grid (else the old door waypoints).
 */
export const settings = load();

export function saveSettings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (error) {
    // Not saved, but still used for this visit.
  }
}

export function resetMix() {
  settings.mix = { ...ENEMY_AI.DEFAULT_MIX };
}
