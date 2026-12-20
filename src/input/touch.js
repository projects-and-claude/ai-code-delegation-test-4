/**
 * Touch controls: two fixed sticks (left moves; right moves and holds the
 * trigger), the SWAP and JUMP buttons, and dragging anywhere else to look.
 */
import { LOOK, STICKS } from '../config.js';
import { byId } from '../util/dom.js';
import { session } from '../state.js';
import { player, clampPitch } from '../player/player.js';

/** A stick's current touch and its deflection, −1…1 on each axis. */
const createStick = (element) => ({ element, touchId: null, originX: 0, originY: 0, x: 0, y: 0 });
export const moveStick = createStick(byId('move-stick'));
export const fireStick = createStick(byId('fire-stick'));
const lookDrag = { touchId: null, lastX: 0, lastY: 0 };

let lookScale = 1;
/** Slows look-dragging, for example while aiming at an enemy. */
export function setLookScale(scale) {
  lookScale = scale;
}

let actions = { jump() {}, swap() {} };
/** Lets main.js decide what the buttons do. */
export function bindTouchActions(handlers) {
  actions = handlers;
}

function stickCenter(stick) {
  const box = stick.element.getBoundingClientRect();
  return [box.left + box.width / 2, box.top + box.height / 2];
}

/** Moves the knob under the finger, limited to the stick's travel. */
function dragStick(stick, touch) {
  let dx = touch.clientX - stick.originX;
  let dy = touch.clientY - stick.originY;
  const length = Math.hypot(dx, dy);
  const travel = STICKS.KNOB_TRAVEL_PX;
  if (length > travel) {
    dx *= travel / length;
    dy *= travel / length;
  }
  stick.x = dx / travel;
  stick.y = dy / travel;
  stick.element.firstChild.style.transform = `translate(${dx}px,${dy}px)`;
}

/** Starts using `stick` if `touch` landed on it. Returns whether it did. */
function tryGrabStick(stick, touch) {
  if (stick.touchId !== null) return false;
  const [centerX, centerY] = stickCenter(stick);
  if (Math.hypot(touch.clientX - centerX, touch.clientY - centerY) >= STICKS.GRAB_RADIUS_PX) return false;
  stick.touchId = touch.identifier;
  stick.originX = centerX;
  stick.originY = centerY;
  dragStick(stick, touch);
  return true;
}

function releaseStick(stick) {
  stick.touchId = null;
  stick.x = stick.y = 0;
  stick.element.firstChild.style.transform = '';
}

function onTouchStart(event) {
  // Outside a run, let taps through so the PLAY button works.
  if (session.mode !== 'play') return;
  event.preventDefault();
  for (const touch of event.changedTouches) {
    if (touch.target.id === 'swap-button') {
      actions.swap();
      continue;
    }
    if (touch.target.id === 'jump-button') {
      actions.jump();
      continue;
    }
    if (tryGrabStick(fireStick, touch)) continue;
    if (tryGrabStick(moveStick, touch)) continue;
    if (lookDrag.touchId === null) {
      lookDrag.touchId = touch.identifier;
      lookDrag.lastX = touch.clientX;
      lookDrag.lastY = touch.clientY;
    }
  }
}

function onTouchMove(event) {
  // Outside a run, let drags through so the menu's sliders work.
  if (session.mode !== 'play') return;
  event.preventDefault();
  for (const touch of event.changedTouches) {
    if (touch.identifier === moveStick.touchId) dragStick(moveStick, touch);
    else if (touch.identifier === fireStick.touchId) dragStick(fireStick, touch);
    else if (touch.identifier === lookDrag.touchId && session.mode === 'play') {
      const perPixel = LOOK.TOUCH_RADIANS_PER_PIXEL;
      // Look is applied immediately, not once per frame, so it feels direct.
      player.yaw -= (touch.clientX - lookDrag.lastX) * perPixel * lookScale;
      player.pitch = clampPitch(player.pitch - (touch.clientY - lookDrag.lastY) * perPixel * lookScale);
      lookDrag.lastX = touch.clientX;
      lookDrag.lastY = touch.clientY;
    }
  }
}

function onTouchEnd(event) {
  for (const touch of event.changedTouches) {
    if (touch.identifier === moveStick.touchId) releaseStick(moveStick);
    if (touch.identifier === fireStick.touchId) releaseStick(fireStick);
    if (touch.identifier === lookDrag.touchId) lookDrag.touchId = null;
  }
}

addEventListener('touchstart', onTouchStart, { passive: false });
addEventListener('touchmove', onTouchMove, { passive: false });
addEventListener('touchend', onTouchEnd);
addEventListener('touchcancel', onTouchEnd);
