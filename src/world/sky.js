/** The sky dome, the sun disc and the scene's lights. */
import { THREE } from '../lib/three.js';
import { clamp } from '../util/math.js';
import { scene } from '../render/stage.js';

let skyDome;
let sunLight;

/** Builds the sky and lights and adds them to the scene. */
export function buildSky() {
  const geometry = new THREE.SphereGeometry(500, 24, 16);
  const top = new THREE.Color(0x4f8fd0);
  const horizon = new THREE.Color(0xf3d9b0);
  const positions = geometry.attributes.position;
  const colors = [];
  for (let i = 0; i < positions.count; i++) {
    const t = clamp(positions.getY(i) / 500, 0, 1) ** 0.6;
    const color = horizon.clone().lerp(top, t);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  skyDome = new THREE.Mesh(geometry,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }));
  scene.add(skyDome);

  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(18, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff2c0, fog: false }));
  sunDisc.position.set(220, 160, -300);
  skyDome.add(sunDisc);

  scene.add(new THREE.HemisphereLight(0xcfe4ff, 0x5a4a32, 0.75));

  sunLight = new THREE.DirectionalLight(0xffe6c0, 1.05);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  // The shadow only covers the area around the player; followView moves it.
  Object.assign(sunLight.shadow.camera,
    { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 200 });
  scene.add(sunLight, sunLight.target);
}

/**
 * Keeps the sky centred on the camera and the sun's shadow box centred on
 * `anchor`, so the sky never ends and nearby shadows stay sharp.
 */
export function followView(cameraPosition, anchor) {
  skyDome.position.copy(cameraPosition);
  sunLight.position.set(anchor.x + 60, anchor.y + 90, anchor.z - 40);
  sunLight.target.position.copy(anchor);
}
