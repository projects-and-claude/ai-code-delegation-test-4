/**
 * Owns the list of live enemies: spawning, the per-frame update shared by all
 * types, taking damage and dying. Type-specific behaviour lives in one file
 * per type, registered in ENEMY_TYPES.
 */
import { THREE } from '../lib/three.js';
import { ENEMIES, PICKUPS, WAVES } from '../config.js';
import { clamp, randomBetween } from '../util/math.js';
import { scene } from '../render/stage.js';
import { setNavTarget } from '../world/navGrid.js';
import { findSpawnPoint } from '../world/spawnPoints.js';
import { player } from '../player/player.js';
import { addTrauma } from '../player/cameraFx.js';
import { burst } from '../fx/particles.js';
import { sfx } from '../audio/sfx.js';
import { addHealthPickup } from '../items/pickups.js';
import { emit } from '../events.js';
import { moveEnemy, roleAllows, routeLayerOf } from './movement.js';
import { settings } from '../settings.js';
import { updateAttackSlots, clearAttackSlots } from './attackSlots.js';
import { createDrone, updateDrone, droneSpawnHeight } from './drone.js';
import { createWalker, updateWalker, walkerSpawnHeight, WALKER_BODY_HEIGHT } from './walker.js';

/**
 * Each type: create() → enemy object, update(enemy, dt, context),
 * spawnHeight(x, z), deathCenterHeight, explosion particle count, and how
 * high the enemy looks when facing you (0 = level, 0.5 = halfway to your eye).
 */
export const ENEMY_TYPES = {
  drone: {
    create: createDrone, update: updateDrone, spawnHeight: droneSpawnHeight,
    deathCenterHeight: 0, debris: 24, lookUpShare: 0.5,
  },
  walker: {
    create: createWalker, update: updateWalker, spawnHeight: walkerSpawnHeight,
    deathCenterHeight: WALKER_BODY_HEIGHT, debris: 40, lookUpShare: 0,
  },
};

export const enemies = [];

/**
 * Spawns an enemy of `typeName` somewhere away from the player.
 * @param role   'hunter', 'inside', 'outside' (roles mode), or null (attack slots mode)
 * @param domain where to spawn: 'inside', 'outside' or 'any'
 */
export function spawnEnemy(typeName, role = null, domain = 'any') {
  const type = ENEMY_TYPES[typeName];
  const enemy = type.create();
  enemy.role = role;
  const [x, z] = findSpawnPoint(WAVES.SPAWN_MIN_DISTANCE, player.position, domain);
  enemy.root.position.set(x, type.spawnHeight(x, z), z);
  enemy.knockback = new THREE.Vector3();
  enemy.age = randomBetween(0, 6);
  enemy.hitFlash = 0;
  enemy.isDead = false;
  // Lets a raycast hit on any part of the model find its enemy.
  enemy.root.traverse((part) => (part.userData.enemy = enemy));
  scene.add(enemy.root);
  enemies.push(enemy);
}

/** The root objects of all live enemies, for raycasting. */
export const enemyRoots = () => enemies.map((enemy) => enemy.root);

/**
 * Applies a hit.
 * @param push    knockback velocity (m/s), only x and z are used
 * @param hitPoint where to draw the sparks
 */
export function damageEnemy(enemy, amount, push, hitPoint) {
  enemy.health -= amount;
  enemy.knockback.add(push.setY(0));
  enemy.material.emissiveIntensity = 1.2;
  enemy.hitFlash = ENEMIES.HIT_FLASH;
  emit('enemyHit');
  burst(hitPoint, 0xfff27a, 3, 5, 0.07);
  sfx.hit();

  if (enemy.health <= 0 && !enemy.isDead) killEnemy(enemy);
}

function killEnemy(enemy) {
  const type = ENEMY_TYPES[enemy.type];
  enemy.isDead = true;
  scene.remove(enemy.root);
  enemies.splice(enemies.indexOf(enemy), 1);
  emit('enemyKilled', { enemy });

  const center = enemy.root.position.clone();
  center.y += type.deathCenterHeight;
  burst(center, enemy.material.color.getHex(), type.debris, 9, 0.22, 14, 1.1);
  burst(center, 0x333333, 14, 5, 0.3, -2, 1.2); // smoke drifts up
  sfx.boom();
  const distance = center.distanceTo(player.position);
  addTrauma(clamp(1 - distance / 40, 0, 0.5));

  if (Math.random() < PICKUPS.DROP_CHANCE) addHealthPickup(center.x, center.z);
}

export function updateEnemies(dt) {
  // Every enemy routes to the player; this only recomputes when the player changes cell.
  setNavTarget(player.position);
  updateAttackSlots(enemies, dt, settings.mode === 'both' ? roleAllows : () => true, routeLayerOf);
  for (const enemy of enemies) {
    const position = enemy.root.position;
    const dx = player.position.x - position.x;
    const dz = player.position.z - position.z;
    const distance = Math.hypot(dx, dz);
    enemy.age += dt;

    if (enemy.hitFlash > 0) {
      enemy.hitFlash -= dt;
      if (enemy.hitFlash <= 0) enemy.material.emissiveIntensity = 0.2;
    }

    const type = ENEMY_TYPES[enemy.type];
    type.update(enemy, dt, { dx, dz, distance });

    moveEnemy(enemy, enemy.knockback.x * dt, enemy.knockback.z * dt);
    enemy.knockback.multiplyScalar(Math.exp(-ENEMIES.KNOCKBACK_DECAY * dt));
    enemy.root.lookAt(player.position.x,
      position.y + (type.lookUpShare ? (player.position.y - position.y) * type.lookUpShare : 0),
      player.position.z);
  }
}

export function clearEnemies() {
  clearAttackSlots();
  for (const enemy of enemies) scene.remove(enemy.root);
  enemies.length = 0;
}
