// World: roads between the sites, and the bridges they need.
import { clamp, lerp, smooth } from './maths.js';
import { mix } from './noise.js';
import { CELL, HALF, N, NC, NN } from './world.js';

/** Middle of a cell of the path grid. */
export const cellCentre = (k) => ({
  x: ((k % NN) + 0.5) * NC - HALF,
  z: (Math.floor(k / NN) + 0.5) * NC - HALF,
});

/** Turn a jagged line into a smooth one. */
export function roundCorners(line) {
  let pts = line;
  for (let n = 0; n < 3; n++) {
    const last = pts;
    pts = last.flatMap((p, i) =>
      i === last.length - 1
        ? [p]
        : i === 0
          ? [p, mix(p, last[1], 0.6)]
          : [mix(p, last[i + 1], 0.25), mix(p, last[i + 1], 0.75)],
    );
  }
  return pts;
}

/** Evenly spaced points along a line. */
export function resample(pts, step) {
  const out = [pts[0]];
  let left = step;
  for (let i = 1; i < pts.length; i++) {
    let [x0, z0] = pts[i - 1];
    const [x1, z1] = pts[i];
    let d = Math.hypot(x1 - x0, z1 - z0);
    while (d >= left) {
      const t = left / d;
      x0 = lerp(x0, x1, t);
      z0 = lerp(z0, z1, t);
      out.push([x0, z0]);
      d -= left;
      left = step;
    }
    left -= d;
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export const roadMethods = {
  buildRoads() {
    const cost = new Float32Array(NN * NN);
    const wet = new Uint8Array(NN * NN);
    for (let j = 0; j < NN; j++) {
      for (let i = 0; i < NN; i++) {
        const x = (i + 0.5) * NC - HALF;
        const z = (j + 0.5) * NC - HALF;
        const h = this.heightAt(x, z);
        const k = j * NN + i;
        wet[k] = h < 1.5 ? 1 : 0;
        cost[k] =
          1 +
          (this.slopeAt(x, z) * 5) ** 2 +
          (wet[k] ? 9 : 0) +
          (Math.max(Math.abs(x), Math.abs(z)) > 900 ? 40 : 0);
      }
    }
    this.roadD = new Float32Array((N + 1) * (N + 1)).fill(99);
    const joined = [this.hq];
    const rest = this.sites.filter((s) => s !== this.hq);
    const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const links = [];
    while (rest.length) {
      let best = null;
      for (const a of joined) {
        for (const b of rest) {
          if (!best || dist(a, b) < best[2]) {
            best = [a, b, dist(a, b)];
          }
        }
      }
      links.push(best);
      joined.push(best[1]);
      rest.splice(rest.indexOf(best[1]), 1);
    }
    links.push([this.bases[this.bases.length - 1], this.hq], [this.bases[1], this.bases[3]].filter(Boolean)); // loops, so there is more than one way round
    for (const [a, b] of links) {
      if (!a || !b) {
        continue;
      }
      const cells = this.search(this.cellOf(a.x, a.z), this.cellOf(b.x, b.z), (k) => cost[k]);
      if (!cells) {
        continue;
      }
      for (const k of cells) {
        cost[k] = Math.min(cost[k], 0.4);
      }
      const pts = roundCorners([
        [a.x, a.z],
        ...cells
          .slice(1, -1)
          .map((k) => [((k % NN) + 0.5) * NC - HALF, (Math.floor(k / NN) + 0.5) * NC - HALF]),
        [b.x, b.z],
      ]);
      this.layRoad(resample(pts, 4));
    }
  },

  layRoad(pts) {
    let y = pts.map(([x, z]) => this.heightAt(x, z));
    const deck = new Array(pts.length).fill(false);
    // Runs over water become bridges
    for (let i = 0; i < pts.length; i++) {
      if (
        y[i] > 1.3 ||
        this.bridges.some((b) => Math.hypot(b.x - pts[i][0], b.z - pts[i][1]) < b.len / 2 + 8)
      ) {
        continue;
      }
      let j = i;
      while (j < pts.length - 1 && y[j] <= 1.3) {
        j++;
      }
      const a = Math.max(0, i - 2);
      const b = Math.min(pts.length - 1, j + 2);
      const [ax, az] = pts[a];
      const [bx, bz] = pts[b];
      const len = Math.hypot(bx - ax, bz - az);
      const top = clamp(Math.max(y[a], y[b]), 3.2, 6);
      const yaw = Math.atan2(bx - ax, bz - az);
      this.bridges.push({
        x: (ax + bx) / 2,
        z: (az + bz) / 2,
        y: top,
        len: len + 8,
        hw: 5,
        yaw,
        sin: Math.sin(yaw),
        cos: Math.cos(yaw),
      });
      for (let k = a; k <= b; k++) {
        const t = (k - a) / (b - a);
        pts[k] = [lerp(ax, bx, t), lerp(az, bz, t)];
        y[k] = top;
        deck[k] = true;
      }
      this.straightenApproach(pts, y, a, -1, yaw);
      this.straightenApproach(pts, y, b, 1, yaw);
      i = b;
    }
    for (let n = 0; n < 3; n++) {
      y = y.map((v, i) => {
        if (deck[i]) {
          return v;
        }
        let s = 0;
        let c = 0;
        for (let k = -6; k <= 6; k++) {
          if (y[i + k] !== undefined) {
            s += y[i + k];
            c++;
          }
        }
        return s / c;
      });
    }
    for (let i = 0; i < y.length; i++) {
      if (!deck[i]) {
        for (let k = 1; k <= 16; k++) {
          const q = deck[i - k] ? i - k : deck[i + k] ? i + k : -1;
          if (q >= 0) {
            y[i] = lerp(y[q], y[i], smooth(1, 17, k));
            break;
          }
        }
      }
    } // gentle ramps up to bridges
    const midBridge = (i) => deck[i] && deck[i - 1] && deck[i + 1];
    this.flattenAlong(pts, y, [6, 18], this.roadD, midBridge);
    this.roads.push(pts.map(([x, z], i) => ({ x, z, y: y[i], deck: deck[i] })));
  },

  /** Lead the road straight off the end of a bridge, as long as its ramp is, then ease it back to its own course. */
  straightenApproach(pts, y, end, way, yaw) {
    const [x, z] = pts[end];
    const room = Math.min(18, way > 0 ? pts.length - 1 - end : end);
    for (let k = 1; k < room; k++) {
      const i = end + k * way;
      const ease = smooth(Math.min(5, room * 0.35), room, k);
      const reach = k * 4 * way; // road points are 4 m apart
      pts[i] = [
        lerp(x + Math.sin(yaw) * reach, pts[i][0], ease),
        lerp(z + Math.cos(yaw) * reach, pts[i][1], ease),
      ];
      y[i] = Math.max(1.4, this.heightAt(...pts[i]));
    }
  },

  /** Level the ground along a line and note how far each point is from it. Fully level up to `inner` metres. */
  flattenAlong(pts, y, [inner, outer], distances, skip = () => false) {
    const { H } = this;
    const best = new Map();
    pts.forEach(([x, z], i) => {
      if (skip(i)) {
        return;
      }
      const gi = Math.round((x + HALF) / CELL);
      const gj = Math.round((z + HALF) / CELL);
      for (let b = -5; b <= 5; b++) {
        for (let a = -5; a <= 5; a++) {
          const ii = gi + a;
          const jj = gj + b;
          if (ii < 0 || jj < 0 || ii > N || jj > N) {
            continue;
          }
          const k = jj * (N + 1) + ii;
          const d = Math.hypot(ii * CELL - HALF - x, jj * CELL - HALF - z);
          if (d < 19 && (!best.has(k) || d < best.get(k)[0])) {
            best.set(k, [d, y[i]]);
          }
        }
      }
    });
    for (const [k, [d, v]] of best) {
      H[k] = lerp(v, H[k], smooth(inner, outer, d));
      distances[k] = Math.min(distances[k], d);
    }
  },

  /** Metres to the nearest road or track, up to about 19. Further away it is 99. */
  roadAt(x, z) {
    return Math.min(this.mainRoadAt(x, z), this.trackD ? this.trackD[this.vertexAt(x, z)] : 99);
  },

  /** The same for paved roads only. */
  mainRoadAt(x, z) {
    return this.roadD[this.vertexAt(x, z)];
  },

  vertexAt(x, z) {
    const i = clamp(Math.round((x + HALF) / CELL), 0, N);
    const j = clamp(Math.round((z + HALF) / CELL), 0, N);
    return j * (N + 1) + i;
  },

  /** On a bridge or its ramps, where the tank may climb the edge of the deck. */
  onBridge(x, z) {
    return this.groundAt(x, z) > this.heightAt(x, z) + 0.05;
  },
};
