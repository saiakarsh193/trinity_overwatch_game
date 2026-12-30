// The radio tower in every enemy sector: a lattice mast on a concrete pad, with dishes and an equipment cabin.
import * as THREE from 'three';
import { box, rbox } from './shapes.js';

const cyl = (r1, r2, h, n) => new THREE.CylinderGeometry(r1, r2, h, n);

const SIDES = [-1, 1];
const TALL = 24;

export const radioTower = (p) => {
  p('metal', box(5.4, 0.5, 5.4), 0, 0.15, 0);
  p('paint', rbox(1.7, 2.1, 2.6, 0.06), 3.6, 1.1, 0);
  p('dark', box(0.04, 1.5, 0.9), 2.73, 1.05, 0.4);
  p('glow', box(0.05, 0.12, 1.8), 2.72, 2, 0);
  const wide = (y) => 1.6 - (y / TALL) * 1.1; // half the width of the mast
  const step = 3;
  for (let y = 0; y < TALL; y += step) {
    const a = wide(y);
    const b = wide(y + step);
    const lean = Math.atan2(a - b, step);
    const cross = Math.atan2(a + b, step);
    const long = Math.hypot(a + b, step);
    const paint = (y / step) % 2 ? 'metal' : 'team';
    for (const s of SIDES) {
      for (const t of SIDES) {
        p(
          paint,
          box(0.2, step + 0.06, 0.2),
          (s * (a + b)) / 2,
          y + step / 2,
          (t * (a + b)) / 2,
          -t * lean,
          0,
          s * lean,
        );
      }
      p('metal', box(0.09, long, 0.09), 0, y + step / 2, (s * (a + b)) / 2, 0, 0, cross);
      p('metal', box(0.09, long, 0.09), 0, y + step / 2, (s * (a + b)) / 2, 0, 0, -cross);
      p('metal', box(0.09, long, 0.09), (s * (a + b)) / 2, y + step / 2, 0, cross);
      p('metal', box(0.09, long, 0.09), (s * (a + b)) / 2, y + step / 2, 0, -cross);
    }
  }
  p('dark', box(2.6, 0.16, 2.6), 0, 17, 0);
  for (const [y, turn] of [
    [18.6, 0.5],
    [18.6, 3.2],
    [21.4, 1.9],
  ]) {
    p('crew', cyl(1.2, 0.5, 0.5, 20), Math.sin(turn) * 1.3, y, Math.cos(turn) * 1.3, Math.PI / 2, 0, -turn);
  }
  p('metal', cyl(0.07, 0.1, 4, 8), 0, TALL + 2, 0);
  p('glow', box(1.3, 0.35, 1.3), 0, TALL + 0.2, 0);
  p('glow', box(0.5, 0.5, 0.5), 0, TALL + 4.2, 0);
};
