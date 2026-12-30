// Grass, weeds, ferns and crops around the camera. Every tuft is one flat picture, planted by the graphics card where
// the cover map says something grows.
import * as THREE from 'three';
import { cutoutFromCanvas } from './cutouts.js';
import { canvas } from './noise-map.js';
import { HEIGHT_GLSL, even, lightThrough, uTime, uWind } from './plants.js';
import { clamp, rng } from '../world/maths.js';
import { HALF } from '../world/world.js';

const TUFTS = 62000;
const FIELD = 104; // metres across; the same patch of tufts repeats around the camera
const LEAF_TEST = 0.36;
/** Pictures side by side in the texture. */
const KINDS = ['meadow', 'dry', 'weeds', 'fern', 'wheat', 'flowers', 'reeds', 'scrub'];
const WIDE = 256;

const shade = (tone, [r, g, b]) => `rgb(${r * tone},${g * tone},${b * tone})`;

/** One curved blade, wide at the root. */
function blade(g, x, y, lean, tall, width, color) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x - width, y);
  g.quadraticCurveTo(x - width * 0.6 + lean * 0.25, y - tall * 0.6, x + lean, y - tall);
  g.quadraticCurveTo(x + width * 0.9 + lean * 0.3, y - tall * 0.55, x + width, y);
  g.fill();
}

function blades(g, r, count, height, tint, width = 2.6) {
  for (let i = 0; i < count; i++) {
    const x = 128 + (r() + r() - 1) * 104;
    const middle = 1 - Math.abs(x - 128) / 190;
    const tall = 256 * height * middle * (0.45 + r() * 0.55);
    blade(
      g,
      x,
      258,
      (x - 128) * 0.35 + (r() - 0.5) * 70,
      tall,
      width * (0.7 + r() * 0.6),
      shade(0.62 + r() * 0.62, tint),
    );
  }
}

