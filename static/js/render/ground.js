// Ground textures and the painted battlefield map.
import * as THREE from 'three';
import { biomeColor } from './biome-looks.js';
import { paintDetails } from './ground-details.js';
import { WAY_REACH } from './ground-cover.js';
import { canvas, detailMap } from './noise-map.js';
import { clamp, lerp, smooth } from '../world/maths.js';
import { CELL, HALF, N } from '../world/world.js';

/** The ground is drawn in chunks: cells per side, chunks per side, and size in metres (128). */
export const CH = 32;
export const CN = N / CH;
export const CS = CH * CELL;

export const tex = (c, o = {}) =>
  Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace, anisotropy: 8, ...o });

/** The ground picture is painted at 2 m per pixel, then enlarged this many times for crisp roads and tracks. */
const SHARPER = 4;

/** Paints the whole map from above. */
export function paintGround(w, sun) {
  const s = 1024;
  const px = (HALF * 2) / s;
  const n = w.noise;
  const d = new ImageData(s, s);
  const shade = new Float32Array(256 * 256).fill(1);
  for (let j = 0; j < 256; j++) {
    for (let i = 0; i < 256; i++) {
      // hills throw soft shadows
      const x = (i + 0.5) * 8 - HALF;
      const z = (j + 0.5) * 8 - HALF;
      const y = w.heightAt(x, z) + 1;
      for (let k = 1; k < 26; k++) {
        const t = k * 9;
        const gap = y + sun.y * t - w.heightAt(x + sun.x * t, z + sun.z * t);
        if (gap < 0) {
          shade[j * 256 + i] = 0.6;
          break;
        }
      }
    }
  }
  const shadeAt = (x, z) => {
    const gx = clamp((x + HALF) / 8 - 0.5, 0, 254.9);
    const gz = clamp((z + HALF) / 8 - 0.5, 0, 254.9);
    const i = Math.floor(gx);
    const j = Math.floor(gz);
    const k = j * 256 + i;
    return lerp(lerp(shade[k], shade[k + 1], gx - i), lerp(shade[k + 256], shade[k + 257], gx - i), gz - j);
  };
  const lowGrass = biomeColor(w, (look) => look.grass[0]);
  const highGrass = biomeColor(w, (look) => look.grass[1]);
  const woodFloor = biomeColor(w, (look) => look.floor);
  for (let j = 0; j < s; j++) {
    for (let i = 0; i < s; i++) {
      const x = (i + 0.5) * px - HALF;
      const z = (j + 0.5) * px - HALF;
      const h = w.heightAt(x, z);
      const sl = w.slopeAt(x, z);
      const f = w.forestAt(x, z);
      const a = n.at(x / 90, z / 90);
      const b = n.at(x / 23, z / 23);
      const dry = clamp(0.36 + a * 0.75 + (h - 34) * 0.007, 0, 1);
      const low = lowGrass(x, z);
      const high = highGrass(x, z);
      let r = lerp(low[0], high[0], dry);
      let g = lerp(low[1], high[1], dry);
      let l = lerp(low[2], high[2], dry);
      r += b * 16;
      g += b * 14;
      l += b * 8;
      const mix = (R, G, B, t) => {
        r = lerp(r, R, t);
        g = lerp(g, G, t);
        l = lerp(l, B, t);
      };
      mix(...woodFloor(x, z), f * 0.75);
      mix(118, 104, 84, smooth(0.42, 0.78, sl + b * 0.1));
      mix(104, 98, 90, smooth(0.7, 1, sl));
      mix(150, 138, 106, smooth(3.6, 1.6, h + b));
      mix(60, 66, 56, smooth(1.2, -2.5, h));
      const k = (j * s + i) * 4;
      const q = shadeAt(x, z);
      d.data[k] = r * q;
      d.data[k + 1] = g * q;
      d.data[k + 2] = l * lerp(1, q, 0.8);
      d.data[k + 3] = 255;
    }
  }
  const base = canvas(s, s, (g) => g.putImageData(d, 0, 0));
  const c = document.createElement('canvas');
  c.width = c.height = s * SHARPER;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.scale(SHARPER, SHARPER);
  g.drawImage(base, 0, 0);
  paintDetails(g, w);
  return c;
}

