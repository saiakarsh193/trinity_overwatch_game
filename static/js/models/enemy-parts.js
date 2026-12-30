// Parts for enemy vehicles: trucks, launchers, flak, artillery and jammers.
import * as THREE from 'three';
import { Q, SIDES, box, loft, rbox } from './shapes.js';
import { aerial, basket, grille, hatch, lights, machineGun, tracks } from './tank-parts.js';

const cyl = (r1, r2, h, n = 14, open = false) => new THREE.CylinderGeometry(r1, r2, h, n, 1, open);
const wheel = (p, x, y, z, r, w = 0.34) => {
  p('dark', cyl(r, r, w, 20), x, y, z, 0, 0, Q);
  p('paint', cyl(r * 0.55, r * 0.6, w + 0.04, 12), x, y, z, 0, 0, Q);
  p('metal', cyl(r * 0.2, r * 0.22, w + 0.1, 8), x, y, z, 0, 0, Q);
};

/** Armoured patrol car */
export function pickup(p) {
  for (const s of SIDES) {
    for (const z of [-1.55, 1.55]) {
      wheel(p, s * 0.95, 0.5, z, 0.5, 0.34);
      p('paint', box(0.4, 0.06, 1.2), s * 0.95, 1.08, z);
    }
  }
  p(
    'paint',
    loft(
      [
        [0.78, -2.4],
        [0.78, 2.2],
        [0.6, 2.5],
      ],
      0.5,
      [
        [0.98, -2.5],
        [0.98, 2.1],
        [0.8, 2.55],
      ],
      1.0,
    ),
  );
  p(
    'paint',
    loft(
      [
        [0.96, 0.9],
        [0.96, 2.1],
        [0.78, 2.5],
      ],
      1.0,
      [
        [0.8, 0.9],
        [0.8, 1.9],
        [0.66, 2.15],
      ],
      1.28,
    ),
  );
  p(
    'paint',
    loft(
      [
        [0.98, -0.75],
        [0.98, 1.35],
      ],
      1.0,
      [
        [0.74, -0.6],
        [0.74, 0.7],
      ],
      1.92,
    ),
  );
  p(
    'glass',
    loft(
      [
        [0.955, -0.55],
        [0.9, 1.24],
      ],
      1.22,
      [
        [0.79, -0.45],
        [0.77, 0.85],
      ],
      1.76,
    ),
  );
  for (const s of SIDES) {
    p('paint', box(0.14, 0.75, 0.12), s * 0.86, 1.45, 0.2, 0, 0, s * 0.27);
  }
  p(
    'paint',
    loft(
      [
        [0.96, -2.5],
        [0.96, -0.75],
      ],
      1.0,
      [
        [0.86, -2.4],
        [0.86, -0.75],
      ],
      1.4,
    ),
  );
  p('dark', cyl(0.3, 0.36, 0.14, 16), 0, 1.45, -1.4);
  p('metal', cyl(0.05, 0.07, 0.4, 8), 0, 1.65, -1.4);
  p('team', box(1.0, 0.02, 0.12), 0, 1.29, 1.6);
  lights(p, 0.58, 0.88, 2.55);
  p('dark', box(1.5, 0.22, 0.12), 0, 0.6, 2.5);
}

export const heavyGun = (p) => {
  p('dark', box(0.16, 0.2, 0.8), 0, 0, 0.1);
  p('dark', cyl(0.035, 0.045, 1.5, 8), 0, 0.02, 1.1, Q);
  p('metal', cyl(0.06, 0.06, 0.14, 8), 0, 0.02, 1.82, Q);
  p('metal', box(0.24, 0.24, 0.3), -0.2, -0.03, 0.05);
  for (const s of SIDES) {
    p('paint', box(0.42, 0.66, 0.05), s * 0.32, 0.08, 0.42, -0.12, s * -0.25);
  }
};

