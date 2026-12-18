/**
 * The bunker's floor plan and the questions gameplay asks about it: is this
 * point inside, is it a wall, can A see B, how do I get through a door.
 * No meshes here; see bunker.js for those.
 */
import { BUNKER, WORLD } from '../config.js';
import { clamp } from '../util/math.js';

const HALF = BUNKER.HALF_SIZE;
const CELL = BUNKER.CELL_SIZE;
const LAYOUT = BUNKER.LAYOUT;

/** World x or z of the centre of grid column or row `index`. */
export const cellCenter = (index) => -HALF + index * CELL + CELL / 2;

/** True when (x, z) is within the bunker square, grown by `margin` metres. */
export const isInsideBunker = (x, z, margin = 0) =>
  Math.abs(x) < HALF + margin && Math.abs(z) < HALF + margin;

/** True when (x, z) falls inside a bunker wall cell. */
export function isBunkerWall(x, z) {
  if (!isInsideBunker(x, z)) return false;
  const column = Math.floor((x + HALF) / CELL);
  const row = Math.floor((z + HALF) / CELL);
  return LAYOUT[row]?.[column] === '#';
}

/** True when the layout cell at (column, row) is open floor. */
export const isOpenCell = (column, row) => LAYOUT[row][column] === '.';

/** Where a new run starts: an open spot near the middle of the bunker. */
export const START_POSITION = [cellCenter(7) + 2, cellCenter(8)];

/** Door centres, each with the direction that points into the bunker. */
const DOORS = [
  { x: 0, z: -HALF, inwardX: 0, inwardZ: 1 },
  { x: 0, z: HALF, inwardX: 0, inwardZ: -1 },
  { x: -HALF, z: 0, inwardX: 1, inwardZ: 0 },
  { x: HALF, z: 0, inwardX: -1, inwardZ: 0 },
];

/** True when no bunker wall lies on the straight line from a to b (x/z only). */
export function hasLineOfSight(a, b) {
  const distance = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.ceil(distance / 0.5);
  for (let k = 1; k < steps; k++) {
    const t = k / steps;
    if (isBunkerWall(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
  }
  return true;
}

/**
 * Where to head next to reach `goal` from `from`. If one is inside the
 * bunker and the other outside, this returns a waypoint at the best door:
 * first a point in front of it, then a point just through it.
 */
export function routeThroughDoors(from, goal) {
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
  if (Math.hypot(approach.x - from.x, approach.z - from.z) > 1.5) return approach;
  return { x: door.x + door.inwardX * 5 * side, z: door.z + door.inwardZ * 5 * side };
}

/**
 * Moves an enemy's position by (dx, dz), one axis at a time so it slides
 * along bunker walls instead of passing through them.
 */
export function moveAvoidingWalls(position, dx, dz) {
  const radius = 0.8;
  if (!isBunkerWall(position.x + dx + Math.sign(dx) * radius, position.z)) position.x += dx;
  if (!isBunkerWall(position.x, position.z + dz + Math.sign(dz) * radius)) position.z += dz;
  position.x = clamp(position.x, -WORLD.ENEMY_LIMIT, WORLD.ENEMY_LIMIT);
  position.z = clamp(position.z, -WORLD.ENEMY_LIMIT, WORLD.ENEMY_LIMIT);
}
