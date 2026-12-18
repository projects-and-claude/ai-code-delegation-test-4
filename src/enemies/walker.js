/**
 * Walker: a heavy four-legged charger. It runs straight at you, rams you,
 * and shakes the ground as it gets close.
 */
import { THREE } from '../lib/three.js';
import { ENEMIES, WORLD } from '../config.js';
import { randomBetween } from '../util/math.js';
import { darkMetal, enemyEye, boxMesh } from '../render/materials.js';
import { terrainHeight } from '../world/terrain.js';
import { routeThroughDoors, moveAvoidingWalls } from '../world/bunkerLayout.js';
import { player, shovePlayer } from '../player/player.js';
import { addTrauma } from '../player/cameraFx.js';
import { session } from '../state.js';
import { emit } from '../events.js';

const STATS = ENEMIES.walker;

/** The walker's body centre is this high above its feet. */
export const WALKER_BODY_HEIGHT = 1.9;

const LEG_SPOTS = [[-0.7, 0.6], [0.7, 0.6], [-0.7, -0.6], [0.7, -0.6]];

export function createWalker() {
  const root = new THREE.Group();
  const color = new THREE.Color().setHSL(0.03 + randomBetween(0, 0.05), 0.65, 0.45);
  const material = new THREE.MeshLambertMaterial(
    { color, emissive: color, emissiveIntensity: 0.15, flatShading: true });

  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), material);
  body.scale.set(1.15, 0.85, 1.4);
  body.position.y = WALKER_BODY_HEIGHT;
  root.add(body);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), enemyEye);
  eye.position.set(0, 2, 1.25);
  root.add(eye);

  // Each leg hangs from a hip pivot so it can swing.
  const legs = [];
  for (const [x, z] of LEG_SPOTS) {
    const hip = new THREE.Group();
    hip.position.set(x, 1.6, z);
    hip.add(boxMesh(0.22, 1.6, 0.22, darkMetal, 0, -0.8, 0));
    root.add(hip);
    legs.push(hip);
  }
  root.traverse((part) => (part.castShadow = true));

  return {
    root, material, legs, type: 'walker',
    health: STATS.health, speed: STATS.speed, cooldown: 0, points: STATS.points,
  };
}

export function walkerSpawnHeight(x, z) {
  return terrainHeight(x, z);
}

/** @param context { dx, dz, distance } offset and horizontal metres to the player */
export function updateWalker(walker, dt, context) {
  const position = walker.root.position;
  const { dx, dz, distance } = context;

  const speed = walker.speed + session.wave * 0.2;
  const goal = routeThroughDoors(position, { x: player.position.x, z: player.position.z });
  const gx = goal.x - position.x;
  const gz = goal.z - position.z;
  const goalDistance = Math.hypot(gx, gz);
  if (distance > 1.8 && goalDistance > 0.1) {
    moveAvoidingWalls(position, gx / goalDistance * speed * dt, gz / goalDistance * speed * dt);
  }
  position.y = Math.max(terrainHeight(position.x, position.z), WORLD.WATER_LEVEL - 1);

  // Diagonal legs move together, like a trotting animal.
  walker.legs.forEach((hip, i) => {
    hip.rotation.x = Math.sin(walker.age * 9 + (i % 2 ? 0 : Math.PI) + (i > 1 ? Math.PI : 0)) * 0.6;
  });

  walker.cooldown -= dt;
  if (distance < STATS.meleeRange && walker.cooldown <= 0) {
    walker.cooldown = STATS.meleeCooldown;
    emit('playerHit', { amount: STATS.meleeDamage });
    shovePlayer(new THREE.Vector3(dx / distance, 0, dz / distance).multiplyScalar(STATS.meleeShove));
  }
  // Footsteps rumble the camera when it's close.
  if (distance < 25 && Math.random() < dt * 0.6) addTrauma(0.04);
}
