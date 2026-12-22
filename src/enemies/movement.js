/**
 * How enemies move through the world: the same collision as the player,
 * sized per enemy type; route-finding through the nav grid; and the choice
 * between chasing the player and patrolling (see the ENEMY_AI notes in config.js).
 */
import { ENEMIES, ENEMY_AI, WORLD } from '../config.js';
import { isInsideBunker } from '../world/bunkerLayout.js';
import { session } from '../state.js';
import { settings } from '../settings.js';
import { pushOutOfColliders } from '../world/collision.js';
import { nextStep, isWayClear, domainOf } from '../world/navGrid.js';
import { player } from '../player/player.js';
import { hasAttackSlot } from './attackSlots.js';
import { routeThroughDoors, moveAvoidingWalls } from './legacyMovement.js';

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

/** True in OLD mode: everyone chases, nobody leaves the domain it spawned in. */
export const isOldMode = () => settings.mode === 'old';

/**
 * True when chasing enemies use the first version's door waypoints and wall
 * sliding instead of the nav grid: "New route-finding" unticked, and always
 * in wave 1.
 */
export const usesLegacyRouting = () => !settings.newRouting || session.wave === 1;

/** OLD mode: the domain `enemy` spawned in (set on first use). */
function homeDomainOf(enemy) {
  if (!enemy.homeDomain) enemy.homeDomain = domainOf(enemy.root.position.x, enemy.root.position.z);
  return enemy.homeDomain;
}

/**
 * Moves `enemy` by (dx, dz), then pushes it out of anything solid. In OLD
 * mode a move that would end in the other domain is undone.
 */
export function moveEnemy(enemy, dx, dz) {
  const position = enemy.root.position;
  if (enemy.intent === 'chase' && usesLegacyRouting()) {
    moveAvoidingWalls(enemy, dx, dz, lockedDomainOf(enemy));
    return;
  }
  if (isOldMode()) {
    const home = homeDomainOf(enemy);
    const startX = position.x;
    const startZ = position.z;
    moveFreely(enemy, dx, dz);
    if (domainOf(position.x, position.z) !== home) {
      position.x = startX;
      position.z = startZ;
    }
    return;
  }
  moveFreely(enemy, dx, dz);
}

function moveFreely(enemy, dx, dz) {
  const position = enemy.root.position;
  position.x += dx;
  position.z += dz;
  const feetY = enemy.type === 'drone' ? position.y - DRONE_UNDERSIDE : position.y;
  pushOutOfColliders(position, ENEMIES[enemy.type].radius, feetY, KINDS[enemy.type].rules);
}

/** True for a guard (an enemy that must stay in one domain). */
const isGuard = (enemy) => enemy.role === 'inside' || enemy.role === 'outside';

/** The domain `enemy` may not leave (null: it can go anywhere). */
function lockedDomainOf(enemy) {
  if (isOldMode()) return homeDomainOf(enemy);
  return isGuard(enemy) ? enemy.role : null;
}

/** The nav layer `enemy` routes on: guards can't leave their domain. */
function layerOf(enemy) {
  const base = KINDS[enemy.type].layer;
  if (isOldMode()) {
    // Same domain as the player: stay in it. Otherwise route as if it could
    // cross (the full layer); moveEnemy stops it at the door on the way.
    const home = homeDomainOf(enemy);
    return home === domainOf(player.position.x, player.position.z) ? `${base}-${home}` : base;
  }
  return isGuard(enemy) ? `${base}-${enemy.role}` : base;
}

/** The nav layer `enemy` routes on (exported for ranking attack slots). */
export const routeLayerOf = (enemy) => layerOf(enemy);

/**
 * True when `enemy` charges straight at the player: both are in the bunker
 * and "Charge in the bunker" is ticked (always in wave 1). Walls still stop
 * it; it slides along them.
 */
export function shouldCharge(enemy) {
  if (!settings.chargeIndoors && session.wave !== 1) return false;
  const position = enemy.root.position;
  // No margin for the enemy: one pressed against the outside of a wall
  // would otherwise charge into it.
  return isInsideBunker(player.position.x, player.position.z, 1) && isInsideBunker(position.x, position.z);
}

/** Old route-finding outside OLD mode: after this long without progress... */
const STUCK_CHECK_SECONDS = 1;
/** ...an enemy follows the nav grid this long, then goes back to the old waypoints. */
const UNSTUCK_SECONDS = 3;

/**
 * True when `enemy`, on the old route-finding, should follow the nav grid
 * for now because the old waypoints got it stuck (on an inside wall on the
 * way to a door, say). Never in OLD mode, which keeps the old getting stuck.
 */
export function isUnsticking(enemy) {
  if (isOldMode()) return false;
  const position = enemy.root.position;
  const check = enemy.stuckCheck;
  if (!check) {
    enemy.stuckCheck = { x: position.x, z: position.z, at: session.clock };
  } else if (session.clock - check.at >= STUCK_CHECK_SECONDS) {
    const moved = Math.hypot(position.x - check.x, position.z - check.z);
    const far = Math.hypot(player.position.x - position.x, player.position.z - position.z) > 4;
    if (moved < 0.5 && far) enemy.unstickUntil = session.clock + UNSTUCK_SECONDS;
    enemy.stuckCheck = { x: position.x, z: position.z, at: session.clock };
  }
  return session.clock < (enemy.unstickUntil ?? -Infinity);
}

/** The point `enemy` should head for next on its way to the player. */
export function routeToPlayer(enemy) {
  const position = enemy.root.position;
  if (shouldCharge(enemy)) return { x: player.position.x, z: player.position.z };
  if (usesLegacyRouting() && !isUnsticking(enemy)) {
    return routeThroughDoors(position, player.position, isOldMode());
  }
  return nextStep(position, layerOf(enemy));
}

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
  if (isOldMode() || shouldCharge(enemy) || isAllowedToChase(enemy)) {
    enemy.alertUntil = session.clock + ENEMY_AI.GIVE_UP_SECONDS;
    enemy.intent = 'chase';
  } else {
    enemy.intent = session.clock < (enemy.alertUntil ?? -Infinity) ? 'hold' : 'patrol';
  }
  // Remembered so moveEnemy knows whether the old chase movement applies.
  return enemy.intent;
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
