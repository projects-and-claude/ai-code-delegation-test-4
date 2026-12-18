/** Enemy shots: glowing orange balls that fly straight until they hit something. */
import { THREE } from '../lib/three.js';
import { ENEMIES, BUNKER } from '../config.js';
import { scene } from '../render/stage.js';
import { terrainHeight } from '../world/terrain.js';
import { isBunkerWall, isInsideBunker } from '../world/bunkerLayout.js';
import { player } from '../player/player.js';
import { burst } from '../fx/particles.js';
import { emit } from '../events.js';

const geometry = new THREE.SphereGeometry(0.22, 8, 6);
const material = new THREE.MeshBasicMaterial({ color: 0xff7a3d, fog: false });

let projectiles = [];

/** Launches a shot from `from` with `velocity` (m/s) that deals `damage`. */
export function fireProjectile(from, velocity, damage) {
  const shot = new THREE.Mesh(geometry, material);
  shot.position.copy(from);
  shot.userData = { velocity, damage, age: 0 };
  scene.add(shot);
  projectiles.push(shot);
}

function hitsPlayer(position) {
  const p = player.position;
  return Math.hypot(position.x - p.x, position.z - p.z) < 0.7
    && position.y > p.y - 1.9 && position.y < p.y + 0.3;
}

function hitsWorld(shot) {
  const { x, y, z } = shot.position;
  return shot.userData.age > ENEMIES.PROJECTILE_LIFETIME
    || y < terrainHeight(x, z)
    || isBunkerWall(x, z)
    || (isInsideBunker(x, z) && y > BUNKER.WALL_HEIGHT);
}

export function updateProjectiles(dt) {
  projectiles = projectiles.filter((shot) => {
    shot.position.addScaledVector(shot.userData.velocity, dt);
    shot.userData.age += dt;

    if (hitsPlayer(shot.position)) {
      emit('playerHit', { amount: shot.userData.damage });
      scene.remove(shot);
      return false;
    }
    if (hitsWorld(shot)) {
      burst(shot.position, 0xff7a3d, 4, 3, 0.08);
      scene.remove(shot);
      return false;
    }
    return true;
  });
}

export function clearProjectiles() {
  for (const shot of projectiles) scene.remove(shot);
  projectiles = [];
}
