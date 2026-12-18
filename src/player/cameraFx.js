/**
 * State for the camera effects that make the game feel physical. Other
 * modules add energy here through these functions; cameraRig.js turns it into
 * camera movement every frame.
 */
import { CAMERA } from '../config.js';

export const cameraFx = {
  /** 0–1 shake energy. Shake strength is trauma², so small hits barely shake. */
  trauma: 0,
  /** Pitch kick still waiting to recover on its own (radians). */
  recoilDebt: 0,
  /** Extra field of view from firing (degrees), easing back to 0. */
  fovPunch: 0,
  /** How far the view has dipped from a landing (metres), easing back to 0. */
  landingDip: 0,
  /** Walk-cycle phase, advanced by ground speed. */
  bobPhase: 0,
  /** 0–1 strength of the walk bob this frame. */
  bobAmount: 0,
  roll: 0,
  /** How fast the view turned this frame, for weapon sway (radians/s). */
  yawVelocity: 0,
  pitchVelocity: 0,
  lastYaw: 0,
  lastPitch: 0,
};

export function addTrauma(amount) {
  cameraFx.trauma = Math.min(1, cameraFx.trauma + amount);
}

export function addRecoilDebt(kick) {
  cameraFx.recoilDebt += kick * CAMERA.RECOIL_RECOVERY_SHARE;
}

export function addFovPunch(degrees) {
  cameraFx.fovPunch += degrees;
}

/** A hard landing dips the view and gives a small jolt. */
export function applyLandingImpact(verticalSpeed) {
  cameraFx.landingDip = Math.min(0.45, -verticalSpeed * 0.035);
  addTrauma(CAMERA.LANDING_TRAUMA);
}
