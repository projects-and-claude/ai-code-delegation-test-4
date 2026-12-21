/**
 * The bunker's floor plan and the questions gameplay asks about it: is this
 * point inside, is it a wall, can A see B. No meshes here (see bunker.js),
 * and no route-finding (see navGrid.js).
 */
import { BUNKER } from '../config.js';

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

/**
 * An open spot near the middle of the bunker. Runs no longer start here, but
 * scenery keeps ruins away from it, so the world looks as it always has.
 */
export const START_POSITION = [cellCenter(7) + 2, cellCenter(8)];

/** Start spots stay at least this far from every door's centre. */
const START_DOOR_CLEARANCE = 10;

/**
 * Where a run can start: open cells right next to the bunker's outer walls,
 * away from the doors. One is picked at random for each run.
 */
export const START_POSITIONS = (() => {
  const last = LAYOUT.length - 1;
  const doors = [[0, -HALF], [0, HALF], [-HALF, 0], [HALF, 0]];
  const spots = [];
  for (let row = 1; row < last; row++) {
    for (let column = 1; column < last; column++) {
      const isEdge = row === 1 || row === last - 1 || column === 1 || column === last - 1;
      if (!isEdge || !isOpenCell(column, row)) continue;
      const x = cellCenter(column);
      const z = cellCenter(row);
      if (doors.every(([dx, dz]) => Math.hypot(x - dx, z - dz) >= START_DOOR_CLEARANCE)) spots.push([x, z]);
    }
  }
  return spots;
})();

export const randomStartPosition = () => START_POSITIONS[Math.floor(Math.random() * START_POSITIONS.length)];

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
