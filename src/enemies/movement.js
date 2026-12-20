/**
 * How enemies move through the world: the same collision as the player,
 * sized per enemy type, and route-finding through the nav grid.
 */
import { ENEMIES, WORLD } from '../config.js';
import { pushOutOfColliders } from '../world/collision.js';
import { nextStep, isWayClear } from '../world/navGrid.js';

/**
 * Per movement kind: which nav layer to follow and how collision treats it.
 * Walkers bump into everything; drones fly over trees, rocks and low ruins
 * but never through bunker walls (or in through the roof).
 */
const KINDS = {
  walker: { layer: 'ground', rules: { limit: WORLD.ENEMY_LIMIT, includeCircles: true, wallsAlwaysSolid: false } },
  drone: { layer: 'air', rules: { limit: WORLD.ENEMY_LIMIT, includeCircles: false, wallsAlwaysSolid: true } },
};

/** How far below a drone's centre its "feet" are, for stepping over ruins. */
const DRONE_UNDERSIDE = 0.5;

/** Moves `enemy` by (dx, dz), then pushes it out of anything solid. */
export function moveEnemy(enemy, dx, dz) {
  const position = enemy.root.position;
  position.x += dx;
  position.z += dz;
  const feetY = enemy.type === 'drone' ? position.y - DRONE_UNDERSIDE : position.y;
  pushOutOfColliders(position, ENEMIES[enemy.type].radius, feetY, KINDS[enemy.type].rules);
}

/** The point `enemy` should head for next on its way to the player. */
export const routeToPlayer = (enemy) => nextStep(enemy.root.position, KINDS[enemy.type].layer);

/** True when `enemy` can move straight to `point` without going around anything. */
export const canGoStraightTo = (enemy, point) =>
  isWayClear(KINDS[enemy.type].layer, enemy.root.position, point);
