/** Materials shared by several models (guns, enemies). Created once. */
import { THREE } from '../lib/three.js';

export const darkMetal = new THREE.MeshLambertMaterial({ color: 0x2a2c30 });
export const steel = new THREE.MeshLambertMaterial({ color: 0x50545c });
export const wood = new THREE.MeshLambertMaterial({ color: 0x7a4a26 });
export const hazardOrange = new THREE.MeshLambertMaterial({ color: 0xff8a2a });
export const enemyEye = new THREE.MeshBasicMaterial({ color: 0xfff27a });

/** A box mesh centred at (x, y, z). */
export function boxMesh(width, height, depth, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.position.set(x, y, z);
  return mesh;
}

/** A cylinder lying along the z axis (like a barrel), centred at (x, y, z). */
export function barrelMesh(radius, length, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 10), material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  return mesh;
}
