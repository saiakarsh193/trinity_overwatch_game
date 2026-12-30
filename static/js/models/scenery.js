// Scenery that is only there to look at: farms, windmills, wind turbines, water mills, boats, power lines and ruins.
// Big things are solid, so nothing drives through them. The spots come from world/features.js.
import * as THREE from 'three';
import { Q, SIDES, box, loft, mergeMeshes } from './shapes.js';
import { rng } from '../world/maths.js';

const matte = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 });

export const SCENERY_COLORS = {
  barn: matte('#7d4335'),
  straw: matte('#bfa458'),
  stone: matte('#87837a'),
  rust: matte('#4d3a30'),
  sail: matte('#d9d3c2'),
  sand: matte('#a2916c'),
  timber: matte('#6e5a45'),
  signal: matte('#a8412f'),
};

const cyl = (r1, r2, h, n = 12) => new THREE.CylinderGeometry(r1, r2, h, n);

/** Three-sided roof, w wide, h high and d long, sitting on y = 0. */
function gable(w, h, d) {
  const shape = new THREE.Shape([
    new THREE.Vector2(-w / 2, 0),
    new THREE.Vector2(w / 2, 0),
    new THREE.Vector2(0, h),
  ]);
  return new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
}

/** Fill the map with scenery. kit: helpers from buildings.js. Returns the parts that move. */
export function buildScenery(world, kit) {
  const { root, place, add, solid, house } = kit;
  const r = rng(world.seed + 5077);
  const moving = [];
  const rotors = new Map();

  /** A part that turns or floats. Copies of the same kind share their shapes. */
  const mover = (kind, build, x, y, z, yaw, motion) => {
    if (!rotors.has(kind)) {
      const group = new THREE.Group();
      build(group);
      rotors.set(kind, mergeMeshes(group));
    }
    const node = new THREE.Group();
    const inner = new THREE.Group();
    node.position.set(x, y, z);
    node.rotation.y = yaw;
    for (const { geometry, material, castShadow } of rotors.get(kind)) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      inner.add(mesh);
    }
    node.add(inner);
    moving.push({ node, inner, phase: r() * 6.28, y, ...motion });
  };

  /** A bar from one point to another, in world coordinates. */
  const beam = (mat, a, b, thick, shadow = true) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const long = Math.hypot(dx, dy, dz);
    const mesh = add(root, mat, box(thick, thick, long), (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.set(-Math.asin(dy / long), Math.atan2(dx, dz), 0);
    mesh.castShadow = shadow;
  };

  const local = (p, x, z) => ({
    x: p.x + x * Math.cos(p.yaw) + z * Math.sin(p.yaw),
    z: p.z - x * Math.sin(p.yaw) + z * Math.cos(p.yaw),
  });

  const windmill = ({ x, z }, yaw) => {
    const g = place(null, x, z, yaw);
    add(g, 'stone', cyl(4, 4.2, 2.4, 8), 0, 0.4);
    add(g, 'white', cyl(2.5, 3.7, 10, 8), 0, 6.4);
    add(g, 'timber', cyl(3.1, 3.1, 0.3, 8), 0, 11.4);
    add(g, 'roof', cyl(0.3, 2.9, 2.8, 8), 0, 12.9);
    add(g, 'timber', box(1.4, 2.4, 0.3), 0, 2.2, 3.55);
    for (const y of [6, 9]) {
      add(g, 'glass', box(0.8, 1, 0.3), 0, y, 3.62 - y * 0.1);
    }
    add(g, 'dark', cyl(0.22, 0.22, 2.4), 0, 12.3, 2.6, Q);
    solid(x, z, 3.2, 3.2, 14, yaw);
    const hub = local({ x, z, yaw }, 0, 3.9);
    const sails = (group) => {
      add(group, 'dark', cyl(0.42, 0.42, 0.5), 0, 0, 0, Q);
      for (let i = 0; i < 4; i++) {
        const arm = new THREE.Group();
        arm.rotation.z = i * Q;
        group.add(arm);
        add(arm, 'timber', box(0.24, 8.4, 0.2), 0, 4.2);
        add(arm, 'sail', box(1.5, 6.4, 0.05), 0.85, 5);
        for (let k = 0; k < 5; k++) {
          add(arm, 'timber', box(1.6, 0.1, 0.12), 0.8, 1.9 + k * 1.55);
        }
        add(arm, 'timber', box(0.1, 6.5, 0.12), 1.6, 5);
      }
    };
    mover('sails', sails, hub.x, world.heightAt(x, z) + 12.3, hub.z, yaw, { spin: 0.55 });
  };

  const barn = ({ x, z }, yaw) => {
    const g = place(null, x, z, yaw);
    add(g, 'barn', box(9, 6, 13), 0, 1.6);
    add(g, 'roof', gable(10.2, 3.8, 14), 0, 4.55);
    add(g, 'white', box(4, 3.8, 0.12), 0, 1.9, 6.52);
    add(g, 'timber', box(3.6, 3.5, 0.14), 0, 1.75, 6.54);
    for (const s of SIDES) {
      add(g, 'white', box(0.16, 4.8, 0.16), 0, 1.9, 6.62, 0, 0, s * 0.76);
    }
    solid(x, z, 4.5, 6.5, 7.5, yaw);
    const silo = local({ x, z, yaw }, 7.6, -3);
    const s = place(null, silo.x, silo.z, 0);
    add(s, 'steel', cyl(2.1, 2.1, 9.6, 18), 0, 4.2);
    add(s, 'white', cyl(0.4, 2.2, 1.3, 18), 0, 9.6);
    for (let i = 0; i < 4; i++) {
      add(s, 'clad', cyl(2.15, 2.15, 0.12, 18), 0, 1.6 + i * 2.2);
    }
    solid(silo.x, silo.z, 1.8, 1.8, 10, 0);
  };

  const fence = (field) => {
    const { w, d } = field;
    const corners = [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [w / 2, d / 2],
      [-w / 2, d / 2],
    ];
    corners.forEach((from, k) => {
      const to = corners[(k + 1) % 4];
      const n = Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 4.2);
      const posts = Array.from({ length: n + 1 }, (_, i) => {
        const p = local(field, from[0] + ((to[0] - from[0]) * i) / n, from[1] + ((to[1] - from[1]) * i) / n);
        return { ...p, y: world.heightAt(p.x, p.z) };
      });
      const gate = k === 0 ? Math.floor(n / 2) : -1;
      posts.forEach((p, i) => {
        add(root, 'timber', box(0.16, 1.5, 0.16), p.x, p.y + 0.5, p.z, 0, field.yaw);
        if (i < n && i !== gate) {
          for (const up of [0.55, 1.05]) {
            beam('timber', { ...p, y: p.y + up }, { ...posts[i + 1], y: posts[i + 1].y + up }, 0.09, false);
          }
        }
      });
    });
  };

  const hayBales = (field) => {
    for (let i = 0; i < 7; i++) {
      const p = local(field, (r() - 0.5) * (field.w - 6), (r() - 0.5) * (field.d - 6));
      add(
        root,
        'straw',
        cyl(0.85, 0.85, 1.4, 14),
        p.x,
        world.heightAt(p.x, p.z) + 0.75,
        p.z,
        Q,
        0,
        r() * 6.28,
      );
    }
  };

  const turbine = ({ x, z, yaw }) => {
    const g = place(null, x, z, yaw);
    add(g, 'concrete', cyl(3, 3.2, 1.4, 20), 0, 0);
    add(g, 'white', cyl(0.75, 1.5, 36, 18), 0, 18);
    add(g, 'white', box(2, 2.1, 5.4), 0, 36.6, 0.2);
    add(g, 'beacon', box(0.3, 0.3, 0.3), 0, 37.9, -1.6);
    solid(x, z, 1.4, 1.4, 38, yaw);
    const hub = local({ x, z, yaw }, 0, 3.4);
    const blades = (group) => {
      add(group, 'white', new THREE.SphereGeometry(1, 14, 10), 0, 0, 0);
      for (let i = 0; i < 3; i++) {
        const arm = new THREE.Group();
        arm.rotation.z = (i * Math.PI * 2) / 3;
        group.add(arm);
        add(arm, 'white', new THREE.CylinderGeometry(0.16, 0.75, 16.5, 8).scale(1, 1, 0.22), 0, 8.9);
        add(arm, 'signal', new THREE.CylinderGeometry(0.17, 0.32, 2.2, 8).scale(1, 1, 0.24), 0, 15.6);
      }
    };
    mover('blades', blades, hub.x, world.heightAt(x, z) + 36.6, hub.z, yaw, { spin: 0.8 });
  };

  /** Lattice radio mast with red and white sections and guy wires. */
  const radioMast = ({ x, z, y }) => {
    const g = place(null, x, z, 0);
    add(g, 'concrete', box(3, 1.4, 3), 0, 0.2);
    add(g, 'clad', box(3, 2.6, 4), 4.4, 1);
    for (let i = 0; i < 9; i++) {
      const paint = i % 2 ? 'white' : 'signal';
      for (const a of SIDES) {
        for (const b of SIDES) {
          add(g, paint, box(0.16, 4.6, 0.16), a * 0.6, 3 + i * 4.6, b * 0.6);
        }
        add(g, paint, box(0.08, 4.7, 0.08), 0, 3 + i * 4.6, a * 0.6, 0, 0, i % 2 ? 0.26 : -0.26);
        add(g, paint, box(0.08, 4.7, 0.08), a * 0.6, 3 + i * 4.6, 0, i % 2 ? 0.26 : -0.26);
      }
    }
    for (const [up, a] of [
      [30, 0.4],
      [35, 2.5],
    ]) {
      add(g, 'white', cyl(1.1, 1.1, 0.3, 20), Math.sin(a) * 1.2, up, Math.cos(a) * 1.2, Q, 0, -a);
    }
    add(g, 'beacon', box(0.4, 0.4, 0.4), 0, 42.3);
    solid(x, z, 1.4, 1.4, 42, 0);
    solid(x + 4.4, z, 1.5, 2, 2.4, 0);
    for (const a of [0.8, 2.9, 5]) {
      const foot = { x: x + Math.cos(a) * 17, z: z + Math.sin(a) * 17 };
      foot.y = world.heightAt(foot.x, foot.z);
      for (const up of [22, 38]) {
        beam('dark', { x, y: y + up, z }, foot, 0.06, false);
      }
    }
  };

  const waterMill = ({ x, y, z, yaw }) => {
    const g = place(null, x, z, yaw);
    add(g, 'stone', box(7.6, 9, 7.6), 0, -1.7);
    add(g, 'white', box(7.2, 3, 7.2), 0, 4.2);
    add(g, 'roof', gable(8.8, 3.4, 8.6), 0, 5.6);
    for (const s of SIDES) {
      add(g, 'glass', box(1.1, 1.3, 0.12), s * 2, 4.2, 3.62);
      add(g, 'glass', box(0.12, 1.3, 1.1), s * 3.62, 4.2, 1.2);
      add(g, 'timber', box(0.35, 6, 0.35), s * 1.1, -0.3, 6.6);
    }
    add(g, 'timber', box(1.5, 2.3, 0.14), 0, 1.6, -3.84);
    add(g, 'dark', cyl(0.18, 0.18, 3.6), 0, 2 - y, 5.2, Q);
    solid(x, z, 3.8, 3.8, 8, yaw);
    const hub = local({ x, z, yaw }, 0, 5.3);
    const wheel = (group) => {
      for (const s of SIDES) {
        add(group, 'timber', new THREE.TorusGeometry(2.9, 0.14, 6, 28), 0, 0, s * 0.75);
        for (let i = 0; i < 4; i++) {
          add(group, 'timber', box(0.16, 5.8, 0.12), 0, 0, s * 0.75, 0, 0, (i * Math.PI) / 4);
        }
      }
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        add(group, 'timber', box(0.12, 0.95, 1.6), Math.sin(a) * 2.75, Math.cos(a) * 2.75, 0, 0, 0, -a);
      }
      add(group, 'dark', cyl(0.3, 0.3, 1.9), 0, 0, 0, Q);
    };
    mover('wheel', wheel, hub.x, 2, hub.z, yaw, { spin: 0.5 });
  };

  const jetty = ({ x, z, yaw }) => {
    const p = { x, z, yaw };
    for (let i = 0; i < 16; i++) {
      const q = local(p, 0, 0.5 + i);
      add(root, 'timber', box(2.4, 0.14, 0.86), q.x, 1.15, q.z, 0, yaw);
    }
    for (let i = 0; i < 5; i++) {
      for (const s of SIDES) {
        const q = local(p, s * 1.25, 1.5 + i * 3.5);
        add(root, 'timber', cyl(0.14, 0.14, 7), q.x, -1.4, q.z);
      }
    }
  };

  const HULL = {
    low: [
      [0.7, -2.9],
      [0.85, 1.2],
      [0.05, 3],
    ],
    high: [
      [1.2, -3.1],
      [1.35, 1.2],
      [0.06, 3.9],
    ],
  };
  const hull = (group, mat, size, height) => {
    const scale = (pts) => pts.map(([a, b]) => [a * size, b * size]);
    add(group, mat, loft(scale(HULL.low), -0.5, scale(HULL.high), height));
    add(
      group,
      'timber',
      loft(
        scale(HULL.high.map(([a, b]) => [a * 0.86, b * 0.9])),
        height,
        scale(HULL.high.map(([a, b]) => [a * 0.86, b * 0.9])),
        height + 0.06,
      ),
    );
  };
  const BOATS = {
    fishing: (g) => {
      hull(g, 'white', 1.15, 0.85);
      add(g, 'signal', box(2.75, 0.14, 3.4), 0, 0.72, -1.3);
      add(g, 'white', box(1.6, 1.8, 1.8), 0, 1.75, 0.5);
      add(g, 'glass', box(1.64, 0.6, 1.84), 0, 2.05, 0.5);
      add(g, 'roof', box(1.9, 0.12, 2.1), 0, 2.7, 0.5);
      add(g, 'steel', cyl(0.05, 0.05, 3), 0, 3.6, -0.4);
      add(g, 'steel', box(0.08, 0.08, 2.4), 0, 3.4, -1.5, 0.45);
    },
    sail: (g) => {
      hull(g, 'white', 1.05, 0.8);
      add(g, 'timber', cyl(0.07, 0.09, 8.6), 0, 5, 0.5);
      add(g, 'timber', box(0.1, 0.1, 3.4), 0, 1.7, -1.2);
      const main = new THREE.Shape([
        new THREE.Vector2(0, 0),
        new THREE.Vector2(3.2, 0),
        new THREE.Vector2(0, 7),
      ]);
      const jib = new THREE.Shape([
        new THREE.Vector2(0, 0),
        new THREE.Vector2(-2.6, 0),
        new THREE.Vector2(0, 5.6),
      ]);
      const cloth = (shape) =>
        new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false }).rotateY(Q);
      add(g, 'sail', cloth(main), 0, 1.85, 0.4);
      add(g, 'sail', cloth(jib), 0, 1.4, 0.75);
    },
    barge: (g) => {
      hull(g, 'hull', 2.5, 1.5);
      add(g, 'white', box(3.6, 2.8, 2.6), 0, 2.9, -5.6);
      add(g, 'glass', box(3.7, 0.8, 2.7), 0, 3.4, -5.6);
      add(g, 'roof', box(4, 0.16, 3), 0, 4.4, -5.6);
      add(g, 'signal', box(2.4, 2.5, 6), -1.3, 2.8, -0.2);
      add(g, 'steel', box(2.4, 2.5, 6), 1.3, 2.8, -0.2);
      add(g, 'clad', box(2.4, 2.5, 6), 0, 5.3, -0.2);
    },
  };
  for (const boat of world.boats) {
    const { x, z, yaw, kind } = boat;
    mover(kind, BOATS[kind], x, 0.05, z, yaw, { float: true });
    const [hw, hd] = kind === 'barge' ? [3.2, 8.6] : [1.5, 3.8];
    const depth = -world.heightAt(x, z);
    solid(x, z, hw, hd, depth + (kind === 'barge' ? 6 : 2.6), yaw);
  }

  /** What is left of a house: broken walls and rubble. */
  const ruin = ({ x, z, yaw }) => {
    const g = place(null, x, z, yaw);
    add(g, 'concrete', box(9.6, 0.5, 11.6), 0, 0.05);
    for (const [along, wx, wz, len] of [
      [0, -4.4, 0, 11],
      [0, 4.4, 0, 11],
      [1, 0, -5.4, 9],
      [1, 0, 5.4, 9],
    ]) {
      const n = Math.round(len / 1.6);
      let high = 1.5 + r() * 3;
      for (let i = 0; i < n; i++) {
        high = Math.min(5.2, Math.max(0.4, high + (r() - 0.5) * 2.6));
        const o = (i - (n - 1) / 2) * (len / n);
        const size = along ? box(len / n, high, 0.4) : box(0.4, high, len / n);
        add(
          g,
          i % 4 === 3 ? 'stone' : 'plaster2',
          size,
          wx + (along ? o : 0),
          high / 2 + 0.2,
          wz + (along ? 0 : o),
        );
      }
    }
    for (let i = 0; i < 16; i++) {
      const s = 0.4 + r() * 1.1;
      add(
        g,
        r() > 0.4 ? 'stone' : 'plaster2',
        box(s, s * 0.6, s * 0.8),
        (r() - 0.5) * 10,
        0.4,
        (r() - 0.5) * 12,
        r(),
        r() * 6,
        r(),
      );
    }
    add(g, 'timber', box(0.24, 0.24, 6), 1.4, 1.5, -1, 0.42, 0.7);
    add(g, 'timber', box(0.24, 0.24, 5), -1.8, 1.2, 1.4, -0.4, 0.3);
    solid(x, z, 4.6, 5.6, 3, yaw);
  };

  /** Burnt-out vehicles. */
  const wreck = ({ x, z, yaw }, i) => {
    const g = place(null, x, z, yaw);
    if (i % 2) {
      add(g, 'rust', box(2.2, 0.5, 6), 0, 0.7, 0, 0.05, 0, 0.08);
      add(g, 'rust', box(2.2, 1.7, 1.7), 0, 1.6, 2, 0.05, 0, 0.1);
      add(g, 'dark', box(1.9, 0.7, 0.1), 0, 1.9, 2.88, 0.05, 0, 0.1);
      for (const s of SIDES) {
        add(g, 'dark', cyl(0.5, 0.5, 0.3), s * 1.15, 0.45, 2, 0, 0, Q);
        add(g, 'rust', box(0.08, 1, 3.6), s * 1.05, 1.4, -1);
      }
    } else {
      add(
        g,
        'rust',
        loft(
          [
            [1.5, -2.9],
            [1.5, 2.9],
          ],
          0.4,
          [
            [1.6, -2.7],
            [1.6, 2],
          ],
          1.5,
        ),
      );
      for (const s of SIDES) {
        add(g, 'dark', box(0.6, 0.9, 6.2), s * 1.6, 0.5, 0);
      }
      add(
        g,
        'rust',
        loft(
          [
            [1.1, -1.4],
            [0.9, 1.2],
          ],
          0,
          [
            [0.8, -1.2],
            [0.6, 0.7],
          ],
          0.8,
        ),
        0.5,
        1.45,
        -0.2,
        0.12,
        0.7,
        0.16,
      );
      add(g, 'dark', cyl(0.11, 0.13, 3.8), 2.2, 1.7, 1.8, Q + 0.14, 0, -0.75);
    }
    solid(x, z, 1.7, 3, 2, yaw);
  };

  const powerLine = (line) => {
    const arms = line.map(({ x, y, z, yaw }) => {
      const g = place(null, x, z, yaw);
      add(g, 'timber', cyl(0.14, 0.2, 10.4, 8), 0, 4.6);
      add(g, 'timber', box(3, 0.2, 0.2), 0, 9.2);
      for (const s of [-1.35, 0, 1.35]) {
        add(g, 'white', cyl(0.07, 0.1, 0.35, 6), s, 9.45);
      }
      return [-1.35, 0, 1.35].map((s) => ({ ...local({ x, z, yaw }, s, 0), y: y + 9.6 }));
    });
    for (let i = 1; i < arms.length; i++) {
      arms[i].forEach((to, k) => {
        const from = arms[i - 1][k];
        const at = (t) => ({
          x: from.x + (to.x - from.x) * t,
          y: from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 1.3,
          z: from.z + (to.z - from.z) * t,
        });
        for (let n = 0; n < 4; n++) {
          beam('dark', at(n / 4), at((n + 1) / 4), 0.045, false);
        }
      });
    }
  };

  const sandbags = ({ edges }) => {
    for (const { x, z, yaw, front } of edges) {
      for (let i = 0; i < 3; i++) {
        const o = (i - 1) * 1.34;
        const px = x + Math.cos(yaw) * o;
        const pz = z + Math.sin(yaw) * o;
        const y = world.heightAt(px, pz);
        add(root, 'sand', box(1.26, 0.5, 0.75), px, y + 0.2, pz, 0, yaw + (r() - 0.5) * 0.2);
        if (front && i < 2) {
          add(
            root,
            'sand',
            box(1.26, 0.42, 0.65),
            px + Math.cos(yaw) * 0.67,
            y + 0.62,
            pz + Math.sin(yaw) * 0.67,
            0,
            yaw + (r() - 0.5) * 0.2,
          );
        }
      }
    }
  };

  const rocks = (pit) => {
    for (let i = 0; i < 14; i++) {
      const a = r() * 6.28;
      const x = pit.x + Math.cos(a) * pit.r * (0.6 + r() * 0.55);
      const z = pit.z + Math.sin(a) * pit.r * (0.6 + r() * 0.55);
      if (world.roadAt(x, z) > 5) {
        const s = 0.6 + r() * 1.3;
        add(
          root,
          'stone',
          new THREE.IcosahedronGeometry(s, 0),
          x,
          world.heightAt(x, z) + s * 0.25,
          z,
          r() * 3,
          r() * 3,
          0,
        );
      }
    }
  };

  for (const farm of world.farms) {
    const spot = (x, z) => local(farm, x, z);
    windmill(spot(2, -20), farm.yaw + 0.5);
    barn(spot(9, -2), farm.yaw);
    const home = spot(-9, -10);
    house(null, home.x, home.z, farm.yaw + Q);
    for (const field of farm.fields) {
      fence(field);
      if (field.crop === 'hay') {
        hayBales(field);
      }
    }
  }
  world.turbines.forEach(turbine);
  world.masts.forEach(radioMast);
  world.mills.forEach(waterMill);
  world.jetties.forEach(jetty);
  world.ruins.forEach(ruin);
  world.wrecks.forEach(wreck);
  world.poles.forEach(powerLine);
  world.trenches.forEach(sandbags);
  world.quarries.forEach(rocks);
  return moving;
}

/** Turn the sails, blades and wheels, and let boats rock on the water. */
export function moveScenery(moving, time, wind = 0) {
  for (const part of moving) {
    if (part.float) {
      const t = time * 0.9 + part.phase;
      part.node.position.y = part.y + Math.sin(t) * 0.09;
      part.inner.rotation.set(Math.sin(t * 0.8) * 0.025, 0, Math.sin(t * 1.1) * (0.04 + wind * 0.004));
    } else {
      part.inner.rotation.z = part.phase - time * part.spin;
    }
  }
}
