/**
 * A tiny publish/subscribe bus. Lower-level modules emit events, such as an
 * enemy dying or the player being hit, so they don't need to import the game
 * rules that react to them.
 *
 * Events in use:
 *   'enemyHit'    ()                    a bullet hit an enemy
 *   'enemyKilled' ({ enemy })           an enemy's health reached zero
 *   'playerHit'   ({ amount })          something damaged the player
 */
const listeners = new Map();

export function on(name, handler) {
  if (!listeners.has(name)) listeners.set(name, []);
  listeners.get(name).push(handler);
}

export function emit(name, payload) {
  for (const handler of listeners.get(name) || []) handler(payload);
}
