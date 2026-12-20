/**
 * Builds the whole static world, in a fixed order. The order matters: the
 * seeded generator is shared by ruins and then scenery.
 */
import { WORLD } from '../config.js';
import { createSeededRandom } from '../util/math.js';
import { buildSky } from './sky.js';
import { buildTerrain } from './terrain.js';
import { buildBunker } from './bunker.js';
import { buildRuins, buildTreesAndRocks, buildClouds } from './scenery.js';
import { buildNavGrid } from './navGrid.js';

export function buildWorld() {
  const random = createSeededRandom(WORLD.SEED);
  buildSky();
  buildTerrain();
  buildBunker();
  buildRuins(random);
  buildTreesAndRocks(random);
  buildClouds();
  // Last: the grid reads every collider added above.
  buildNavGrid();
}
