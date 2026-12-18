/**
 * First-person gun models, built from boxes and cylinders. The coordinates
 * are in metres in the gun's own space: −z points down the barrel.
 */
import { THREE } from '../lib/three.js';
import { darkMetal, steel, wood, hazardOrange, boxMesh, barrelMesh } from '../render/materials.js';

/** @returns {{ group: THREE.Group, pump: null }} */
export function buildRifle() {
  const group = new THREE.Group();
  group.add(
    boxMesh(0.13, 0.17, 0.62, darkMetal, 0, 0, -0.05), // receiver
    barrelMesh(0.032, 0.55, steel, 0, 0.03, -0.6), // barrel
    boxMesh(0.09, 0.24, 0.11, steel, 0, -0.17, -0.12), // magazine
    boxMesh(0.11, 0.15, 0.3, darkMetal, 0, -0.02, 0.36), // stock
    boxMesh(0.06, 0.07, 0.22, steel, 0, 0.13, -0.05), // sight rail
    boxMesh(0.135, 0.03, 0.3, hazardOrange, 0, 0.06, -0.2), // stripe
    boxMesh(0.07, 0.16, 0.08, darkMetal, 0, -0.14, 0.12), // grip
  );
  return { group, pump: null };
}

/** @returns {{ group: THREE.Group, pump: THREE.Mesh }} the pump slides on firing */
export function buildShotgun() {
  const group = new THREE.Group();
  const pump = boxMesh(0.12, 0.1, 0.26, wood, 0, -0.04, -0.45);
  group.add(
    boxMesh(0.15, 0.18, 0.5, darkMetal, 0, 0, 0), // receiver
    barrelMesh(0.042, 0.85, steel, 0.0, 0.05, -0.6), // barrel
    barrelMesh(0.036, 0.7, steel, 0, -0.04, -0.55), // magazine tube
    pump,
    boxMesh(0.13, 0.17, 0.4, wood, 0, -0.05, 0.4), // stock
    boxMesh(0.06, 0.12, 0.08, darkMetal, 0, -0.14, 0.08), // grip
  );
  return { group, pump };
}

export const MODEL_BUILDERS = { rifle: buildRifle, shotgun: buildShotgun };
