/**
 * Everything outdoors that isn't terrain: stone ruins, trees, rocks and
 * clouds. Ruins, trees and rocks come from a seeded generator, so they are
 * the same on every load. Don't reorder the calls to it, or the world
 * changes.
 */
import { THREE } from '../lib/three.js';
import { WORLD, BUNKER } from '../config.js';
import { randomBetween } from '../util/math.js';
import { scene } from '../render/stage.js';
import { terrainHeight, isOpenLand } from './terrain.js';
import { isInsideBunker, START_POSITION } from './bunkerLayout.js';
import { addBoxCollider, addCircleCollider, addSolidMesh } from './collision.js';

const WATER = WORLD.WATER_LEVEL;

/** Clusters of broken walls and pillars scattered across the hills. */
export function buildRuins(random) {
  const stone = new THREE.MeshLambertMaterial({ color: 0xa59b8a });
  const mossy = new THREE.MeshLambertMaterial({ color: 0x8a9372 });

  for (let k = 0; k < WORLD.RUIN_CLUSTERS; k++) {
    let centerX;
    let centerZ;
    let tries = 0;
    do {
      centerX = (random() - 0.5) * 140;
      centerZ = (random() - 0.5) * 140;
      tries++;
    } while ((!isOpenLand(centerX, centerZ)
      || Math.hypot(centerX - START_POSITION[0], centerZ - START_POSITION[1]) < 18) && tries < 50);

    const pieces = 3 + Math.floor(random() * 5);
    const baseHeight = terrainHeight(centerX, centerZ);
    for (let i = 0; i < pieces; i++) buildRuinPiece(random, centerX, centerZ, baseHeight, stone, mossy);
  }
}

/** Ruins keep this far from the bunker's walls, and twice this from its doors. */
const BUNKER_CLEARANCE = 5;

/**
 * True when a ruin box would touch the bunker or stand in front of a door,
 * where it would block the way in.
 */
function isTooCloseToBunker(x0, x1, z0, z1) {
  const half = BUNKER.HALF_SIZE;
  const overlaps = (ax0, ax1, az0, az1) => x1 > ax0 && x0 < ax1 && z1 > az0 && z0 < az1;
  const near = half + BUNKER_CLEARANCE;
  if (overlaps(-near, near, -near, near)) return true;
  const reach = half + BUNKER_CLEARANCE * 2;
  const doorHalfWidth = BUNKER.CELL_SIZE * 2;
  // A lane in front of each door: north, south, west, east.
  return overlaps(-doorHalfWidth, doorHalfWidth, -reach, reach)
    || overlaps(-reach, reach, -doorHalfWidth, doorHalfWidth);
}

/** One wall segment or pillar. The random() calls must stay in this order. */
function buildRuinPiece(random, centerX, centerZ, baseHeight, stone, mossy) {
  const isWall = random() < 0.55;
  const runsAlongX = random() < 0.5;
  const length = isWall ? 3 + random() * 6 : 0.9;
  const height = isWall ? 1.2 + random() * 2.5 : 2 + random() * 5;
  const thickness = 0.9;
  const sizeX = runsAlongX ? length : thickness;
  const sizeZ = runsAlongX ? thickness : length;
  const x = centerX + (random() - 0.5) * 14;
  const z = centerZ + (random() - 0.5) * 14;
  const material = random() < 0.5 ? stone : mossy;
  // Skipped only after every random() call above, so the rest of the world stays the same.
  if (isTooCloseToBunker(x - sizeX / 2, x + sizeX / 2, z - sizeZ / 2, z + sizeZ / 2)) return;
  // Sink the base a little so pieces on slopes don't float.
  const bottom = Math.min(terrainHeight(x, z), baseHeight) - 0.6;

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sizeX, height + 0.6, sizeZ), material);
  mesh.position.set(x, bottom + (height + 0.6) / 2, z);
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  addSolidMesh(mesh);
  addBoxCollider({ x0: x - sizeX / 2, x1: x + sizeX / 2, z0: z - sizeZ / 2, z1: z + sizeZ / 2,
    top: bottom + height + 0.6 });
}

