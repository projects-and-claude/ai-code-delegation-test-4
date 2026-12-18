/**
 * The player's arsenal: which gun is out, ammo, cooldowns, reloading,
 * swapping, and firing, including everything that makes a shot feel heavy.
 */
import { THREE } from '../lib/three.js';
import { WEAPONS, WEAPON_RULES, WORLD } from '../config.js';
import { clamp, randomBetween } from '../util/math.js';
import { camera } from '../render/stage.js';
import { terrainHeight } from '../world/terrain.js';
import { solidMeshes } from '../world/collision.js';
import { player } from '../player/player.js';
import { addTrauma, addRecoilDebt, addFovPunch } from '../player/cameraFx.js';
import { burst, ejectCasing } from '../fx/particles.js';
import { sfx } from '../audio/sfx.js';
import { enemyRoots, damageEnemy } from '../enemies/enemies.js';
import {
  kickViewModel, showMuzzleFlash, hideMuzzleFlashLater, showWeaponModel, updateViewModel,
} from './viewModel.js';

const WEAPON_ORDER = Object.keys(WEAPONS);

export const arsenal = {
  currentId: WEAPON_ORDER[0],
  /** Rounds left in each weapon's magazine, by weapon id. */
  ammo: Object.fromEntries(WEAPON_ORDER.map((id) => [id, WEAPONS[id].magazineSize])),
  /** Seconds until the current weapon can fire again. */
  fireCooldown: 0,
  /** Seconds of reload left, 0 when not reloading. */
  reloadRemaining: 0,
  swapRemaining: 0,
  /** Extra spread from sustained fire (radians-ish), recovering over time. */
  spreadBloom: 0,
};

export const currentWeapon = () => WEAPONS[arsenal.currentId];

/** Fresh magazines and the first weapon, for a new run. */
export function resetArsenal() {
  for (const id of WEAPON_ORDER) arsenal.ammo[id] = WEAPONS[id].magazineSize;
  arsenal.currentId = WEAPON_ORDER[0];
  arsenal.reloadRemaining = 0;
}

export function swapWeapon() {
  if (arsenal.swapRemaining > 0) return;
  const next = (WEAPON_ORDER.indexOf(arsenal.currentId) + 1) % WEAPON_ORDER.length;
  arsenal.currentId = WEAPON_ORDER[next];
  arsenal.swapRemaining = WEAPON_RULES.SWAP_SECONDS;
  arsenal.reloadRemaining = 0;
  sfx.click();
}

export function startReload() {
  const weapon = currentWeapon();
  if (arsenal.reloadRemaining || arsenal.ammo[arsenal.currentId] === weapon.magazineSize) return;
  arsenal.reloadRemaining = weapon.reloadSeconds;
  sfx.reload();
}

const raycaster = new THREE.Raycaster();
raycaster.far = WEAPON_RULES.RANGE;

/** True when the centre of the screen is on an enemy (for aim slowdown). */
export function isAimingAtEnemy() {
  raycaster.set(camera.position, new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion));
  return raycaster.intersectObjects(enemyRoots(), true).length > 0;
}

/**
 * Distance along a ray to the terrain or water surface, found by stepping
 * (cheaper than raycasting the terrain mesh). Infinity if nothing within max.
 */
function distanceToGround(origin, direction, max) {
  let t = 0.5;
  while (t < max) {
    const x = origin.x + direction.x * t;
    const y = origin.y + direction.y * t;
    const z = origin.z + direction.z * t;
    if (y < terrainHeight(x, z)) return t;
    if (y < WORLD.WATER_LEVEL) return t;
    t += t < 20 ? 0.5 : 1.2;
  }
  return Infinity;
}

