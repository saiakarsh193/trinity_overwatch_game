// Trees, bushes and grass, near and far.
import * as THREE from 'three';
import { cutoutFromCanvas, cutoutTexture } from './cutouts.js';
import { canvas } from './noise-map.js';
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

export const uWind = { value: 1 }; // 1 on a calm day, more in a storm

const LEAF_TEST = 0.35;

/** Height of the ground at p, from the height map. */
export const HEIGHT_GLSL = `uniform sampler2D uH;
  float hgt(vec2 p) { vec2 g = clamp((p + ${HALF}.) / ${CELL}., vec2(0.), vec2(${N - 1}.)); ivec2 i = ivec2(g); vec2 f = g - vec2(i); float b = texelFetch(uH, i + ivec2(1, 0), 0).r, c = texelFetch(uH, i + ivec2(0, 1), 0).r;
    if (f.x + f.y < 1.) { float a = texelFetch(uH, i, 0).r; return a + (b - a) * f.x + (c - a) * f.y; } float d2 = texelFetch(uH, i + ivec2(1, 1), 0).r; return d2 + (c - d2) * (1. - f.x) + (b - d2) * (1. - f.y); }`;

/** Leaves and grass glow when the sun is behind them. */
const lightThrough = (s, amount) => {
  s.fragmentShader = s.fragmentShader.replace(
    '#include <lights_fragment_end>',
    `#include <lights_fragment_end>
    #if NUM_DIR_LIGHTS > 0
    reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.02, 1.05, .62) * directLight.color * RECIPROCAL_PI * (.06 + ${amount} * pow(max(dot(-normalize(vViewPosition), directLight.direction), 0.), 3.));
    #endif`,
  );
};

/** A flat spray of leaves seen from its edge would give it away, so it fades out as it turns. Bark stays. */
const hideEdges = (s) => {
  s.fragmentShader = s.fragmentShader.replace(
    '#include <alphatest_fragment>',
    `vec3 card = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
    if (vMapUv.y > .5) diffuseColor.a *= smoothstep(.02, .34, abs(dot(card, normalize(vViewPosition))));
    #include <alphatest_fragment>`,
  );
};

/** One spruce branch seen from above, with its twigs. */
function drawSpruce(g, r) {
  const needle = (x, y, a, l, c, w) => {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  };
  needle(256, 14, 1.571, 480, '#4a3c2c', 7);
  for (let i = 0; i < 46; i++) {
    const t = i / 46;
    const side = i % 2 ? 1 : -1;
    const y = 16 + t * 470;
    const long = 40 + 190 * Math.sin(Math.min(1, t * 1.1 + 0.1) * 2.65);
    const a = side > 0 ? 0.5 + r() * 0.2 : 2.64 - r() * 0.2;
    needle(256, y, a, long, '#54452f', 3);
    for (let k = 0; k < long; k += 2.6) {
      const x = 256 + Math.cos(a) * k;
      const v = y + Math.sin(a) * k;
      const tip = 0.72 + (k / long) * 0.42 + (r() - 0.5) * 0.36;
      for (const s of [-1, 1]) {
        needle(
          x,
          v,
          a + s * (0.55 + r() * 0.5),
          15 + r() * 14,
          `rgb(${66 * tip},${84 * tip},${56 * tip})`,
          2.5,
        );
      }
    }
  }
}

/** A spray of broad leaves. */
function drawLeaves(g, r) {
  for (let i = 0; i < 760; i++) {
    const a = r() * 6.28;
    const d = Math.sqrt(r());
    const ragged = 178 + 48 * Math.sin(a * 5 + 1) * Math.sin(a * 3);
    const x = 768 + Math.cos(a) * d * ragged;
    const y = 256 + Math.sin(a) * d * ragged;
    const k = 0.55 + (i / 760) * 0.42 + (r() - 0.5) * 0.3;
    const warm = 0.92 + r() * 0.2;
    g.save();
    g.translate(x, y);
    g.rotate(r() * 6.28);
    const l = 9 + r() * 8;
    const w = l * (0.42 + r() * 0.16);
    g.fillStyle = `rgb(${84 * k * warm},${100 * k},${54 * k})`;
    g.beginPath();
    g.moveTo(-l, 0);
    g.quadraticCurveTo(0, -w * 1.7, l, 0);
    g.quadraticCurveTo(0, w * 1.7, -l, 0);
    g.fill();
    g.strokeStyle = `rgba(${128 * k},${142 * k},${90 * k},.4)`;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-l, 0);
    g.lineTo(l, 0);
    g.stroke();
    g.restore();
  }
}

