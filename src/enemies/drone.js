/**
 * Drone: a hovering octahedron with a spinning ring. Outdoors it circles you
 * and lobs slow shots. Indoors it hunts you through the corridors.
 */
import { THREE } from '../lib/three.js';
import { ENEMIES, WORLD } from '../config.js';
import { randomBetween } from '../util/math.js';
import { steel, enemyEye } from '../render/materials.js';
import { terrainHeight } from '../world/terrain.js';
import {
  isInsideBunker, hasLineOfSight, routeThroughDoors, moveAvoidingWalls,
} from '../world/bunkerLayout.js';
import { player } from '../player/player.js';
import { sfx } from '../audio/sfx.js';
import { session } from '../state.js';
import { fireProjectile } from './projectiles.js';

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

/** Starting height for a drone spawned at (x, z). */
export function droneSpawnHeight(x, z) {
  return isInsideBunker(x, z, 6) ? STATS.hoverIndoors : terrainHeight(x, z) + 5;
}

/** Where the drone wants to be right now. */
function chooseGoal(drone, position, distance, canSee) {
  const target = player.position;
  const bothIndoors = isInsideBunker(target.x, target.z, 1) && isInsideBunker(position.x, position.z, 1);
  if (bothIndoors) {
    if (!canSee) {
      // Lost sight: wander in a slow circle until it finds you again.
      return { x: position.x + Math.cos(drone.age * 0.7) * 5, z: position.z + Math.sin(drone.age * 0.7) * 5 };
    }
    return distance > 5 ? { x: target.x, z: target.z } : { x: position.x, z: position.z };
  }
  const orbit = distance > 30 ? distance * 0.6 : drone.orbitRadius;
  return {
    x: target.x - Math.cos(drone.orbitAngle) * orbit,
    z: target.z - Math.sin(drone.orbitAngle) * orbit,
  };
}

function hoverHeight(drone, position) {
  if (isInsideBunker(position.x, position.z, 6)) {
    return STATS.hoverIndoors + Math.sin(drone.age * 2) * 0.3;
  }
  return Math.max(terrainHeight(position.x, position.z), WORLD.WATER_LEVEL)
    + STATS.hoverOutdoors + Math.sin(drone.age * 2) * 1.2;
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
  const goal = routeThroughDoors(position, chooseGoal(drone, position, distance, canSee));

  const height = hoverHeight(drone, position);
  const gx = goal.x - position.x;
  const gz = goal.z - position.z;
  const goalDistance = Math.hypot(gx, gz);
  if (goalDistance > 0.3) {
    const step = Math.min(goalDistance, drone.speed * dt);
    moveAvoidingWalls(position, gx / goalDistance * step, gz / goalDistance * step);
  }
  position.y += (height - position.y) * Math.min(1, dt * 3);
  drone.ring.rotation.z += dt * 4;

  drone.cooldown -= dt;
  if (drone.cooldown <= 0 && distance < STATS.shootRange && canSee) shootAtPlayer(drone, position, distance);
}
