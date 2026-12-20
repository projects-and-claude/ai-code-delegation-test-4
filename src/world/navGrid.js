/**
 * Enemy route-finding across the whole map, bunker and outdoors alike.
 *
 * The map is split into square cells. Each kind of mover has a mask of the
 * cells it can't enter:
 *   ground: bunker walls, plus trees, rocks and ruins (for walkers)
 *   air:    bunker walls only; drones fly over everything outdoors
 * A breadth-first search from the target's cell gives every open cell its
 * number of steps to the target (a "flow field"). An enemy goes straight at
 * the target when the way is clear, and otherwise follows the steps down,
 * cutting ahead to the furthest step it can reach in a straight line.
 * Doors need no special handling: they're just open cells. Guards that must
 * stay in the bunker (or outside it) use layers with the other domain blocked.
 */
import { NAV } from '../config.js';
import { isBunkerWall, isInsideBunker } from './bunkerLayout.js';
import { forEachBoxCollider, forEachCircleCollider } from './collision.js';

const CELL = NAV.CELL_SIZE;
const EXTENT = NAV.HALF_EXTENT;
const SIDE = Math.ceil((EXTENT * 2) / CELL);
const UNREACHED = 0xffff;

/** One movement kind: which cells are blocked and the steps to the target. */
const createLayer = () => ({
  blocked: new Uint8Array(SIDE * SIDE),
  steps: new Uint16Array(SIDE * SIDE).fill(UNREACHED),
});
/**
 * Full layers for enemies that may go anywhere, and one per domain (the
 * bunker, or everything outside it) for guards that must stay in theirs.
 */
const layers = {
  ground: createLayer(),
  air: createLayer(),
  'ground-inside': createLayer(),
  'ground-outside': createLayer(),
  'air-inside': createLayer(),
  'air-outside': createLayer(),
};
const DOMAIN_LAYERS = [
  ['ground-inside', 'ground', 'inside'], ['ground-outside', 'ground', 'outside'],
  ['air-inside', 'air', 'inside'], ['air-outside', 'air', 'outside'],
];

/** 'inside' for a point in the bunker, 'outside' for anywhere else. */
export const domainOf = (x, z) => (isInsideBunker(x, z) ? 'inside' : 'outside');

const toColumn = (x) => Math.min(SIDE - 1, Math.max(0, Math.floor((x + EXTENT) / CELL)));
const centerOf = (index) => (index + 0.5) * CELL - EXTENT;
const cellIndex = (x, z) => toColumn(z) * SIDE + toColumn(x);

/**
 * Marks blocked cells. Call once, after the bunker and all scenery have
 * added their colliders.
 */
export function buildNavGrid() {
  const grown = NAV.CLEARANCE;
  for (let row = 0; row < SIDE; row++) {
    for (let column = 0; column < SIDE; column++) {
      const x = centerOf(column);
      const z = centerOf(row);
      const isWall = isBunkerWall(x, z);
      layers.air.blocked[row * SIDE + column] = isWall ? 1 : 0;
      layers.ground.blocked[row * SIDE + column] = isWall ? 1 : 0;
    }
  }
  // Trees, rocks and ruins block every cell they (plus clearance) cover.
  const blockArea = (x0, x1, z0, z1, isInside) => {
    for (let row = toColumn(z0); row <= toColumn(z1); row++) {
      for (let column = toColumn(x0); column <= toColumn(x1); column++) {
        if (isInside(centerOf(column), centerOf(row))) layers.ground.blocked[row * SIDE + column] = 1;
      }
    }
  };
  forEachCircleCollider((c) => {
    const r = c.r + grown;
    blockArea(c.x - r, c.x + r, c.z - r, c.z + r, (x, z) => Math.hypot(x - c.x, z - c.z) < r);
  });
  forEachBoxCollider((b) => {
    blockArea(b.x0 - grown, b.x1 + grown, b.z0 - grown, b.z1 + grown,
      (x, z) => x > b.x0 - grown && x < b.x1 + grown && z > b.z0 - grown && z < b.z1 + grown);
  });
  // Domain layers: the full layer, with the other domain blocked as well.
  for (const [name, base, domain] of DOMAIN_LAYERS) {
    const blocked = layers[name].blocked;
    blocked.set(layers[base].blocked);
    for (let row = 0; row < SIDE; row++) {
      for (let column = 0; column < SIDE; column++) {
        if (domainOf(centerOf(column), centerOf(row)) !== domain) blocked[row * SIDE + column] = 1;
      }
    }
  }
}

// The eight neighbours, as [column offset, row offset].
const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const queue = new Int32Array(SIDE * SIDE);
let targetCell = -1;
const target = { x: 0, z: 0 };

/** True when a diagonal step from (column,row) by (dc,dr) doesn't clip a corner. */
function canStep(blocked, column, row, dc, dr) {
  if (dc && dr) {
    return !blocked[row * SIDE + column + dc] && !blocked[(row + dr) * SIDE + column];
  }
  return true;
}