/** Traces one pellet and applies its effect: damage, sparks or dust. */
function firePellet(weapon) {
  const spread = weapon.baseSpread + arsenal.spreadBloom;
  const direction = new THREE.Vector3(randomBetween(-spread, spread), randomBetween(-spread, spread), -1)
    .normalize().applyQuaternion(camera.quaternion);

  raycaster.set(camera.position, direction);
  const hits = raycaster.intersectObjects([...enemyRoots(), ...solidMeshes], true);
  const groundDistance = distanceToGround(camera.position, direction, WEAPON_RULES.RANGE);
  let hit = hits[0];
  if (hit && hit.distance > groundDistance) hit = null;

  if (hit) {
    const enemy = hit.object.userData.enemy;
    if (enemy) {
      const push = direction.clone()
        .multiplyScalar(weapon.knockback / weapon.pellets * weapon.knockbackMultiplier);
      damageEnemy(enemy, weapon.damage, push, hit.point);
    } else {
      burst(hit.point, 0x9a9081, 4, 3, 0.08); // chips off stone or bark
    }
  } else if (groundDistance < WEAPON_RULES.RANGE) {
    const impact = camera.position.clone().addScaledVector(direction, groundDistance);
    burst(impact, 0x8a6a44, weapon.dustPerMiss, 4, 0.12); // dirt kicked up
  }
}

/** The weight of a shot: camera kick, shake, gun spring, flash, shove, sound. */
function applyShotFeedback(weapon) {
  player.pitch += weapon.cameraKick * randomBetween(0.85, 1.15);
  player.yaw += randomBetween(-weapon.cameraKickYaw, weapon.cameraKickYaw);
  addRecoilDebt(weapon.cameraKick);
  addTrauma(weapon.shakeTrauma);
  addFovPunch(weapon.fovPunch);
  arsenal.spreadBloom = Math.min(WEAPON_RULES.MAX_SPREAD_BLOOM, arsenal.spreadBloom + weapon.spreadGrowth);
  kickViewModel(weapon);
  showMuzzleFlash(weapon);

  const backwards = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), player.yaw);
  player.velocity.addScaledVector(backwards, weapon.recoilPushback);

  hideMuzzleFlashLater();
  sfx[weapon.sound]();
  setTimeout(() => ejectCasing(weapon.casing), weapon.casingDelayMs);
  if (navigator.vibrate) navigator.vibrate(weapon.vibrateMs);
}

function fire() {
  const weapon = currentWeapon();
  if (arsenal.reloadRemaining || arsenal.swapRemaining > 0) return;
  if (arsenal.ammo[arsenal.currentId] <= 0) {
    startReload();
    return;
  }
  arsenal.ammo[arsenal.currentId]--;
  arsenal.fireCooldown = weapon.fireInterval;

  camera.updateMatrixWorld();
  for (let i = 0; i < weapon.pellets; i++) firePellet(weapon);
  applyShotFeedback(weapon);
}

/** Timers, firing while the trigger is held, reload, swap. */
export function updateWeapons(dt, triggerHeld) {
  const weapon = currentWeapon();
  arsenal.fireCooldown -= dt;
  arsenal.spreadBloom = Math.max(0, arsenal.spreadBloom - dt * WEAPON_RULES.SPREAD_RECOVERY_PER_SECOND);
  if (triggerHeld && arsenal.fireCooldown <= 0) fire();

  if (arsenal.reloadRemaining > 0) {
    arsenal.reloadRemaining -= dt;
    if (arsenal.reloadRemaining <= 0) {
      arsenal.reloadRemaining = 0;
      arsenal.ammo[arsenal.currentId] = weapon.magazineSize;
    }
  }
  if (arsenal.swapRemaining > 0) arsenal.swapRemaining -= dt;
  showWeaponModel(arsenal.currentId);
}

/** Pump-action slide: back then forward, starting 0.3 s after the shot. */
function pumpProgress(weapon) {
  if (!weapon.hasPumpAction || arsenal.fireCooldown <= 0) return 0;
  const t = clamp((weapon.fireInterval - arsenal.fireCooldown - 0.3) / 0.4, 0, 1);
  return Math.max(0, Math.sin(Math.PI * t));
}

/** Animates the gun in your hands for this frame. */
export function updateWeaponViewModel(dt, isSprinting) {
  const weapon = currentWeapon();
  updateViewModel(dt, {
    weaponId: arsenal.currentId,
    isSprinting,
    reloadProgress: arsenal.reloadRemaining > 0 ? 1 - arsenal.reloadRemaining / weapon.reloadSeconds : 0,
    swapRemaining: arsenal.swapRemaining,
    pumpProgress: pumpProgress(weapon),
  });
}
