// Home base, enemy bases and villages.
import * as THREE from 'three';
import { Q, SIDES, box, mergeMeshes } from './shapes.js';
import { SCENERY_COLORS, buildScenery } from './scenery.js';
import { worn } from '../render/surfaces.js';
import { rng } from '../world/maths.js';

export const cyl = (r1, r2, h, n = 14, open = false) => new THREE.CylinderGeometry(r1, r2, h, n, 1, open);
/** Shared by buildings and hidden finds. */
export const MAT = Object.fromEntries(
  Object.entries({
    plaster: '#c9cac6',
    plaster2: '#9fa5a8',
    clad: '#565c62',
    roof: '#3b4045',
    wood: '#8c6b4d',
    concrete: '#94999b',
    steel: '#848c92',
    hull: '#5f6c74',
    dark: '#1f2326',
    white: '#e4e7e8',
  }).map(([k, c]) => [
    k,
    new THREE.MeshStandardMaterial({
      color: c,
      roughness: k === 'steel' ? 0.5 : 0.85,
      metalness: k === 'steel' ? 0.5 : 0,
    }),
  ]),
);
Object.assign(MAT, SCENERY_COLORS, {
  glass: new THREE.MeshStandardMaterial({
    color: '#1b2a35',
    roughness: 0.08,
    metalness: 0.75,
    envMapIntensity: 1.5,
  }),
  solar: new THREE.MeshStandardMaterial({ color: '#13233d', roughness: 0.2, metalness: 0.6 }),
  lamp: new THREE.MeshBasicMaterial({ color: '#fff4dc', toneMapped: false }),
  beacon: new THREE.MeshBasicMaterial({ color: '#ff4b33', toneMapped: false }),
});

for (const name in MAT) {
  if (MAT[name].isMeshStandardMaterial && !['glass', 'solar'].includes(name)) {
    MAT[name].onBeforeCompile = worn;
  }
}

