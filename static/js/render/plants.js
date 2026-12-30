// Trees, bushes and grass, near and far.
import * as THREE from 'three';
import { canvas, tex } from './ground.js';
import { lerp, rng } from '../world/maths.js';
import { CELL, HALF, N } from '../world/world.js';

const E = new THREE.Euler();
/** Light both sides of a leaf the same way. */
export const even = (s) => {
  s.fragmentShader = s.fragmentShader.replace(
    '#include <normal_fragment_begin>',
    THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'),
  );
};

export const uTime = { value: 0 };

export const uClear = { value: 2 }; // foliage closer than uClear metres to the camera thins out

/** One texture for every plant: spruce branch, leaf cluster, bark. */
export function plantAtlas() {
  const r = rng(11);
  const s = 512;
  return tex(
    canvas(s, s, (g) => {
      g.clearRect(0, 0, s, s);
      const needle = (x, y, a, l, c) => {
        g.strokeStyle = c;
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        g.stroke();
      };
      for (let i = 0; i < 1500; i++) {
        const t = r();
        const side = r() > 0.5 ? 1 : -1;
        const x = 128 + (r() - 0.5) * 6;
        const y = 6 + t * 244;
        const reach = 16 + 104 * Math.sin(Math.min(1, t * 1.15 + 0.08) * 2.6);
        const u = r();
        const k = 0.7 + r() * 0.6;
        needle(
          x + side * u * reach,
          y + u * reach * 0.42,
          1.2 - side * (0.2 + r() * 0.9),
          9 + r() * 15,
          `rgb(${84 * k + 8},${98 * k + 10},${62 * k + 8})`,
        );
      }
      for (let i = 0; i < 520; i++) {
        const a = r() * 6.28;
        const d = Math.sqrt(r()) * 104;
        const x = 384 + Math.cos(a) * d;
        const y = 128 + Math.sin(a) * d;
        const k = 0.65 + r() * 0.65;
        g.fillStyle = `rgb(${92 * k},${106 * k},${50 * k})`;
        g.save();
        g.translate(x, y);
        g.rotate(r() * 6.28);
        g.beginPath();
        g.ellipse(0, 0, 11 + r() * 7, 5 + r() * 4, 0, 0, 7);
        g.fill();
        g.restore();
      }
      g.fillStyle = '#4c4034';
      g.fillRect(0, 256, 128, 256);
      for (let i = 0; i < 700; i++) {
        g.fillStyle = r() > 0.5 ? 'rgba(20,16,12,.35)' : 'rgba(150,134,112,.22)';
        g.fillRect(r() * 128, 256 + r() * 256, 1 + r() * 3, 8 + r() * 26);
      }
    }),
    { generateMipmaps: true },
  );
}

function cards(list) {
  // [cx, cy, cz, width, height, yaw, pitch, roll, u0, v0, u1, v1, soft normal centre y]
  const pos = [];
  const uv = [];
  const nor = [];
  const c = new THREE.Vector3();
  const q = new THREE.Quaternion();
  for (const [x, y, z, w, h, yaw, pitch, roll, u0, v0, u1, v1, cy, piv = 0.5] of list) {
    q.setFromEuler(E.set(pitch, yaw, roll, 'YXZ'));
    const P = [
      [-w / 2, -h * piv],
      [w / 2, -h * piv],
      [w / 2, h * (1 - piv)],
      [-w / 2, h * (1 - piv)],
    ].map(([a, b]) => c.set(a, b, 0).applyQuaternion(q).toArray());
    const T = [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const p = [P[i][0] + x, P[i][1] + y, P[i][2] + z];
      pos.push(...p);
      uv.push(...T[i]);
      c.set(p[0], Math.max(0.9, (p[1] - cy) * 0.8 + 0.9), p[2]).normalize();
      nor.push(c.x, c.y, c.z);
    }
  }
  return { pos, uv, nor };
}