function drawBark(g, r) {
  g.fillStyle = '#4c4238';
  g.fillRect(0, 512, 256, 512);
  for (let i = 0; i < 1500; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(18,14,11,.35)' : 'rgba(150,136,118,.2)';
    g.fillRect(r() * 256, 512 + r() * 512, 1 + r() * 5, 14 + r() * 60);
  }
}

/** One texture for every plant: spruce branch, leaf cluster, bark. */
export function plantAtlas() {
  const r = rng(11);
  return cutoutFromCanvas(
    canvas(1024, 1024, (g) => {
      drawSpruce(g, r);
      drawLeaves(g, r);
      drawBark(g, r);
    }),
    LEAF_TEST,
  );
}

const leafy = (map) =>
  new THREE.MeshLambertMaterial({
    map,
    alphaTest: LEAF_TEST,
    alphaToCoverage: true, // smooth edges
    side: THREE.DoubleSide,
    vertexColors: true,
  });

/** For trees close by: they sway, and thin out right in front of the camera. */
export function nearFoliage() {
  const m = leafy(plantAtlas());
  m.onBeforeCompile = (s) => {
    even(s);
    lightThrough(s, '.6');
    hideEdges(s);
    Object.assign(s.uniforms, { uTime, uClear, uWind });
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uClear;')
      .replace(
        '#include <map_fragment>',
        '#include <map_fragment>\nfloat thin = smoothstep(uClear * 1.15, uClear * .8, length(vViewPosition)); if (thin > .03 + .94 * fract(52.9829 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711, .00584))))) discard;',
      );
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime, uWind;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec2 stand = instanceMatrix[3].xz; float gust = .6 + .4 * sin(uTime * .7 - stand.x * .035 - stand.y * .02), out2 = length(position.xz);
        transformed.x += (sin(uTime * 1.3 + stand.x * .3 + position.y * .35) * .011 + .008 * gust) * position.y * uWind * gust;
        transformed.y += sin(uTime * 3.1 + stand.y + position.x * 1.7 + position.z * 1.3) * .022 * out2 * uWind * gust;`,
      );
  };
  return m;
}

/** For the pictures of trees far away. */
export function farFoliage(map) {
  const m = leafy(map);
  m.onBeforeCompile = (s) => {
    even(s);
    lightThrough(s, '.5');
  };
  return m;
}

function cards(list) {
  // [cx, cy, cz, width, height, yaw, pitch, roll, u0, v0, u1, v1, soft normal centre y, pivot, shade at each corner]
  const pos = [];
  const uv = [];
  const nor = [];
  const col = [];
  const c = new THREE.Vector3();
  const q = new THREE.Quaternion();
  for (const [x, y, z, w, h, yaw, pitch, roll, u0, v0, u1, v1, cy, piv = 0.5, shade = null] of list) {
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
      const k = shade ? shade(p, i) : 1;
      col.push(k, k, k);
    }
  }
  return { pos, uv, nor, col };
}

function plantGeo(parts, trunk) {
  const pos = [...parts.pos];
  const uv = [...parts.uv];
  const nor = [...parts.nor];
  const col = [...parts.col];
  const [r0, r1, h] = trunk;
  const g = new THREE.CylinderGeometry(r1, r0, h, 7, 1, true).translate(0, h / 2, 0).toNonIndexed();
  const a = g.attributes;
  pos.push(...a.position.array);
  nor.push(...a.normal.array);
  for (let i = 0; i < a.uv.count; i++) {
    uv.push(0.02 + a.uv.getX(i) * 0.2, 0.02 + a.uv.getY(i) * 0.44);
    col.push(0.8, 0.8, 0.8);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

export function plants() {
  const r = rng(3);
  const pine = [];
  const oak = [];
  const bush = [];
  const B = [0.004, 0.504, 0.496, 0.996];
  const L = [0.504, 0.504, 0.996, 0.996];
  // drooping branches all the way up the trunk, shorter towards the top, darker near the trunk and below
  const BRANCHES = 92;
  for (let i = 0; i < BRANCHES; i++) {
    const t = i / (BRANCHES - 1);
    const y = lerp(1.5, 12.2, t ** 0.86) + (r() - 0.5) * 0.35;
    const len = lerp(4.2, 0.7, t ** 0.9) * (0.8 + r() * 0.34);
    const pitch = lerp(1.88, 2.5, t ** 2) + (r() - 0.5) * 0.3; // past 1.57 the branch hangs down
    const shade = (p, k) => (k < 2 ? 0.5 : 1.12) * (0.72 + 0.34 * (p[1] / 13));
    pine.push([
      0,
      y,
      0,
      len * 0.82,
      len,
      i * 2.4 + r() * 0.5,
      pitch,
      (r() - 0.5) * 0.3,
      B[0],
      B[3],
      B[2],
      B[1],
      4.5,
      0,
      shade,
    ]);
  }
  // a crown of several rounded boughs rather than one ball
  const boughs = [
    [0, 7.7, 0, 1.9],
    [1.5, 6.6, 0.6, 1.8],
    [-1.3, 6.9, 0.9, 1.7],
    [0.3, 6.3, -1.6, 1.8],
    [-1.1, 5.5, -1, 1.6],
    [1.2, 5.2, -0.7, 1.5],
    [0.2, 5.2, 1.6, 1.6],
  ];
  for (const [bx, by, bz, br] of boughs) {
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4 + bx;
      const u = 1 - (i / 9) * 1.7;
      const q = Math.sqrt(Math.max(0, 1 - u * u));
      const k = 0.7 + r() * 0.3;
      const size = 1.9 + r() * 0.8;
      const shade = (p) =>
        0.62 +
        0.55 *
          Math.min(1, Math.max(0, (p[1] - 3.4) / 5)) *
          (0.55 + 0.45 * Math.min(1, Math.hypot(p[0], p[2]) / 3));
      oak.push([
        bx + Math.cos(a) * q * br * k,
        by + u * br * k,
        bz + Math.sin(a) * q * br * k,
        size,
        size,
        a + r(),
        (r() - 0.5) * 1.7,
        r() * 6,
        ...L,
        5.2,
        0.5,
        shade,
      ]);
    }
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
      0.5,
      (p) => 0.55 + Math.min(1, Math.max(0, p[1])) * 0.5,
    ]);
  }
  return {
    pine: plantGeo(cards(pine), [0.26, 0.03, 11.9]),
    oak: plantGeo(cards(oak), [0.3, 0.16, 5.6]),
    bush: plantGeo(cards(bush), [0.03, 0.02, 0.3]),
  };
}

const SIZE = { pine: [9, 13.4], oak: [9, 10], bush: [3, 2.2] };

const PHOTO = 512; // pixels for each kind

/** Photograph each tree once; distant forests are crossed pictures of it. */
export function impostors(renderer, geos, mat) {
  const kinds = Object.keys(geos);
  const width = PHOTO * kinds.length;
  const rt = new THREE.WebGLRenderTarget(width, PHOTO, { type: THREE.HalfFloatType });
  const scene = new THREE.Scene();
  const flat = new THREE.MeshBasicMaterial({
    map: mat.map,
    alphaTest: LEAF_TEST,
    side: THREE.DoubleSide,
    vertexColors: true,
    toneMapped: false,
  });
  const was = renderer.getClearAlpha();
  const out = {};
  renderer.setRenderTarget(rt);
  renderer.setClearColor(0x000000, 0);
  renderer.setScissorTest(false);
  renderer.clear();
  kinds.forEach((k, i) => {
    const [w, h] = SIZE[k];
    const m = new THREE.Mesh(geos[k], flat);
    const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h, 0, 0.1, 40);
    cam.position.set(0, 0, 20);
    scene.add(m);
    rt.viewport.set(i * PHOTO, 0, PHOTO, PHOTO);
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
      ['color', c.col, 3],
    ]) {
      g.setAttribute(n, new THREE.Float32BufferAttribute(v, s));
    }
    out[k] = g;
  });
  const half = new Uint16Array(width * PHOTO * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, width, PHOTO, half);
  renderer.autoClear = true;
  renderer.setRenderTarget(null);
  renderer.setClearColor(0x000000, was);
  flat.dispose();
  rt.dispose();
  const px = Float32Array.from(half, (v, i) => {
    const x = Math.min(1, THREE.DataUtils.fromHalfFloat(v));
    return i % 4 === 3 ? Math.round(x) : x ** (1 / 2.2);
  });
  return [out, cutoutTexture(px, width, PHOTO, LEAF_TEST, THREE.SRGBColorSpace)];
}

export function grassMaterial(H, map) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    even(s);
    Object.assign(s.uniforms, { uH: { value: H }, uMap: { value: map }, uEye: m.userData.eye, uTime, uWind });
    lightThrough(s, '1.1');
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        ${HEIGHT_GLSL}
        uniform sampler2D uMap; uniform vec3 uEye; uniform float uTime, uWind; varying vec3 vC; attribute vec2 spot; attribute vec3 vary;`,
      )
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
      .replace(
        '#include <begin_vertex>',
        `const float W = 114.; vec2 p = spot + floor((uEye.xz - spot) / W + .5) * W; float d = distance(p, uEye.xz); vec3 g = texture2D(uMap, (p + ${HALF}.) / ${HALF * 2}.).rgb;
        float k = smoothstep(44., 27., d) * smoothstep(1.03, 1.14, g.g / max(g.r, .01) + vary.z * .12) * smoothstep(1.02, 1.2, g.g / max(g.b, .01)); float gust = .55 + .45 * sin(uTime * .8 - p.x * .05 - p.y * .03), sway = (sin(uTime * 1.9 + p.x * .35 + p.y * .2) * .12 + .14 * gust) * uWind;
        float cs = cos(vary.x), sn = sin(vary.x); vec3 q = position * vec3(1., vary.y * k, 1.); q.x += sway * position.y * position.y; vec3 transformed = vec3(q.x * cs + p.x, q.y + hgt(p) - .04, -q.x * sn + p.y); if (k < .05 || transformed.y < .35) transformed.y -= 5.;
        vC = mix(g, g * vec3(1.25, 1.12, .7), vary.z * vary.z) * (.42 + position.y * 1.55) * (.85 + vary.z * .35);`,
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
  const n = 30000;
  const spot = new Float32Array(n * 2);
  const vary = new Float32Array(n * 3);
  for (const [x, w, h, lean] of [
    [-0.17, 0.03, 0.42, -0.14],
    [0.02, 0.034, 0.64, 0.06],
    [0.19, 0.03, 0.38, 0.18],
  ]) {
    pos.push(x - w, 0, 0, x + w, 0, 0, x + lean, h, 0);
  }
  for (let i = 0; i < n; i++) {
    spot.set([r() * 90, r() * 90], i * 2);
    vary.set([r() * 6.28, 0.45 + r() * 0.75, r()], i * 3);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(27), 3));
  g.setAttribute('spot', new THREE.InstancedBufferAttribute(spot, 2));
  g.setAttribute('vary', new THREE.InstancedBufferAttribute(vary, 3));
  g.instanceCount = n;
  return g;
}
