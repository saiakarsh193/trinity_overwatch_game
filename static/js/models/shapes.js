// Shapes, textures and materials shared by every model.
import * as THREE from 'three';

export function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
  }
  return t;
}

/** Box with bevelled edges. */
export function rbox(w, h, d, r = 0.08) {
  const x = w / 2 - r;
  const y = h / 2 - r;
  const s = new THREE.Shape(
    [
      [-x, -y],
      [x, -y],
      [x, y],
      [-x, y],
    ].map(([a, b]) => new THREE.Vector2(a, b)),
  );
  const g = new THREE.ExtrudeGeometry(s, {
    depth: d - 2 * r,
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments: 2,
  });
  g.translate(0, 0, -(d - 2 * r) / 2);
  return g;
}

/** Join every mesh under root into one mesh per material and shadow setting. */
export function mergeMeshes(root) {
  root.updateMatrixWorld(true);
  const buckets = new Map();
  const attrs = [
    ['position', 3],
    ['normal', 3],
    ['uv', 2],
  ];
  const out = [];
  root.traverse((o) => {
    if (!o.isMesh) {
      return;
    }
    const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(
      o.matrixWorld,
    );
    const count = geo.attributes.position.count;
    const multi = Array.isArray(o.material);
    for (const g of multi ? geo.groups : [{ start: 0, count, materialIndex: 0 }]) {
      const mat = multi ? o.material[g.materialIndex] : o.material;
      const key = `${mat.uuid}|${o.castShadow}`;
      if (!buckets.has(key)) {
        buckets.set(key, { mat, cast: o.castShadow, position: [], normal: [], uv: [] });
      }
      for (const [name, size] of attrs) {
        buckets
          .get(key)
          [name].push(geo.attributes[name].array.slice(g.start * size, (g.start + g.count) * size));
      }
    }
  });
  for (const b of buckets.values()) {
    const geo = new THREE.BufferGeometry();
    for (const [name, size] of attrs) {
      const all = new Float32Array(b[name].reduce((n, part) => n + part.length, 0));
      b[name].reduce((at, part) => {
        all.set(part, at);
        return at + part.length;
      }, 0);
      geo.setAttribute(name, new THREE.BufferAttribute(all, size));
    }
    const mesh = new THREE.Mesh(geo, b.mat);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = true;
    out.push(mesh);
  }
  return out;
}

export const Q = Math.PI / 2;

export const SIDES = [-1, 1];

export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

const mirror = (pts) => [
  ...pts,
  ...pts
    .slice()
    .reverse()
    .map(([x, z]) => [-x, z]),
];

/** Armour block between two outlines of [x, z] points, given for the right side only. Sloped plates come free. */
export function loft(low, y0, high, y1) {
  const a = mirror(low);
  const b = mirror(high);
  const n = a.length;
  const tri = [];
  const mid = [0, (y0 + y1) / 2, a.reduce((s, p) => s + p[1], 0) / n];
  const put = (p, q, r) => {
    const u = q.map((v, i) => v - p[i]);
    const v = r.map((w, i) => w - p[i]);
    const nx = u[1] * v[2] - u[2] * v[1];
    const ny = u[2] * v[0] - u[0] * v[2];
    const nz = u[0] * v[1] - u[1] * v[0];
    const out = nx * (p[0] - mid[0]) + ny * (p[1] - mid[1]) + nz * (p[2] - mid[2]);
    tri.push(...(out >= 0 ? [p, q, r] : [p, r, q]));
  };
  const A = a.map(([x, z]) => [x, y0, z]);
  const B = b.map(([x, z]) => [x, y1, z]);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    put(A[i], A[j], B[j]);
    put(A[i], B[j], B[i]);
    if (i > 0 && i < n - 1) {
      put(A[0], A[i], A[i + 1]);
      put(B[0], B[i], B[i + 1]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tri.flat(), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(tri.length * 2), 2));
  g.computeVertexNormals();
  return g;
}

/** Side profile in (z, y) pulled out to a width. */
export function profile(points, w) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b))), {
    depth: w - 0.06,
    bevelEnabled: true,
    bevelSize: 0.03,
    bevelThickness: 0.03,
    bevelSegments: 1,
  });
  g.translate(0, 0, -(w - 0.06) / 2);
  g.rotateY(-Q);
  return g;
}

/** Closed track band around the wheels. The texture runs along it, so sliding the texture makes the track roll. */
export function band(len, w, h) {
  const r = h / 2;
  const c = len / 2 - r;
  const flat = c - 0.18;
  const pts = [];
  for (let i = 0; i <= 6; i++) {
    pts.push([-flat + (i / 6) * flat * 2, 0]);
  }
  for (let i = 0; i <= 9; i++) {
    const a = -0.95 + (i / 9) * (0.95 + Q);
    pts.push([c + Math.cos(a) * r, r + 0.04 + Math.sin(a) * r]);
  }
  for (let i = 1; i < 6; i++) {
    pts.push([c - (i / 6) * c * 2, h + 0.04 - Math.sin((i / 6) * Math.PI) * 0.05]);
  }
  for (let i = 0; i <= 9; i++) {
    const a = Q + (i / 9) * (0.95 + Q);
    pts.push([-c + Math.cos(a) * r, r + 0.04 + Math.sin(a) * r]);
  }
  const pos = [];
  const uv = [];
  const n = pts.length;
  const inner = pts.map(([z, y]) => [z * (1 - 0.13 / len), y + (r - y) * 0.2]);
  let run = 0;
  const quad = (a, b, c2, d, u0, u1, v0, v1) => {
    pos.push(...a, ...b, ...c2, ...a, ...c2, ...d);
    uv.push(u0, v0, u0, v1, u1, v1, u0, v0, u1, v1, u1, v0);
  };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [z0, y0] = pts[i];
    const [z1, y1] = pts[j];
    const [iz0, iy0] = inner[i];
    const [iz1, iy1] = inner[j];
    const v0 = run / 0.72;
    const x = w / 2;
    run += Math.hypot(z1 - z0, y1 - y0);
    const v1 = run / 0.72;
    quad([x, y0, z0], [x, y1, z1], [-x, y1, z1], [-x, y0, z0], 1, 0, v0, v1);
    quad([x, iy0, iz0], [x, iy1, iz1], [x, y1, z1], [x, y0, z0], 0.94, 1, v0, v1);
    quad([-x, y0, z0], [-x, y1, z1], [-x, iy1, iz1], [-x, iy0, iz0], 0, 0.06, v0, v1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
