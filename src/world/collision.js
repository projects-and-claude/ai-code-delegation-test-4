/**
 * Static collision for the player and the list of meshes that stop bullets.
 * Circles (trees, rocks) and axis-aligned boxes (walls, ruins) are pushed
 * into these lists while the world is built.
 */
import { WORLD } from '../config.js';
import { clamp } from '../util/math.js';
import { terrainHeight } from './terrain.js';

/** @type {{x:number, z:number, r:number}[]} */
const circles = [];
/** @type {{x0:number, x1:number, z0:number, z1:number, top:number, isBunkerWall?:boolean}[]} */
const boxes = [];
/** Meshes that bullets hit (enemies are added separately when raycasting). */
export const solidMeshes = [];

export const addCircleCollider = (x, z, r) => circles.push({ x, z, r });
export const addBoxCollider = (box) => boxes.push(box);
export const addSolidMesh = (mesh) => solidMeshes.push(mesh);

/**
 * Height the player stands on at (x, z): terrain, the shallow lake bed, or
 * the top of a box they're already above (within reach of a step).
 */
export function groundHeightAt(x, z, eyeY) {
  let ground = Math.max(terrainHeight(x, z), WORLD.WATER_LEVEL - 1.1);
  for (const b of boxes) {
    const isUnder = x > b.x0 - 0.3 && x < b.x1 + 0.3 && z > b.z0 - 0.3 && z < b.z1 + 0.3;
    if (isUnder && b.top < eyeY + 0.6) ground = Math.max(ground, b.top);
  }
  return ground;
}

/** Calls `visit(circle)` for every tree and rock collider. */
export const forEachCircleCollider = (visit) => circles.forEach(visit);
/** Calls `visit(box)` for every wall and ruin collider. */
export const forEachBoxCollider = (visit) => boxes.forEach(visit);

const PLAYER_RULES = { limit: WORLD.PLAYER_LIMIT, includeCircles: true, wallsAlwaysSolid: false };

/**
 * Pushes a circle of `radius` at `position` out of every collider it
 * overlaps, ignoring boxes whose top is below `feetY` (standing on them).
 * @param rules  limit: keep within ±limit metres of the centre;
 *               includeCircles: collide with trees and rocks;
 *               wallsAlwaysSolid: bunker walls block even from above
 *               (for flying drones, so they never drop in through the roof)
 */
export function pushOutOfColliders(position, radius, feetY, rules = PLAYER_RULES) {
  if (rules.includeCircles) pushOutOfCircles(position, radius);
  for (const b of boxes) {
    const isAbove = feetY >= b.top - 0.05 && !(rules.wallsAlwaysSolid && b.isBunkerWall);
    if (isAbove) continue;
    pushOutOfBox(position, radius, b);
  }
  position.x = clamp(position.x, -rules.limit, rules.limit);
  position.z = clamp(position.z, -rules.limit, rules.limit);
}

function pushOutOfCircles(position, radius) {
  for (const c of circles) {
    const dx = position.x - c.x;
    const dz = position.z - c.z;
    const distance = Math.hypot(dx, dz);
    const minimum = c.r + radius;
    if (distance < minimum && distance > 1e-4) {
      position.x = c.x + dx / distance * minimum;
      position.z = c.z + dz / distance * minimum;
    }
  }
}

function pushOutOfBox(position, radius, b) {
  const nearestX = clamp(position.x, b.x0, b.x1);
  const nearestZ = clamp(position.z, b.z0, b.z1);
  const dx = position.x - nearestX;
  const dz = position.z - nearestZ;
  const distance = Math.hypot(dx, dz);
  if (distance >= radius) return;

  if (distance > 1e-4) {
    position.x = nearestX + dx / distance * radius;
    position.z = nearestZ + dz / distance * radius;
    return;
  }
  // Centre is inside the box: leave by the nearest side.
  const toLeft = position.x - b.x0;
  const toRight = b.x1 - position.x;
  const toNear = position.z - b.z0;
  const toFar = b.z1 - position.z;
  const nearest = Math.min(toLeft, toRight, toNear, toFar);
  if (nearest === toLeft) position.x = b.x0 - radius;
  else if (nearest === toRight) position.x = b.x1 + radius;
  else if (nearest === toNear) position.z = b.z0 - radius;
  else position.z = b.z1 + radius;
}
