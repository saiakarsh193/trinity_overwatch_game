// The attack helicopter, also used for enemy gunships.
import * as THREE from 'three';
import { bake, dress, rig } from './baking.js';
import { Q, SIDES, box, loft, rbox } from './shapes.js';

const cyl = (r1, r2, h, n = 14, open = false) => new THREE.CylinderGeometry(r1, r2, h, n, 1, open);
/** Angular six-sided body through rings of [z, top, shoulder, belly, top half width, shoulder half width, belly half width]. */
function facet(rings) {
  const at = ([z, t, m, b, wt, wm, wb]) => [
    [wm, m, z],
    [wt, t, z],
    [-wt, t, z],
    [-wm, m, z],
    [-wb, b, z],
    [wb, b, z],
  ];
  const pos = [];
  for (let r = 0; r < rings.length - 1; r++) {
    const A = at(rings[r]);
    const B = at(rings[r + 1]);
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      pos.push(...A[i], ...B[i], ...A[j], ...A[j], ...B[i], ...B[j]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.computeVertexNormals();
  return g;
}

function airframe(p) {
  p(
    'paint',
    facet([
      [5.6, -0.42, -0.5, -0.58, 0.06, 0.1, 0.06],
      [4.7, 0, -0.42, -0.85, 0.3, 0.55, 0.3],
      [3, 0.4, -0.25, -1.1, 0.5, 0.86, 0.5],
      [1.1, 0.98, -0.1, -1.15, 0.56, 1.0, 0.6],
      [-1.6, 1.02, 0, -1.05, 0.5, 1.0, 0.6],
      [-3.2, 1.0, 0.4, -0.35, 0.28, 0.58, 0.34],
      [-6.35, 1.12, 0.85, 0.55, 0.12, 0.24, 0.12],
      [-6.4, 0.9, 0.85, 0.8, 0.01, 0.02, 0.01],
    ]),
  );
  p(
    'glass',
    facet([
      [4.35, 0.12, -0.05, -0.2, 0.16, 0.36, 0.4],
      [3.1, 0.88, 0.22, -0.1, 0.28, 0.64, 0.7],
      [1.9, 1.28, 0.4, 0, 0.32, 0.72, 0.8],
      [0.6, 1.12, 0.45, 0.1, 0.34, 0.7, 0.8],
    ]),
  );
  for (const [z, y, w] of [
    [3.12, 0.9, 0.6],
    [1.9, 1.3, 0.7],
  ]) {
    p('paint', box(w, 0.05, 0.09), 0, y, z);
  }
  p(
    'paint',
    facet([
      [0.9, 1.3, 1.1, 0.9, 0.12, 0.24, 0.3],
      [0.2, 1.78, 1.3, 0.9, 0.2, 0.36, 0.5],
      [-1.2, 1.74, 1.3, 0.9, 0.18, 0.34, 0.5],
      [-2.8, 1.12, 1.05, 0.9, 0.06, 0.12, 0.16],
    ]),
  );
  p('metal', cyl(0.12, 0.16, 0.7, 12), 0, 1.98, 0);
  p('dark', cyl(0.2, 0.42, 0.2, 16), 0, 2.38, 0);
  p('paint', cyl(0.26, 0.34, 0.26, 12), 0, 2.72, 0);
  p('glass', cyl(0.35, 0.35, 0.08, 12), 0, 2.72, 0); // sensor dome above the rotor
  for (const s of SIDES) {
    p(
      'paint',
      facet([
        [0.95, 1.18, 0.98, 0.72, 0.2, 0.34, 0.28],
        [-0.8, 1.42, 1.05, 0.7, 0.24, 0.42, 0.34],
        [-2.5, 1.2, 1.05, 0.85, 0.12, 0.26, 0.18],
      ]),
      s * 0.66,
    );
    p('dark', box(0.46, 0.34, 0.06), s * 0.66, 0.95, 0.97, -0.25);
    p('dark', box(0.3, 0.26, 0.5), s * 0.72, 1.02, -2.4, 0, s * 0.2);
    p(
      'paint',
      loft(
        [
          [1.15, -0.5],
          [1.15, 0.3],
        ],
        -0.09,
        [
          [1.15, -0.4],
          [1.15, 0.2],
        ],
        0.07,
      ),
      s * 1.7,
      -0.12,
      0.1,
      0,
      0,
      -s * 0.08,
    );
    p('team', box(0.35, 0.02, 0.5), s * 2.5, -0.09, 0.05, 0, 0, -s * 0.08);
    p(
      'paint',
      facet([
        [1.35, -0.4, -0.55, -0.7, 0.14, 0.24, 0.14],
        [1.0, -0.3, -0.55, -0.8, 0.2, 0.32, 0.2],
        [-0.9, -0.3, -0.55, -0.8, 0.2, 0.32, 0.2],
        [-1.3, -0.5, -0.55, -0.6, 0.06, 0.1, 0.06],
      ]),
      s * 1.62,
    );
    for (const x of [-0.1, 0.1]) {
      for (const y of [-0.48, -0.64]) {
        p('dark', cyl(0.055, 0.055, 0.04, 8), s * 1.62 + x, y, 1.33, Q);
      }
    }
    p('dark', rbox(0.42, 0.42, 1.55, 0.04), s * 2.5, -0.5, 0.1);
    for (const x of [-0.1, 0.1]) {
      for (const y of [-0.4, -0.6]) {
        p('glass', cyl(0.075, 0.075, 0.04, 10), s * 2.5 + x, y, 0.89, Q);
      }
    }
    p('paint', box(0.1, 0.75, 0.3), s * 0.95, -1.15, 2.1, 0.25, 0, s * 0.4);
    p('dark', cyl(0.27, 0.27, 0.2, 16), s * 1.12, -1.57, 2.0, 0, 0, Q);
    p('metal', cyl(0.13, 0.13, 0.22, 10), s * 1.12, -1.57, 2.0, 0, 0, Q);
    p('team', box(0.02, 0.08, 1.5), s * 0.8, 0.55, -2.2, 0, s * 0.26);
    p('glow', box(0.02, 0.05, 0.3), s * 2.86, -0.2, 0.1);
  }
  p('paint', new THREE.TorusGeometry(1.06, 0.17, 6, 28), 0, 0.98, -7.3, 0, Q);
  p('dark', cyl(0.2, 0.2, 0.3, 12), 0, 0.98, -7.3, 0, 0, Q);
  for (const a of [0.5, 2.6, 4.7]) {
    p('paint', box(0.12, 1, 0.08), 0, 0.98 + Math.cos(a) * 0.55, -7.3 + Math.sin(a) * 0.55, a);
  } // shrouded tail fan
  p(
    'paint',
    loft(
      [
        [0.08, -0.6],
        [0.08, 0.7],
      ],
      0,
      [
        [0.05, -0.95],
        [0.05, -0.2],
      ],
      1.1,
    ),
    0,
    2.0,
    -7.3,
  );
  p(
    'paint',
    loft(
      [
        [1.3, -0.3],
        [1.3, 0.05],
      ],
      -0.04,
      [
        [1.25, -0.25],
        [1.25, 0],
      ],
      0.04,
    ),
    0,
    3.1,
    -7.8,
  );
  p('dark', cyl(0.16, 0.16, 0.12, 12), 0, -0.4, -6.0, 0, 0, Q);
  p('dark', box(0.06, 1.1, 0.12), 0, 0.2, -6.0);
}

const blades = (n, r, w) => (p) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    p('dark', box(w, 0.05, r - 0.3), Math.sin(a) * (r / 2 + 0.15), 0, Math.cos(a) * (r / 2 + 0.15), 0, a);
  }
  p('blur', new THREE.CircleGeometry(r, 40).rotateX(-Q));
  p('dark', cyl(0.14, 0.2, 0.24, 10));
};

