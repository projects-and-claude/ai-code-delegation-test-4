/**
 * The gun you see in your hands: it hangs off the camera, sways behind your
 * aim, bobs with your steps, and snaps back on springs when it fires.
 */
import { THREE } from '../lib/three.js';
import { WEAPONS, WEAPON_RULES } from '../config.js';
import { clamp, randomBetween } from '../util/math.js';
import { camera } from '../render/stage.js';
import { cameraFx } from '../player/cameraFx.js';
import { MODEL_BUILDERS } from './models.js';

const root = new THREE.Group();
camera.add(root);

/** Built models by weapon id: { group, pump }. */
const models = {};
for (const id of Object.keys(WEAPONS)) {
  models[id] = MODEL_BUILDERS[id]();
  root.add(models[id].group);
}

const flash = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0),
  new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.95, fog: false }));
flash.visible = false;
root.add(flash);
const flashLight = new THREE.PointLight(0xffb060, 0, 14);
root.add(flashLight);

/**
 * Two damped springs: `kick` pushes the gun back towards you, `tilt` rotates
 * the muzzle up. They overshoot slightly, which reads as weight.
 */
const springs = { kick: 0, kickVelocity: 0, tilt: 0, tiltVelocity: 0 };
const sway = { x: 0, y: 0 };

export function setViewModelVisible(isVisible) {
  root.visible = isVisible;
}

/** Shows only the current weapon's model. */
export function showWeaponModel(currentId) {
  for (const id of Object.keys(models)) models[id].group.visible = id === currentId;
}

/** Gives the springs a shove for one shot. */
export function kickViewModel(weapon) {
  springs.kickVelocity += weapon.viewKickBack * 22;
  springs.tiltVelocity += weapon.viewKickRotation * 22;
}

/** Shows a muzzle flash and lights up the surroundings for a moment. */
export function showMuzzleFlash(weapon) {
  flash.position.set(0, 0.04, weapon.muzzleZ);
  flash.visible = true;
  flash.rotation.z = randomBetween(0, 6);
  flash.scale.setScalar(weapon.flashScale);
  flashLight.position.copy(flash.position);
  flashLight.intensity = weapon.flashLight;
}

export function hideMuzzleFlashLater() {
  setTimeout(() => (flash.visible = false), WEAPON_RULES.MUZZLE_FLASH_MS);
}

/**
 * Animates the gun for one frame.
 * @param pose  { weaponId, isSprinting, reloadProgress (0 = none, else 0–1),
 *               swapRemaining (s), pumpProgress (0–1) }
 */
export function updateViewModel(dt, pose) {
  springs.kickVelocity += (-140 * springs.kick - 15 * springs.kickVelocity) * dt;
  springs.kick += springs.kickVelocity * dt;
  springs.tiltVelocity += (-120 * springs.tilt - 13 * springs.tiltVelocity) * dt;
  springs.tilt += springs.tiltVelocity * dt;

  // The gun lags behind fast turns.
  sway.x += (clamp(cameraFx.yawVelocity, -3, 3) * 0.025 - sway.x) * Math.min(1, dt * 6);
  sway.y += (clamp(-cameraFx.pitchVelocity, -3, 3) * 0.02 - sway.y) * Math.min(1, dt * 6);

  const reloadDip = pose.reloadProgress > 0 ? Math.sin(Math.PI * pose.reloadProgress) : 0;
  const swapDip = pose.swapRemaining > 0
    ? Math.sin(Math.PI * pose.swapRemaining / WEAPON_RULES.SWAP_SECONDS) : 0;
  for (const id of Object.keys(models)) {
    const pump = models[id].pump;
    if (pump) pump.position.z = -0.45 + (id === pose.weaponId ? pose.pumpProgress : 0) * 0.16;
  }

  const sprint = pose.isSprinting;
  const bob = cameraFx.bobAmount;
  const phase = cameraFx.bobPhase;
  root.position.set(
    0.3 + sway.x + Math.cos(phase) * 0.018 * bob + (sprint ? 0.06 : 0),
    -0.3 + sway.y - Math.abs(Math.sin(phase)) * 0.022 * bob - reloadDip * 0.25 - swapDip * 0.5
      - cameraFx.landingDip * 0.3 - (sprint ? 0.06 : 0),
    -0.55 + springs.kick * 0.5);
  root.rotation.set(
    springs.tilt * 0.6 + reloadDip * -0.6 + pose.pumpProgress * 0.08,
    (sprint ? 0.5 : 0) * 0.6 + sway.x * 0.8,
    -sway.x * 1.5 + reloadDip * 0.5 + (sprint ? 0.15 : 0));

  flashLight.intensity *= Math.pow(0.0005, dt * 4);
}
