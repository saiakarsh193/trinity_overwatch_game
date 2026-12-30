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
