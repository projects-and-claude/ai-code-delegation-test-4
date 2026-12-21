/**
 * Drone: a hovering octahedron with a spinning ring. Outdoors it circles you
 * and lobs slow shots. Indoors it hunts you through the corridors.
 */
import { THREE } from '../lib/three.js';
import { ENEMIES, ENEMY_AI, WORLD, BUNKER } from '../config.js';
import { clamp, randomBetween } from '../util/math.js';
import { steel, enemyEye } from '../render/materials.js';
import { terrainHeight } from '../world/terrain.js';
import { isInsideBunker, hasLineOfSight } from '../world/bunkerLayout.js';
import { player } from '../player/player.js';
import { sfx } from '../audio/sfx.js';
import { session } from '../state.js';
import { fireProjectile } from './projectiles.js';
import { moveEnemy, routeToPlayer, canGoStraightTo, chooseIntent, usesLegacyRouting, shouldCharge } from './movement.js';
import { legacyDroneGoal } from './legacyMovement.js';
import { settings } from '../settings.js';
import { patrolGoal, resetPatrol } from './patrol.js';

const STATS = ENEMIES.drone;

/** Builds a drone. The random calls happen in a fixed order: keep it. */
export function createDrone() {
  const root = new THREE.Group();
  const color = new THREE.Color().setHSL(0.75 + randomBetween(-0.05, 0.05), 0.6, 0.5);
  const material = new THREE.MeshLambertMaterial(
    { color, emissive: color, emissiveIntensity: 0.2, flatShading: true });

  const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), material);
  body.scale.y = 0.7;
  root.add(body);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 6, 16), steel);
  ring.rotation.x = Math.PI / 2;
  root.add(ring);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), enemyEye);
  eye.position.z = 0.6;
  root.add(eye);
  root.traverse((part) => (part.castShadow = true));

  return {
    root,
    material,
    ring,
    type: 'drone',
    health: STATS.health,
    speed: STATS.speed,
    cooldown: randomBetween(STATS.firstShotMin, STATS.firstShotMax),
    orbitAngle: randomBetween(0, 6.28),
    orbitDirection: Math.random() < 0.5 ? 1 : -1,
    orbitRadius: randomBetween(STATS.orbitMin, STATS.orbitMax),
    points: STATS.points,
  };
}

/** LOW drone heights: indoor height everywhere, kept above the ground outside. */
function lowHeight(x, z) {
  if (isInsideBunker(x, z)) return STATS.hoverIndoors;
  return Math.max(terrainHeight(x, z), WORLD.WATER_LEVEL) + STATS.hoverIndoors;
}

/** Starting height for a drone spawned at (x, z). */
export function droneSpawnHeight(x, z) {
  if (settings.droneHeights === 'low') return lowHeight(x, z);
  if (settings.droneHeights === 'old') {
    return isInsideBunker(x, z, 6) ? STATS.hoverIndoors : terrainHeight(x, z) + 5;
  }
  return flightHeight(x, z);
}

/**
 * Where a drone flies at (x, z), without the bob. Indoors and in doorways:
 * low, under the roof. Outdoors: one fixed height, rising only over hills
 * taller than it. In between, a smooth S-curve, so crossing the boundary
 * looks like a climb or a descent rather than a jump.
 */
function flightHeight(x, z) {
  const outdoors = Math.max(STATS.cruiseHeight,
    Math.max(terrainHeight(x, z), WORLD.WATER_LEVEL) + STATS.groundClearance);
  const metresOutside = Math.max(Math.abs(x), Math.abs(z)) - BUNKER.HALF_SIZE;
  const t = clamp((metresOutside - STATS.transitionStart) / STATS.transitionLength, 0, 1);
  return STATS.hoverIndoors + (outdoors - STATS.hoverIndoors) * t * t * (3 - 2 * t);
}

/** Circling points closer than this to the bunker are moved out, so drones circling you outside don't dive in and out of it. */
const ORBIT_BUNKER_MARGIN = 6;

/** Moves an outdoor point that's too close to the bunker out past its nearest side. */
function keepOutsideBunker(point) {
  if (!isInsideBunker(point.x, point.z, ORBIT_BUNKER_MARGIN)) return point;
  const edge = BUNKER.HALF_SIZE + ORBIT_BUNKER_MARGIN;
  if (Math.abs(point.x) > Math.abs(point.z)) return { x: Math.sign(point.x) * edge, z: point.z };
  return { x: point.x, z: Math.sign(point.z || 1) * edge };
}

