/**
 * The ground: a height function, the terrain mesh built from it and the lake
 * water. The bunker sits on a flattened patch in the middle.
 */
import { THREE } from '../lib/three.js';
import { WORLD, BUNKER } from '../config.js';
import { clamp } from '../util/math.js';
import { scene } from '../render/stage.js';
import { isInsideBunker } from './bunkerLayout.js';

const WATER = WORLD.WATER_LEVEL;

/** Rolling hills from layered sine waves, plus mountains near the edge. */
function hillHeight(x, z) {
  let height = 8 * Math.sin(x * 0.018 + 1) * Math.cos(z * 0.021)
    + 4 * Math.sin(x * 0.043 + z * 0.031)
    + 2 * Math.sin(x * 0.09 - z * 0.07)
    + 0.8 * Math.sin(x * 0.23 + z * 0.19);
  height += 12 * Math.max(0, Math.sin(x * 0.012 - 2) * Math.sin(z * 0.014 + 1));

  const edge = Math.max(Math.abs(x), Math.abs(z)) / 100;
  if (edge > 0.7) height += (edge - 0.7) ** 2 * 1000;
  return height;
}

/** Ground height at (x, z), flattened to 0 around the bunker. */
export function terrainHeight(x, z) {
  const distanceOutside = Math.max(Math.abs(x), Math.abs(z)) - BUNKER.HALF_SIZE;
  const f = clamp((distanceOutside - BUNKER.FLAT_MARGIN) / BUNKER.FLATTEN_BLEND, 0, 1);
  // Smoothstep blend: 0 at the bunker, full hills further out.
  return hillHeight(x, z) * f * f * (3 - 2 * f);
}

/** Dry, walkable ground outside the bunker: good for spawning things. */
export function isOpenLand(x, z) {
  const height = terrainHeight(x, z);
  return height > WATER + 0.6 && height < 14 && !isInsideBunker(x, z, 3);
}

const COLORS = {
  sand: new THREE.Color(0xd2bb84),
  darkGrass: new THREE.Color(0x5d8f36),
  lightGrass: new THREE.Color(0x8fae4a),
  rock: new THREE.Color(0x7f766a),
  snow: new THREE.Color(0xf2f4f8),
};

/** Picks the ground colour for a vertex by height: sand, grass, rock, snow. */
function groundColor(x, z, height, out) {
  const patchiness = 0.5 + 0.5 * Math.sin(x * 0.13) * Math.cos(z * 0.11);
  if (height < WATER + 1.2) out.copy(COLORS.sand);
  else if (height < 9) out.copy(COLORS.darkGrass).lerp(COLORS.lightGrass, patchiness);
  else if (height < 20) out.copy(COLORS.lightGrass).lerp(COLORS.rock, clamp((height - 9) / 6, 0, 1));
  else out.copy(COLORS.rock).lerp(COLORS.snow, clamp((height - 20) / 8, 0, 1));
}

let water;

/** Builds the terrain mesh and the water plane, and adds them to the scene. */
export function buildTerrain() {
  const geometry = new THREE.PlaneGeometry(
    WORLD.TERRAIN_SIZE, WORLD.TERRAIN_SIZE, WORLD.TERRAIN_SEGMENTS, WORLD.TERRAIN_SEGMENTS);
  geometry.rotateX(-Math.PI / 2);

  const positions = geometry.attributes.position;
  const colors = [];
  const color = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    const height = terrainHeight(x, z);
    positions.setY(i, height);
    groundColor(x, z, height, color);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  const ground = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }));
  ground.receiveShadow = true;
  scene.add(ground);

  water = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD.TERRAIN_SIZE, WORLD.TERRAIN_SIZE),
    new THREE.MeshLambertMaterial({ color: 0x3f86b5, transparent: true, opacity: 0.78 }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = WATER;
  scene.add(water);
}

/** Makes the water shimmer slightly. */
export function updateWater(clock) {
  water.material.opacity = 0.74 + Math.sin(clock * 1.3) * 0.04;
}
