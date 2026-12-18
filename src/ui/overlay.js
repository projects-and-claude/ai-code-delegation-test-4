/** The menu / game-over overlay, and showing the touch sticks during play. */
import { byId } from '../util/dom.js';

const menu = byId('menu');
const sticks = [byId('fire-stick'), byId('move-stick')];

export function onPlayPressed(handler) {
  byId('play-button').onclick = handler;
}

export function hideOverlay() {
  menu.classList.add('hidden');
}

export function showGameOver(score, wave) {
  menu.classList.remove('hidden');
  byId('menu-title').textContent = 'YOU FELL';
  byId('menu-message').textContent = `Score ${score} · Reached wave ${wave}`;
  byId('play-button').textContent = 'AGAIN';
}

export function setSticksVisible(isVisible) {
  for (const stick of sticks) stick.style.display = isVisible ? 'block' : 'none';
}
