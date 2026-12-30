// Ground textures and the painted battlefield map.
import * as THREE from 'three';
import { paintDetails } from './ground-details.js';
import { clamp, lerp, smooth } from '../world/maths.js';
import { Noise } from '../world/noise.js';
import { CELL, HALF, N } from '../world/world.js';

/** The ground is drawn in chunks: cells per side, chunks per side, and size in metres (128). */
export const CH = 32;
export const CN = N / CH;
export const CS = CH * CELL;

export const canvas = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d', { willReadFrequently: true }), w, h);
  return c;
};

export const tex = (c, o = {}) =>
  Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace, anisotropy: 8, ...o });

let detail = null;

/** Tiling noise: red = fine grain, green = patches, blue = broad stains. */
export function detailMap() {
  if (detail) {
    return detail;
  }
  const n = new Noise(5);
  const s = 512;
  const c = canvas(s, s, (g) => {
    const d = g.createImageData(s, s);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const u = x / s;
        const v = y / s;
        const k = (y * s + x) * 4;
        d.data[k] = 128 + 190 * (n.at(u * 64, v * 64, 64) * 0.55 + n.at(u * 128, v * 128, 128) * 0.45);
        d.data[k + 1] = 128 + 190 * n.fbm(u * 12, v * 12, 4, 12);
        d.data[k + 2] = 128 + 200 * n.fbm(u * 4 + 0.5, v * 4, 3, 4);
        d.data[k + 3] = 255;
      }
    }
    g.putImageData(d, 0, 0);
  });
  return (detail = Object.assign(new THREE.CanvasTexture(c), {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
  }));
}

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
  for (let j = 0; j < s; j++) {
    for (let i = 0; i < s; i++) {
      const x = (i + 0.5) * px - HALF;
      const z = (j + 0.5) * px - HALF;
      const h = w.heightAt(x, z);
      const sl = w.slopeAt(x, z);
      const f = w.forestAt(x, z);
      const a = n.at(x / 90, z / 90);
      const b = n.at(x / 23, z / 23);
      const dry = clamp(0.45 + a * 0.7 + (h - 34) * 0.008, 0, 1);
      let r = lerp(80, 128, dry);
      let g = lerp(90, 114, dry);
      let l = lerp(52, 76, dry);
      r += b * 16;
      g += b * 14;
      l += b * 8;
      const mix = (R, G, B, t) => {
        r = lerp(r, R, t);
        g = lerp(g, G, t);
        l = lerp(l, B, t);
      };
      mix(58, 62, 36, f * 0.75);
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

export function groundMaterial(map) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.96, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uDetail = { value: detailMap() };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vN = normal;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vW; varying vec3 vN; uniform sampler2D uDetail; float grain;',
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float far = length(vViewPosition), nearK = 1. - smoothstep(25., 260., far), cliff = smoothstep(.80, .68, normalize(vN).y);
        vec3 bw = abs(normalize(vN)); bw /= bw.x + bw.y + bw.z;
        vec3 fine = texture2D(uDetail, vW.xz * .21).rgb, wide = texture2D(uDetail, vW.xz * .017).rgb;
        vec3 rock = texture2D(uDetail, vW.zy * vec2(.05, .11)).rgb * bw.x + texture2D(uDetail, vW.xz * .06).rgb * bw.y + texture2D(uDetail, vW.xy * vec2(.05, .11)).rgb * bw.z;
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.11, .095, .078), vec3(.27, .24, .20), rock.g * .6 + rock.r * .5), cliff * .8);
        grain = mix(fine.r, rock.r, cliff);
        diffuseColor.rgb *= mix(1., .35 + grain * 1.3, .75 * nearK) * mix(1., .5 + fine.g, .55 * nearK) * (.62 + wide.g * .76);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec2 st = vW.xz * .21; float gx = texture2D(uDetail, st + vec2(.004, 0.)).r - fine.r, gz = texture2D(uDetail, st + vec2(0., .004)).r - fine.r;
        normal = normalize(normal - (viewMatrix * vec4(gx, 0., gz, 0.)).xyz * 1.5 * nearK);`,
      );
  };
  return m;
}
