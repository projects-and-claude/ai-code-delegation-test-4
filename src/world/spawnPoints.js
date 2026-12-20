/** Finds places to put new enemies and pickups: half inside, half outside. */
import { BUNKER } from '../config.js';
import { randomBetween } from '../util/math.js';
import { isOpenLand } from './terrain.js';
import { cellCenter, isOpenCell } from './bunkerLayout.js';

/**
 * A random open bunker cell or patch of dry land, at least `minDistance`
 * metres from `awayFrom`. Returns [x, z].
 * @param domain 'inside' (the bunker), 'outside', or 'any' (either, 50/50)
 */
export function findSpawnPoint(minDistance, awayFrom, domain = 'any') {
  const half = BUNKER.HALF_SIZE;
  for (let attempt = 0; attempt < 80; attempt++) {
    let x;
    let z;
    const isInside = domain === 'any' ? Math.random() < 0.5 : domain === 'inside';
    if (isInside) {
      const column = 1 + Math.floor(Math.random() * 14);
      const row = 1 + Math.floor(Math.random() * 14);
      if (!isOpenCell(column, row)) continue;
      x = cellCenter(column);
      z = cellCenter(row);
    } else {
      const angle = randomBetween(0, 6.28);
      const distance = randomBetween(half + 6, half + 38);
      x = Math.cos(angle) * distance;
      z = Math.sin(angle) * distance;
      if (!isOpenLand(x, z)) continue;
    }
    if (Math.hypot(x - awayFrom.x, z - awayFrom.z) >= minDistance) return [x, z];
  }
  return domain === 'outside' ? [0, -(half + 20)] : [cellCenter(1), cellCenter(14)];
}
