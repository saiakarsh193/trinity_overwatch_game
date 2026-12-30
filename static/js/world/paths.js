// World: the grid vehicles use to find their way, and finding clear ground.
import { clamp, lerp } from './maths.js';
import { EDGE, HALF, NC, NN } from './world.js';

export const pathMethods = {
  cellOf(x, z) {
    return clamp(Math.floor((z + HALF) / NC), 0, NN - 1) * NN + clamp(Math.floor((x + HALF) / NC), 0, NN - 1);
  },

  buildNav() {
    this.nav = new Float32Array(NN * NN);
    this.node = new Array(NN * NN);
    for (let k = 0; k < NN * NN; k++) {
      const x = ((k % NN) + 0.5) * NC - HALF;
      const z = (Math.floor(k / NN) + 0.5) * NC - HALF;
      const s = this.slopeAt(x, z);
      const wet =
        Math.min(
          this.heightAt(x, z),
          this.heightAt(x + 6, z),
          this.heightAt(x - 6, z),
          this.heightAt(x, z + 6),
          this.heightAt(x, z - 6),
        ) < 0.4;
      this.nav[k] =
        wet || s > 0.72 || Math.max(Math.abs(x), Math.abs(z)) > EDGE
          ? 0
          : 1 + s * 4 + this.forestAt(x, z) * 1.4;
      this.node[k] = { x, z };
    }
    for (const road of this.roads) {
      for (const p of road) {
        const k = this.cellOf(p.x, p.z);
        const c = this.node[k];
        const cx = ((k % NN) + 0.5) * NC - HALF;
        const cz = (Math.floor(k / NN) + 0.5) * NC - HALF;
        if (this.nav[k] !== 0.5 || Math.hypot(p.x - cx, p.z - cz) < Math.hypot(c.x - cx, c.z - cz)) {
          this.node[k] = { x: p.x, z: p.z };
        }
        this.nav[k] = 0.5;
      }
    }
    for (const { x, z } of this.tracks.flat()) {
      const k = this.cellOf(x, z);
      if (this.nav[k] > 0.8) {
        this.nav[k] = 0.8;
      }
    }
  },

  search(from, to, costOf) {
    const g = new Float32Array(NN * NN).fill(Infinity);
    const prev = new Int32Array(NN * NN).fill(-1);
    const heap = [];
    const tx = to % NN;
    const tz = Math.floor(to / NN);
    const push = (k, f) => {
      heap.push([f, k]);
      let i = heap.length - 1;
      while (i && heap[(i - 1) >> 1][0] > heap[i][0]) {
        const p = (i - 1) >> 1;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ;) {
          let c = i * 2 + 1;
          if (c >= heap.length) {
            break;
          }
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) {
            c++;
          }
          if (heap[c][0] >= heap[i][0]) {
            break;
          }
          [heap[c], heap[i]] = [heap[i], heap[c]];
          i = c;
        }
      }
      return top[1];
    };
    const closed = new Uint8Array(NN * NN);
    g[from] = 0;
    push(from, 0);
    while (heap.length) {
      const k = pop();
      if (k === to) {
        const out = [k];
        for (let p = prev[k]; p >= 0; p = prev[p]) {
          out.unshift(p);
        }
        return out;
      }
      if (closed[k]) {
        continue;
      }
      closed[k] = 1;
      const x = k % NN;
      const z = Math.floor(k / NN);
      for (let b = -1; b <= 1; b++) {
        for (let a = -1; a <= 1; a++) {
          if ((!a && !b) || x + a < 0 || z + b < 0 || x + a >= NN || z + b >= NN) {
            continue;
          }
          const q = (z + b) * NN + x + a;
          const c = costOf(q);
          if (!c || closed[q]) {
            continue;
          }
          if (a && b && c > 0.5 && (!costOf(z * NN + x + a) || !costOf((z + b) * NN + x))) {
            continue;
          } // roads may cross water diagonally
          const v = g[k] + c * (a && b ? 1.414 : 1);
          if (v < g[q]) {
            g[q] = v;
            prev[q] = k;
            push(q, v + Math.hypot(x + a - tx, z + b - tz) * 0.45);
          }
        }
      }
    }
    return null;
  },

  /** Way points from a to b for ground vehicles, or [] when there is no way. */
  path(a, b) {
    const open = (k) => {
      if (this.nav[k]) {
        return k;
      }
      let best = -1;
      let d = 1e9;
      for (let q = 0; q < NN * NN; q++) {
        if (this.nav[q]) {
          const e = ((q % NN) - (k % NN)) ** 2 + (Math.floor(q / NN) - Math.floor(k / NN)) ** 2;
          if (e < d) {
            d = e;
            best = q;
          }
        }
      }
      return best;
    };
    const cells = this.search(open(this.cellOf(a.x, a.z)), open(this.cellOf(b.x, b.z)), (k) => this.nav[k]);
    return cells ? cells.slice(1).map((k) => this.node[k]) : [];
  },

  /** Open, dry, fairly level spot near a point. */
  spot(x, z, r0, r1, rnd = Math.random) {
    for (let i = 0; i < 60; i++) {
      const p = around(x, z, lerp(r0, r1, rnd()), rnd() * 6.283);
      if (this.isOpen(p, 0.4)) {
        return p;
      }
    }
    // Nothing in there, for example among cliffs: the nearest open ground further out that has a way home.
    const { hq } = this;
    for (let r = r1; r < 700; r += 10) {
      for (let i = 0; i < 20; i++) {
        const p = around(x, z, r, (i / 20) * 6.283 + r);
        if (this.isOpen(p, 0.5) && this.path(p, hq).length) {
          return p;
        }
      }
    }
    return { ...this.node[this.cellOf(hq.x, hq.z)] };
  },

  /** Dry, not steeper than this, and nothing standing there. */
  isOpen(p, steepest) {
    return (
      this.nav[this.cellOf(p.x, p.z)] &&
      this.heightAt(p.x, p.z) > 1.5 &&
      this.slopeAt(p.x, p.z) < steepest &&
      !this.solidsNear(p.x, p.z).some((s) => Math.hypot(s.x - p.x, s.z - p.z) < s.reach + 5)
    );
  },
};

const around = (x, z, r, a) => ({
  x: clamp(x + Math.cos(a) * r, -EDGE, EDGE),
  z: clamp(z + Math.sin(a) * r, -EDGE, EDGE),
});
