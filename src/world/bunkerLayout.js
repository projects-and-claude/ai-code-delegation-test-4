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

/** Where a new run starts: an open spot near the middle of the bunker. */
export const START_POSITION = [cellCenter(7) + 2, cellCenter(8)];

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