/**
 * Where the drone wants to be right now.
 * Player inside: hunt them through the doors and corridors, and hover once
 * close with a clear view. Player outside: circle them, staying outdoors.
 */
function chooseGoal(drone, position, distance, canSee) {
  if (shouldCharge(drone)) {
    // Both in the bunker: straight at you, holding once close with a clear view.
    if (canSee && distance <= 5) return { x: position.x, z: position.z };
    return { x: player.position.x, z: player.position.z };
  }
  if (usesLegacyRouting()) return legacyDroneGoal(drone, position, distance, canSee);
  const target = player.position;
  if (isInsideBunker(target.x, target.z, 1)) {
    if (canSee && distance <= 5) return { x: position.x, z: position.z };
    return routeToPlayer(drone);
  }
  // Still inside while you're out: find the way out first.
  if (isInsideBunker(position.x, position.z, 1)) return routeToPlayer(drone);

  const orbit = distance > 30 ? distance * 0.6 : drone.orbitRadius;
  const goal = keepOutsideBunker({
    x: target.x - Math.cos(drone.orbitAngle) * orbit,
    z: target.z - Math.sin(drone.orbitAngle) * orbit,
  });
  // The bunker is in the way: go around it towards you instead.
  return canGoStraightTo(drone, goal) ? goal : routeToPlayer(drone);
}

function hoverHeight(drone, position) {
  if (settings.droneHeights === 'low') return lowHeight(position.x, position.z) + Math.sin(drone.age * 2) * 0.3;
  if (settings.droneHeights === 'old') {
    // The old heights: low near the bunker, a set height above the ground elsewhere.
    if (isInsideBunker(position.x, position.z, 6)) return STATS.hoverIndoors + Math.sin(drone.age * 2) * 0.3;
    return Math.max(terrainHeight(position.x, position.z), WORLD.WATER_LEVEL)
      + STATS.hoverOutdoors + Math.sin(drone.age * 2) * 1.2;
  }
  return flightHeight(position.x, position.z) + Math.sin(drone.age * 2) * STATS.hoverBob;
}

function shootAtPlayer(drone, position, distance) {
  const wave = session.wave;
  drone.cooldown = randomBetween(STATS.shotIntervalMin, STATS.shotIntervalMax) - Math.min(1, wave * 0.08);
  // Aim a little ahead of where you're running.
  const target = player.position;
  const velocity = player.velocity;
  const aim = new THREE.Vector3(target.x + velocity.x * 0.3, target.y - 0.4, target.z + velocity.z * 0.3)
    .sub(position).normalize();
  fireProjectile(position.clone(), aim.multiplyScalar(STATS.shotSpeed + wave), STATS.shotDamage);
  if (distance < 40) sfx.zap();
}

/** @param context { distance } horizontal metres to the player */
export function updateDrone(drone, dt, context) {
  const position = drone.root.position;
  const { distance } = context;

  drone.orbitAngle += dt * STATS.orbitTurnRate * drone.orbitDirection;
  const canSee = hasLineOfSight(position, player.position);
  const intent = chooseIntent(drone);
  let goal;
  if (intent === 'chase') {
    resetPatrol(drone);
    goal = chooseGoal(drone, position, distance, canSee);
  } else if (intent === 'hold') {
    goal = { x: position.x, z: position.z };
  } else {
    goal = patrolGoal(drone);
  }
  const speed = drone.speed * (intent === 'patrol' ? ENEMY_AI.PATROL_SPEED_SHARE : 1);

  const height = hoverHeight(drone, position);
  const gx = goal.x - position.x;
  const gz = goal.z - position.z;
  const goalDistance = Math.hypot(gx, gz);
  if (goalDistance > 0.3) {
    const step = Math.min(goalDistance, speed * dt);
    moveEnemy(drone, gx / goalDistance * step, gz / goalDistance * step);
  }
  position.y += (height - position.y) * Math.min(1, dt * 3);
  drone.ring.rotation.z += dt * 4;

  drone.cooldown -= dt;
  // Patrolling drones leave the player alone.
  if (intent !== 'patrol' && drone.cooldown <= 0 && distance < STATS.shootRange && canSee) {
    shootAtPlayer(drone, position, distance);
  }
}
