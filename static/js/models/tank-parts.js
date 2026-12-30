// Small parts used on every armoured vehicle.
import * as THREE from 'three';
import { Q, SIDES, band, box, rbox } from './shapes.js';

const cyl = (r1, r2, h, n = 16, open = false) => new THREE.CylinderGeometry(r1, r2, h, n, 1, open);
export function tracks(p, len, w, x, h = 0.78, wheels = 6) {
  for (const s of SIDES) {
    p(s > 0 ? 'trackL' : 'trackR', band(len, w, h), s * x);
    const span = len - h - 0.42;
    const r = Math.min(0.25, span / (wheels - 1) / 2 - 0.01);
    const out = s * (x + w * 0.2);
    for (let i = 0; i < wheels; i++) {
      const z = -span / 2 + (i / (wheels - 1)) * span;
      p('dark', cyl(r, r, w * 0.72, 18), out, r + 0.07, z, 0, 0, Q);
      p('paint', cyl(r * 0.72, r * 0.72, w * 0.76, 14), out, r + 0.07, z, 0, 0, Q);
      p('metal', cyl(r * 0.26, r * 0.3, w * 0.86, 8), out, r + 0.07, z, 0, 0, Q);
    }
    for (const [z, n] of [
      [len / 2 - h / 2, 10],
      [-len / 2 + h / 2, 12],
    ]) {
      p('dark', cyl(h * 0.38, h * 0.38, w * 0.6, n), out, h / 2 + 0.05, z, 0, 0, Q);
      p('metal', cyl(h * 0.2, h * 0.24, w * 0.74, 8), out, h / 2 + 0.05, z, 0, 0, Q);
    }
  }
}

export function skirts(p, len, x, y, h, n, era) {
  for (const s of SIDES) {
    for (let i = 0; i < n; i++) {
      const z = ((i + 0.5) / n - 0.5) * len;
      const d = len / n - 0.035;
      p('paint', box(0.07, h, d), s * x, y, z, 0, 0, s * 0.05);
      if (era) {
        for (const k of [-1, 1]) {
          p(
            'paint',
            rbox(0.14, h * 0.42, d * 0.86, 0.02),
            s * (x + 0.08),
            y + k * h * 0.24,
            z,
            0,
            0,
            s * 0.05,
          );
        }
      }
    }
  }
}

/** Hatch with a ring of periscopes. */
export function hatch(p, x, y, z, r = 0.2) {
  p('paint', cyl(r, r * 1.08, 0.09, 18), x, y + 0.045, z);
  p('dark', cyl(r * 0.8, r * 0.8, 0.03, 18), x, y + 0.1, z);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047;
    p('dark', box(0.08, 0.06, 0.05), x + Math.sin(a) * r, y + 0.09, z + Math.cos(a) * r, 0, a);
  }
}

export function lights(p, x, y, z) {
  for (const s of SIDES) {
    p('dark', box(0.27, 0.1, 0.1), s * x, y, z);
    p('glow', box(0.2, 0.025, 0.02), s * x, y + 0.012, z + 0.05);
  }
}

export function grille(p, w, y, z, d) {
  p('dark', box(w, 0.04, d), 0, y, z);
  for (let i = 0; i < 9; i++) {
    p('metal', box(w * 0.94, 0.02, 0.02), 0, y + 0.025, z - d / 2 + ((i + 0.5) / 9) * d, 0.5);
  }
}

export function exhaust(p, x, y, z, r = 0.075) {
  p('dark', box(r * 4.6, r * 2.6, 0.08), x, y, z);
  for (let i = 0; i < 3; i++) {
    p('metal', box(r * 4.2, 0.018, 0.03), x, y + (i - 1) * r * 0.75, z - 0.04, 0.5);
  }
}

export function smokers(p, x, y, z) {
  for (const s of SIDES) {
    for (let i = 0; i < 3; i++) {
      p('dark', cyl(0.045, 0.05, 0.22, 10), s * (x + i * 0.02), y + 0.02, z - i * 0.11, Q - 0.6, 0, -s * 0.5);
    }
  }
}

/** Storage bustle with a flat, slatted back. */
export function basket(p, w, y, z) {
  p('paint', rbox(w, 0.27, 0.36, 0.03), 0, y + 0.1, z);
  for (let i = 0; i < 7; i++) {
    p('dark', box(0.025, 0.2, 0.02), (i / 6 - 0.5) * w * 0.86, y + 0.1, z - 0.185);
  }
}

export function aerial(p, x, y, z, h = 1.1) {
  p('dark', cyl(0.035, 0.045, 0.1, 8), x, y + 0.05, z);
  p('dark', cyl(0.007, 0.012, h, 5), x, y + h / 2, z, -0.06);
}

/** Remote weapon station: a gun and a camera on a small powered mount. */
export function machineGun(p, x, y, z) {
  p('dark', cyl(0.09, 0.11, 0.08, 14), x, y + 0.02, z);
  p('paint', rbox(0.19, 0.2, 0.28, 0.02), x, y + 0.17, z - 0.02);
  p('dark', rbox(0.13, 0.15, 0.18, 0.02), x + 0.17, y + 0.2, z);
  p('glass', box(0.09, 0.09, 0.01), x + 0.17, y + 0.21, z + 0.095);
  p('dark', cyl(0.02, 0.024, 0.62, 8), x, y + 0.19, z + 0.4, Q);
}

export function sight(p, x, y, z) {
  p('paint', rbox(0.26, 0.26, 0.3, 0.03), x, y + 0.13, z);
  p('glass', box(0.17, 0.12, 0.02), x, y + 0.15, z + 0.155);
}
