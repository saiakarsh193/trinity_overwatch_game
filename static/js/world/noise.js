// Gradient noise for hills, forests and ground textures.
import { lerp, rng } from './maths.js';

export const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

/** Gradient noise. With a period it tiles, which the ground textures use. */
export class Noise {
  constructor(seed) {
    const r = rng(seed);
    this.p = new Uint8Array(512);
    const a = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    for (let i = 0; i < 512; i++) {
      this.p[i] = a[i & 255];
    }
  }

  at(x, y, period = 256) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
    const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const p = this.p;
    const m = (n) => ((n % period) + period) % period;
    const X = m(xi) & 255;
    const Y = m(yi) & 255;
    const X1 = m(xi + 1) & 255;
    const Y1 = m(yi + 1) & 255;
    const g = (h, a, b) => {
      const k = h & 7;
      return k < 4
        ? (k & 1 ? -a : a) + (k & 2 ? -b : b)
        : k < 6
          ? (k & 1 ? -a : a) * 1.414
          : (k & 1 ? -b : b) * 1.414;
    };
    return lerp(
      lerp(g(p[p[X] + Y], xf, yf), g(p[p[X1] + Y], xf - 1, yf), u),
      lerp(g(p[p[X] + Y1], xf, yf - 1), g(p[p[X1] + Y1], xf - 1, yf - 1), u),
      v,
    );
  }

  fbm(x, y, oct = 4, period = 0) {
    let s = 0;
    let a = 0.5;
    let f = 1;
    for (let i = 0; i < oct; i++) {
      s += a * this.at(x * f + i * 17 * (period ? 0 : 1), y * f, period ? period * f : 256);
      a *= 0.5;
      f *= 2;
    }
    return s;
  }
}
