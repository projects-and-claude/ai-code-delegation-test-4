/**
 * Entry point. Builds the world, wires input to gameplay, and runs the frame
 * loop. The order of the steps in updatePlaying() is part of how the game
 * feels: treat reordering it as a gameplay change.
 */
import { THREE } from './lib/three.js';
import { WORLD, LOOK, RENDER } from './config.js';
import { session } from './state.js';
import { renderer, scene, camera } from './render/stage.js';
import { shouldDrawFrame } from './render/framePacing.js';
import { buildWorld } from './world/world.js';
import { terrainHeight, updateWater } from './world/terrain.js';
import { updateClouds } from './world/scenery.js';
import { followView } from './world/sky.js';
import { player, jump, updatePlayerMovement, regenerateHealth } from './player/player.js';
import { recoverRecoil, updateCameraRig } from './player/cameraRig.js';
import {
  swapWeapon, startReload, updateWeapons, updateWeaponViewModel, isAimingAtEnemy,
} from './weapons/weapons.js';
import { setViewModelVisible } from './weapons/viewModel.js';
import { updateEnemies } from './enemies/enemies.js';
import { updateProjectiles } from './enemies/projectiles.js';
import { updatePickups } from './items/pickups.js';
import { updateParticles } from './fx/particles.js';
import { bindTouchActions, setLookScale } from './input/touch.js';
import { bindKeyboardActions } from './input/keyboardMouse.js';
import { readIntent } from './input/intent.js';
import { updateHud } from './ui/hud.js';
import { onPlayPressed } from './ui/overlay.js';
import { enableLandscapeFullscreen } from './ui/fullscreen.js';
import { setUpEnemySettings } from './ui/enemySettings.js';
import { setUpSettingsScreen } from './ui/settingsScreen.js';
import { startRun } from './game.js';

buildWorld();

// ---- input → gameplay ----
const isPlaying = () => session.mode === 'play';
const actions = {
  jump: () => isPlaying() && jump(),
  swap: () => isPlaying() && swapWeapon(),
  // Matches the current behaviour: R works outside a run too (it's harmless).
  reload: () => startReload(),
};
bindTouchActions(actions);
bindKeyboardActions(actions);
onPlayPressed(startRun);
enableLandscapeFullscreen();
setUpEnemySettings();
setUpSettingsScreen();

// ---- frame steps ----

/** One frame of a run, in a fixed order. */
function updatePlaying(dt) {
  session.clock += dt;
  setLookScale(isAimingAtEnemy() ? LOOK.AIM_SLOWDOWN : 1);
  recoverRecoil(dt);

  const intent = readIntent();
  const isSprinting = updatePlayerMovement(dt, intent);
  updateWeapons(dt, intent.triggerHeld);
  regenerateHealth(dt, session.clock);

  updateCameraRig(dt, isSprinting, session.clock);
  updateWeaponViewModel(dt, isSprinting);

  updateEnemies(dt);
  updateProjectiles(dt);
  updatePickups(dt, session.clock);
}

const menuEye = new THREE.Vector3();

/** Before the first run: a slow fly-over of the map. */
function updateMenuCamera() {
  const angle = session.clock * 0.04;
  menuEye.set(Math.cos(angle) * 55, 0, Math.sin(angle) * 55);
  menuEye.y = Math.max(terrainHeight(menuEye.x, menuEye.z), WORLD.WATER_LEVEL) + 14;
  camera.position.copy(menuEye);
  camera.rotation.set(-0.18, -angle, 0);
  followView(menuEye, menuEye);
  setViewModelVisible(false);
}

// ---- loop ----
let lastFrameTime = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  // Skipped refreshes do no work at all; the next frame's dt covers them.
  if (!shouldDrawFrame(now, isPlaying() ? RENDER.MAX_FPS_PLAYING : RENDER.MAX_FPS_IDLE)) return;

  // Clamp so a background tab or a hitch never makes things jump far.
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;

  if (isPlaying()) {
    updatePlaying(dt);
    updateHud(dt);
    setViewModelVisible(true);
  } else {
    session.clock += dt;
    if (session.mode === 'menu') updateMenuCamera();
  }

  updateParticles(dt);
  updateClouds(dt);
  updateWater(session.clock);
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