const DRAW = {
  meadow: (g, r) => blades(g, r, 58, 0.78, [172, 176, 158]),
  dry(g, r) {
    blades(g, r, 34, 0.66, [172, 176, 158]);
    blades(g, r, 26, 0.97, [214, 204, 172], 1.7);
    for (let i = 0; i < 14; i++) {
      const x = 60 + r() * 136;
      const y = 10 + r() * 70;
      g.fillStyle = shade(0.8 + r() * 0.35, [206, 192, 156]);
      g.beginPath();
      g.ellipse(x, y, 3.2, 11, (r() - 0.5) * 0.7, 0, 7);
      g.fill();
    }
  },
  weeds(g, r) {
    blades(g, r, 30, 0.6, [170, 176, 154]);
    for (let i = 0; i < 34; i++) {
      const a = -Math.PI / 2 + (r() - 0.5) * 2.2;
      const d = 50 + r() * 130;
      g.save();
      g.translate(128 + Math.cos(a) * d * 0.72, 250 + Math.sin(a) * d);
      g.rotate(a + (r() - 0.5));
      g.fillStyle = shade(0.6 + r() * 0.55, [158, 172, 138]);
      g.beginPath();
      g.ellipse(0, 0, 15 + r() * 10, 5 + r() * 5, 0, 0, 7);
      g.fill();
      g.restore();
    }
  },
  fern(g, r) {
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i / 8 - 0.5) * 2.3 + (r() - 0.5) * 0.2;
      for (let d = 12; d < 175; d += 6) {
        const x = 128 + Math.cos(a) * d * 0.72;
        const y = 252 + Math.sin(a) * d + (d * d) / 1000;
        const long = 26 * (1 - d / 190) + 4;
        g.strokeStyle = shade(0.55 + r() * 0.5, [118, 156, 92]);
        g.lineWidth = 4.2;
        g.beginPath();
        g.moveTo(x + Math.sin(a) * long, y - Math.cos(a) * long + 5);
        g.lineTo(x, y);
        g.lineTo(x - Math.sin(a) * long, y + Math.cos(a) * long + 5);
        g.stroke();
      }
    }
  },
  wheat(g, r) {
    for (let i = 0; i < 40; i++) {
      const x = 14 + r() * 228;
      const top = 14 + r() * 60;
      const lean = (r() - 0.5) * 34;
      blade(g, x, 258, lean, 258 - top, 1.7, shade(0.65 + r() * 0.4, [214, 186, 122]));
      g.fillStyle = shade(0.85 + r() * 0.35, [226, 192, 118]);
      g.beginPath();
      g.ellipse(x + lean, top, 4.6, 17, lean * 0.012, 0, 7);
      g.fill();
    }
  },
  flowers(g, r) {
    blades(g, r, 34, 0.62, [172, 176, 158]);
    for (let i = 0; i < 9; i++) {
      const x = 40 + r() * 176;
      const y = 60 + r() * 80;
      blade(g, x, 258, 0, 258 - y, 1.4, '#7f9264');
      g.fillStyle = r() > 0.5 ? '#f2ead0' : '#e8c95c';
      g.beginPath();
      g.arc(x, y, 5.5, 0, 7);
      g.fill();
    }
  },
  reeds(g, r) {
    blades(g, r, 30, 0.95, [150, 152, 104], 2.4);
    for (let i = 0; i < 9; i++) {
      const x = 44 + r() * 168;
      const top = 14 + r() * 60;
      const lean = (r() - 0.5) * 22;
      blade(g, x, 258, lean, 258 - top, 1.8, shade(0.7 + r() * 0.3, [150, 146, 98]));
      g.fillStyle = shade(0.75 + r() * 0.4, [96, 62, 34]);
      g.beginPath();
      g.ellipse(x + lean * 0.86, top + 26, 5.4, 21, lean * 0.006, 0, 7);
      g.fill();
    }
  },
  scrub(g, r) {
    g.lineCap = 'round';
    const twig = (x, y, a, long, wide) => {
      const [x1, y1] = [x + Math.cos(a) * long, y + Math.sin(a) * long];
      g.strokeStyle = shade(0.55 + r() * 0.5, [148, 116, 82]);
      g.lineWidth = wide;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x1, y1);
      g.stroke();
      if (wide > 2) {
        for (let i = 0; i < 3; i++) {
          twig(x1, y1, a + (r() - 0.5) * 1.5, long * (0.55 + r() * 0.35), wide * 0.66);
        }
      } else {
        for (let i = 0; i < 4; i++) {
          g.fillStyle = shade(0.6 + r() * 0.6, [168, 146, 96]);
          g.beginPath();
          g.ellipse(x1 + (r() - 0.5) * 16, y1 + (r() - 0.5) * 16, 6, 3.2, r() * 3, 0, 7);
          g.fill();
        }
      }
    };
    for (let i = 0; i < 8; i++) {
      twig(128 + (r() - 0.5) * 34, 256, -Math.PI / 2 + (i / 7 - 0.5) * 1.9, 58 + r() * 26, 5.6);
    }
  },
};

function tuftPictures() {
  const r = rng(8);
  return cutoutFromCanvas(
    canvas(WIDE * KINDS.length, WIDE, (g) =>
      KINDS.forEach((kind, i) => {
        g.save();
        g.beginPath();
        g.rect(i * WIDE + 3, 0, WIDE - 6, WIDE);
        g.clip();
        g.translate(i * WIDE, 0);
        DRAW[kind](g, r);
        g.restore();
      }),
    ),
    LEAF_TEST,
  );
}

