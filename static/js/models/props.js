// Missiles and supply crates.
import * as THREE from 'three';
import { bake, dress } from './baking.js';
import { Q, SIDES, box, rbox } from './shapes.js';

const cyl = (r1, r2, h, n = 14, open = false) => new THREE.CylinderGeometry(r1, r2, h, n, 1, open);
const missileGeo = (p) => {
  p('crew', cyl(0.14, 0.14, 2.2, 12), 0, 0, 0, Q);
  p('dark', cyl(0.02, 0.14, 0.45, 12), 0, 0, 1.32, Q);
  for (const r of [0, Q]) {
    p('dark', box(0.75, 0.02, 0.35), 0, 0, -0.85, 0, 0, r + 0.785);
    p('dark', box(0.5, 0.02, 0.24), 0, 0, 0.35, 0, 0, r + 0.785);
  }
  p('glow', cyl(0.12, 0.05, 0.3, 10), 0, 0, -1.22, Q);
};

const simple = {
  crew: new THREE.MeshStandardMaterial({ color: '#d9dcd6', roughness: 0.5 }),
  dark: new THREE.MeshStandardMaterial({ color: '#2a2c2e', roughness: 0.6 }),
  glow: new THREE.MeshBasicMaterial({ color: '#ffd27a', toneMapped: false }),
  paint: new THREE.MeshStandardMaterial({ color: '#5c666b', roughness: 0.7 }),
  metal: new THREE.MeshStandardMaterial({ color: '#8b8475', roughness: 0.8 }),
  team: new THREE.MeshStandardMaterial({ color: '#d9a33a', roughness: 0.6 }),
};

export const buildMissile = () => dress(bake('missile', missileGeo), simple);

let canopy = null;
let lines = null;

/** Hangs above a crate that is dropped from the air. Its gores are orange and white in turn. */
export function buildParachute() {
  if (!canopy) {
    const TOP = 11.5;
    canopy = new THREE.SphereGeometry(4.6, 16, 6, 0, Math.PI * 2, 0, 1.25).toNonIndexed();
    canopy.scale(1, 0.8, 1).translate(0, TOP - 3.7, 0);
    canopy.computeVertexNormals();
    const { position } = canopy.attributes;
    const colors = [];
    for (let i = 0; i < position.count; i += 3) {
      const [x, z] = [0, 1, 2].reduce(
        ([a, b], k) => [a + position.getX(i + k), b + position.getZ(i + k)],
        [0, 0],
      );
      const gore = Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 16 - 1e-6);
      const color = new THREE.Color(gore % 2 ? '#e9e6dc' : '#d8742a');
      for (let k = 0; k < 3; k++) {
        colors.push(color.r, color.g, color.b);
      }
    }
    canopy.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const rim = TOP - 3.7 + 4.6 * 0.8 * Math.cos(1.25);
    const points = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2).flatMap((a) => [
      ...[Math.cos(a) * 0.8, 1.6, Math.sin(a) * 0.8],
      ...[Math.cos(a) * 4.36, rim, Math.sin(a) * 4.36],
    ]);
    lines = new THREE.BufferGeometry();
    lines.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  }
  const cloth = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const root = new THREE.Group();
  const dome = new THREE.Mesh(canopy, cloth);
  dome.castShadow = true;
  root.add(dome, new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ color: '#d8d4c8' })));
  return root;
}

export const buildCrate = () =>
  dress(
    bake('crate', (p) => {
      p('paint', rbox(2.2, 1.5, 2.2, 0.06), 0, 0.85);
      for (const y of [0.45, 1.25]) {
        p('dark', box(2.26, 0.1, 2.26), 0, y);
      }
      p('team', box(0.9, 0.02, 0.9), 0, 1.61);
      for (const s of SIDES) {
        p('dark', box(0.2, 0.12, 2.3), s * 0.8, 0.06);
      }
    }),
    simple,
  );
