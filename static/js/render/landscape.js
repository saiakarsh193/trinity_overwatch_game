// Draws the battlefield: ground, water, forests, grass and bridges. Each camera gets its own level of detail.
import * as THREE from 'three';
import { mergeMeshes } from '../models/shapes.js';
import { CH, CN, CS, flatIndex, groundMaterial, hillMaterial, paintGround, tex } from './ground.js';
import { biomeColor, leafTint, stoneMap, wildMap } from './biome-looks.js';
import { coverMap, wayMap } from './ground-cover.js';
import { groundTextures } from './ground-textures.js';
import { grassGeo, grassMaterial } from './grass.js';
import { NEAR_TREES, farFoliage, impostors, nearFoliage, plants, uEye, uTime } from './plants.js';
import { rockMethods } from './rocks.js';
import { TIMES, skyMesh } from './sky.js';
import { worn } from './surfaces.js';
import { waterMaterial } from './water.js';
import { clamp, lerp, rng, smooth } from '../world/maths.js';
import { CELL, HALF, N, RAMP } from '../world/world.js';

const C = new THREE.Color();
const S = new THREE.Vector3();
const E = new THREE.Euler();
const Q = new THREE.Quaternion();
const V = new THREE.Vector3();
const M = new THREE.Matrix4();
/** Distant trees are drawn in blocks of this many ground chunks a side. */
const BLOCK = 4;
let shared = null; // plant shapes and photos are the same for every map

export class Landscape {
  constructor(world, scene, renderer) {
    const t = TIMES.day; // the ground is painted for daylight, the stage dims it later
    this.w = world;
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.sunDir = new THREE.Vector3(...t.sun).normalize();
    this.trash = [];
    if (!shared) {
      const geos = plants();
      const near = nearFoliage();
      const [far, photo] = impostors(renderer, geos, near);
      const farMat = farFoliage(photo);
      shared = { geos, near, far, farMat };
    }
    this.map = tex(paintGround(world, this.sunDir), { flipY: false });
    this.cover = coverMap(world);
    this.ways = wayMap(world);
    this.stoneTint = stoneMap(world);
    this.wild = wildMap(world);
    this.textures = groundTextures(renderer);
    this.keep(this.map, this.cover, this.ways, this.stoneTint, this.wild);
    const H = new THREE.DataTexture(world.H, N + 1, N + 1, THREE.RedFormat, THREE.FloatType);
    H.needsUpdate = true;
    this.keep(H);
    this.buildGround();
    this.buildTrees();
    this.buildRocks();
    this.buildWater(H);
    this.buildBridges();
    this.buildDistance();
    this.sky = skyMesh(t);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    this.group.add(this.sky);
    this.keep(this.sky.geometry, this.sky.material);
    const pm = new THREE.PMREMGenerator(renderer);
    const env = new THREE.Scene();
    const clone = this.sky.clone();
    env.add(clone);
    this.env = pm.fromScene(env, 0.02, 1, 5000);
    pm.dispose();
    this.keep(this.env);
    this.grass = new THREE.Mesh(grassGeo(), grassMaterial(H, this.map, this.cover, this.wild));
    this.grass.frustumCulled = false;
    this.grass.receiveShadow = true;
    this.group.add(this.grass);
    this.keep(this.grass.geometry, this.grass.material, this.grass.material.map);
  }

  keep(...a) {
    this.trash.push(...a);
  }

  /** Everything in full detail, for the map photo. The next view() chooses again. */
  showAll() {
    this.sky.visible = this.grass.visible = false;
    for (const c of this.chunks) {
      [c.mesh.geometry] = c.levels;
    }
    for (const { mesh } of this.stones) {
      mesh.visible = true;
    }
    for (const g of this.groves) {
      g.near.forEach((m) => (m.visible = true));
    }
    this.farTrees.forEach((m) => (m.visible = false));
  }