export function lorry(p) {
  for (const s of SIDES) {
    for (const z of [-2.9, -1.6, 1.3, 2.7]) {
      wheel(p, s * 1.05, 0.58, z, 0.58, 0.4);
    }
  }
  p('dark', box(1.0, 0.3, 7.4), 0, 0.85, -0.1);
  p(
    'paint',
    loft(
      [
        [1.22, 1.9],
        [1.22, 3.6],
        [1.0, 4.1],
      ],
      0.85,
      [
        [1.22, 1.9],
        [1.22, 3.5],
        [1.0, 3.95],
      ],
      1.55,
    ),
  );
  p(
    'paint',
    loft(
      [
        [1.22, 1.9],
        [1.22, 3.5],
        [1.0, 3.95],
      ],
      1.55,
      [
        [1.04, 2.0],
        [1.04, 2.9],
        [0.86, 3.1],
      ],
      2.6,
    ),
  );
  p(
    'glass',
    loft(
      [
        [1.2, 2.35],
        [1.17, 3.55],
        [0.96, 3.92],
      ],
      1.72,
      [
        [1.09, 2.4],
        [1.07, 3.05],
        [0.88, 3.28],
      ],
      2.36,
    ),
  );
  p('paint', box(2.4, 0.14, 5.5), 0, 1.1, -1.05);
  lights(p, 0.8, 1.1, 4.06);
  p('dark', box(2.2, 0.26, 0.14), 0, 0.75, 4.05);
  for (const s of SIDES) {
    p('paint', rbox(0.42, 0.42, 1.7, 0.04), s * 1.0, 0.86, -0.15);
    p('team', box(0.02, 0.07, 1.2), s * 1.23, 1.45, 2.7);
  }
}

export const cargo = (p) => {
  lorry(p);
  p('crew', rbox(2.4, 1.9, 5.2, 0.05), 0, 2.14, -1.1);
  for (let i = 0; i < 8; i++) {
    for (const s of SIDES) {
      p('paint', box(0.05, 1.6, 0.12), s * 1.21, 2.14, -3.4 + i * 0.66);
    }
  }
  p('dark', box(2.0, 1.6, 0.04), 0, 2.14, -3.71);
};

export const samTurret = (p) => {
  p('dark', cyl(0.75, 0.85, 0.3, 18), 0, 0.15);
  p(
    'paint',
    loft(
      [
        [0.75, -1.0],
        [0.75, 0.3],
      ],
      0.3,
      [
        [0.6, -0.9],
        [0.6, 0.2],
      ],
      0.8,
    ),
  );
  p('metal', box(0.16, 1.0, 0.16), 0, 1.2, -1.05);
  p('paint', rbox(1.5, 1.1, 0.18, 0.03), 0, 2.15, -1.05, -0.2);
  p('dark', box(1.36, 0.96, 0.02), 0, 2.17, -0.94, -0.2);
  p('glow', box(0.5, 0.03, 0.02), 0, 1.62, -0.82, -0.2);
};

export const samRack = (p) => {
  p('paint', box(1.9, 0.14, 2.7), 0, 0, 0.5);
  for (const s of SIDES) {
    p('paint', rbox(0.9, 0.9, 3.5, 0.04), s * 0.5, 0.52, 0.75);
    for (const x of [-0.21, 0.21]) {
      for (const y of [0.31, 0.73]) {
        p('dark', rbox(0.36, 0.36, 0.04, 0.015), s * 0.5 + x, y, 2.51);
      }
    }
    for (const z of [-0.3, 1.8]) {
      p('team', box(0.92, 0.03, 0.08), s * 0.5, 0.97, z);
    }
  }
};

export const flakHull = (p) => {
  p(
    'paint',
    loft(
      [
        [0.74, -1.6],
        [0.74, 1.2],
        [0.6, 1.6],
      ],
      0.3,
      [
        [0.8, -1.65],
        [0.8, 1.2],
        [0.66, 1.7],
      ],
      0.92,
    ),
  );
  tracks(p, 3.3, 0.42, 0.9, 0.76, 6);
  for (const s of SIDES) {
    p('paint', box(0.44, 0.05, 3.3), s * 0.92, 0.84, 0);
  }
  lights(p, 0.5, 0.74, 1.66);
  grille(p, 1.1, 0.93, -1.2, 0.6);
  hatch(p, 0.3, 0.9, 1.0, 0.17);
};

export const flakTurret = (p) => {
  p(
    'paint',
    loft(
      [
        [0.62, -0.8],
        [0.68, 0.2],
        [0.5, 0.6],
      ],
      0,
      [
        [0.52, -0.7],
        [0.58, 0.1],
        [0.42, 0.4],
      ],
      0.5,
    ),
  );
  p('team', box(0.6, 0.02, 0.3), 0, 0.51, -0.1);
  p('metal', cyl(0.04, 0.04, 0.5, 8), 0, 0.72, -0.55);
  p('paint', rbox(0.66, 0.4, 0.09, 0.02), 0, 1.04, -0.5, -0.15);
  p('dark', box(0.58, 0.32, 0.01), 0, 1.045, -0.45, -0.15);
};

