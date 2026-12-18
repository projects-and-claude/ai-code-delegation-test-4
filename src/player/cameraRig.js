/**
 * Places the camera each frame: the player's eye, plus walk bob, strafe and
 * turn roll, landing dip, recoil recovery, shake and the field-of-view punch.
 */
import { CAMERA } from '../config.js';
import { clamp } from '../util/math.js';
import { camera } from '../render/stage.js';
import { followView } from '../world/sky.js';
import { player } from './player.js';
import { cameraFx } from './cameraFx.js';

/** Eases the view back down by part of the remaining recoil. */
export function recoverRecoil(dt) {
  const recovered = cameraFx.recoilDebt * Math.min(1, dt * CAMERA.RECOIL_RECOVERY_RATE);
  player.pitch -= recovered;
  cameraFx.recoilDebt -= recovered;
}

/** Updates the walk bob, roll, shake and FOV, then positions the camera. */
export function updateCameraRig(dt, isSprinting, clock) {
  const fx = cameraFx;
  const { position, velocity, yaw } = player;

  const groundSpeed = Math.hypot(velocity.x, velocity.z);
  if (player.isGrounded && groundSpeed > 0.5) fx.bobPhase += dt * groundSpeed * 1.25;
  fx.bobAmount = player.isGrounded ? clamp(groundSpeed / 9, 0, 1) : 0;
  fx.landingDip += (0 - fx.landingDip) * Math.min(1, dt * 6);

  // Lean into strafes and fast turns.
  const sidewaysSpeed = velocity.x * Math.cos(yaw) - velocity.z * Math.sin(yaw);
  fx.yawVelocity = (yaw - fx.lastYaw) / Math.max(dt, 1e-3);
  fx.pitchVelocity = (player.pitch - fx.lastPitch) / Math.max(dt, 1e-3);
  fx.lastYaw = yaw;
  fx.lastPitch = player.pitch;
  fx.roll += ((-sidewaysSpeed * 0.012) - clamp(fx.yawVelocity, -4, 4) * 0.012 - fx.roll)
    * Math.min(1, dt * 7);

  // Shake: cheap pseudo-noise from mismatched sine waves, scaled by trauma².
  fx.trauma = Math.max(0, fx.trauma - dt * CAMERA.TRAUMA_DECAY_PER_SECOND);
  const shake = fx.trauma * fx.trauma;
  const noisePitch = Math.sin(clock * 37) * Math.sin(clock * 23.1);
  const noiseYaw = Math.sin(clock * 31.7 + 1) * Math.cos(clock * 19.3);
  const noiseRoll = Math.sin(clock * 27.3 + 2);

  const bob = fx.bobAmount;
  camera.position.set(
    position.x + Math.cos(fx.bobPhase) * 0.05 * bob * Math.cos(yaw),
    position.y + Math.abs(Math.sin(fx.bobPhase)) * 0.09 * bob - fx.landingDip,
    position.z - Math.cos(fx.bobPhase) * 0.05 * bob * Math.sin(yaw));
  camera.rotation.set(
    player.pitch + noisePitch * shake * 0.06,
    yaw + noiseYaw * shake * 0.06,
    fx.roll + noiseRoll * shake * 0.08 + Math.sin(fx.bobPhase) * 0.012 * bob);

  fx.fovPunch += (0 - fx.fovPunch) * Math.min(1, dt * 7);
  const targetFov = CAMERA.BASE_FOV
    + (isSprinting && groundSpeed > 6 ? CAMERA.SPRINT_FOV_BONUS : 0) + fx.fovPunch;
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 8);
  camera.updateProjectionMatrix();

  followView(camera.position, position);
}