  /** How far the ground of a chunk is off, in metres, when only every step-th point is drawn. */
  roughness(cx, cz, step) {
    const { H } = this.w;
    const at = (i, j) => H[(cz * CH + j) * (N + 1) + cx * CH + i];
    let worst = 0;
    for (let j = 0; j < CH; j++) {
      for (let i = 0; i < CH; i++) {
        const [a, b] = [i - (i % step), j - (j % step)];
        const [u, v] = [(i - a) / step, (j - b) / step];
        const flat = lerp(
          lerp(at(a, b), at(a + step, b), u),
          lerp(at(a, b + step), at(a + step, b + step), u),
          v,
        );
        worst = Math.max(worst, Math.abs(flat - at(i, j)));
      }
    }
    return worst;
  }

  buildGround() {
    const { H } = this.w;
    const W = CH + 1;
    const mat = groundMaterial(this.map, this.cover, this.ways, this.stoneTint, this.textures);
    this.keep(mat);
    this.chunks = [];
    const hh = (i, j) => H[clamp(j, 0, N) * (N + 1) + clamp(i, 0, N)];
    for (let cz = 0; cz < CN; cz++) {
      for (let cx = 0; cx < CN; cx++) {
        const pos = new Float32Array((W * W + 4 * W) * 3);
        const nor = new Float32Array(pos.length);
        const uv = new Float32Array((W * W + 4 * W) * 2);
        let lo = 1e9;
        let hi = -1e9;
        const put = (k, i, j, drop) => {
          const x = i * CELL - HALF;
          const z = j * CELL - HALF;
          const y = hh(i, j);
          const a = hh(i - 1, j) - hh(i + 1, j);
          const b = hh(i, j - 1) - hh(i, j + 1);
          const l = Math.hypot(a, 2 * CELL, b);
          pos.set([x, y - drop, z], k * 3);
          nor.set([a / l, (2 * CELL) / l, b / l], k * 3);
          uv.set([i / N, j / N], k * 2);
          lo = Math.min(lo, y);
          hi = Math.max(hi, y);
        };
        for (let j = 0; j <= CH; j++) {
          for (let i = 0; i <= CH; i++) {
            put(j * W + i, cx * CH + i, cz * CH + j, 0);
          }
        }
        for (let i = 0; i <= CH; i++) {
          const s = W * W;
          put(s + i, cx * CH + i, cz * CH, 7);
          put(s + W + i, cx * CH + i, cz * CH + CH, 7);
          put(s + 2 * W + i, cx * CH, cz * CH + i, 7);
          put(s + 3 * W + i, cx * CH + CH, cz * CH + i, 7);
        }
        const centre = new THREE.Vector3((cx + 0.5) * CS - HALF, (lo + hi) / 2, (cz + 0.5) * CS - HALF);
        const P = new THREE.BufferAttribute(pos, 3);
        const Nn = new THREE.BufferAttribute(nor, 3);
        const U = new THREE.BufferAttribute(uv, 2);
        const levels = flatIndex.map((idx) => {
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', P);
          g.setAttribute('normal', Nn);
          g.setAttribute('uv', U);
          g.setIndex(idx);
          g.boundingSphere = new THREE.Sphere(centre, Math.hypot(CS * 0.72, (hi - lo) / 2 + 8));
          this.keep(g);
          return g;
        });
        const mesh = new THREE.Mesh(levels[0], mat);
        mesh.receiveShadow = true;
        mesh.matrixAutoUpdate = false;
        this.group.add(mesh);
        const reach = [
          clamp(this.roughness(cx, cz, 2) * 260, 330, 900), // craggy ground stays sharp for longer
          clamp(this.roughness(cx, cz, 4) * 190, 700, 1600),
        ];
        this.chunks.push({ mesh, levels, centre, reach });
      }
    }
  }

