/**
 * Short-lived effects: little cubes for sparks, dust and debris, and spent
 * shell casings that bounce on the ground.
 */
import { THREE } from '../lib/three.js';
import { randomBetween } from '../util/math.js';
import { scene, camera } from '../render/stage.js';
import { terrainHeight } from '../world/terrain.js';

const cubeGeometry = new THREE.BoxGeometry(1, 1, 1);
const materialsByColor = {};
const materialFor = (color) =>
  materialsByColor[color] || (materialsByColor[color] = new THREE.MeshBasicMaterial({ color }));

let particles = [];

/**
 * Throws `count` cubes out from `position`.
 * @param speed    initial speed scale (m/s)
 * @param size     cube edge in metres
 * @param gravity  downward acceleration (negative floats upward, like smoke)
 * @param lifetime average seconds before it disappears
 */
export function burst(position, color, count, speed, size = 0.1, gravity = 12, lifetime = 0.7) {
  for (let i = 0; i < count; i++) {
    const particle = new THREE.Mesh(cubeGeometry, materialFor(color));
    particle.scale.setScalar(size * randomBetween(0.6, 1.4));
    particle.position.copy(position);
    particle.userData.velocity = new THREE.Vector3(
      randomBetween(-1, 1), randomBetween(-0.2, 1.2), randomBetween(-1, 1)).multiplyScalar(speed);
    particle.userData.life = lifetime * randomBetween(0.6, 1.2);
    particle.userData.gravity = gravity;
    scene.add(particle);
    particles.push(particle);
  }
}

const casingGeometry = new THREE.CylinderGeometry(0.012, 0.012, 0.05, 6);
const brassMaterial = new THREE.MeshLambertMaterial({ color: 0xd8a74a });
const shellMaterial = new THREE.MeshLambertMaterial({ color: 0xc0392b });

let casings = [];

/** Flicks a spent casing out of the right side of the gun. */
export function ejectCasing(kind) {
  const isShell = kind === 'shell';
  const casing = new THREE.Mesh(casingGeometry, isShell ? shellMaterial : brassMaterial);
  if (isShell) casing.scale.set(2, 1.6, 2);

  const ejectionPort = new THREE.Vector3(0.25, -0.05, -0.4)
    .applyQuaternion(camera.quaternion).add(camera.position);
  casing.position.copy(ejectionPort);
  casing.userData.velocity = new THREE.Vector3(1.5, 2.5, 0).applyQuaternion(camera.quaternion)
    .add(new THREE.Vector3(randomBetween(-0.5, 0.5), randomBetween(0, 1), randomBetween(-0.5, 0.5)));
  casing.userData.life = 3;
  scene.add(casing);
  casings.push(casing);
}

export function updateParticles(dt) {
  particles = particles.filter((particle) => {
    const data = particle.userData;
    data.life -= dt;
    data.velocity.y -= data.gravity * dt;
    particle.position.addScaledVector(data.velocity, dt);
    particle.scale.multiplyScalar(1 - dt * 1.2);
    if (data.life > 0) return true;
    scene.remove(particle);
    return false;
  });

  casings = casings.filter((casing) => {
    const data = casing.userData;
    data.life -= dt;
    data.velocity.y -= 14 * dt;
    casing.position.addScaledVector(data.velocity, dt);
    casing.rotation.x += dt * 15;
    casing.rotation.z += dt * 9;

    const floor = terrainHeight(casing.position.x, casing.position.z) + 0.03;
    if (casing.position.y < floor) {
      casing.position.y = floor;
      data.velocity.y *= -0.35;
      data.velocity.x *= 0.5;
      data.velocity.z *= 0.5;
    }
    if (data.life > 0) return true;
    scene.remove(casing);
    return false;
  });
}

export function clearParticles() {
  for (const object of [...particles, ...casings]) scene.remove(object);
  particles = [];
  casings = [];
}
