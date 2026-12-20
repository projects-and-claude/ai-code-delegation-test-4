/** Builds the bunker's walls, floor, roof and ceiling lamps from its layout. */
import { THREE } from '../lib/three.js';
import { BUNKER } from '../config.js';
import { scene } from '../render/stage.js';
import { cellCenter } from './bunkerLayout.js';
import { addBoxCollider, addSolidMesh } from './collision.js';

/** Draws a 64×64 pixel-art texture with `draw(context)`. */
function canvasTexture(draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  draw(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  return texture;
}

/** Grey blocks with a yellow-and-black hazard stripe along the bottom. */
function drawWall(g) {
  g.fillStyle = '#6b6f78';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#585c65';
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 2; x++) g.fillRect(x * 32 + (y % 2) * 16 + 1, y * 16 + 1, 30, 14);
  }
  g.fillStyle = '#ffcf4d';
  g.fillRect(0, 58, 64, 6);
  g.fillStyle = '#222';
  for (let i = 0; i < 64; i += 12) g.fillRect(i, 58, 6, 6);
}

/** Dark concrete tiles. */
function drawFloor(g) {
  g.fillStyle = '#3a3d44';
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = '#2c2f35';
  g.lineWidth = 2;
  g.strokeRect(1, 1, 62, 62);
}

export function buildBunker() {
  const size = BUNKER.HALF_SIZE * 2;
  const cell = BUNKER.CELL_SIZE;
  const wallHeight = BUNKER.WALL_HEIGHT;

  const floorTexture = canvasTexture(drawFloor);
  floorTexture.wrapS = floorTexture.wrapT = THREE.RepeatWrapping;
  floorTexture.repeat.set(16, 16);

  const wallGeometry = new THREE.BoxGeometry(cell, wallHeight, cell);
  const wallMaterial = new THREE.MeshLambertMaterial({ map: canvasTexture(drawWall) });
  BUNKER.LAYOUT.forEach((row, j) => [...row].forEach((symbol, i) => {
    if (symbol !== '#') return;
    const x = cellCenter(i);
    const z = cellCenter(j);
    const wall = new THREE.Mesh(wallGeometry, wallMaterial);
    wall.position.set(x, wallHeight / 2, z);
    wall.castShadow = wall.receiveShadow = true;
    scene.add(wall);
    addSolidMesh(wall);
    addBoxCollider({ x0: x - cell / 2, x1: x + cell / 2, z0: z - cell / 2, z1: z + cell / 2, top: wallHeight,
      isBunkerWall: true });
  }));

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(size, size),
    new THREE.MeshLambertMaterial({ map: floorTexture }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.02; // just above the flattened terrain, to avoid flicker
  floor.receiveShadow = true;
  scene.add(floor);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(size, BUNKER.ROOF_THICKNESS, size),
    new THREE.MeshLambertMaterial({ color: 0x5c5852 }));
  roof.position.y = BUNKER.ROOF_Y;
  roof.castShadow = roof.receiveShadow = true;
  scene.add(roof);
  addSolidMesh(roof);

  for (const [i, j] of BUNKER.LAMP_CELLS) {
    const light = new THREE.PointLight(0xffb060, 1, 20);
    light.position.set(cellCenter(i), 3.7, cellCenter(j));
    scene.add(light);
    const fixture = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.8),
      new THREE.MeshBasicMaterial({ color: 0xffe0a0 }));
    fixture.position.set(cellCenter(i), 4.25, cellCenter(j));
    scene.add(fixture);
  }
}
