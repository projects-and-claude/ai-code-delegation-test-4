/** Green health crosses that spin on the ground until you walk into them. */
import { THREE } from '../lib/three.js';
import { PICKUPS, PLAYER } from '../config.js';
import { scene } from '../render/stage.js';
import { boxMesh } from '../render/materials.js';
import { terrainHeight } from '../world/terrain.js';
import { player, healPlayer } from '../player/player.js';
import { sfx } from '../audio/sfx.js';

export let pickups = [];

export function addHealthPickup(x, z) {
  const material = new THREE.MeshBasicMaterial({ color: 0x4ef08a });
  const cross = new THREE.Group();
  cross.add(boxMesh(0.6, 0.2, 0.2, material, 0, 0, 0), boxMesh(0.2, 0.6, 0.2, material, 0, 0, 0));
  cross.position.set(x, terrainHeight(x, z) + 1, z);
  scene.add(cross);
  pickups.push(cross);
}

export function updatePickups(dt, clock) {
  pickups = pickups.filter((cross) => {
    cross.rotation.y += dt * 2;
    cross.position.y += Math.sin(clock * 3) * 0.005;
    const isTouching = cross.position.distanceTo(player.position) < PICKUPS.COLLECT_RADIUS;
    if (!isTouching || player.health >= PLAYER.MAX_HEALTH) return true;

    healPlayer(PICKUPS.HEAL_AMOUNT);
    sfx.heal();
    scene.remove(cross);
    return false;
  });
}

export function clearPickups() {
  for (const cross of pickups) scene.remove(cross);
  pickups = [];
}
