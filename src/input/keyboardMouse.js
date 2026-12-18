/**
 * Desktop controls, mainly for testing: WASD to move, Shift to sprint, Space
 * to jump, Q to swap, R to reload, click to lock the mouse and hold to fire.
 */
import { LOOK } from '../config.js';
import { session } from '../state.js';
import { renderer } from '../render/stage.js';
import { player, clampPitch } from '../player/player.js';

/** Keys currently held, by KeyboardEvent.code (1 = down, 0 = up). */
export const keys = {};
export const mouse = { isFiring: false };

let actions = { jump() {}, swap() {}, reload() {} };
export function bindKeyboardActions(handlers) {
  actions = handlers;
}

addEventListener('keydown', (event) => {
  keys[event.code] = 1;
  if (event.code === 'Space') actions.jump();
  if (event.code === 'KeyQ') actions.swap();
  if (event.code === 'KeyR') actions.reload();
});
addEventListener('keyup', (event) => (keys[event.code] = 0));

renderer.domElement.addEventListener('mousedown', () => {
  if (session.mode !== 'play') return;
  try {
    renderer.domElement.requestPointerLock();
  } catch (error) {
    // Pointer lock is optional (and refused in some embedded views).
  }
  mouse.isFiring = true;
});
addEventListener('mouseup', () => (mouse.isFiring = false));
addEventListener('mousemove', (event) => {
  if (!document.pointerLockElement || session.mode !== 'play') return;
  player.yaw -= event.movementX * LOOK.MOUSE_RADIANS_PER_PIXEL;
  player.pitch = clampPitch(player.pitch - event.movementY * LOOK.MOUSE_RADIANS_PER_PIXEL);
});
