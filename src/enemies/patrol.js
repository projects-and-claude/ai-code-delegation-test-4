/**
 * Patrolling: an enemy that isn't chasing wanders between random points in
 * its domain (the bunker, or outside it), away from the doors, so it neither
 * camps at the boundary nor stands still.
 */
import { BUNKER, ENEMY_AI } from '../config.js';
import { randomBetween } from '../util/math.js';
import { session } from '../state.js';
import { cellCenter, isOpenCell } from '../world/bunkerLayout.js';
import { isOpenLand } from '../world/terrain.js';
import { domainOf, isWayClear } from '../world/navGrid.js';
import { patrolDomainOf, patrolLayerOf } from './movement.js';

const HALF = BUNKER.HALF_SIZE;
const DOORS = [[0, -HALF], [0, HALF], [-HALF, 0], [HALF, 0]];

const isNearDoor = (x, z) => DOORS.some(([dx, dz]) => Math.hypot(x - dx, z - dz) < ENEMY_AI.PATROL_DOOR_CLEARANCE);

/** A random patrol candidate in `domain`, or null. */
function randomPointIn(domain) {
  if (domain === 'inside') {
    const column = 1 + Math.floor(Math.random() * 14);
    const row = 1 + Math.floor(Math.random() * 14);
    return isOpenCell(column, row) ? { x: cellCenter(column), z: cellCenter(row) } : null;
  }
  const angle = randomBetween(0, Math.PI * 2);
  const distance = randomBetween(HALF + 10, HALF + 45);
  const point = { x: Math.cos(angle) * distance, z: Math.sin(angle) * distance };
  return isOpenLand(point.x, point.z) ? point : null;
}

/** Nearest point just inside (or outside) a door, to get back into `domain`. */
function wayBackInto(domain, position) {
  const offset = domain === 'inside' ? -5 : 5;
  let best = null;
  for (const [x, z] of DOORS) {
    const point = { x: x === 0 ? 0 : Math.sign(x) * (HALF + offset), z: z === 0 ? 0 : Math.sign(z) * (HALF + offset) };
    if (!best || Math.hypot(point.x - position.x, point.z - position.z)
      < Math.hypot(best.x - position.x, best.z - position.z)) best = point;
  }
  return best;
}

/** Picks somewhere new to walk to, reachable in a straight line. */
function pickPatrolPoint(enemy) {
  const domain = patrolDomainOf(enemy);
  const position = enemy.root.position;
  const layer = patrolLayerOf(enemy);
  for (let attempt = 0; attempt < 24; attempt++) {
    // Mostly far points; later attempts try shorter hops (useful in the corridors).
    const candidate = attempt < 12 ? randomPointIn(domain) : (() => {
      const angle = randomBetween(0, Math.PI * 2);
      const hop = randomBetween(4, 12);
      return { x: position.x + Math.cos(angle) * hop, z: position.z + Math.sin(angle) * hop };
    })();
    if (!candidate || domainOf(candidate.x, candidate.z) !== domain) continue;
    if (isNearDoor(candidate.x, candidate.z)) continue;
    if (Math.hypot(candidate.x - position.x, candidate.z - position.z) < 3) continue;
    if (!isWayClear(layer, position, candidate)) continue;
    return candidate;
  }
  return { x: position.x, z: position.z };
}

/** Where a patrolling `enemy` heads this frame. */
export function patrolGoal(enemy) {
  const position = enemy.root.position;
  const domain = patrolDomainOf(enemy);
  // Knocked or carried into the wrong domain: head back through the nearest door.
  if (domainOf(position.x, position.z) !== domain) return wayBackInto(domain, position);

  const point = enemy.patrolPoint;
  const arrived = point && Math.hypot(point.x - position.x, point.z - position.z) < 1.5;
  if (!point || arrived || session.clock > enemy.patrolUntil) {
    enemy.patrolPoint = pickPatrolPoint(enemy);
    enemy.patrolUntil = session.clock + ENEMY_AI.PATROL_POINT_SECONDS;
  }
  return enemy.patrolPoint;
}

/** Forget the current patrol point (for example after chasing). */
export function resetPatrol(enemy) {
  enemy.patrolPoint = null;
  enemy.patrolDomain = null;
}