export const flatIndex = [1, 2, 4].map((st) => {
  const n = CH / st;
  const w = CH + 1;
  const idx = [];
  const skirt = w * w;
  for (let j = 0; j < CH; j += st) {
    for (let i = 0; i < CH; i += st) {
      const a = j * w + i;
      const b = a + st;
      const c = a + st * w;
      const d = c + st;
      idx.push(a, c, b, b, c, d);
    }
  }
  const edge = (f) => {
    for (let i = 0; i < CH; i += st) {
      const [a, sa] = f(i);
      const [b, sb] = f(i + st);
      idx.push(a, b, sa, b, sb, sa, a, sa, b, b, sa, sb);
    }
  }; // skirts hide cracks between levels
  edge((i) => [i, skirt + i]);
  edge((i) => [CH * w + i, skirt + w + i]);
  edge((i) => [i * w, skirt + 2 * w + i]);
  edge((i) => [i * w + CH, skirt + 3 * w + i]);
  return new THREE.BufferAttribute(new Uint16Array(idx), 1, n && false);
});

/** Soft layers of colour noise, and picture lookups that do not visibly repeat. Expects vW and vN, the place and way up. */
const LAYERS = `
varying vec3 vW; varying vec3 vN;
uniform sampler2D uDetail, uGrass, uSoil, uLitter, uRock, uCover, uWays, uStone, uSnow, uClay;
vec3 lean; float nearK, paved, wetK;
/** The same picture at two sizes and angles. */
vec4 twice(sampler2D t, vec2 p, float size) {
  mat2 turn = mat2(.8, -.6, .6, .8);
  vec4 a = texture2D(t, p * size), b = texture2D(t, turn * p * size * .37);
  b.yz = (b.yz - .5) * turn + .5;
  return mix(a, b, .38);
}
/** Rock from three sides, so that cliffs are not stretched. Gives tone and height, and adds to the way it leans. */
vec2 rockAt(vec3 p, vec3 side, float amount, inout vec3 tilt) {
  vec4 x = texture2D(uRock, p.zy), y = texture2D(uRock, p.xz), z = texture2D(uRock, p.xy);
  tilt += (vec3(0., x.zy - .5) * side.x + vec3(y.y - .5, 0., y.z - .5) * side.y + vec3(z.yz - .5, 0.) * side.z) * amount;
  return x.ra * side.x + y.ra * side.y + z.ra * side.z;
}`;

