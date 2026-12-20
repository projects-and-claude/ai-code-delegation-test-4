/** Splits a wave's enemies into roles (hunter, inside guard, outside guard). */
import { ENEMY_AI } from '../config.js';

export const ROLES = ['hunter', 'inside', 'outside'];

/**
 * Roles for `count` enemies, in proportion to `mix` (role → weight), in a
 * random order. Rounds by largest remainder, so 1:1:1 over 7 gives 3/2/2.
 */
export function assignRoles(count, mix) {
  let weights = ROLES.map((role) => Math.max(0, mix[role] || 0));
  let total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) {
    weights = ROLES.map((role) => ENEMY_AI.DEFAULT_MIX[role]);
    total = weights.reduce((a, b) => a + b, 0);
  }
  const exact = weights.map((w) => (w / total) * count);
  const counts = exact.map(Math.floor);
  const byRemainder = exact.map((e, i) => [e - counts[i], i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; counts.reduce((a, b) => a + b, 0) < count; k++) counts[byRemainder[k][1]]++;

  const roles = counts.flatMap((n, i) => Array(n).fill(ROLES[i]));
  for (let i = roles.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [roles[i], roles[j]] = [roles[j], roles[i]];
  }
  return roles;
}
