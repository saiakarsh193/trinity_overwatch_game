// The Ghost: a stealth assault car. Four big wheels, a cabin under flat angled armour, and a gun and missile pods on the roof.
import * as THREE from 'three';
import { bake, dress, rig } from './baking.js';
import { Q, SIDES, box, profile } from './shapes.js';

const WHEEL = 0.74; // radius in metres
const AXLES = [2.05, -1.95];
const TRACK = 1.52; // from the middle of the car to the middle of a wheel

/** Body outline at several places from nose to tail: z, then the right side as [x, y] from the belly up to the roof. */
const BODY = [
  [3.42, [0, 0.72], [0.8, 0.76], [1.0, 0.92], [0.78, 1.02], [0, 1.05]],
  [2.75, [0, 0.52], [0.98, 0.56], [1.16, 1.06], [0.86, 1.26], [0, 1.31]],
  [1.45, [0, 0.46], [1.0, 0.5], [1.22, 1.16], [0.98, 1.46], [0, 1.52]],
  [0.35, [0, 0.46], [1.1, 0.5], [1.4, 1.2], [0.8, 2.08], [0, 2.14]],
  [-1.05, [0, 0.46], [1.1, 0.5], [1.4, 1.22], [0.84, 2.02], [0, 2.08]],
  [-2.35, [0, 0.5], [1.0, 0.54], [1.2, 1.24], [0.94, 1.62], [0, 1.67]],
  [-3.3, [0, 0.86], [0.86, 0.88], [1.06, 1.2], [0.86, 1.4], [0, 1.44]],
];

function mesh(triangles) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(triangles.flat(2), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(triangles.length * 6), 2));
  g.computeVertexNormals();
  return g;
}

/** Flat armour through all the outlines, closed at both ends. */
function shell(sections) {
  const loops = sections.map(([z, ...right]) => [
    ...right.map(([x, y]) => [x, y, z]),
    ...right
      .slice(1, -1)
      .reverse()
      .map(([x, y]) => [-x, y, z]),
  ]);
  const triangles = [];
  for (let s = 0; s < loops.length - 1; s++) {
    const front = loops[s];
    const rear = loops[s + 1];
    front.forEach((a, i) => {
      const j = (i + 1) % front.length;
      triangles.push([a, front[j], rear[j]], [a, rear[j], rear[i]]);
    });
  }
  const cap = (loop, flip) => {
    for (let i = 1; i < loop.length - 1; i++) {
      triangles.push(flip ? [loop[0], loop[i + 1], loop[i]] : [loop[0], loop[i], loop[i + 1]]);
    }
  };
  cap(loops[0], false);
  cap(loops.at(-1), true);
  // front loops run anticlockwise seen from the front, so their sides face inwards until turned round
  return mesh(
    triangles.map(([a, b, c], i) => (i < (loops.length - 1) * loops[0].length * 2 ? [a, c, b] : [a, b, c])),
  );
}

/** A pane set into the plate between four corners, shrunk by `inset` and lifted a little off the armour. */
function pane(corners, inset, lift = 0.015) {
  const middle = [0, 1, 2].map((k) => corners.reduce((sum, p) => sum + p[k], 0) / corners.length);
  const p = corners.map((c) => new THREE.Vector3(...c.map((v, k) => v + (middle[k] - v) * inset)));
  const normal = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize();
  const outwards = normal.dot(new THREE.Vector3(middle[0], middle[1] - 1, middle[2] * 0.3)) > 0;
  normal.multiplyScalar(outwards ? lift : -lift);
  const [a, b, c, d] = p.map((q) => q.add(normal).toArray());
  return mesh(
    outwards
      ? [
          [a, b, c],
          [a, c, d],
        ]
      : [
          [a, c, b],
          [a, d, c],
        ],
  );
}

const corner = (section, point, side = 1) => {
  const [x, y] = BODY[section][point + 1];
  return [x * side, y, BODY[section][0]];
};