/** Fill every village and base, add matching solids, and return merged meshes. */
export function buildPlaces(world) {
  const root = new THREE.Group();
  const r = rng(world.seed + 31);
  const slots = { pads: [] };
  const place = (site, x, z, yaw) => {
    const g = new THREE.Group();
    g.position.set(x, world.heightAt(x, z), z);
    g.rotation.y = yaw;
    root.add(g);
    return g;
  };
  const add = (g, mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, MAT[mat]);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  const solid = (x, z, hw, hd, h, yaw) => world.addSolid({ x, z, hw, hd, h, yaw });
  const clear = (x, z, rad) =>
    world.roadAt(x, z) > rad + 3 && !world.solids.some((s) => Math.hypot(s.x - x, s.z - z) < s.reach + rad);
  const pick = (l) => l[Math.floor(r() * l.length)];
  /** Flat-roofed modern house: a glazed ground floor, sometimes a shifted upper floor, solar panels on top. */
  const house = (site, x, z, yaw) => {
    const w = 3.8 + r() * 1.8;
    const d = 4.6 + r() * 2.4;
    const two = r() > 0.5;
    const g = place(site, x, z, yaw);
    const wall = pick(['white', 'plaster', 'plaster2']);
    const trim = pick(['wood', 'clad', 'clad']);
    add(g, wall, box(w * 2, 5.2, d * 2), 0, 0.6);
    add(g, 'roof', box(w * 2 + 1, 0.26, d * 2 + 1), 0, 3.33);
    add(g, 'glass', box(w * 1.15, 2.2, 0.1), -w * 0.32, 1.55, d + 0.02);
    add(g, trim, box(w * 0.5, 3.2, 0.12), w * 0.62, 1.6, d + 0.03);
    add(g, 'dark', box(1.05, 2.2, 0.06), w * 0.62, 1.1, d + 0.1);
    for (const s of SIDES) {
      add(g, 'glass', box(0.1, 1.3, d * 0.95), s * (w + 0.02), 1.9, -d * 0.25);
    }
    if (two) {
      const q = w * 0.74;
      const e = d * 0.78;
      const o = (r() > 0.5 ? 1 : -1) * w * 0.2;
      add(g, trim, box(q * 2, 2.8, e * 2), o, 4.8, -d * 0.12);
      add(g, 'roof', box(q * 2 + 0.8, 0.24, e * 2 + 0.8), o, 6.3, -d * 0.12);
      add(g, 'glass', box(q * 1.5, 1.7, 0.1), o, 4.9, -d * 0.12 + e + 0.02);
      for (const s of SIDES) {
        add(g, 'glass', box(0.1, 1.1, e), o + s * (q + 0.02), 5, -d * 0.12);
      }
    }
    const top = two ? 6.42 : 3.46;
    for (let i = 0; i < 3; i++) {
      add(g, 'solar', box(1.6, 0.06, 1.05), -1.7 + i * 1.7, top + 0.25, -d * 0.25, 0.38);
    }
    add(g, 'steel', box(0.9, 0.6, 0.9), w * 0.35, top + 0.3, -d * 0.62);
    solid(x, z, w, d, top + 0.6, yaw);
  };
  /** Mid-rise block with a glazed lobby and a phone mast on the roof. */
  const block = (v, x, z) => {
    const g = place(v, x, z, v.yaw);
    add(g, 'white', box(5, 18, 5), 0, 7);
    for (let f = 0; f < 5; f++) {
      for (const s of SIDES) {
        add(g, 'glass', box(0.1, 1.7, 4), s * 2.52, 2 + f * 2.9);
        add(g, 'glass', box(4, 1.7, 0.1), 0, 2 + f * 2.9, s * 2.52);
      }
      add(g, 'clad', box(5.3, 0.2, 5.3), 0, 3.35 + f * 2.9);
    }
    add(g, 'steel', box(0.18, 5, 0.18), 1.4, 18.2, 1.4);
    for (const a of [0, 2.1, 4.2]) {
      add(g, 'white', box(0.35, 1.5, 0.16), 1.4 + Math.sin(a) * 0.35, 19.4, 1.4 + Math.cos(a) * 0.35, 0, a);
    }
    add(g, 'beacon', box(0.22, 0.22, 0.22), 1.4, 20.8, 1.4);
    add(g, 'plaster2', box(6.4, 6.2, 10), 0, 1.4, -7.4);
    add(g, 'roof', box(7, 0.25, 10.6), 0, 4.6, -7.4);
    for (const s of SIDES) {
      add(g, 'glass', box(0.1, 2.6, 8.4), s * 3.22, 2, -7.4);
    }
    for (let i = 0; i < 4; i++) {
      add(g, 'solar', box(2.4, 0.06, 1.3), 0, 5, -11 + i * 2.2, 0.35);
    }
    solid(x, z, 2.5, 2.5, 17, v.yaw);
    solid(x - Math.sin(v.yaw) * 7.4, z - Math.cos(v.yaw) * 7.4, 3.2, 5, 5, v.yaw);
  };
  for (const v of world.villages) {
    for (let i = 0, n = 0; i < 120 && n < 11; i++) {
      const a = r() * 6.28;
      const q = 10 + r() * 34;
      const x = v.x + Math.cos(a) * q;
      const z = v.z + Math.sin(a) * q;
      if (clear(x, z, 8)) {
        house(v, x, z, v.yaw + Math.round(r() * 3) * Q);
        n++;
      }
    }
    for (let i = 0; i < 40; i++) {
      const a = r() * 6.28;
      const q = 8 + r() * 26;
      const x = v.x + Math.cos(a) * q;
      const z = v.z + Math.sin(a) * q;
      if (!clear(x, z, 6)) {
        continue;
      }
      block(v, x, z);
      break;
    }
  }
  /** Precast concrete barriers with a floodlight at one end. */
  const barrier = (g) => {
    for (let i = 0; i < 6; i++) {
      add(g, 'concrete', box(1.48, 0.7, 0.85), (i - 2.5) * 1.53, 0);
      add(g, 'concrete', box(1.48, 1.5, 0.36), (i - 2.5) * 1.53, 0.75);
    }
    add(g, 'steel', box(0.14, 7, 0.14), 4.4, 3.5, -0.5);
    add(g, 'dark', box(1.5, 0.5, 0.2), 4.4, 7, -0.5, 0.35);
    add(g, 'lamp', box(1.3, 0.34, 0.04), 4.4, 6.94, -0.63, 0.35);
  };
  const container = (site, x, z, yaw, mat) => {
    const g = place(site, x, z, yaw);
    add(g, mat, box(2.5, 2.6, 6.1), 0, 1.35);
    for (let i = 0; i < 11; i++) {
      for (const s of SIDES) {
        add(g, mat, box(0.08, 2.3, 0.22), s * 1.27, 1.35, -2.7 + i * 0.54);
      }
    }
    for (const s of SIDES) {
      add(g, 'steel', box(0.05, 2.3, 0.05), s * 0.3, 1.35, 3.08);
    }
    solid(x, z, 1.3, 3.1, 2.7, yaw);
  };
  const hangar = (site, x, z, yaw) => {
    const g = place(site, x, z, yaw);
    add(
      g,
      'steel',
      new THREE.CylinderGeometry(3.1, 3.1, 8, 22, 1, false, 0, Math.PI).rotateZ(Q).rotateY(Q),
      0,
      1,
    );
    add(g, 'steel', box(6.2, 2, 8), 0, 0);
    for (const q of [-3.4, -1.1, 1.1, 3.4]) {
      add(g, 'hull', new THREE.TorusGeometry(3.12, 0.09, 6, 20, Math.PI), 0, 1, q);
    }
    add(g, 'dark', box(4.2, 2.9, 0.1), 0, 1.45, 4.02);
    for (let i = 1; i < 4; i++) {
      add(g, 'steel', box(4.2, 0.05, 0.05), 0, i * 0.72, 4.08);
    }
    add(g, 'lamp', box(3.6, 0.09, 0.08), 0, 3.12, 4.06);
    solid(x, z, 3.1, 4, 4, yaw);
  };
  /** Prefabricated command modules, one stacked across the other. */
  const module = (site, x, z, yaw) => {
    const g = place(site, x, z, yaw);
    for (const [y, w, d, o, m] of [
      [1.4, 5, 7, 0, 'white'],
      [4.2, 4.2, 5, -0.7, 'plaster2'],
    ]) {
      add(g, m, box(w, 2.7, d), 0, y, o);
      add(g, 'clad', box(w + 0.16, 0.16, d + 0.16), 0, y + 1.36, o);
      add(g, 'glass', box(w * 0.7, 1, 0.08), 0, y + 0.25, o + d / 2 + 0.01);
      for (const s of SIDES) {
        add(g, 'glass', box(0.08, 0.8, d * 0.6), s * (w / 2 + 0.01), y + 0.3, o);
      }
    }
    add(g, 'steel', box(1.2, 0.7, 1.2), 0.9, 6, -1.6);
    add(g, 'steel', box(0.08, 3.4, 0.08), -1.4, 7.2, -1.8);
    add(g, 'beacon', box(0.16, 0.16, 0.16), -1.4, 8.95, -1.8);
    solid(x, z, 2.5, 3.5, 5.6, yaw);
  };
  const radome = (site, x, z, yaw) => {
    const g = place(site, x, z, yaw);
    add(g, 'concrete', box(5.4, 1.6, 5.4), 0, 0);
    add(g, 'plaster2', cyl(2, 2.2, 1.6, 20), 0, 1.6);
    add(g, 'white', new THREE.SphereGeometry(2.9, 28, 18), 0, 4.5);
    add(g, 'dark', box(1, 1.9, 0.1), 0, 1.5, 2.2);
    solid(x, z, 2.7, 2.7, 7, yaw);
  };
  const mast = (site, x, z, yaw) => {
    const g = place(site, x, z, yaw);
    add(g, 'clad', box(3.4, 2.4, 3.4), 0, 1.1);
    add(g, 'glass', box(2.4, 0.7, 0.06), 0, 1.6, 1.72);
    for (const a of SIDES) {
      for (const b of SIDES) {
        add(g, 'steel', box(0.14, 13, 0.14), a * 0.55, 8.6, b * 0.55);
      }
    }
    for (let i = 0; i < 7; i++) {
      add(g, 'steel', box(1.2, 0.08, 1.2), 0, 3 + i * 2);
      for (const s of SIDES) {
        add(g, 'steel', box(0.07, 2.25, 0.07), 0, 4 + i * 1.95, s * 0.55, 0, 0, i % 2 ? 0.5 : -0.5);
      }
    }
    for (const [y, a] of [
      [12, 0.6],
      [13.4, 2.7],
    ]) {
      add(g, 'white', cyl(0.75, 0.75, 0.25, 18), Math.sin(a) * 0.95, y, Math.cos(a) * 0.95, Q, 0, -a);
    }
    add(g, 'beacon', box(0.26, 0.26, 0.26), 0, 15.4);
    solid(x, z, 1.7, 1.7, 15, yaw);
  };
  const solar = (site, x, z, yaw) => {
    const g = place(site, x, z, yaw);
    for (const q of [-2, 0.4, 2.8]) {
      add(g, 'solar', box(5.8, 0.08, 1.7), 0, 1.25, q, 0.5);
      for (const s of SIDES) {
        add(g, 'steel', box(0.1, 1.6, 0.1), s * 2.3, 0.5, q);
      }
      add(g, 'steel', box(5.9, 0.05, 0.05), 0, 1.31, q, 0.5);
    }
    solid(x, z, 2.9, 3.4, 1.7, yaw);
  };
  const tower = (site, x, z) => {
    const g = place(site, x, z, r() * 6);
    for (const a of SIDES) {
      for (const b of SIDES) {
        add(g, 'steel', box(0.2, 8, 0.2), a * 1.3, 3.2, b * 1.3);
      }
    }
    for (let i = 0; i < 3; i++) {
      add(g, 'steel', box(2.8, 0.12, 2.8), 0, 1.6 + i * 2);
    }
    add(g, 'clad', box(3.6, 1, 3.6), 0, 7.4);
    add(g, 'glass', box(3.4, 1.3, 3.4), 0, 8.5);
    add(g, 'roof', box(4.2, 0.22, 4.2), 0, 9.25);
    for (let i = 0; i < 4; i++) {
      add(g, 'lamp', box(0.8, 0.22, 0.06), Math.sin(i * Q) * 2.12, 9.2, Math.cos(i * Q) * 2.12, 0, i * Q);
    }
    solid(x, z, 1.7, 1.7, 9.7, 0);
  };
  for (const b of [world.hq, ...world.bases]) {
    const hq = b === world.hq;
    const ring = (k, q) => [b.x + Math.cos(b.yaw + k) * q, b.z + Math.sin(b.yaw + k) * q];
    for (let i = 0; i < 14; i++) {
      const k = (i / 14) * 6.283;
      const [x, z] = ring(k, b.r * 0.92);
      if (!clear(x, z, 5)) {
        continue;
      }
      if (i % 4 === 3) {
        tower(b, x, z);
        continue;
      }
      const yaw = -(b.yaw + k) + Q;
      barrier(place(b, x, z, yaw));
      solid(x, z, 4.6, 0.6, 1.2, yaw);
    }
    const plan = hq
      ? [module, hangar, radome, container, solar, hangar, container, mast, module]
      : [hangar, container, module, mast, container, radome, hangar, solar];
    for (let i = 0, n = 0; i < 70 && n < plan.length; i++) {
      const [x, z] = ring(r() * 6.28, 22 + r() * 20);
      const yaw = b.yaw + Math.round(r() * 4) * Q;
      if (!clear(x, z, 7)) {
        continue;
      }
      plan[n](b, x, z, yaw, ['hull', 'steel', 'white'][n % 3]);
      n++;
    }
    if (hq) {
      let px = b.x;
      let pz = b.z;
      for (let i = 0; i < 80; i++) {
        const [x, z] = ring(r() * 6.28, 12 + r() * 16);
        if (clear(x, z, 12)) {
          px = x;
          pz = z;
          break;
        }
      }
      slots.pad = { x: px, z: pz };
      const g = place(b, px, pz, b.yaw);
      add(g, 'roof', cyl(10, 10.4, 0.5, 48), 0, 0.02);
      add(g, 'white', new THREE.RingGeometry(8.5, 8.8, 60).rotateX(-Q), 0, 0.3);
      for (const s of SIDES) {
        add(g, 'white', box(0.6, 0.04, 5), s * 1.7, 0.29);
      }
      add(g, 'white', box(3.2, 0.04, 0.6), 0, 0.29);
      for (let i = 0; i < 12; i++) {
        add(g, 'lamp', box(0.28, 0.1, 0.28), Math.sin(i * 0.5236) * 9.5, 0.3, Math.cos(i * 0.5236) * 9.5);
      }
    }
  }
  slots.moving = buildScenery(world, { root, place, add, solid, house });
  slots.meshes = mergeMeshes(root);
  return slots;
}
