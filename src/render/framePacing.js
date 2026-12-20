/**
 * Decides which screen refreshes to draw on, to save battery.
 *
 * requestAnimationFrame fires once per screen refresh, which is 90, 120 or
 * even 144 times a second on many phones. The game draws only on every Nth
 * refresh, where N is the smallest whole number that keeps the rate at or
 * below the cap. Whole steps keep frames evenly spaced: a 120 Hz screen draws
 * at 60, a 144 Hz one at 72, and a 60 or 90 Hz one at its full rate.
 */

/** How many recent refresh intervals to take the median of. */
const SAMPLES = 15;
/** Ignore gaps longer than this (a hidden tab or a hitch), in milliseconds. */
const LONGEST_REFRESH_MS = 50;

const recentIntervals = [];
let refreshMs = 1000 / 60;
let lastRefreshTime = null;
let refreshesSinceDraw = 0;

/** Keeps a running median of the time between screen refreshes. */
function noteRefresh(now) {
  if (lastRefreshTime !== null) {
    const interval = now - lastRefreshTime;
    if (interval > 0 && interval < LONGEST_REFRESH_MS) {
      recentIntervals.push(interval);
      if (recentIntervals.length > SAMPLES) recentIntervals.shift();
      const sorted = [...recentIntervals].sort((a, b) => a - b);
      refreshMs = sorted[sorted.length >> 1];
    }
  }
  lastRefreshTime = now;
}

/**
 * Call once per requestAnimationFrame callback.
 * @param now    the callback's timestamp, in milliseconds
 * @param maxFps the most frames per second to draw
 * @returns whether to update and draw on this refresh
 */
export function shouldDrawFrame(now, maxFps) {
  noteRefresh(now);
  // The extra millisecond keeps a screen running a little fast from being
  // halved: a "60 Hz" screen at 16.5 ms still counts as 60.
  const drawEvery = Math.max(1, Math.floor((1000 / maxFps + 1) / refreshMs));
  refreshesSinceDraw++;
  if (refreshesSinceDraw < drawEvery) return false;
  refreshesSinceDraw = 0;
  return true;
}
