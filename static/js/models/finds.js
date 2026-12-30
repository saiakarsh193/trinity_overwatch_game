// What stands at each hidden find: a crashed plane, a prison camp, a drone van and so on.
import * as THREE from 'three';
import { MAT, cyl } from './buildings.js';
import { Q, SIDES, box, mergeMeshes } from './shapes.js';

const FIND_MATS = {
  mug: new THREE.MeshStandardMaterial({ color: '#d8584a', roughness: 0.28 }),
  coffee: new THREE.MeshStandardMaterial({ color: '#2a170d', roughness: 0.15 }),
  canvas: new THREE.MeshStandardMaterial({ color: '#6c7358', roughness: 0.95, side: THREE.DoubleSide }),
  blue: new THREE.MeshStandardMaterial({ color: '#4f9fd8', roughness: 0.6 }),
};

/** Each builder calls add(material, geometry, x, y, z, rx, ry, rz) in metres, facing +z. */
const BUILD = {
  plane(add) {
    add('steel', cyl(1.7, 1.7, 11, 18), 0, 1.3, 0, Q);
    add('steel', new THREE.SphereGeometry(1.7, 18, 12), 0, 1.3, 5.5);
    add('glass', box(2.1, 0.7, 0.8), 0, 2.2, 6.1, -0.4);
    add('steel', cyl(0.5, 1.7, 5, 18), 0, 1.7, -7.8, -Q - 0.08);
    add('steel', box(11, 0.28, 2.8), -6.4, 1.6, 0.6, 0, 0.1, 0.13);
    add('steel', box(6, 0.28, 2.8), 9.5, 0.5, -3.2, 0.1, 0.8, -0.05); // the wing that broke off
    add('steel', box(0.26, 3.4, 2), 0, 3.6, -9.2, -0.25);
    add('steel', box(5.4, 0.2, 1.5), 0, 2.2, -9.4);
    add('dark', cyl(0.6, 0.5, 2, 12), -5, 1.2, 1.9, Q);
    add('blue', box(3.5, 0.5, 0.08), 0, 1.6, -2, 0, Q);
    for (const [x, z] of [
      [3.6, 2.4],
      [4.8, 4.2],
      [3.2, 5],
    ]) {
      add('wood', box(1.3, 1.1, 1.3), x, 0.5, z, 0, x);
    }
  },

  camp(add) {
    const half = 9;
    for (let i = 0; i < 4; i++) {
      const sin = Math.round(Math.sin(i * Q));
      const cos = Math.round(Math.cos(i * Q));
      const gate = i === 0;
      for (const s of SIDES) {
        const w = gate ? 6 : 9;
        const along = s * (half - w / 2);
        for (const y of [0.7, 1.5, 2.3]) {
          add('steel', box(w, 0.06, 0.06), cos * along + sin * half, y, cos * half - sin * along, 0, i * Q);
        }
        add('dark', cyl(0.08, 0.08, 2.8, 6), cos * s * half + sin * half, 1.4, cos * half - sin * s * half);
        add('dark', cyl(0.08, 0.08, 2.8, 6), cos * s * 3 + sin * half, 1.4, cos * half - sin * s * 3);
      }
    }
    for (const x of [-4.6, 4.6]) {
      add('canvas', new THREE.CylinderGeometry(2.4, 2.4, 6, 3, 1).rotateX(Q).rotateZ(Math.PI), x, 1.1, -4);
    }
    add('clad', box(2.6, 0.3, 2.6), -7.4, 5.2, 7.4);
    add('roof', box(3, 0.2, 3), -7.4, 7.2, 7.4);
    for (const x of SIDES) {
      for (const z of SIDES) {
        add('dark', cyl(0.09, 0.09, 7.2, 6), -7.4 + x * 1.1, 3.6, 7.4 + z * 1.1);
      }
    }
    add('lamp', box(0.7, 0.4, 0.2), -6.9, 5.9, 6.1);
  },

  van(add) {
    add('hull', box(2.7, 2.3, 4.8), 0, 2, -0.9);
    add('hull', box(2.6, 1.7, 1.8), 0, 1.55, 2.5);
    add('glass', box(2.4, 0.8, 0.1), 0, 2, 3.42, -0.1);
    add('beacon', box(1.4, 0.12, 0.05), 0, 1.2, 3.44);
    for (const x of SIDES) {
      for (const z of [-2.3, -0.9, 2.4]) {
        add('dark', cyl(0.56, 0.56, 0.4, 14), x * 1.3, 0.56, z, 0, 0, Q);
      }
    }
    add('dark', box(2.4, 0.16, 2.4), 0, 3.24, -1.7);
    add('steel', cyl(0.07, 0.07, 3, 6), 0.9, 4.5, 0.9);
    add('white', new THREE.SphereGeometry(0.8, 14, 8, 0, 6.3, 0, 1.2), -0.7, 3.2, 0.7, 0.9);
    for (const x of SIDES) {
      for (const z of SIDES) {
        add('steel', cyl(0.4, 0.4, 0.05, 12), x * 0.6, 3.6, -1.7 + z * 0.6);
      }
    }
  },

  cache(add) {
    add('hull', box(6, 2.4, 2.4), 0, 1.2, 0);
    for (let i = -2; i <= 2; i++) {
      add('dark', box(0.12, 2.3, 2.5), i * 1.2, 1.2, 0);
    }
    add('canvas', new THREE.PlaneGeometry(10, 7).rotateX(-Q), 0, 3.4, 0.6, 0.16);
    for (const x of SIDES) {
      add('dark', cyl(0.07, 0.07, 3.6, 6), x * 4.8, 1.6, 3.6);
      add('dark', cyl(0.07, 0.07, 4.4, 6), x * 4.8, 1.9, -2.6);
    }
    for (const [x, y, turn] of [
      [-1.8, 0.35, 0],
      [0, 0.35, 0.2],
      [-0.9, 1, 0.1],
      [2, 0.35, -0.3],
    ]) {
      add('wood', box(1.6, 0.62, 0.8), x, y, 2.6, 0, turn);
      add('blue', box(0.3, 0.64, 0.82), x, y, 2.6, 0, turn);
    }
  },

  mast(add) {
    const height = 17;
    for (const x of SIDES) {
      for (const z of SIDES) {
        add('steel', box(0.14, height, 0.14), x * 0.8, height / 2, z * 0.8);
      }
    }
    for (let y = 1.4; y < height; y += 2.2) {
      for (const s of SIDES) {
        add('steel', box(2.4, 0.08, 0.08), 0, y, s * 0.8, 0, 0, s * 0.7);
        add('steel', box(0.08, 0.08, 2.4), s * 0.8, y, 0, s * 0.7);
      }
    }
    for (const [y, turn] of [
      [height - 1.5, 0.4],
      [height - 4, 2.4],
    ]) {
      add('white', cyl(1.3, 0.5, 0.6, 18), Math.sin(turn) * 1.4, y, Math.cos(turn) * 1.4, Q, 0, -turn);
    }
    add('beacon', new THREE.SphereGeometry(0.2, 8, 6), 0, height + 0.3, 0);
    add('concrete', box(4, 2.6, 3), 3.6, 1.3, 0);
    add('roof', box(4.4, 0.2, 3.4), 3.6, 2.7, 0);
    add('glass', box(1.2, 0.8, 0.06), 3.2, 1.6, 1.52);
  },

  mug(add) {
    add('mug', new THREE.CylinderGeometry(2.5, 2.3, 5.8, 32, 1, true), 0, 2.9);
    add('white', new THREE.CylinderGeometry(2.3, 2.15, 5.6, 32, 1, true).scale(-1, 1, 1), 0, 2.95);
    add('white', new THREE.TorusGeometry(2.42, 0.1, 8, 32).rotateX(Q), 0, 5.8);
    add('coffee', new THREE.CircleGeometry(2.3, 32).rotateX(-Q), 0, 5);
    add('mug', new THREE.TorusGeometry(1.45, 0.34, 10, 24, Math.PI).rotateZ(-Q), 2.35, 3);
  },
};

/** The model for a find, or null for the stranded crew, whose tank is drawn as an escort. */
export function buildFind(kind) {
  if (!BUILD[kind]) {
    return null;
  }
  const parts = new THREE.Group();
  BUILD[kind]((mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo, FIND_MATS[mat] || MAT[mat]);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    parts.add(mesh);
  });
  const model = new THREE.Group();
  model.add(...mergeMeshes(parts));
  return model;
}
