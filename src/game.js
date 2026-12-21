/**
 * The rules of a run: starting, waves, scoring, the player taking damage,
 * and game over.
 */
import { WAVES } from './config.js';
import { settings } from './settings.js';
import { session } from './state.js';
import { on } from './events.js';
import { audioContext, sfx } from './audio/sfx.js';
import { findSpawnPoint } from './world/spawnPoints.js';
import { player, resetPlayer } from './player/player.js';
import { addTrauma } from './player/cameraFx.js';
import { resetArsenal } from './weapons/weapons.js';
import { enemies, spawnEnemy, clearEnemies } from './enemies/enemies.js';
import { assignRoles } from './enemies/roles.js';
import { clearProjectiles } from './enemies/projectiles.js';
import { addHealthPickup, clearPickups } from './items/pickups.js';
import { clearParticles } from './fx/particles.js';
import { showBanner, flashDamage } from './ui/hud.js';
import { hideOverlay, showGameOver, setSticksVisible } from './ui/overlay.js';

/**
 * Starts a fresh run. Called from the PLAY button, which also unlocks audio.
 * Camera effects, weapon cooldowns and spread aren't reset here. That
 * matches the current behaviour, where they settle within a second anyway.
 */
export function startRun() {
  // TODO: guard this for browsers without Web Audio; today a missing
  // AudioContext stops the run from starting.
  audioContext();
  clearEnemies();
  clearProjectiles();
  clearPickups();
  clearParticles();
  resetPlayer();
  session.score = 0;
  session.wave = 0;
  resetArsenal();
  session.mode = 'play';
  hideOverlay();
  setSticksVisible(true);
  startNextWave();
}

/**
 * Each enemy's role for this wave; all null in attack-slots-only and OLD
 * modes (see config.js ENEMY_AI). Wave 1 has no outside guards: hunters and
 * inside guards in the sliders' ratio, or all inside guards if both are 0.
 */
function rolesForWave(wave, count) {
  if (settings.mode === 'slots' || settings.mode === 'old') return Array(count).fill(null);
  if (wave === 1) {
    const mix = { ...settings.mix, outside: 0 };
    if (mix.hunter + mix.inside <= 0) mix.inside = 1;
    return assignRoles(count, mix);
  }
  return assignRoles(count, settings.mix);
}

function startNextWave() {
  session.wave++;
  const wave = session.wave;
  const count = WAVES.BASE + wave * WAVES.PER_WAVE;
  const roles = rolesForWave(wave, count);
  for (let i = 0; i < count; i++) {
    const isWalker = wave >= WAVES.WALKERS_FROM_WAVE && i % 3 === 2;
    const role = roles[i];
    // Wave 1 is fought in the bunker, where the run starts.
    const domain = wave === 1 ? 'inside' : role === 'inside' || role === 'outside' ? role : 'any';
    spawnEnemy(isWalker ? 'walker' : 'drone', role, domain);
  }
  if (wave > 1) {
    for (let i = 0; i < WAVES.HEALTH_PICKUPS_PER_WAVE; i++) {
      addHealthPickup(...findSpawnPoint(8, player.position));
    }
  }
  showBanner('WAVE ' + wave);
  sfx.wave();
}

function onEnemyKilled({ enemy }) {
  session.score += enemy.points;
  if (enemies.length) return;
  setTimeout(() => {
    if (session.mode === 'play') startNextWave();
  }, WAVES.DELAY_AFTER_CLEAR_MS);
}

function damagePlayer({ amount }) {
  if (session.mode !== 'play') return;
  player.health -= amount;
  player.lastHurtAt = session.clock;
  addTrauma(0.45);
  flashDamage();
  sfx.hurt();
  if (navigator.vibrate) navigator.vibrate(80);
  if (player.health <= 0) endRun();
}

function endRun() {
  player.health = 0;
  session.mode = 'over';
  setSticksVisible(false);
  if (document.exitPointerLock) document.exitPointerLock();
  setTimeout(() => showGameOver(session.score, session.wave), 900);
}

on('enemyKilled', onEnemyKilled);
on('playerHit', damagePlayer);