/** H: heights. paint: the map from above, for the colour. cover: what grows where, see ground-cover.js. wild: see biome-looks.js. */
export function grassMaterial(H, paint, cover, wild) {
  const m = new THREE.MeshLambertMaterial({
    map: tuftPictures(),
    alphaTest: LEAF_TEST,
    alphaToCoverage: true,
    side: THREE.DoubleSide,
  });
  m.userData.eye = { value: new THREE.Vector3() };
  m.onBeforeCompile = (s) => {
    even(s);
    Object.assign(s.uniforms, {
      uH: { value: H },
      uPaint: { value: paint },
      uCover: { value: cover },
      uWild: { value: wild },
      uEye: m.userData.eye,
      uTime,
      uWind,
    });
    lightThrough(s, '.5');
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        ${HEIGHT_GLSL}
        uniform sampler2D uPaint, uCover, uWild; uniform vec3 uEye; uniform float uTime, uWind; varying vec4 vTint; attribute vec2 spot; attribute vec4 vary;`,
      )
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
      .replace(
        '#include <begin_vertex>',
        `vec2 p = spot + floor((uEye.xz - spot) / ${FIELD}. + .5) * ${FIELD}., where = (p + ${HALF}.) / ${HALF * 2}.;
        vec4 grows = texture2D(uCover, where), wild = texture2D(uWild, where); vec3 g = texture2D(uPaint, where).rgb;
        // which picture: crops in the fields, ferns in the forest, dry stalks and flowers in patches
        float patch1 = sin(p.x * .061 + sin(p.y * .043) * 2.) + sin(p.y * .057 + sin(p.x * .031) * 2.), kind = vary.z < .05 ? 2. : patch1 + wild.b * 1.3 + wild.a * 1.6 > 1.25 - vary.z * .8 ? 1. : vary.z > .97 ? 5. : 0.;
        if (grows.g > .35) kind = vary.z < .3 ? 3. : vary.z < .42 ? 2. : 0.;
        if (wild.r > .4 && vary.z < .1 + .55 * smoothstep(4., 1.2, hgt(p))) kind = 6.;
        if (wild.g > .45) kind = vary.z < .6 ? 7. : 1.;
        if (grows.b > .4) kind = 4.;
        float room = grows.r + grows.g * .34 * step(vary.w, .5), near = smoothstep(${FIELD / 2}., ${FIELD / 2 - 24}., distance(p, uEye.xz));
        float k = near * smoothstep(.3 + vary.w * .45, .4 + vary.w * .55, room + grows.b * .5);
        vec2 fall = vec2(hgt(p + vec2(1.5, 0.)), hgt(p + vec2(0., 1.5))) - hgt(p); k *= smoothstep(1.05, .65, length(fall)); // none on rock faces
        float tall = vary.y * k * (kind > 6.5 ? 1.5 : kind > 5.5 ? 2.1 : kind > 3.5 && kind < 4.5 ? 1.45 : kind > .5 && kind < 1.5 ? 1.25 : 1.);
        float gust = .55 + .45 * sin(uTime * .8 - p.x * .05 - p.y * .03), sway = (sin(uTime * 1.9 + p.x * .35 + p.y * .2) * .1 + .12 * gust) * uWind, cs = cos(vary.x), sn = sin(vary.x);
        vec3 q = vec3(position.x * (.8 + vary.y * .3), position.y * tall, 0.); q.x += sway * q.y * q.y * 1.4;
        vec3 transformed = vec3(q.x * cs + p.x, q.y + hgt(p) - .05, -q.x * sn + p.y); if (k < .05 || transformed.y < .3) transformed = vec3(p.x, -50., p.y);
        #ifdef USE_MAP
        vMapUv = vec2((kind + uv.x) / ${KINDS.length}., uv.y);
        #endif
        vec3 tint = kind > 6.5 ? vec3(.62, .5, .36) : kind > 5.5 ? vec3(.62, .62, .42) : kind > 3.5 && kind < 4.5 ? vec3(.72, .55, .27) : kind > 2.5 && kind < 3.5 ? vec3(.3, .4, .17) : (kind > .5 && kind < 1.5 ? mix(g * 3.2, vec3(.5, .44, .3), .55) : g * vec3(2.95, 3.2, 2.9));
        tint = mix(tint, vec3(.82, .87, .95), grows.a * (.25 + .5 * uv.y)); // frost
        vTint = vec4(tint * (.5 + .62 * uv.y) * (.8 + vary.w * .4), 1.);`,
      )
      .replace(
        '#include <project_vertex>',
        'vec4 mvPosition = viewMatrix * vec4(transformed, 1.); gl_Position = projectionMatrix * mvPosition;',
      )
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(transformed, 1.);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vTint;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vTint.rgb;');
  };
  return m;
}

export function grassGeo() {
  const r = rng(8);
  const g = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1.05, 0.5).translate(0, 0.25, 0);
  quad.attributes.position.array.forEach((v, i, a) => {
    if (i % 3 === 1) {
      a[i] = clamp(v, 0, 1);
    }
  });
  g.index = quad.index;
  Object.assign(g.attributes, quad.attributes);
  const spot = new Float32Array(TUFTS * 2);
  const vary = new Float32Array(TUFTS * 4);
  for (let i = 0; i < TUFTS; i++) {
    spot.set([r() * FIELD, r() * FIELD], i * 2);
    vary.set([r() * 6.28, 0.6 + r() * 0.75, r(), r()], i * 4);
  }
  g.setAttribute('spot', new THREE.InstancedBufferAttribute(spot, 2));
  g.setAttribute('vary', new THREE.InstancedBufferAttribute(vary, 4));
  g.instanceCount = TUFTS;
  return g;
}
