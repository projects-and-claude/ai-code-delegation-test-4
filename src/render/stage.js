/** The renderer, the scene and the player camera, kept sized to the window. */
import { THREE } from '../lib/three.js';
import { WORLD, RENDER } from '../config.js';

export const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, RENDER.MAX_PIXEL_RATIO));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

export const scene = new THREE.Scene();
scene.fog = new THREE.Fog(new THREE.Color(WORLD.FOG_COLOR), WORLD.FOG_NEAR, WORLD.FOG_FAR);

export const camera = new THREE.PerspectiveCamera(75, 1, 0.05, 600);
// Yaw first, then pitch, then roll: the usual first-person order.
camera.rotation.order = 'YXZ';
scene.add(camera);

function fitToWindow() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', fitToWindow);
fitToWindow();
