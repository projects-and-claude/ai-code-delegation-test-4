/**
 * The player: position, velocity, look direction, health, and the movement
 * physics (walking, sprinting, jumping, wading, colliding).
 */
import { THREE } from '../lib/three.js';
import { PLAYER, STICKS, WORLD } from '../config.js';
import { terrainHeight } from '../world/terrain.js';
import { randomStartPosition } from '../world/bunkerLayout.js';
import { groundHeightAt, pushOutOfColliders } from '../world/collision.js';
import { applyLandingImpact } from './cameraFx.js';

export const player = {
  /** Eye position: feet are PLAYER.EYE_HEIGHT below. */
  position: new THREE.Vector3(),
  /** Horizontal velocity (m/s). Only x and z are used. */
  velocity: new THREE.Vector3(),
  verticalSpeed: 0,
  isGrounded: true,
  /**
   * Look angles in radians. Several systems turn the view on purpose: touch
   * and mouse look, recoil (weapons.js) and recoil recovery (cameraRig.js).
   */
  yaw: 0,
  pitch: 0,
  health: 0,
  /** session.clock time of the last damage, for health regeneration. */
  lastHurtAt: 0,
};

const UP = new THREE.Vector3(0, 1, 0);

/** Puts the player at the start of a new run. */
export function resetPlayer() {
  const [x, z] = randomStartPosition();
  player.position.set(x, terrainHeight(x, z) + PLAYER.EYE_HEIGHT, z);
  player.velocity.set(0, 0, 0);
  player.verticalSpeed = 0;
  // Face the middle of the bunker, not the wall behind you.
  player.yaw = Math.atan2(x, z);
  player.pitch = PLAYER.START_PITCH;
  player.health = PLAYER.MAX_HEALTH;
}

export function jump() {
  if (!player.isGrounded) return;
  player.verticalSpeed = PLAYER.JUMP_SPEED;
  player.isGrounded = false;
}

/** Adds an instant shove (m/s) to the player's velocity. */
export function shovePlayer(push) {
  player.velocity.add(push);
}

export function healPlayer(amount) {
  player.health = Math.min(PLAYER.MAX_HEALTH, player.health + amount);
}

export function clampPitch(pitch) {
  return Math.max(-PLAYER.PITCH_LIMIT, Math.min(PLAYER.PITCH_LIMIT, pitch));
}

/**
 * Moves the player for one frame.
 * @param intent from input: moveX/moveZ (stick, −1…1), triggerHeld, sprintKey
 * @returns whether the player is sprinting this frame
 */
export function updatePlayerMovement(dt, intent) {
  const { moveX, moveZ, triggerHeld } = intent;
  const position = player.position;
  const velocity = player.velocity;

  const stickAmount = Math.min(1, Math.hypot(moveX, moveZ));
  const isSprinting = (stickAmount > STICKS.SPRINT_DEFLECTION && moveZ < STICKS.SPRINT_FORWARD
    && !triggerHeld) || intent.sprintKey;
  const isWading = terrainHeight(position.x, position.z) < WORLD.WATER_LEVEL - 0.3;
  const speed = (isSprinting ? PLAYER.SPRINT_SPEED : PLAYER.WALK_SPEED)
    * (isWading ? PLAYER.WATER_SPEED_FACTOR : 1)
    * (triggerHeld ? PLAYER.FIRING_SPEED_FACTOR : 1);

  // Velocity eases toward the wanted velocity, which gives the player weight.
  const wanted = new THREE.Vector3(moveX, 0, moveZ);
  if (wanted.length() > 1) wanted.normalize();
  wanted.multiplyScalar(speed).applyAxisAngle(UP, player.yaw);
  const acceleration = player.isGrounded ? PLAYER.GROUND_ACCELERATION : PLAYER.AIR_ACCELERATION;
  velocity.x += (wanted.x - velocity.x) * Math.min(1, dt * acceleration);
  velocity.z += (wanted.z - velocity.z) * Math.min(1, dt * acceleration);

  const feetY = position.y - PLAYER.EYE_HEIGHT;
  position.x += velocity.x * dt;
  position.z += velocity.z * dt;
  pushOutOfColliders(position, PLAYER.RADIUS, feetY);

  player.verticalSpeed -= PLAYER.GRAVITY * dt;
  position.y += player.verticalSpeed * dt;
  landOnGround();

  return isSprinting;
}

function landOnGround() {
  const position = player.position;
  const standingEyeY = groundHeightAt(position.x, position.z, position.y) + PLAYER.EYE_HEIGHT;
  if (position.y <= standingEyeY) {
    if (!player.isGrounded && player.verticalSpeed < -4) applyLandingImpact(player.verticalSpeed);
    position.y = standingEyeY;
    player.verticalSpeed = 0;
    player.isGrounded = true;
  } else if (position.y > standingEyeY + 0.15) {
    player.isGrounded = false;
  }
}

/** Health slowly comes back after a few seconds without damage. */
export function regenerateHealth(dt, clock) {
  const isRecovering = clock - player.lastHurtAt > PLAYER.REGEN_DELAY
    && player.health < PLAYER.MAX_HEALTH && player.health > 0;
  if (isRecovering) {
    player.health = Math.min(PLAYER.MAX_HEALTH, player.health + PLAYER.REGEN_PER_SECOND * dt);
  }
}
