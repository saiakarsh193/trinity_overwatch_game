// Ground textures and the painted battlefield map.
import * as THREE from 'three';
import { paintDetails } from './ground-details.js';
import { canvas, detailMap, turfMap } from './noise-map.js';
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
    s.uniforms.uTurf = { value: turfMap() };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vN = normal;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vW; varying vec3 vN; uniform sampler2D uDetail, uTurf; float grain, nearK, grassy, cliff;
        // the same picture at two sizes and angles, so that it does not visibly repeat
        vec2 turfAt(vec2 p) { return texture2D(uTurf, p * .24).rg * .62 + texture2D(uTurf, mat2(.8, -.6, .6, .8) * p * .083).rg * .38; }
        float bumpAt(vec2 p) { vec2 t = turfAt(p); return mix(t.g, t.r, grassy); }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float far = length(vViewPosition); nearK = 1. - smoothstep(18., 150., far);
        cliff = smoothstep(.80, .68, normalize(vN).y);
        vec3 paint = diffuseColor.rgb;
        grassy = smoothstep(1.02, 1.2, paint.g / max(paint.r, .01)) * smoothstep(1.05, 1.5, paint.g / max(paint.b, .01));
        vec3 bw = abs(normalize(vN)); bw /= bw.x + bw.y + bw.z;
        vec3 mid = texture2D(uDetail, vW.xz * .055).rgb, wide = texture2D(uDetail, vW.xz * .017).rgb, broad = texture2D(uDetail, vW.zx * .0043).rgb;
        vec3 rock = texture2D(uDetail, vW.zy * vec2(.05, .11)).rgb * bw.x + texture2D(uDetail, vW.xz * .06).rgb * bw.y + texture2D(uDetail, vW.xy * vec2(.05, .11)).rgb * bw.z;
        grain = mix(bumpAt(vW.xz), rock.r, cliff);
        diffuseColor.rgb *= (.66 + wide.g * .68) * (.8 + mid.g * .4);
        diffuseColor.rgb *= mix(vec3(1.), mix(vec3(1.05, .99, .9), vec3(.86, 1., .93), smoothstep(.3, .7, broad.g * .6 + wide.b * .4)), grassy * .8);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.10, .09, .078), vec3(.29, .265, .235), rock.g * .6 + rock.r * .5), cliff * .85);
        diffuseColor.rgb *= mix(1., mix(.7 + grain * .55, .3 + grain * 1.7, grassy), nearK * .9);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if (nearK > .02) {
          float step = .035, here = bumpAt(vW.xz);
          vec3 slope = vec3(bumpAt(vW.xz + vec2(step, 0.)) - here, 0., bumpAt(vW.xz + vec2(0., step)) - here);
          normal = normalize(normal - (viewMatrix * vec4(slope, 0.)).xyz * mix(.45, 1.1, grassy) * nearK * (1. - cliff));
        }`,
      );
  };
  return m;
}
