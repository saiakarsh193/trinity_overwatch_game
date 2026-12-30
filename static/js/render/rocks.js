// Boulders and stones: only there to look at. Big ones sit in steep slopes, where nothing drives. The rest are low
// enough to roll over.
import * as THREE from 'three';
import { LOOKS, biomeColor } from './biome-looks.js';
import { detailMap } from './noise-map.js';
import { rng, smooth } from '../world/maths.js';
import { Noise } from '../world/noise.js';
import { HALF } from '../world/world.js';

const AREA = 128; // metres; stones are drawn in groups of this size
const matrix = new THREE.Matrix4();
const turn = new THREE.Quaternion();
const color = new THREE.Color();

/** An angular lump about 1 m in radius, flat at the bottom. */
function boulder(seed, detail) {
  const n = new Noise(seed);
  const r = rng(seed);
  const cuts = Array.from({ length: 11 }, () => ({
    way: new THREE.Vector3(r() - 0.5, r() - 0.42, r() - 0.5).normalize(),
    at: 0.62 + r() * 0.26,
  }));
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  const normal = new Float32Array(p.count * 3);
  const shape = (d) => {
    let reach = 1;
    for (const { way, at } of cuts) {
      const facing = d.dot(way);
      if (facing > 0.05) {
        reach = Math.min(reach, at / facing);
      }
    }
    return reach * (1 + n.at(d.x * 3.1 + 9, d.y * 3.1 + d.z * 2.7) * 0.13);
  };
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    v.multiplyScalar(shape(v));
    p.setXYZ(i, v.x * 1.18, v.y * 0.78, v.z);
  }
  g.computeVertexNormals();
  // half way between flat faces and a smooth ball, like weathered stone
  const flat = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
      .normalize()
      .multiplyScalar(0.45)
      .add(new THREE.Vector3().fromBufferAttribute(flat, i))
      .normalize()
      .toArray(normal, i * 3);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.deleteAttribute('uv');
  return g;
}

function stoneMaterial(textures) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uRock = { value: textures.rock };
    s.uniforms.uDetail = { value: detailMap() };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvW = (instanceMatrix * vec4(position, 1.)).xyz; vN = normalize(mat3(instanceMatrix) * normal);',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vW; varying vec3 vN; uniform sampler2D uRock, uDetail; vec3 lean;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 up = normalize(vN), side = pow(abs(up), vec3(4.)); side /= side.x + side.y + side.z;
        vec4 x = texture2D(uRock, vW.zy * .23), y = texture2D(uRock, vW.xz * .23), z = texture2D(uRock, vW.xy * .23);
        vec2 rock = x.ra * side.x + y.ra * side.y + z.ra * side.z; vec3 mid = texture2D(uDetail, vW.xz * .13).rgb;
        lean = vec3(0., x.zy - .5) * side.x + vec3(y.y - .5, 0., y.z - .5) * side.y + vec3(z.yz - .5, 0.) * side.z;
        diffuseColor.rgb *= mix(vec3(.1, .088, .072), vec3(.62, .55, .45), rock.x) * (.6 + rock.y * .8);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .095, .032) * (.6 + mid.r * .9), smoothstep(.62, .9, up.y + (mid.g - .5) * .9) * .75);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(lean, 0.)).xyz * 1.5);',
      );
  };
  return m;
}

/** Where the stones lie. big: too large to drive over, so only on steep ground. */
function scatter(w) {
  const r = rng(w.seed + 77);
  const out = [];
  const many = w.biomeValue((key) => LOOKS[key].stones);
  const clear = (x, z, room) =>
    w.roadAt(x, z) > room && !w.sites.some((s) => Math.hypot(s.x - x, s.z - z) < s.r * 1.15);
  const put = (x, z, size, big) => out.push({ x, z, size, big, a: r() * 6.28, b: r(), c: r() });
  for (let i = 0; i < 26000; i++) {
    const x = (r() - 0.5) * (HALF * 2 - 30);
    const z = (r() - 0.5) * (HALF * 2 - 30);
    const slope = w.slopeAt(x, z);
    const h = w.heightAt(x, z);
    const patch = w.noise.at(x / 47 + 80, z / 47);
    if (slope > 0.8 && r() < 0.5 && clear(x, z, 16)) {
      put(x, z, 1.3 + r() ** 2 * 3.4, true);
    } else if (h > -1.5 && h < 2.6 && r() < 0.5 && clear(x, z, 9)) {
      put(x, z, 0.18 + r() ** 3 * 0.75, false); // river banks
    } else if (
      h > 1.5 &&
      r() < (0.03 + smooth(0.25, 0.8, slope) * 0.5 + smooth(0.18, 0.42, patch) * 0.55) * many(x, z)
    ) {
      if (clear(x, z, 8)) {
        put(x, z, 0.2 + r() ** 3 * 0.62, false);
      }
    }
  }
  return out;
}

export const rockMethods = {
  buildRocks() {
    const { w } = this;
    const material = stoneMaterial(this.textures);
    const shapes = { big: boulder(4, 4), small: boulder(9, 2) };
    this.keep(material, shapes.big, shapes.small);
    const cells = new Map();
    for (const s of scatter(w)) {
      const k = `${Math.floor(s.x / AREA)},${Math.floor(s.z / AREA)},${s.big ? 'big' : 'small'}`;
      cells.set(k, [...(cells.get(k) || []), s]);
    }
    const tint = biomeColor(w, (look) => look.stone);
    this.stones = [];
    for (const [k, list] of cells) {
      const [cx, cz, kind] = k.split(',');
      const mesh = new THREE.InstancedMesh(shapes[kind], material, list.length);
      let height = 0;
      list.forEach((s, i) => {
        const y = w.heightAt(s.x, s.z);
        height += y / list.length;
        const tilt = s.big ? 0.5 : 0.25;
        turn.setFromEuler(new THREE.Euler((s.b - 0.5) * tilt, s.a, (s.c - 0.5) * tilt));
        const size = new THREE.Vector3(s.size * (0.85 + s.b * 0.4), s.size * (0.8 + s.c * 0.45), s.size);
        const sunk = s.size * (s.big ? 0.12 : 0.18);
        matrix.compose(new THREE.Vector3(s.x, y - sunk, s.z), turn, size);
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, color.setRGB(...tint(s.x, s.z)).multiplyScalar(0.72 + s.b * 0.48));
      });
      const centre = new THREE.Vector3((+cx + 0.5) * AREA, height, (+cz + 0.5) * AREA);
      mesh.boundingSphere = new THREE.Sphere(centre, AREA * 0.72 + 45);
      mesh.castShadow = kind === 'big';
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
      this.keep(mesh);
      this.stones.push({ mesh, centre, reach: kind === 'big' ? 1100 : 200 });
    }
  },
};