export const flakGun = (p) => {
  for (const s of SIDES) {
    for (const y of [-0.08, 0.1]) {
      p('dark', cyl(0.03, 0.036, 1.7, 8), s * 0.7, y, 0.95, Q);
      p('metal', cyl(0.05, 0.04, 0.14, 8), s * 0.7, y, 1.78, Q);
    }
  }
  for (const s of SIDES) {
    p('dark', box(0.18, 0.36, 0.7), s * 0.7, 0, 0.0);
  }
};

export const howitzer = (p) => {
  p(
    'paint',
    loft(
      [
        [0.8, -1.35],
        [0.86, 0.2],
        [0.6, 0.75],
      ],
      0,
      [
        [0.72, -1.25],
        [0.76, 0.0],
        [0.5, 0.4],
      ],
      0.85,
    ),
  );
  hatch(p, -0.35, 0.84, -0.4, 0.2);
  machineGun(p, -0.35, 0.92, -0.2);
  basket(p, 1.1, 0.2, -1.5);
  p('team', box(0.7, 0.02, 0.4), 0.2, 0.86, -0.8);
  aerial(p, 0.5, 0.85, -1.0);
};

export const longTube = (p) => {
  p('paint', box(0.42, 0.4, 0.4));
  p('dark', cyl(0.085, 0.13, 3.0, 16), 0, 0, 1.6, Q);
  p('paint', cyl(0.16, 0.16, 0.8, 16), 0, 0, 0.6, Q);
  p('metal', cyl(0.14, 0.14, 0.35, 12), 0, 0, 3.1, Q);
};

export const jamMast = (p) => {
  p('paint', rbox(2.1, 1.5, 2.6, 0.06), 0, 0.95, 0.2);
  for (const s of SIDES) {
    for (let i = 0; i < 4; i++) {
      p('dark', box(0.02, 0.05, 1.8), s * 1.06, 0.6 + i * 0.2, 0.2);
    }
  }
  p('metal', box(0.3, 2.2, 0.3), 0, 2.7, -0.5);
  p('metal', box(0.2, 2.2, 0.2), 0, 4.4, -0.5);
  for (let i = 0; i < 4; i++) {
    const a = i * Q;
    const x = Math.sin(a);
    const z = Math.cos(a);
    p('paint', rbox(0.95, 1.5, 0.14, 0.03), x * 0.52, 4.7, -0.5 + z * 0.52, 0, a);
    p('dark', box(0.8, 1.34, 0.02), x * 0.6, 4.7, -0.5 + z * 0.6, 0, a);
    p('glow', box(0.5, 0.05, 0.02), x * 0.62, 5.3, -0.5 + z * 0.62, 0, a);
  }
  p('crew', new THREE.SphereGeometry(0.55, 20, 14), 0.5, 2.0, 0.85);
  p('glow', box(0.16, 0.16, 0.16), 0, 5.65, -0.5);
  p('team', box(2.12, 0.08, 2.62), 0, 1.55, 0.2);
};

/** Point defence: launch cells under four flat radar faces. */
export const wardTop = (p) => {
  p(
    'paint',
    loft(
      [
        [0.8, -1.0],
        [0.85, 0.5],
        [0.5, 0.9],
      ],
      0,
      [
        [0.62, -0.85],
        [0.66, 0.35],
        [0.4, 0.6],
      ],
      0.55,
    ),
  );
  for (const s of SIDES) {
    p('paint', rbox(0.42, 0.55, 1.1, 0.03), s * 0.98, 0.5, -0.1, -0.25);
    for (const x of [-0.09, 0.09]) {
      for (const y of [0.42, 0.62]) {
        p('dark', cyl(0.07, 0.07, 0.03, 10), s * 0.98 + x, y + 0.12, 0.47, Q - 0.25);
      }
    }
  }
  p('metal', box(0.16, 0.5, 0.16), 0, 0.8, -0.4);
  for (let i = 0; i < 4; i++) {
    const a = i * Q + 0.785;
    const x = Math.sin(a);
    const z = Math.cos(a);
    p('paint', rbox(0.5, 0.62, 0.08, 0.02), x * 0.3, 1.35, -0.4 + z * 0.3, 0, a);
    p('dark', box(0.42, 0.54, 0.01), x * 0.345, 1.35, -0.4 + z * 0.345, 0, a);
  }
  p('glow', box(0.1, 0.1, 0.1), 0, 1.75, -0.4);
};

