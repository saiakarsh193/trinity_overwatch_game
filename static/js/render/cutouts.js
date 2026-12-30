// Textures with holes, such as leaves. Plain smaller copies of them get dark edges and lose leaves in the distance.
// These keep the leaf colour all the way out, and as much leaf at every size as the original has.
import * as THREE from 'three';

/** Halve a picture. Colours are weighted by how solid they are. */
function halve({ w, h, px }) {
  const W = Math.max(1, w >> 1);
  const H = Math.max(1, h >> 1);
  const out = new Float32Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const to = (y * W + x) * 4;
      for (const [i, j] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ]) {
        const from = (Math.min(h - 1, y * 2 + j) * w + Math.min(w - 1, x * 2 + i)) * 4;
        for (let k = 0; k < 4; k++) {
          out[to + k] += px[from + k] / 4;
        }
      }
    }
  }
  return { w: W, h: H, px: out };
}

const share = (px, limit) => {
  let n = 0;
  for (let i = 3; i < px.length; i += 4) {
    n += px[i] > limit ? 1 : 0;
  }
  return n / (px.length / 4);
};

/** How much to strengthen a smaller copy so that the same share of it stays solid. */
function strength(px, limit, want) {
  let lo = 0.2;
  let hi = 6;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    if (share(px, limit / mid) < want) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return (lo + hi) / 2;
}

/** data: RGBA from 0 to 1, first row at the bottom. limit: the alpha test of the material. */
export function cutoutTexture(data, w, h, limit, colorSpace) {
  const px = new Float32Array(data.length);
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    px.set([data[i] * a, data[i + 1] * a, data[i + 2] * a, a], i);
  }
  const levels = [{ w, h, px }];
  while (levels.at(-1).w > 1 || levels.at(-1).h > 1) {
    levels.push(halve(levels.at(-1)));
  }
  const want = share(px, limit);
  const mipmaps = levels.map((level, n) => {
    const k = n ? strength(level.px, limit, want) : 1;
    const out = new Uint8Array(level.w * level.h * 4);
    for (let y = 0; y < level.h; y++) {
      for (let x = 0; x < level.w; x++) {
        const i = (y * level.w + x) * 4;
        // where there is no leaf, take the colour of the nearest one
        let up = n;
        let at = i;
        while (up < levels.length - 1 && levels[up].px[at + 3] < 0.06) {
          up++;
          const l = levels[up];
          at = (Math.min(l.h - 1, y >> (up - n)) * l.w + Math.min(l.w - 1, x >> (up - n))) * 4;
        }
        const from = levels[up].px;
        const a = from[at + 3] || 1;
        for (let c = 0; c < 3; c++) {
          out[i + c] = Math.min(255, (from[at + c] / a) * 255);
        }
        out[i + 3] = Math.min(255, level.px[i + 3] * k * 255);
      }
    }
    return { data: out, width: level.w, height: level.h };
  });
  const t = new THREE.DataTexture(mipmaps[0].data, w, h);
  return Object.assign(t, {
    mipmaps,
    generateMipmaps: false,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    anisotropy: 4,
    colorSpace,
    needsUpdate: true,
  });
}

/** The same for something drawn on a canvas. */
export function cutoutFromCanvas(c, limit) {
  const { width: w, height: h } = c;
  const { data } = c.getContext('2d').getImageData(0, 0, w, h);
  const px = new Float32Array(data.length);
  for (let y = 0; y < h; y++) {
    for (let i = 0; i < w * 4; i++) {
      px[(h - 1 - y) * w * 4 + i] = data[y * w * 4 + i] / 255;
    }
  }
  return cutoutTexture(px, w, h, limit, THREE.SRGBColorSpace);
}