/** Forests of low-poly pines and scattered boulders, as instanced meshes. */
export function buildTreesAndRocks(random) {
  const maxTrees = WORLD.MAX_TREES;
  const maxRocks = WORLD.MAX_ROCKS;
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 2, 6),
    new THREE.MeshLambertMaterial({ color: 0x6b4a2f }), maxTrees);
  const leaves = new THREE.InstancedMesh(new THREE.ConeGeometry(1.5, 4, 7),
    new THREE.MeshLambertMaterial({ color: 0xffffff }), maxTrees);
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshLambertMaterial({ color: 0x8b8479, flatShading: true }), maxRocks);
  for (const mesh of [trunks, leaves, rocks]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    addSolidMesh(mesh);
  }

  const placer = new THREE.Object3D();
  let treeCount = 0;
  let rockCount = 0;
  let guard = 0;
  while ((treeCount < maxTrees || rockCount < maxRocks) && guard++ < 20000) {
    const x = (random() - 0.5) * 176;
    const z = (random() - 0.5) * 176;
    const height = terrainHeight(x, z);
    if (isInsideBunker(x, z, 5) || height < WATER + 1) continue;

    const isForest = Math.sin(x * 0.03) * Math.cos(z * 0.025) > -0.1;
    if (treeCount < maxTrees && height < 16 && isForest) {
      const scale = 0.7 + random() * 0.9;
      placer.position.set(x, height + scale, z);
      placer.rotation.set(0, random() * 6, 0);
      placer.scale.set(scale, scale, scale);
      placer.updateMatrix();
      trunks.setMatrixAt(treeCount, placer.matrix);

      placer.position.y = height + scale * 3.6;
      placer.scale.set(scale, scale * (0.9 + random() * 0.5), scale);
      placer.updateMatrix();
      leaves.setMatrixAt(treeCount, placer.matrix);
      leaves.setColorAt(treeCount,
        new THREE.Color().setHSL(0.25 + random() * 0.08, 0.45, 0.22 + random() * 0.12));

      addCircleCollider(x, z, 0.45 * scale);
      treeCount++;
    } else if (rockCount < maxRocks && random() < 0.35) {
      const scale = 0.5 + random() * 1.8;
      placer.position.set(x, height + scale * 0.2, z);
      placer.rotation.set(random() * 3, random() * 3, random() * 3);
      placer.scale.set(scale * (1 + random()), scale, scale * (1 + random() * 0.6));
      placer.updateMatrix();
      rocks.setMatrixAt(rockCount, placer.matrix);

      addCircleCollider(x, z, scale * 1.1);
      rockCount++;
    }
  }
  trunks.count = leaves.count = treeCount;
  rocks.count = rockCount;
  leaves.instanceColor.needsUpdate = true;
}

const clouds = [];

/** Puffy clouds made of squashed spheres, drifting slowly east. */
export function buildClouds() {
  const material = new THREE.MeshBasicMaterial(
    { color: 0xffffff, transparent: true, opacity: 0.85, fog: false });
  for (let i = 0; i < WORLD.CLOUDS; i++) {
    const cloud = new THREE.Group();
    for (let j = 0; j < 4; j++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(randomBetween(5, 9), 8, 6), material);
      puff.position.set(j * 7 - 10, randomBetween(-1, 2), randomBetween(-3, 3));
      puff.scale.y = 0.5;
      cloud.add(puff);
    }
    cloud.position.set(randomBetween(-200, 200), randomBetween(60, 85), randomBetween(-200, 200));
    scene.add(cloud);
    clouds.push(cloud);
  }
}

export function updateClouds(dt) {
  for (const cloud of clouds) {
    cloud.position.x += dt * 1.5;
    if (cloud.position.x > 260) cloud.position.x = -260;
  }
}