function hull(p) {
  p('paint', shell(BODY));
  p('dark', box(1.7, 0.3, 5.2), 0, 0.5, -0.05); // chassis
  for (const z of AXLES) {
    p('metal', new THREE.CylinderGeometry(0.09, 0.09, TRACK * 2, 8), 0, WHEEL, z, 0, 0, Q);
  }
  for (const s of SIDES) {
    // windscreen in two halves, side windows
    p('glass', pane([corner(2, 4), corner(2, 3, s), corner(3, 3, s), corner(3, 4)], 0.09));
    p(
      'glass',
      pane(
        [corner(3, 2, s), corner(3, 3, s), corner(4, 3, s), corner(4, 2, s)].map(([x, y, z], i) =>
          i === 0 || i === 3 ? [x * 0.86 + 0.8 * s * 0.14, y + (2.05 - y) * 0.42, z] : [x, y, z],
        ),
        0.13,
      ),
    );
    // wheel arches: flat plates folded over each wheel
    for (const z of AXLES) {
      const arch = [
        [-1.14, 0.78],
        [-0.8, 1.5],
        [-0.42, 1.7],
        [0.48, 1.7],
        [0.84, 1.46],
        [1.16, 0.84],
        [0.98, 0.84],
        [0.7, 1.4],
        [0.4, 1.58],
        [-0.36, 1.58],
        [-0.68, 1.4],
        [-0.97, 0.78],
      ];
      p('paint', profile(arch, 0.74), s * 1.5, 0, z);
      p('crew', box(0.03, 0.05, 0.86), s * 1.87, 1.63, z + 0.03);
    }
    // armoured sill between the wheels, with a step
    p(
      'paint',
      profile(
        [
          [-0.78, 0.42],
          [-0.66, 1.02],
          [0.72, 1.02],
          [0.92, 0.42],
        ],
        0.42,
      ),
      s * 1.42,
      0,
      0.06,
    );
    p('dark', box(0.16, 0.05, 1.3), s * 1.66, 0.46, 0.1);
    p('team', box(0.012, 0.07, 0.85), s * 1.637, 0.86, 0.02);
    // door edge and handle
    p('dark', box(0.012, 0.03, 1.2), s * 1.42, 1.2, -0.35, 0, 0, 0);
    // thin headlights and tail lights
    p('glow', box(0.52, 0.05, 0.04), s * 0.56, 1.0, 3.42, 0, s * 0.12);
    p('glow', box(0.42, 0.045, 0.03), s * 0.56, 1.28, -3.31);
    // short canted fins on the tail
    p(
      'paint',
      profile(
        [
          [-0.55, 0],
          [-0.78, 0.62],
          [-0.42, 0.62],
          [0.45, 0],
        ],
        0.08,
      ),
      s * 0.98,
      1.5,
      -2.55,
      0,
      0,
      -s * 0.42,
    );
    // mirrors
    p('dark', box(0.2, 0.12, 0.08), s * 1.32, 1.6, 0.75, 0, s * 0.2);
  }
  // nose: bumper, winch opening, skid plate
  p('dark', box(1.7, 0.2, 0.16), 0, 0.78, 3.42);
  p('metal', box(0.5, 0.1, 0.08), 0, 0.78, 3.51);
  p('dark', box(1.3, 0.05, 0.7), 0, 0.6, 3.05, 0.32);
  p('dark', box(0.62, 0.03, 0.5), 0, 1.415, 2.05, 0.16);
  // engine deck louvres and flat exhaust
  for (let i = 0; i < 5; i++) {
    p('dark', box(1.2, 0.035, 0.09), 0, 1.98 - i * 0.075, -1.36 - i * 0.2, 0.32);
  }
  p('dark', box(1.0, 0.14, 0.1), 0, 1.08, -3.3);
  p('metal', box(0.8, 0.06, 0.12), 0, 1.08, -3.31);
}