/** Breadth-first search outwards from the target's cell. */
function fillSteps(layer) {
  const { blocked, steps } = layer;
  steps.fill(UNREACHED);
  let head = 0;
  let tail = 0;
  steps[targetCell] = 0;
  queue[tail++] = targetCell;
  while (head < tail) {
    const cell = queue[head++];
    const column = cell % SIDE;
    const row = (cell - column) / SIDE;
    for (const [dc, dr] of NEIGHBOURS) {
      const c = column + dc;
      const r = row + dr;
      if (c < 0 || r < 0 || c >= SIDE || r >= SIDE) continue;
      const next = r * SIDE + c;
      if (blocked[next] || steps[next] !== UNREACHED || !canStep(blocked, column, row, dc, dr)) continue;
      steps[next] = steps[cell] + 1;
      queue[tail++] = next;
    }
  }
}

/**
 * Points both flow fields at `position` (normally the player). Cheap to call
 * every frame: the fields are only rebuilt when it moves into a new cell.
 */
export function setNavTarget(position) {
  target.x = position.x;
  target.z = position.z;
  const cell = cellIndex(position.x, position.z);
  if (cell === targetCell) return;
  targetCell = cell;
  fillSteps(layers.ground);
  fillSteps(layers.air);
  // Only the player's own domain needs routes; guards elsewhere patrol.
  const domain = domainOf(position.x, position.z);
  for (const [name, , layerDomain] of DOMAIN_LAYERS) {
    if (layerDomain === domain) fillSteps(layers[name]);
  }
}

/** Grid steps from `position` to the nav target on `layer`; Infinity if unreachable. */
export function stepsToTarget(position, layer) {
  const steps = layers[layer].steps[cellIndex(position.x, position.z)];
  return steps === UNREACHED ? Infinity : steps;
}

/**
 * True when a corridor NAV.PATH_HALF_WIDTH wide from a to b crosses no
 * blocked cell. The last stretch next to the target is not checked, so a
 * player standing beside a tree still counts as reachable.
 */
function isPathClear(layer, ax, az, bx, bz, ignoreLast = 0) {
  const length = Math.hypot(bx - ax, bz - az);
  if (length < 1e-3) return true;
  const sideX = -(bz - az) / length * NAV.PATH_HALF_WIDTH;
  const sideZ = (bx - ax) / length * NAV.PATH_HALF_WIDTH;
  const checked = length - ignoreLast;
  for (let d = 0.5; d < checked; d += 0.5) {
    const x = ax + (bx - ax) * d / length;
    const z = az + (bz - az) * d / length;
    for (const s of [0, 1, -1]) {
      if (layer.blocked[cellIndex(x + sideX * s, z + sideZ * s)]) return false;
    }
  }
  return true;
}

/** The neighbour of `cell` with the fewest steps left, or -1 if none is closer. */
function stepDown(layer, cell) {
  const column = cell % SIDE;
  const row = (cell - column) / SIDE;
  let best = -1;
  let bestSteps = layer.steps[cell];
  for (const [dc, dr] of NEIGHBOURS) {
    const c = column + dc;
    const r = row + dr;
    if (c < 0 || r < 0 || c >= SIDE || r >= SIDE) continue;
    const next = r * SIDE + c;
    if (layer.blocked[next] || !canStep(layer.blocked, column, row, dc, dr)) continue;
    if (layer.steps[next] < bestSteps) {
      bestSteps = layer.steps[next];
      best = next;
    }
  }
  return best;
}

/**
 * Where an enemy at `from` should head next to reach the nav target.
 * @param kind a layer name: 'ground' (walkers) or 'air' (drones), optionally
 *   limited to a domain, as in 'ground-inside'
 * @returns {{x:number, z:number}} a point to move straight towards
 */
export function nextStep(from, kind) {
  const layer = layers[kind];
  if (isPathClear(layer, from.x, from.z, target.x, target.z, 1.5)) return { x: target.x, z: target.z };

  let cell = cellIndex(from.x, from.z);
  // Pressed into a blocked cell (an edge of a collider): start from the
  // nearest open neighbour instead.
  if (layer.blocked[cell] || layer.steps[cell] === UNREACHED) {
    const escape = stepDown(layer, cell);
    if (escape < 0) return { x: target.x, z: target.z };
    cell = escape;
  }

  // Follow the steps down, remembering the furthest one in a straight line.
  // Always take at least the first step, so an enemy never waits on its own cell.
  let furthest = stepDown(layer, cell);
  if (furthest < 0) return { x: target.x, z: target.z };
  let current = furthest;
  for (let k = 0; k < NAV.LOOKAHEAD_CELLS; k++) {
    const next = stepDown(layer, current);
    if (next < 0) break;
    current = next;
    const x = centerOf(current % SIDE);
    const z = centerOf((current - (current % SIDE)) / SIDE);
    if (isPathClear(layer, from.x, from.z, x, z)) furthest = current;
    else break;
  }
  const column = furthest % SIDE;
  return { x: centerOf(column), z: centerOf((furthest - column) / SIDE) };
}

/** True when the straight way from a to b is open for this movement kind. */
export const isWayClear = (kind, a, b) => isPathClear(layers[kind], a.x, a.z, b.x, b.z, 1.5);
