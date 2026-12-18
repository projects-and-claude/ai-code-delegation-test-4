/**
 * Goes fullscreen when the phone is held sideways.
 *
 * Browsers only allow fullscreen from a user gesture, so it can't switch the
 * moment the phone rotates. Instead, the first tap or touch while the screen
 * is in landscape asks for it. Usually that's the PLAY button or the first
 * touch of a run. Works in Chrome, Edge, Firefox, Samsung Internet and Opera
 * on Android, and on iPad Safari. iPhone Safari has no fullscreen for pages,
 * so there the game simply keeps running in the normal view.
 */

const root = document.documentElement;
const landscape = matchMedia('(orientation: landscape)');

const isFullscreen = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);

/** The browser's fullscreen request function, standard or prefixed (older Safari). */
const requestFullscreen = root.requestFullscreen || root.webkitRequestFullscreen;

/** Asks for fullscreen if the screen is in landscape and we aren't already. */
function enterFullscreenIfLandscape() {
  if (!requestFullscreen || !landscape.matches || isFullscreen()) return;
  try {
    // navigationUI: 'hide' asks Android browsers to hide their bars too.
    const request = requestFullscreen.call(root, { navigationUI: 'hide' });
    // Once fullscreen, also lock to landscape where allowed (Android), so the
    // view doesn't flip if the phone tilts while playing.
    if (request && request.then) {
      request.then(lockLandscape, () => {
        // Refused (for example in an embedded view that disallows it): carry on normally.
      });
    }
  } catch (error) {
    // Older browsers throw instead of rejecting: carry on normally.
  }
}

function lockLandscape() {
  const orientation = screen.orientation;
  if (orientation && orientation.lock) orientation.lock('landscape').catch(() => {});
}

/** Starts listening for the gestures that can switch to fullscreen. */
export function enableLandscapeFullscreen() {
  // touchend and click count as user gestures for fullscreen; touchstart doesn't.
  // Capture phase, so it runs even if a game handler stops the event.
  addEventListener('touchend', enterFullscreenIfLandscape, true);
  addEventListener('click', enterFullscreenIfLandscape, true);
}