function wheel(p) {
  const tyre = new THREE.LatheGeometry(
    [
      [0.4, -0.25],
      [0.64, -0.27],
      [WHEEL - 0.03, -0.18],
      [WHEEL - 0.03, 0.18],
      [0.64, 0.27],
      [0.4, 0.25],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    26,
  );
  p('dark', tyre, 0, 0, 0, 0, 0, Q);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const side = i % 2 ? 0.1 : -0.1;
    p('dark', box(0.26, 0.06, 0.12), side, Math.cos(a) * (WHEEL - 0.02), Math.sin(a) * (WHEEL - 0.02), a);
  }
  p('paint', new THREE.CylinderGeometry(0.42, 0.42, 0.42, 6), 0, 0, 0, 0, 0, Q);
  for (const s of SIDES) {
    p('metal', new THREE.CylinderGeometry(0.3, 0.38, 0.05, 6), s * 0.23, 0, 0, 0, 0, -s * Q);
    p('dark', new THREE.CylinderGeometry(0.12, 0.16, 0.06, 6), s * 0.27, 0, 0, 0, 0, -s * Q);
  }
}

/** Remote weapon station with a missile pod on each side. */
function turret(p) {
  p('dark', new THREE.CylinderGeometry(0.46, 0.5, 0.1, 8), 0, 0.03, 0);
  p(
    'paint',
    profile(
      [
        [-0.62, 0.06],
        [-0.5, 0.46],
        [0.12, 0.52],
        [0.62, 0.2],
        [0.62, 0.06],
      ],
      0.5,
    ),
  );
  p('glass', box(0.2, 0.12, 0.04), 0, 0.4, 0.4, -0.55);
  for (const s of SIDES) {
    p(
      'paint',
      profile(
        [
          [-0.5, 0.14],
          [-0.5, 0.42],
          [-0.38, 0.5],
          [0.5, 0.5],
          [0.56, 0.4],
          [0.5, 0.14],
        ],
        0.36,
      ),
      s * 0.52,
      0,
      0,
    );
    for (const [x, y] of [
      [-0.085, 0.4],
      [0.085, 0.24],
    ]) {
      p('dark', new THREE.CylinderGeometry(0.07, 0.07, 0.04, 10), s * 0.52 + x, y, 0.55, Q);
    }
  }
}

/** Machine gun in an angular shroud. */
function gun(p) {
  p('paint', new THREE.CylinderGeometry(0.1, 0.17, 0.95, 4).rotateX(Q), 0, 0, 0.45);
  p('dark', new THREE.CylinderGeometry(0.05, 0.05, 0.85, 8).rotateX(Q), 0, 0, 1.2);
  p('metal', new THREE.CylinderGeometry(0.075, 0.075, 0.16, 8).rotateX(Q), 0, 0, 1.6);
}

/** look: colours, as for the tanks. */
export function buildGhost(look) {
  const model = rig(look, {
    hull: ['ghostHull', hull],
    turret: ['ghostTurret', turret],
    gun: ['ghostGun', gun],
    at: [0, 2.08, -0.4],
    pivot: [0, 0.3, 0.45],
  });
  const { paint, crew, glass, dark } = model.mats;
  Object.assign(paint, { roughness: 0.52, metalness: 0.4 });
  Object.assign(crew, { roughness: 0.6, metalness: 0.3 });
  Object.assign(dark, { roughness: 0.85, metalness: 0.1 });
  Object.assign(glass, { roughness: 0.1, metalness: 0.9 });
  glass.color.set('#4a3a1e'); // smoked gold

  const wheels = AXLES.flatMap((z) =>
    SIDES.map((s) => {
      const steering = new THREE.Group();
      steering.position.set(s * TRACK, WHEEL, z);
      const turning = dress(bake('ghostWheel', wheel), model.mats);
      steering.add(turning);
      model.frame.add(steering);
      return { steering, turning, left: s > 0, front: z > 0 };
    }),
  );
  /** Metres each side rolled. The front wheels steer into the turn. */
  model.roll = (left, right) => {
    for (const w of wheels) {
      w.turning.rotation.x += (w.left ? left : right) / WHEEL;
    }
  };
  model.steer = (angle) => {
    for (const w of wheels) {
      w.steering.rotation.y = w.front ? angle : -angle * 0.35;
    }
  };
  return model;
}