const COLOUR = `#include <map_fragment>
  float far = length(vViewPosition); nearK = 1. - smoothstep(30., 190., far);
  vec2 at = vW.xz; vec3 up = normalize(vN), paint = diffuseColor.rgb;
  vec3 side = pow(abs(up), vec3(4.)); side /= side.x + side.y + side.z;
  vec4 cover = texture2D(uCover, vMapUv), way = texture2D(uWays, vMapUv);
  vec4 region = texture2D(uStone, vMapUv); vec3 local = region.rgb * 2.; // the biome's tint of rock and soil, and its share of cracked clay
  vec3 mid = texture2D(uDetail, at * .055).rgb, wide = texture2D(uDetail, at * .017).rgb, broad = texture2D(uDetail, at.yx * .0043).rgb;

  vec4 grass = twice(uGrass, at, .24), soil = mix(twice(uSoil, at, .2), texture2D(uClay, at * .16), smoothstep(.25, .6, region.a + (wide.r - .5) * .7)), litter = texture2D(uLitter, at * .27);
  vec3 rockLean = vec3(0.);
  vec2 rock = rockAt(vW * .021, side, 1.5, rockLean) * .45 + rockAt(vW * .12, side, 1.1, rockLean) * .55;

  // how much of each lies here, decided by height at the seams: soil fills the gaps, stones and blades stand out
  float bare = clamp(1. - cover.r - cover.g, 0., 1.), worn = smoothstep(.55, .8, wide.g * .4 + mid.g * .4 + grass.r * .1 + mid.r * .1) * .85;
  float cliff = smoothstep(.13, .27, 1. - up.y + (wide.g - .5) * .2 + (rock.y - .5) * .1);
  vec4 share = vec4(cover.r * (1. - worn * .8), max(bare, cover.r * worn * .9), cover.g, cliff * 1.9);
  share += vec4(grass.a, soil.a, litter.a, rock.y) * .55 * step(.03, share);
  share = max(share - (max(max(share.x, share.y), max(share.z, share.w)) - .24), 0.); share /= share.x + share.y + share.z + share.w;

  vec3 meadow = paint * mix(vec3(.42, .5, .34), vec3(1.6, 1.5, 1.12), grass.r) * mix(vec3(1.08, 1., .9), vec3(.84, .98, .84), smoothstep(.35, .65, broad.g * .5 + wide.b * .5));
  vec3 earth = mix(mix(vec3(.05, .037, .024), vec3(.25, .185, .118), soil.r) * local, paint * (.42 + soil.r * 1.15), bare);
  vec3 floor2 = mix(mix(vec3(.035, .026, .016), vec3(.27, .19, .108), litter.r) * local, paint * (.4 + grass.r * 1.3), smoothstep(.45, .65, mid.g) * .6);
  float band = texture2D(uDetail, vec2(vW.y * .045 + wide.g * .12, broad.r * .3)).g;
  vec3 stone = mix(vec3(.062, .055, .046), vec3(.4, .355, .29), rock.x) * (.72 + band * .56) * mix(vec3(1.08, .98, .86), vec3(.92, .98, 1.04), broad.b) * local;
  stone = mix(stone, paint * (.5 + grass.r * .8), smoothstep(.74, .93, up.y + (mid.g - .5) * .3) * .7);
  vec3 c = meadow * share.x + earth * share.y + floor2 * share.z + stone * share.w;
  float high = grass.a * share.x + soil.a * share.y + litter.a * share.z + rock.y * share.w;
  c *= mix(1., .62 + high * .72, nearK) * (.74 + wide.g * .52);
  lean = vec3(grass.y - .5, 0., grass.z - .5) * share.x * 1.1 + vec3(soil.y - .5, 0., soil.z - .5) * share.y * 1.5 + vec3(litter.y - .5, 0., litter.z - .5) * share.z * 1.2 + rockLean * share.w * 1.5;

  // snow: deep on level ground, blown off rock faces, thin where the grass is tall
  float snow = smoothstep(.3, .62, cover.a * 1.25 + (mid.g - .5) * .9 + (wide.g - .5) * .5 - smoothstep(.12, .34, 1. - up.y + (rock.y - .5) * .12) * 1.1);
  vec4 drift = twice(uSnow, at, .11);
  c = mix(c, mix(vec3(.4, .46, .56), vec3(.72, .745, .78), drift.r) * (.84 + wide.r * .24), snow); lean = mix(lean, vec3(drift.y - .5, 0., drift.z - .5) * 1.2, snow);

  // dirt tracks: two ruts, with some green left between them
  float ragged = (mid.g - .5) * 1.3 + (soil.a - .5) * .5, rutted = way.g * ${WAY_REACH}.;
  float track = (1. - smoothstep(1.7, 2.5, rutted + ragged)) * mix(.5, 1., smoothstep(.15, .6, rutted + ragged * .4)), rut = smoothstep(.5, .1, abs(rutted - 1. - ragged * .12));
  vec3 mud = mix(vec3(.08, .058, .037), vec3(.33, .25, .165), soil.r) * (1. - rut * .38) * mix(vec3(1.), local, .8);
  c = mix(c, mud, track); lean = mix(lean, vec3(soil.y - .5, 0., soil.z - .5) * 1.6, track);

  // paved roads: gravel at the sides, patched and cracked asphalt, worn paint
  float off = way.r * ${WAY_REACH}.; vec4 grit = texture2D(uSoil, at * 1.1);
  float verge = (1. - smoothstep(4.9, 6.4, off + ragged)) * (.45 + soil.a * .55);
  c = mix(c, mix(vec3(.13, .112, .088), vec3(.45, .41, .35), soil.r) * mix(vec3(1.), local, .5), verge); lean = mix(lean, vec3(soil.y - .5, 0., soil.z - .5) * 1.5, verge);
  paved = 1. - smoothstep(4.02, 4.2, off + ragged * .42);
  vec4 broken = texture2D(uRock, at * .075); float crack = smoothstep(.24, .1, broken.a) * smoothstep(.42, .6, mid.g * .4 + wide.r * .1 + broad.g * .5);
  float tyres = smoothstep(.75, .2, abs(off - 2.)), patchy = smoothstep(.56, .6, wide.b * .6 + mid.b * .4);
  vec3 tar = vec3(.088, .086, .083) * (.62 + grit.r * .6) * (.8 + wide.g * .5) * mix(1., .72, patchy) * (1. + tyres * .22);
  float lineAt = way.b * 8. - 4., sharp = fwidth(lineAt) + .012, rubbed = smoothstep(.34, .52, mid.r * .3 + mid.g * .4 + grit.r * .35);
  float painted = (1. - smoothstep(.07, .07 + sharp, abs(lineAt))) * smoothstep(.55, .62, way.a);
  tar = mix(tar, vec3(.43, .42, .39), clamp(painted, 0., 1.) * rubbed * .8);
  tar = mix(tar, vec3(.2, .165, .12) * (.6 + soil.r * .8), clamp(smoothstep(2.7, 4.2, off + ragged * .9) * .75 + smoothstep(.6, .8, mid.g) * .3, 0., 1.));
  tar *= 1. - crack * .6;
  c = mix(c, tar, paved); lean = mix(lean, vec3(grit.y - .5, 0., grit.z - .5) * .7 * (1. - smoothstep(12., 45., far)), paved);

  wetK = smoothstep(.95, .1, vW.y + (mid.g - .5)); // damp banks
  diffuseColor.rgb = c * mix(1., .5, wetK);`;