export function pillbox(p) {
  p(
    'metal',
    loft(
      [
        [4.6, -3.6],
        [5.0, 2.2],
        [3.4, 4.0],
      ],
      -1.5,
      [
        [4.0, -3.2],
        [4.3, 1.8],
        [2.9, 3.3],
      ],
      2.2,
    ),
  );
  p(
    'metal',
    loft(
      [
        [4.4, -3.6],
        [4.7, 2.3],
        [3.2, 3.9],
      ],
      2.2,
      [
        [3.6, -2.8],
        [3.9, 1.4],
        [2.5, 2.8],
      ],
      2.9,
    ),
  );
  p('dark', box(4.2, 0.35, 0.3), 0, 1.5, 3.55);
  for (const s of SIDES) {
    p('dark', box(0.3, 0.35, 2.2), s * 4.4, 1.5, 1.0);
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 0.5 - 0.45;
    p('metal', box(2.1, 0.4, 0.8), Math.cos(a) * 6, 0, Math.sin(a) * 5.4, 0, Q - a);
    p('metal', box(2.1, 1.2, 0.35), Math.cos(a) * 6, 0.5, Math.sin(a) * 5.4, 0, Q - a);
  }
  aerial(p, 2.4, 2.9, -2, 3.2);
  p('crew', new THREE.SphereGeometry(0.9, 20, 12, 0, 6.3, 0, Q), -2.2, 2.9, -1.6);
  p('team', box(2.4, 0.03, 0.3), 0, 2.93, -1.4);
}

export const dome = (p) => {
  p(
    'paint',
    loft(
      [
        [0.95, -0.9],
        [1.05, 0.2],
        [0.6, 0.95],
      ],
      0,
      [
        [0.6, -0.6],
        [0.65, 0.1],
        [0.4, 0.5],
      ],
      0.75,
    ),
  );
  hatch(p, 0, 0.74, -0.2, 0.24);
};

export const quad = (p) => {
  p('dark', rbox(0.7, 0.28, 0.9, 0.08));
  p('glow', new THREE.SphereGeometry(0.09, 8, 6), 0, -0.05, 0.48);
  p('team', cyl(0.12, 0.12, 0.8, 10), 0, -0.26, 0, Q);
  for (const s of SIDES) {
    for (const z of SIDES) {
      p('metal', box(0.07, 0.06, 1.0), s * 0.5, 0.05, z * 0.5, 0, s * z * 0.785);
      p('blur', new THREE.CircleGeometry(0.48, 18).rotateX(-Q), s * 0.85, 0.16, z * 0.85);
      p('dark', cyl(0.06, 0.07, 0.16, 8), s * 0.85, 0.08, z * 0.85);
    }
  }
};

/** Two fuel tanks lying on a stand. */
export const fuelTanks = (p) => {
  for (const s of SIDES) {
    p('crew', cyl(0.95, 0.95, 4.2, 20), s * 1.05, 1.25, 0, Q);
    for (const z of SIDES) {
      p('crew', new THREE.SphereGeometry(0.95, 18, 10), s * 1.05, 1.25, z * 2.1);
      p('dark', box(1.7, 0.4, 0.24), s * 1.05, 0.2, z * 1.3);
      p('team', cyl(0.975, 0.975, 0.4, 20), s * 1.05, 1.25, z * 0.9, Q);
    }
    p('metal', cyl(0.14, 0.14, 0.4, 10), s * 1.05, 2.3, 0);
  }
  p('metal', box(2.1, 0.1, 0.1), 0, 2.45, 0);
};

/** A container with its lid open and drones ready on top. */
export const droneNest = (p) => {
  p('paint', rbox(3, 1.5, 6, 0.06), 0, 0.85, 0);
  p('dark', box(2.7, 0.1, 5.7), 0, 1.62, 0);
  p('paint', box(0.1, 2.6, 6), -1.95, 2.5, 0, 0, 0, 0.35);
  p('glow', box(0.06, 0.12, 5.4), 1.53, 1.3, 0);
  for (const z of [-1.7, 0, 1.7]) {
    p('metal', cyl(0.62, 0.62, 0.05, 20), 0.1, 1.7, z);
    p('dark', rbox(0.6, 0.24, 0.75, 0.07), 0.1, 1.9, z);
    for (const s of SIDES) {
      p('metal', box(1.5, 0.05, 0.07), 0.1, 1.98, z, 0, s * 0.785);
    }
  }
  aerial?.(p, -1.2, 1.6, -2.6, 2.4);
};
