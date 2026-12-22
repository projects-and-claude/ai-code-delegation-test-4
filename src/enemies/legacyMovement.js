/**
 * The enemy movement from before the nav grid, used by chasing enemies when
 * "New route-finding" is off (and always in wave 1). Copied from the old
 * branch with one change: an enemy locked to a domain (a guard, or anyone in
 * OLD mode) can't cross into the other one, so it presses at the boundary.
 * Don't build new behaviour on this; use movement.js.
 */
import { BUNKER, WORLD } from '../config.js';
import { clamp } from '../util/math.js';
import { isBunkerWall, isInsideBunker } from '../world/bunkerLayout.js';
import { domainOf } from '../world/navGrid.js';
import { player } from '../player/player.js';

const HALF = BUNKER.HALF_SIZE;

/** Door centres, each with the direction that points into the bunker. */
const DOORS = [
  { x: 0, z: -HALF, inwardX: 0, inwardZ: 1 },
  { x: 0, z: HALF, inwardX: 0, inwardZ: -1 },
  { x: -HALF, z: 0, inwardX: 1, inwardZ: 0 },
  { x: HALF, z: 0, inwardX: -1, inwardZ: 0 },
];

/**
 * Where to head next to reach `goal` from `from`. If one is inside the
 * bunker and the other outside, this returns a waypoint at the best door:
 * first a point in front of it, then a point just through it.
 *
 * The first version flips back to "in front of it" as soon as a step through
 * takes it more than 1.5 m from that point, so enemies jitter in the doorway
 * and never get through. With `faithful` false (every mode but OLD), anyone
 * already in the doorway keeps going through.
 */
export function routeThroughDoors(from, goal, faithful = false) {
  const fromInside = isInsideBunker(from.x, from.z);
  if (fromInside === isInsideBunker(goal.x, goal.z)) return goal;

  let door;
  let bestLength = 1e9;
  for (const candidate of DOORS) {
    const length = Math.hypot(candidate.x - from.x, candidate.z - from.z)
      + Math.hypot(candidate.x - goal.x, candidate.z - goal.z);
    if (length < bestLength) {
      bestLength = length;
      door = candidate;
    }
  }

  const side = fromInside ? -1 : 1;
  const approach = { x: door.x - door.inwardX * 3 * side, z: door.z - door.inwardZ * 3 * side };
  const through = { x: door.x + door.inwardX * 5 * side, z: door.z + door.inwardZ * 5 * side };
  if (!faithful && isInDoorway(from, door)) return through;
  if (Math.hypot(approach.x - from.x, approach.z - from.z) > 1.5) return approach;
  return through;
}

/** Half the width of a door opening (two 4 m cells), less a body's width. */
const DOOR_HALF_WIDTH = BUNKER.CELL_SIZE - 1;

/** True when `point` is lined up with `door` and within 3.5 m of its wall. */
function isInDoorway(point, door) {
  const across = door.inwardX ? point.z - door.z : point.x - door.x;
  const depth = door.inwardX ? point.x - door.x : point.z - door.z;
  return Math.abs(across) < DOOR_HALF_WIDTH && Math.abs(depth) < 3.5;
}

/**
 * Moves an enemy by (dx, dz), one axis at a time so it slides along bunker
 * walls, and never out of `lockedDomain` ('inside' or 'outside'; null: anywhere).
 */
export function moveAvoidingWalls(enemy, dx, dz, lockedDomain) {
  const position = enemy.root.position;
  const radius = 0.8;
  const canEnter = (x, z) => !lockedDomain || domainOf(x, z) === lockedDomain;
  if (!isBunkerWall(position.x + dx + Math.sign(dx) * radius, position.z)
    && canEnter(position.x + dx, position.z)) position.x += dx;
  if (!isBunkerWall(position.x, position.z + dz + Math.sign(dz) * radius)
    && canEnter(position.x, position.z + dz)) position.z += dz;
  position.x = clamp(position.x, -WORLD.ENEMY_LIMIT, WORLD.ENEMY_LIMIT);
  position.z = clamp(position.z, -WORLD.ENEMY_LIMIT, WORLD.ENEMY_LIMIT);
}

/** The old drone goal: hunt indoors, circle outdoors, through the doors. */
export function legacyDroneGoal(drone, position, distance, canSee, faithful = false) {
  const target = player.position;
  const bothIndoors = isInsideBunker(target.x, target.z, 1) && isInsideBunker(position.x, position.z, 1);
  let goal;
  if (bothIndoors) {
    if (!canSee) {
      // Lost sight: wander in a slow circle until it finds you again.
      goal = { x: position.x + Math.cos(drone.age * 0.7) * 5, z: position.z + Math.sin(drone.age * 0.7) * 5 };
    } else {
      goal = distance > 5 ? { x: target.x, z: target.z } : { x: position.x, z: position.z };
    }
  } else {
    const orbit = distance > 30 ? distance * 0.6 : drone.orbitRadius;
    goal = {
      x: target.x - Math.cos(drone.orbitAngle) * orbit,
      z: target.z - Math.sin(drone.orbitAngle) * orbit,
    };
  }
  return routeThroughDoors(position, goal, faithful);
}
