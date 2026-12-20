/** The in-game HUD: score line, health bar, weapon and ammo, crosshair, banner. */
import { byId } from '../util/dom.js';
import { session } from '../state.js';
import { on } from '../events.js';
import { player } from '../player/player.js';
import { cameraFx } from '../player/cameraFx.js';
import { arsenal, currentWeapon } from '../weapons/weapons.js';
import { enemies } from '../enemies/enemies.js';
import { drawRadar } from './radar.js';

const el = {
  score: byId('score'),
  wave: byId('wave'),
  enemiesLeft: byId('enemies-left'),
  health: byId('health-fill'),
  weapon: byId('weapon'),
  crosshair: byId('crosshair'),
  crosshairArms: [...byId('crosshair').children].slice(0, 4),
  vignette: byId('damage-vignette'),
  banner: byId('banner'),
};

/**
 * Writes a text or style value only when it changed. Rewriting an unchanged
 * value still makes the browser redo style and layout work every frame.
 */
const lastWritten = new Map();
function write(element, key, value, apply) {
  const id = element.id + ':' + key;
  if (lastWritten.get(id) === value) return;
  lastWritten.set(id, value);
  apply(value);
}
const setText = (element, text) => write(element, 'text', text, (v) => (element.textContent = v));
const setStyle = (element, property, value) =>
  write(element, property, value, (v) => (element.style[property] = v));

/** Seconds the crosshair stays red after a hit. */
let hitMarkerTime = 0;
on('enemyHit', () => (hitMarkerTime = 0.12));

let bannerTimer;
/** Shows big centred text (like "WAVE 3") that fades after a moment. */
export function showBanner(text) {
  el.banner.textContent = text;
  el.banner.style.opacity = 1;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => (el.banner.style.opacity = 0), 1600);
}

/** Flashes the red edge; it stays faintly red while health is low. */
export function flashDamage() {
  el.vignette.style.opacity = 1;
  setTimeout(() => (el.vignette.style.opacity = player.health < 30 ? 0.5 : 0), 160);
}

function healthColor(health) {
  if (health > 50) return '#4ef08a';
  if (health > 25) return '#ffcf4d';
  return '#ff4d3d';
}

let lastCrosshairGap = null;

/** Redraws the HUD. Call once per frame during play. */
export function updateHud(dt) {
  hitMarkerTime -= dt;
  const weapon = currentWeapon();

  setText(el.score, 'Score ' + session.score);
  setText(el.wave, 'Wave ' + session.wave);
  setText(el.enemiesLeft, enemies.length + ' left');
  setStyle(el.health, 'width', player.health + '%');
  setStyle(el.health, 'background', healthColor(player.health));
  const ammo = arsenal.reloadRemaining ? 'RELOADING…' : arsenal.ammo[arsenal.currentId] + ' / ' + weapon.magazineSize;
  setText(el.weapon, weapon.label + '  ' + ammo);

  // The crosshair opens up with spread and with each shot's FOV punch.
  const gap = 8 + (arsenal.spreadBloom + weapon.baseSpread) * 260 + cameraFx.fovPunch * 2;
  if (lastCrosshairGap !== gap) {
    lastCrosshairGap = gap;
    el.crosshairArms.forEach((arm, i) => {
      const angle = i * Math.PI / 2;
      arm.style.transform = `translate(${Math.sin(angle) * gap}px,${-Math.cos(angle) * gap}px) rotate(${angle}rad)`;
    });
  }
  el.crosshair.classList.toggle('hit', hitMarkerTime > 0);

  drawRadar();
}