const eye = (p) => {
  p('dark', new THREE.SphereGeometry(0.36, 18, 12));
  p('paint', cyl(0.3, 0.36, 0.3, 14), 0, 0.3);
  p('glass', cyl(0.18, 0.18, 0.06, 16), 0.12, 0.02, 0.33, Q);
  p('glow', cyl(0.06, 0.06, 0.06, 10), -0.17, 0.05, 0.31, Q);
};

const chin = (p) => {
  p('dark', rbox(0.3, 0.3, 0.6, 0.05));
  p('dark', cyl(0.045, 0.055, 1.9, 10), 0, 0, 1.0, Q);
  p('metal', cyl(0.075, 0.075, 0.2, 10), 0, 0, 1.9, Q);
};

export function buildHeli(look, scale = 1) {
  const r = rig(look, { hull: ['heli', airframe], turret: ['heliEye', eye], at: [0, -0.62, 4.75], scale });
  const rotor = dress(bake('rotor', blades(5, 6.6, 0.42)), r.mats);
  const tail = dress(bake('tailRotor', blades(9, 0.98, 0.13)), r.mats);
  const gun = new THREE.Group();
  const mast = new THREE.Group();
  mast.position.y = 2.45;
  mast.add(rotor);
  tail.position.set(0, 0.98, -7.3);
  tail.rotation.z = Q;
  gun.position.set(0, -1.15, 3.2);
  gun.add(dress(bake('chin', chin), r.mats));
  r.frame.add(mast, tail, gun);
  for (const o of [rotor, tail]) {
    o.traverse((m) => {
      if (m.material === r.mats.blur) {
        m.castShadow = false;
      }
    });
  }
  return Object.assign(r, {
    rotor,
    tail,
    gun,
    mast,
    hub: 2.45 * scale,
    spin(a, yaw = 0) {
      rotor.rotation.y += a;
      tail.rotation.x += a * (2.3 + yaw * 0.5);
    },
  });
}