/** paint: the map seen from above. cover and ways: see ground-cover.js. stone: see biome-looks.js. textures: see ground-textures.js. */
export function groundMaterial(paint, cover, ways, stone, textures) {
  const m = new THREE.MeshStandardMaterial({ map: paint, roughness: 0.95, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uDetail: { value: detailMap() },
      uGrass: { value: textures.grass },
      uSoil: { value: textures.soil },
      uLitter: { value: textures.litter },
      uRock: { value: textures.rock },
      uCover: { value: cover },
      uWays: { value: ways },
      uStone: { value: stone },
      uSnow: { value: textures.snow },
      uClay: { value: textures.clay },
    });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vN = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${LAYERS}`)
      .replace('#include <map_fragment>', COLOUR)
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, .8, paved), .42, wetK);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(lean, 0.)).xyz * nearK);',
      );
  };
  return m;
}

/** Hills past the edge of the map: the same rock and grass, without the detail nobody can see from here. */
export function hillMaterial(textures) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uDetail = { value: detailMap() };
    s.uniforms.uRock = { value: textures.rock };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vN = normal;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vW; varying vec3 vN; uniform sampler2D uDetail, uRock;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 up = abs(normalize(vN)), side = pow(up, vec3(4.)); side /= side.x + side.y + side.z;
        vec3 wide = texture2D(uDetail, vW.xz * .011).rgb, broad = texture2D(uDetail, vW.xz * .0027).rgb;
        float rock = texture2D(uRock, vW.zy * .013).r * side.x + texture2D(uRock, vW.xz * .013).r * side.y + texture2D(uRock, vW.xy * .013).r * side.z;
        float woods = smoothstep(.48, .56, broad.g * .6 + wide.g * .4);
        diffuseColor.rgb = mix(diffuseColor.rgb * (.6 + wide.g * .9), vec3(.022, .034, .018) * (.6 + wide.r * .9), woods);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.07, .064, .056), vec3(.42, .385, .33), rock), smoothstep(.12, .3, 1. - up.y + (wide.g - .5) * .3));`,
      );
  };
  return m;
}
