// Tiling noise, made once and shared by the ground, the sky and the models.
import * as THREE from 'three';
import { Noise } from '../world/noise.js';

export const canvas = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d', { willReadFrequently: true }), w, h);
  return c;
};

const tiling = (c) =>
  Object.assign(new THREE.CanvasTexture(c), {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
  });

let detail = null;

/** Red = fine grain, green = patches, blue = broad stains. */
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
  return (detail = tiling(c));
}
