/** The round radar in the top-left: you in the centre, facing up. */
import { RADAR, ENEMIES } from '../config.js';
import { byId } from '../util/dom.js';
import { player } from '../player/player.js';
import { enemies } from '../enemies/enemies.js';
import { pickups } from '../items/pickups.js';

const context = byId('radar').getContext('2d');
// The canvas is 220 px, drawn at half size, so 110 is its centre.
const CENTER = 110;
const EDGE = 100;
const PIXELS_PER_METRE = 104 / RADAR.RANGE;

export function drawRadar() {
  context.clearRect(0, 0, 220, 220);
  context.save();
  context.translate(CENTER, CENTER);

  context.strokeStyle = '#fff3';
  context.beginPath();
  context.arc(0, 0, 55, 0, 7);
  context.stroke();

  context.fillStyle = '#fff';
  context.beginPath();
  context.moveTo(0, -10);
  context.lineTo(7, 8);
  context.lineTo(-7, 8);
  context.fill();

  const sin = Math.sin(player.yaw);
  const cos = Math.cos(player.yaw);
  /** Plots a world point relative to the player, clamped to the radar edge. */
  const dot = (x, z, color, radius) => {
    const dx = x - player.position.x;
    const dz = z - player.position.z;
    const rotatedX = dx * cos - dz * sin;
    const rotatedZ = dx * sin + dz * cos;
    const length = Math.hypot(rotatedX, rotatedZ) * PIXELS_PER_METRE;
    let px = rotatedX * PIXELS_PER_METRE;
    let pz = rotatedZ * PIXELS_PER_METRE;
    if (length > EDGE) {
      px *= EDGE / length;
      pz *= EDGE / length;
    }
    context.fillStyle = color;
    context.beginPath();
    context.arc(px, pz, radius, 0, 7);
    context.fill();
  };

  for (const cross of pickups) dot(cross.position.x, cross.position.z, '#4ef08a', 6);
  for (const enemy of enemies) {
    const stats = ENEMIES[enemy.type];
    dot(enemy.root.position.x, enemy.root.position.z, stats.radarColor, stats.radarSize);
  }
  context.restore();
}
