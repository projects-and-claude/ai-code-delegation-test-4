/**
 * Attack slots: in 'slots' and 'both' modes only the settings.chasers enemies closest to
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

/**
 * Call once per frame with the live enemies.
 * @param isEligible (enemy) → may it hold a slot (in 'both' mode, only if its role allows chasing)
 * @param layerOf    (enemy) → the nav layer its route distance is measured on
 */
export function updateAttackSlots(enemies, dt, isEligible, layerOf) {
  // Dead enemies free their slot straight away.
  for (const enemy of holders) if (!enemies.includes(enemy)) holders.delete(enemy);
  untilReassign -= dt;
  // Re-rank early when a slot is free (an enemy died) or a holder stopped being eligible.
  for (const enemy of holders) if (!isEligible(enemy)) holders.delete(enemy);
  const wanted = Math.min(settings.chasers, enemies.filter(isEligible).length);
  if (untilReassign > 0 && holders.size >= wanted) return;
  untilReassign = ENEMY_AI.SLOT_REASSIGN_SECONDS;

  const ranked = enemies
    .filter(isEligible)
    .map((enemy) => {
      const steps = stepsToTarget(enemy.root.position, layerOf(enemy));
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
