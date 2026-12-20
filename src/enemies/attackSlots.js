/**
 * Attack slots: in 'slots' mode only the settings.chasers enemies closest to
 * the player (by route, not straight line) may chase and attack. Slots are
 * handed out once a second, and a holder keeps its slot unless another enemy
 * is clearly closer, so they don't flicker between two enemies.
 */
import { ENEMY_AI } from '../config.js';
import { settings } from '../settings.js';
import { stepsToTarget } from '../world/navGrid.js';

const holders = new Set();
let untilReassign = 0;

export const hasAttackSlot = (enemy) => holders.has(enemy);

/** Call once per frame with the live enemies. */
export function updateAttackSlots(enemies, dt) {
  // Dead enemies free their slot straight away.
  for (const enemy of holders) if (!enemies.includes(enemy)) holders.delete(enemy);
  untilReassign -= dt;
  if (untilReassign > 0 && holders.size >= Math.min(settings.chasers, enemies.length)) return;
  untilReassign = ENEMY_AI.SLOT_REASSIGN_SECONDS;

  const ranked = enemies
    .map((enemy) => {
      const layer = enemy.type === 'drone' ? 'air' : 'ground';
      const steps = stepsToTarget(enemy.root.position, layer);
      return { enemy, score: steps - (holders.has(enemy) ? ENEMY_AI.SLOT_STICKINESS_STEPS : 0) };
    })
    .sort((a, b) => a.score - b.score);
  holders.clear();
  for (const { enemy } of ranked.slice(0, settings.chasers)) holders.add(enemy);
}

export function clearAttackSlots() {
  holders.clear();
  untilReassign = 0;
}
