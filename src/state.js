/**
 * Session state shared across the game. Only game.js changes mode, score and
 * wave; the frame loop advances the clock.
 */
export const session = {
  /** 'menu' before the first run, 'play' during a run, 'over' after dying. */
  mode: 'menu',
  score: 0,
  wave: 0,
  /** Seconds since load. Drives bobbing, shake noise and animations. */
  clock: 0,
};