  buildTrees() {
    const cells = new Map();
    const rnd = rng(this.w.seed + 9);
    const { geos, near } = shared;
    const list = [...this.w.trees];
    for (let i = 0; i < 5200; i++) {
      const x = (rnd() - 0.5) * 1900;
      const z = (rnd() - 0.5) * 1900;
      const f = this.w.forestAt(x, z);
      const y = this.w.heightAt(x, z);
      if (
        y > 1.6 &&
        this.w.roadAt(x, z) > 8 &&
        this.w.slopeAt(x, z) < 0.7 &&
        rnd() < 0.18 + f &&
        !this.w.sites.some((s) => Math.hypot(s.x - x, s.z - z) < s.r)
      ) {
        list.push({ x, y, z, kind: 'bush', s: 0.7 + rnd() * 0.9, a: rnd() * 6.28 });
      }
    }
    for (const t of list) {
      const k = `${Math.floor((t.x + HALF) / CS)},${Math.floor((t.z + HALF) / CS)}`;
      if (!cells.has(k)) {
        cells.set(k, { pine: [], oak: [], bush: [], lo: 1e9, hi: -1e9 });
      }
      const c = cells.get(k);
      c[t.kind].push(t);
      c.lo = Math.min(c.lo, t.y);
      c.hi = Math.max(c.hi, t.y + 13);
    }
    this.groves = [];
    this.farTrees = [];
    const blocks = new Map(); // the pictures of distant trees, in fewer and larger groups
    for (const [k, c] of cells) {
      const [cx, cz] = k.split(',').map(Number);
      const centre = new THREE.Vector3((cx + 0.5) * CS - HALF, (c.lo + c.hi) / 2, (cz + 0.5) * CS - HALF);
      const sphere = new THREE.Sphere(centre, Math.hypot(CS * 0.74, (c.hi - c.lo) / 2 + 4));
      const grove = { centre, near: [] };
      for (const kind of ['pine', 'oak', 'bush']) {
        if (c[kind].length) {
          const mesh = this.plant(geos[kind], near, c[kind], sphere);
          mesh.castShadow = mesh.receiveShadow = true;
          grove.near.push(mesh);
          const block = `${Math.floor(cx / BLOCK)},${Math.floor(cz / BLOCK)},${kind}`;
          blocks.set(block, [...(blocks.get(block) || []), ...c[kind].map((tree) => ({ tree, centre }))]);
        }
      }
      this.groves.push(grove);
    }
    for (const [k, list] of blocks) {
      this.farTrees.push(this.plantFar(k.split(',')[2], list));
    }
    this.falling = [];
  }

  /** One mesh with a copy of this shape for every tree. */
  plant(geometry, material, trees, sphere) {
    const mesh = new THREE.InstancedMesh(geometry, material, trees.length);
    trees.forEach((t, i) => {
      M.compose(V.set(t.x, t.y - 0.15, t.z), Q.setFromEuler(E.set(0, t.a, 0)), S.setScalar(t.s));
      mesh.setMatrixAt(i, M);
      mesh.setColorAt(i, C.setRGB(...(t.tint ||= leafTint(this.w, t))));
      (t.inst ||= []).push([mesh, i]);
    });
    mesh.boundingSphere = sphere;
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
    this.keep(mesh);
    return mesh;
  }

