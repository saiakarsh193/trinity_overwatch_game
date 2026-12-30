// Tiling noise and ground textures, made once and shared by the ground, the sky and the models.
import * as THREE from 'three';
import { Noise } from '../world/noise.js';
import { clamp, rng } from '../world/maths.js';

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

const SIZE = 1024;

/** Grass seen from above: thousands of short blades, dark between them. */
function drawTurf(g) {
  const r = rng(17);
  g.fillStyle = '#4a4a4a';
  g.fillRect(0, 0, SIZE, SIZE);
  g.lineCap = 'round';
  for (let i = 0; i < 26000; i++) {
    const x = r() * SIZE;
    const y = r() * SIZE;
    const a = r() * 6.28;
    const l = 7 + r() * 17;
    const tone = Math.round(clamp(52 + (i / 26000) * 110 + (r() - 0.5) * 90, 20, 250));
    g.strokeStyle = `rgb(${tone},${tone},${tone})`;
    g.lineWidth = 1.2 + r() * 1.6;
    const dx = Math.cos(a) * l;
    const dy = Math.sin(a) * l;
    for (const ox of x < 30 ? [0, SIZE] : x > SIZE - 30 ? [0, -SIZE] : [0]) {
      for (const oy of y < 30 ? [0, SIZE] : y > SIZE - 30 ? [0, -SIZE] : [0]) {
        g.beginPath();
        g.moveTo(x + ox, y + oy);
        g.quadraticCurveTo(
          x + ox + dx * 0.6 + dy * 0.2,
          y + oy + dy * 0.6 - dx * 0.2,
          x + ox + dx,
          y + oy + dy,
        );
        g.stroke();
      }
    }
  }
}

/** Soil with pebbles: brightness for every pixel. */
function pebbles() {
  const cells = 128;
  const r = rng(23);
  const stones = Array.from({ length: cells * cells }, () => [
    r(),
    r(),
    0.22 + r() * 0.42,
    0.35 + r() * 0.65,
  ]);
  const out = new Uint8Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = (x / SIZE) * cells;
      const v = (y / SIZE) * cells;
      const cx = Math.floor(u);
      const cy = Math.floor(v);
      let best = 0.32;
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const k = ((cy + j + cells) % cells) * cells + ((cx + i + cells) % cells);
          const [sx, sy, size, tone] = stones[k];
          const dx = u - cx - i - sx;
          const dy = v - cy - j - sy;
          const d = (dx * dx + dy * dy) / (size * size);
          if (d < 1) {
            best = Math.max(best, tone * (0.55 + 0.45 * Math.sqrt(1 - d)) + (-dx - dy) * 0.25);
          }
        }
      }
      out[y * SIZE + x] = clamp(best * 255, 0, 255);
    }
  }
  return out;
}

let turf = null;

/** Red = grass, green = soil and gravel. */
export function turfMap() {
  if (turf) {
    return turf;
  }
  const c = canvas(SIZE, SIZE, (g) => {
    drawTurf(g);
    const d = g.getImageData(0, 0, SIZE, SIZE);
    const soil = pebbles();
    for (let i = 0; i < soil.length; i++) {
      d.data[i * 4 + 1] = soil[i];
    }
    g.putImageData(d, 0, 0);
  });
  return (turf = tiling(c));
}
