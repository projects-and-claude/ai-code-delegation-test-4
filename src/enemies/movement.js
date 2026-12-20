/**
 * How enemies move through the world: the same collision as the player,
 * sized per enemy type; route-finding through the nav grid; and the choice
 * between chasing the player and patrolling (see the ENEMY_AI notes in config.js).
 */
import { ENEMIES, ENEMY_AI, WORLD } from '../config.js';
import { session } from '../state.js';
import { settings } from '../settings.js';
import { pushOutOfColliders } from '../world/collision.js';
import { nextStep, isWayClear, domainOf } from '../world/navGrid.js';
import { player } from '../player/player.js';
import { hasAttackSlot } from './attackSlots.js';

/**
 * Per enemy type: which nav layer it follows and how collision treats it.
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

/** True for a guard (an enemy that must stay in one domain). */
const isGuard = (enemy) => enemy.role === 'inside' || enemy.role === 'outside';

/** The nav layer `enemy` routes on: guards can't leave their domain. */
function layerOf(enemy) {
  const base = KINDS[enemy.type].layer;
  return isGuard(enemy) ? `${base}-${enemy.role}` : base;
}

/** The nav layer `enemy` routes on (exported for ranking attack slots). */
export const routeLayerOf = (enemy) => layerOf(enemy);

/** The point `enemy` should head for next on its way to the player. */
export const routeToPlayer = (enemy) => nextStep(enemy.root.position, layerOf(enemy));

/** True when `enemy` can move straight to `point` without going around anything. */
export const canGoStraightTo = (enemy, point) => isWayClear(layerOf(enemy), enemy.root.position, point);

/** True when `enemy`'s role lets it chase now: hunters always, guards only in their own domain. */
export function roleAllows(enemy) {
  if (!isGuard(enemy)) return true;
  return domainOf(player.position.x, player.position.z) === enemy.role;
}

/** True when the active system lets `enemy` chase the player right now. */
function isAllowedToChase(enemy) {
  if (settings.mode === 'slots') return hasAttackSlot(enemy);
  if (settings.mode === 'both') return roleAllows(enemy) && hasAttackSlot(enemy);
  return roleAllows(enemy);
}

/**
 * What `enemy` does this frame:
 *   'chase'  go after the player and attack;
 *   'hold'   just lost the player (or its slot): stay put, still attack,
 *            for ENEMY_AI.GIVE_UP_SECONDS;
 *   'patrol' wander its domain and leave the player alone.
 */
export function chooseIntent(enemy) {
  if (isAllowedToChase(enemy)) {
    enemy.alertUntil = session.clock + ENEMY_AI.GIVE_UP_SECONDS;
    return 'chase';
  }
  return session.clock < (enemy.alertUntil ?? -Infinity) ? 'hold' : 'patrol';
}

/** The domain `enemy` patrols: its own for guards, otherwise wherever it is now. */
export function patrolDomainOf(enemy) {
  if (isGuard(enemy)) return enemy.role;
  if (!enemy.patrolDomain) {
    enemy.patrolDomain = domainOf(enemy.root.position.x, enemy.root.position.z);
  }
  return enemy.patrolDomain;
}

/** Layer for straight-line checks while patrolling (the domain's layer). */
export const patrolLayerOf = (enemy) => `${KINDS[enemy.type].layer}-${patrolDomainOf(enemy)}`;