  /** Pictures of distant trees. Each knows the middle of its grove and hides while the full trees of that grove are shown. */
  plantFar(kind, list) {
    const { far, farMat } = shared;
    const geometry = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(far[kind].attributes)) {
      geometry.setAttribute(name, attribute);
    }
    geometry.setIndex(far[kind].index);
    const middles = new Float32Array(list.flatMap(({ centre }) => centre.toArray()));
    geometry.setAttribute('grove', new THREE.InstancedBufferAttribute(middles, 3));
    const box = new THREE.Box3();
    for (const { tree } of list) {
      box.expandByPoint(V.set(tree.x, tree.y, tree.z));
    }
    const sphere = box.expandByScalar(16).getBoundingSphere(new THREE.Sphere());
    this.keep(geometry);
    return this.plant(
      geometry,
      farMat,
      list.map(({ tree }) => tree),
      sphere,
    );
  }

  /** Knock a tree over in a direction. down: it fell earlier and already lies there. */
  fell(t, dir, down = false) {
    if (t.fallen) {
      return;
    }
    t.fallen = true;
    t.up = false;
    this.falling.push({ t, dir, k: down ? 1.4 : 0, v: 2 });
  }

  /** Trees that fell before this player came in. */
  layDown(trees) {
    trees.forEach((t) => this.fell(t, t.a, true));
  }

  buildWater(H) {
    this.water = new THREE.Mesh(
      new THREE.PlaneGeometry(HALF * 2, HALF * 2).rotateX(-Math.PI / 2),
      waterMaterial(H),
    );
    this.water.receiveShadow = true;
    this.group.add(this.water);
    this.keep(this.water.geometry, this.water.material);
  }

  buildBridges() {
    const concrete = new THREE.MeshStandardMaterial({ color: '#94999b', roughness: 0.85 });
    const steel = new THREE.MeshStandardMaterial({ color: '#5b5f5c', roughness: 0.6, metalness: 0.5 });
    const asphalt = new THREE.MeshStandardMaterial({ color: '#5a5654', roughness: 0.95 });
    concrete.onBeforeCompile = steel.onBeforeCompile = asphalt.onBeforeCompile = worn;
    const root = new THREE.Group();
    this.keep(concrete, steel, asphalt);
    for (const b of this.w.bridges) {
      const g = new THREE.Group();
      g.position.set(b.x, b.y, b.z);
      g.rotation.y = b.yaw;
      root.add(g);
      const add = (mat, w, h, d, x, y, z) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, z);
        m.castShadow = true;
        g.add(m);
      };
      add(concrete, b.hw * 2, 0.9, b.len, 0, -0.42, 0);
      add(asphalt, b.hw * 2 - 1.2, 0.06, b.len, 0, 0.04, 0); // the road goes on over the bridge
      for (const s of [-1, 1]) {
        add(concrete, 0.5, 0.7, b.len, s * (b.hw - 0.2), 0.3, 0);
        add(steel, 0.12, 0.12, b.len, s * (b.hw - 0.2), 1.25, 0);
        for (let z = -b.len / 2 + 2; z < b.len / 2; z += 4) {
          add(steel, 0.12, 0.7, 0.12, s * (b.hw - 0.2), 0.95, z);
        }
        add(steel, 0.4, 1.3, b.len, s * 3, -1.4, 0);
      }
      [-1, 1].forEach((s, i) => {
        const drop = b.y - b.ends[i];
        const m = new THREE.Mesh(
          new THREE.BoxGeometry(b.hw * 2, 0.9, Math.hypot(RAMP, drop) + 0.6),
          concrete,
        );
        m.position.set(0, -drop / 2 - 0.43, s * (b.len / 2 + RAMP / 2));
        m.rotation.x = s * Math.atan2(drop, RAMP);
        m.castShadow = true;
        g.add(m);
        const surface = new THREE.Mesh(
          new THREE.BoxGeometry(b.hw * 2 - 1.2, 0.06, Math.hypot(RAMP, drop) + 0.6),
          asphalt,
        );
        surface.position.set(0, -drop / 2 + 0.04, m.position.z);
        surface.rotation.x = m.rotation.x;
        g.add(surface);
        // railings go on down the ramp, until it is close to the ground
        const long = RAMP * 0.72;
        for (const side of [-1, 1]) {
          for (const [mat, w, h, up] of [
            [concrete, 0.5, 0.7, 0.3],
            [steel, 0.12, 0.12, 1.25],
          ]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(w, h, Math.hypot(long, drop * 0.72)), mat);
            rail.position.set(side * (b.hw - 0.2), up - drop * 0.36, s * (b.len / 2 + long / 2));
            rail.rotation.x = m.rotation.x;
            rail.castShadow = true;
            g.add(rail);
          }
        }
      });
      for (let i = 1; i < 4; i++) {
        add(concrete, b.hw * 1.7, 14, 1.8, 0, -7.6, -b.len / 2 + (b.len * i) / 4);
      }
    }
    for (const m of mergeMeshes(root)) {
      this.group.add(m);
      this.keep(m.geometry);
    }
  }

  /** Mountains past the edge of the map. */
  buildDistance() {
    const pos = [];
    const col = [];
    const idx = [];
    const rings = [1010, 1080, 1180, 1320, 1550, 1900, 2400, 3100];
    const n = 160;
    const grass = biomeColor(this.w, (look) => look.grass[0]);
    const linear = (v) => (v / 255) ** 2.2;
    rings.forEach((r, j) => {
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * 6.28318;
        const k = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
        const q = lerp(k, 1.2, smooth(1010, 2600, r));
        const x = Math.cos(a) * r * q;
        const z = Math.sin(a) * r * q;
        const y = j
          ? this.w.raw(x, z) +
            smooth(1100, 2600, r) * 150 * (0.8 + this.w.noise.at(x / 500, z / 500)) -
            (j === 1 ? 6 : 0)
          : this.w.raw(x, z) - 14;
        pos.push(x, y, z);
        const f = 0.75 + this.w.noise.at(x / 130, z / 130) * 0.5;
        const inMap = 980 / Math.max(980, Math.abs(x), Math.abs(z)); // the biome continues past the edge
        const snow = this.w.biomeShare('snow', x * inMap, z * inMap);
        grass(x * inMap, z * inMap).forEach((v, c) =>
          col.push(lerp(linear(v), [0.52, 0.56, 0.62][c], snow) * f),
        );
      }
    });
    for (let j = 0; j < rings.length - 1; j++) {
      for (let i = 0; i < n; i++) {
        const a = j * (n + 1) + i;
        const b = a + 1;
        const c = a + n + 1;
        const d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, hillMaterial(this.textures));
    this.group.add(m);
    this.keep(g, m.material);
  }

  /** Choose detail for one camera. zoom > 1 brings distant detail up. */
  view(cam, zoom = 1, grass = true) {
    const p = cam.position;
    this.sky.position.copy(p);
    this.grass.visible = grass;
    this.grass.material.userData.eye.value.copy(p);
    if (grass) {
      cam.getWorldDirection(V);
      this.grass.material.userData.eye.value.set(p.x + V.x * 36, 0, p.z + V.z * 36);
    }
    for (const c of this.chunks) {
      const d = c.centre.distanceTo(p) / Math.min(zoom, 3);
      c.mesh.geometry = c.levels[d < c.reach[0] ? 0 : d < c.reach[1] ? 1 : 2];
    }
    for (const { mesh, centre, reach } of this.stones) {
      mesh.visible = centre.distanceTo(p) / Math.min(zoom, 5) < reach;
    }
    uEye.value.set(p.x, p.y, p.z, Math.min(zoom, 5));
    for (const { centre, near } of this.groves) {
      const close = centre.distanceTo(p) / Math.min(zoom, 5) < NEAR_TREES;
      for (const mesh of near) {
        mesh.visible = close;
      }
    }
    for (const mesh of this.farTrees) {
      mesh.visible = true;
    }
  }

  update(dt) {
    uTime.value += dt;
    this.falling = this.falling.filter((f) => {
      f.v += (f.k * 7 + 2) * dt; // down in about half a second
      f.k = Math.min(1.42, f.k + f.v * dt);
      const { t } = f;
      Q.setFromAxisAngle(V.set(Math.cos(f.dir), 0, -Math.sin(f.dir)), f.k).multiply(
        new THREE.Quaternion().setFromEuler(E.set(0, t.a, 0)),
      );
      M.compose(V.set(t.x, t.y, t.z), Q, S.setScalar(t.s));
      for (const [m, i] of t.inst || []) {
        m.setMatrixAt(i, M);
        m.instanceMatrix.needsUpdate = true;
      }
      return f.k < 1.42;
    });
  }

  dispose() {
    this.scene.remove(this.group);
    for (const o of this.trash) {
      o.dispose();
    }
  }
}

Object.assign(Landscape.prototype, rockMethods);
