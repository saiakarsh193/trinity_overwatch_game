// What grows or lies where on the map, as pictures for the ground and grass shaders.
import * as THREE from 'three';
import { LOOKS } from './biome-looks.js';
import { paintCover } from './ground-details.js';
import { canvas } from './noise-map.js';
import { clamp, smooth } from '../world/maths.js';
import { HALF } from '../world/world.js';

const SIZE = 1024; // pixels, 2 m each

const picture = (data, size) =>
  Object.assign(new THREE.DataTexture(data, size, size), {
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: true,
    anisotropy: 4,
    needsUpdate: true,
  });

/** Red = grass, green = forest floor, blue = standing crops, alpha = snow. Where all are low the ground is bare. */
export function coverMap(w) {
  const pixels = (crops) =>
    canvas(SIZE, SIZE, (g) => paintCover(g, w, crops))
      .getContext('2d')
      .getImageData(0, 0, SIZE, SIZE).data;
  const taken = pixels(false);
  const crops = pixels(true);
  const grows = w.biomeValue((key) => LOOKS[key].grows);
  const out = new Uint8Array(SIZE * SIZE * 4);
  for (let j = 0; j < SIZE; j++) {
    for (let i = 0; i < SIZE; i++) {
      const x = (i + 0.5) * 2 - HALF;
      const z = (j + 0.5) * 2 - HALF;
      const k = (j * SIZE + i) * 4;
      const h = w.heightAt(x, z);
      const crop = crops[k + 3] / 255;
      const open = (1 - taken[k + 3] / 255) * smooth(1.3, 3.2, h + w.noise.at(x / 19, z / 19));
      const forest = smooth(0.12, 0.55, w.forestAt(x, z));
      const sparse = 1 - grows(x, z);
      const patch = w.noise.at(x / 27 + 40, z / 27) + w.noise.at(x / 9, z / 9 + 5) * 0.5;
      const green = clamp(1 - sparse * 1.1 + patch * Math.min(1, sparse * 2.4), 0, 1);
      out[k] = 255 * clamp(open * (1 - forest) * green + crop * 0.6, 0, 1);
      out[k + 1] = 255 * open * forest;
      out[k + 2] = 255 * crop;
      out[k + 3] = 255 * (1 - taken[k + 3] / 255) * w.biomeShare('snow', x, z) * smooth(0.5, 1.8, h);
    }
  }
  return picture(out, SIZE);
}

const WAYS = 2048; // pixels, 1 m each

/** Metres that the distances in wayMap reach, and the length of one dash and gap. */
export const WAY_REACH = 8;
const DASH = 9;

/**
 * Distances to roads, so that the shader can draw crisp edges at any size.
 * Red = to the middle of a road, green = to a dirt track, blue = to the road's middle with a side, alpha = place along it.
 */
export function wayMap(w) {
  const out = new Uint8Array(WAYS * WAYS * 4);
  const near = [0, 1].map(() => new Float32Array(WAYS * WAYS).fill(WAY_REACH));
  const nearest = new Int16Array(WAYS * WAYS).fill(-1); // which line that is
  const junction = new Uint8Array(WAYS * WAYS); // no painted lines where two roads meet
  for (const [kind, lines] of [w.roads, w.tracks].entries()) {
    for (const [name, line] of lines.entries()) {
      let along = 0;
      for (let n = 1; n < line.length; n++) {
        const [a, b] = [line[n - 1], line[n]];
        const long = Math.hypot(b.x - a.x, b.z - a.z) || 1e-6;
        const dx = (b.x - a.x) / long;
        const dz = (b.z - a.z) / long;
        const range = (p, q) => [
          clamp(Math.floor(Math.min(p, q) - WAY_REACH + HALF), 0, WAYS - 1),
          clamp(Math.ceil(Math.max(p, q) + WAY_REACH + HALF), 0, WAYS - 1),
        ];
        const [i0, i1] = range(a.x, b.x);
        const [j0, j1] = range(a.z, b.z);
        for (let j = j0; j <= j1; j++) {
          for (let i = i0; i <= i1; i++) {
            const x = i + 0.5 - HALF - a.x;
            const z = j + 0.5 - HALF - a.z;
            const t = clamp(x * dx + z * dz, 0, long);
            const d = Math.hypot(x - dx * t, z - dz * t);
            const k = j * WAYS + i;
            const other = near[kind][k];
            if (kind === 0 && nearest[k] !== name && Math.max(d, other) < 7 && Math.abs(d - other) > 0.8) {
              junction[k] = 1;
            }
            if (d < other) {
              near[kind][k] = d;
              nearest[k] = kind ? nearest[k] : name;
              if (kind === 0) {
                const side = Math.sign(x * dz - z * dx) || 1;
                out[k * 4 + 2] = 127.5 + clamp((side * d) / 4, -1, 1) * 127.5;
                out[k * 4 + 3] = 127.5 + Math.cos(((along + t) / DASH) * Math.PI * 2) * 127.5;
              }
            }
          }
        }
        along += long;
      }
    }
  }
  for (let k = 0; k < WAYS * WAYS; k++) {
    out[k * 4] = (near[0][k] / WAY_REACH) * 255;
    out[k * 4 + 1] = (near[1][k] / WAY_REACH) * 255;
    if (junction[k]) {
      out[k * 4 + 3] = 0;
    }
  }
  return picture(out, WAYS);
}
