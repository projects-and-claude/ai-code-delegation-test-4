/** Combines touch and keyboard/mouse into one "intent" for this frame. */
import { moveStick, fireStick } from './touch.js';
import { keys, mouse } from './keyboardMouse.js';

/**
 * @returns {{ moveX:number, moveZ:number, triggerHeld:boolean, sprintKey:* }}
 *   moveX/moveZ: right/back are positive, from both sticks plus WASD
 */
export function readIntent() {
  return {
    moveX: moveStick.x + fireStick.x + (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0),
    moveZ: moveStick.y + fireStick.y + (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0),
    triggerHeld: fireStick.touchId !== null || mouse.isFiring,
    sprintKey: keys.ShiftLeft,
  };
}