function plantGeo(parts, trunk) {
  const pos = [...parts.pos];
  const uv = [...parts.uv];
  const nor = [...parts.nor];
  const [r0, r1, h] = trunk;
  const g = new THREE.CylinderGeometry(r1, r0, h, 7, 1, true).translate(0, h / 2, 0).toNonIndexed();
  const a = g.attributes;
  pos.push(...a.position.array);
  nor.push(...a.normal.array);
  for (let i = 0; i < a.uv.count; i++) {
    uv.push(0.02 + a.uv.getX(i) * 0.2, 0.02 + a.uv.getY(i) * 0.44);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}

export function plants() {
  const r = rng(3);
  const pine = [];
  const oak = [];
  const bush = [];
  const B = [0.004, 0.504, 0.496, 0.996];
  const L = [0.504, 0.504, 0.996, 0.996];
  // whorls of drooping branches, shorter towards the top, so the outline is a cone with a pointed cap
  const WHORLS = 10;
  for (let ring = 0; ring < WHORLS; ring++) {
    const t = ring / (WHORLS - 1);
    const y = lerp(1.9, 12, t ** 0.92);
    const len = lerp(4.1, 0.75, t);
    const n = ring > 6 ? 5 : 6;
    for (let i = 0; i < n; i++) {
      const yaw = (i / n) * 6.283 + ring * 0.7 + r() * 0.3;
      const pitch = lerp(1.95, 2.55, t ** 2) + r() * 0.1; // past 1.57 the branch hangs down
      pine.push([0, y, 0, len * 0.95, len, yaw, pitch, 0, B[0], B[3], B[2], B[1], 4.5, 0]);
    }
  }
  for (let i = 0; i < 34; i++) {
    const a = i * 2.4;
    const u = 1 - (i / 33) * 1.75;
    const q = Math.sqrt(Math.max(0, 1 - u * u));
    const k = 0.72 + r() * 0.35;
    const s = 2.7 + r() * 1.1;
    oak.push([
      Math.cos(a) * q * 2.9 * k,
      6.1 + u * 2.5 * k,
      Math.sin(a) * q * 2.9 * k,
      s,
      s,
      a + r(),
      (r() - 0.5) * 1.5,
      r() * 6,
      ...L,
      5.4,
    ]);
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    bush.push([
      Math.cos(a) * 0.6,
      0.6 + r() * 0.5,
      Math.sin(a) * 0.6,
      1.6,
      1.4,
      a + r(),
      r() - 0.5,
      0,
      ...L,
      0.2,
    ]);
  }
  return {
    pine: plantGeo(cards(pine), [0.26, 0.03, 11.9]),
    oak: plantGeo(cards(oak), [0.3, 0.16, 5.6]),
    bush: plantGeo(cards(bush), [0.03, 0.02, 0.3]),
  };
}

const SIZE = { pine: [9, 13.4], oak: [9, 10], bush: [3, 2.2] };

/** Photograph each tree once; distant forests are crossed pictures of it. */
export function impostors(renderer, geos, mat) {
  const kinds = Object.keys(geos);
  const rt = new THREE.WebGLRenderTarget(256 * kinds.length, 256, {
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  const scene = new THREE.Scene();
  const flat = new THREE.MeshBasicMaterial({
    map: mat.map,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    color: '#e4e4e4',
  });
  const was = renderer.getClearAlpha();
  const out = {};
  renderer.setRenderTarget(rt);
  renderer.setClearColor(0x2c3620, 0);
  renderer.setScissorTest(false);
  renderer.clear();
  kinds.forEach((k, i) => {
    const [w, h] = SIZE[k];
    const m = new THREE.Mesh(geos[k], flat);
    const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h, 0, 0.1, 40);
    cam.position.set(0, 0, 20);
    scene.add(m);
    rt.viewport.set(i * 256, 0, 256, 256);
    renderer.autoClear = false;
    renderer.setRenderTarget(rt);
    renderer.render(scene, cam);
    scene.remove(m);
    const u0 = i / kinds.length;
    const u1 = (i + 1) / kinds.length;
    const c = cards([0, 1.05, 2.09].map((a) => [0, h / 2, 0, w, h, a, 0, 0, u0, 0, u1, 1, h * 0.4]));
    const g = new THREE.BufferGeometry();
    for (const [n, v, s] of [
      ['position', c.pos, 3],
      ['normal', c.nor, 3],
      ['uv', c.uv, 2],
    ]) {
      g.setAttribute(n, new THREE.Float32BufferAttribute(v, s));
    }
    out[k] = g;
  });
  renderer.autoClear = true;
  renderer.setRenderTarget(null);
  renderer.setClearColor(0x000000, was);
  flat.dispose();
  return [out, rt];
}

export function grassMaterial(H, map) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    even(s);
    Object.assign(s.uniforms, { uH: { value: H }, uMap: { value: map }, uEye: m.userData.eye, uTime });
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
      uniform sampler2D uH; uniform sampler2D uMap; uniform vec3 uEye; uniform float uTime; varying vec3 vC; attribute vec2 spot; attribute vec3 vary;
      float hgt(vec2 p) { vec2 g = clamp((p + ${HALF}.) / ${CELL}., vec2(0.), vec2(${N - 1}.)); ivec2 i = ivec2(g); vec2 f = g - vec2(i); float b = texelFetch(uH, i + ivec2(1, 0), 0).r, c = texelFetch(uH, i + ivec2(0, 1), 0).r;
        if (f.x + f.y < 1.) { float a = texelFetch(uH, i, 0).r; return a + (b - a) * f.x + (c - a) * f.y; } float d2 = texelFetch(uH, i + ivec2(1, 1), 0).r; return d2 + (c - d2) * (1. - f.x) + (b - d2) * (1. - f.y); }`,
      )
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
      .replace(
        '#include <begin_vertex>',
        `const float W = 90.; vec2 p = spot + floor((uEye.xz - spot) / W + .5) * W; float d = distance(p, uEye.xz); vec3 g = texture2D(uMap, (p + ${HALF}.) / ${HALF * 2}.).rgb;
        float k = smoothstep(44., 30., d) * smoothstep(1.03, 1.14, g.g / max(g.r, .01) + vary.z * .12) * smoothstep(1.02, 1.2, g.g / max(g.b, .01)); float sway = sin(uTime * 1.8 + p.x * .35 + p.y * .2) * .16;
        float cs = cos(vary.x), sn = sin(vary.x); vec3 q = position * vec3(1., vary.y * k, 1.); q.x += sway * position.y * position.y; vec3 transformed = vec3(q.x * cs + p.x, q.y + hgt(p) - .04, -q.x * sn + p.y); if (k < .05) transformed.y -= 5.;
        vC = pow(g, vec3(1.0)) * (.8 + position.y * .9) * (.85 + vary.z * .4);`,
      );
    s.vertexShader = s.vertexShader
      .replace(
        '#include <project_vertex>',
        'vec4 mvPosition = viewMatrix * vec4(transformed, 1.); gl_Position = projectionMatrix * mvPosition;',
      )
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(transformed, 1.);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vC;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vC;');
  };
  m.userData.eye = { value: new THREE.Vector3() };
  return m;
}

export function grassGeo() {
  const r = rng(8);
  const g = new THREE.InstancedBufferGeometry();
  const pos = [];
  const n = 15000;
  const spot = new Float32Array(n * 2);
  const vary = new Float32Array(n * 3);
  for (const [x, w, h, lean] of [
    [-0.16, 0.045, 0.5, -0.12],
    [0.02, 0.05, 0.72, 0.05],
    [0.18, 0.045, 0.45, 0.16],
  ]) {
    pos.push(x - w, 0, 0, x + w, 0, 0, x + lean, h, 0);
  }
  for (let i = 0; i < n; i++) {
    spot.set([r() * 90, r() * 90], i * 2);
    vary.set([r() * 6.28, 0.6 + r() * 0.9, r()], i * 3);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(27), 3));
  g.setAttribute('spot', new THREE.InstancedBufferAttribute(spot, 2));
  g.setAttribute('vary', new THREE.InstancedBufferAttribute(vary, 3));
  g.instanceCount = n;
  return g;
}
