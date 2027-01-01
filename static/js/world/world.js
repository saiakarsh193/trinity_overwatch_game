// The battlefield as data: seeded hills, a river and base sites. No drawing, so it also runs in Node.
import { biomeMethods } from './biomes.js';
import { bridgeMethods } from './bridges.js';
import { featureMethods } from './features.js';
import { forestMethods } from './forest.js';
import { clamp, lerp, rng, smooth } from './maths.js';
import { Noise } from './noise.js';
import { obstacleMethods } from './obstacles.js';
import { pathMethods } from './paths.js';
import { roadMethods } from './roads.js';
import { trackMethods } from './tracks.js';

export const HALF = 1024;

export const CELL = 4;

export const N = (HALF * 2) / CELL;

export const EDGE = 930; // metres. Bases, sectors, finds and enemy routes stay inside this

export const RIM = HALF - 4; // players can go this far: to the end of the land

export const FN = 256;

export const FC = (HALF * 2) / FN;

export const NN = 128;

export const NC = (HALF * 2) / NN; // forest grid and path grid

export const RAMP = 14; // slope from a bridge deck down to the road

export const CANOPY = 9; // tree cover height that hides things

export class World {
  constructor(seed) {
    this.seed = seed;
    this.noise = new Noise(seed);
    this.rnd = rng(seed ^ 0x9e3779b9);
    this.turn = this.rnd() * Math.PI;
    this.riverShift = (this.rnd() - 0.5) * 420;
    this.lakeAt = (this.rnd() - 0.5) * 900;
    this.bridges = [];
    this.roads = [];
    this.solids = [];
    this.hash = new Map();
    this.pickSites();
    this.placeBiomes();
    this.fillHeights();
    this.buildRoads();
    this.addFeatures();
    this.bridges.forEach((b) => this.seatBridge(b));
    this.plantForest();
    this.buildNav();
  }

  river(x, z) {
    const u = x * Math.cos(this.turn) + z * Math.sin(this.turn);
    const v = -x * Math.sin(this.turn) + z * Math.cos(this.turn);
    return {
      d: Math.abs(v - this.riverBend(u)),
      w: 15 + this.noise.at(u / 260, 8.1) * 9 + 62 * Math.exp(-(((u - this.lakeAt) / 130) ** 2)),
    };
  }

  /** Sideways position of the river, u metres along it. */
  riverBend(u) {
    const n = this.noise;
    return n.at(u / 430 + 5.3, 0.7) * 260 + n.at(u / 150 + 9, 3.7) * 46 + this.riverShift;
  }

  /** Direction the river runs in near a point. */
  flowAt(x, z) {
    const cos = Math.cos(this.turn);
    const sin = Math.sin(this.turn);
    const u = x * cos + z * sin;
    const side = (this.riverBend(u + 6) - this.riverBend(u - 6)) / 12;
    return Math.atan2(cos - side * sin, sin + side * cos);
  }

  /** Natural height before sites and roads flatten it. Works outside the map too, for the distant hills. */
  raw(x, z) {
    const n = this.noise;
    const wx = x + n.at(x / 330, z / 330) * 70;
    const wz = z + n.at(x / 330 + 50, z / 330) * 70;
    const rough = smooth(-0.12, 0.3, n.fbm(x / 880 + 31, z / 880, 2));
    const ridge = (1 - Math.abs(n.at(wx / 340 + 40, wz / 340))) ** 3;
    let h =
      27 +
      n.fbm(wx / 420, wz / 420, 4) * 74 +
      ridge * 46 * rough +
      n.fbm(x / 62, z / 62, 2) * 4.5 * (0.35 + rough);
    const e = Math.max(Math.abs(x), Math.abs(z));
    h += smooth(840, 1120, e) * (70 + n.fbm(x / 210, z / 210, 3) * 90);
    const { d, w } = this.river(x, z);
    h = Math.max(h, 3.4 + n.fbm(x / 40, z / 40, 2) * 1.6);
    h = lerp(Math.min(h, 3 + d * 0.035), h, smooth(w + 10, w + 170, d));
    return d < w + 16 ? lerp(-5, h, smooth(w * 0.5, w + 16, d)) : h;
  }

  pickSites() {
    const r = this.rnd;
    const corner = Math.floor(r() * 4);
    const hx = corner & 1 ? 690 : -690;
    const hz = corner & 2 ? 690 : -690;
    const spots = [];
    for (let i = 0; i < 1100; i++) {
      const x = (r() - 0.5) * 1600;
      const z = (r() - 0.5) * 1600;
      const c = this.raw(x, z);
      if (this.river(x, z).d < 125) {
        continue;
      }
      let rough = 0;
      for (let k = 0; k < 8; k++) {
        rough += Math.abs(this.raw(x + Math.cos(k * 0.785) * 55, z + Math.sin(k * 0.785) * 55) - c);
      }
      spots.push({ x, z, rough: rough / 8 });
    }
    const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const hq = spots.reduce((a, b) =>
      far(b, { x: hx, z: hz }) + b.rough * 14 < far(a, { x: hx, z: hz }) + a.rough * 14 ? b : a,
    );
    Object.assign(hq, { type: 'hq', r: 62 });
    this.sites = [hq];
    spots.sort((a, b) => a.rough - b.rough);
    for (const [type, count, gap, size] of [
      ['base', 7, 430, 50],
      ['village', 4, 215, 44],
    ]) {
      for (
        let space = gap;
        this.sites.filter((s) => s.type === type).length < count && space > 120;
        space -= 40
      ) {
        for (const s of spots) {
          if (this.sites.filter((q) => q.type === type).length >= count) {
            break;
          }
          if (
            !s.type &&
            this.sites.every(
              (q) => far(q, s) > (q.type === 'hq' ? Math.max(space, type === 'base' ? 600 : 200) : space),
            )
          ) {
            s.type = type;
            s.r = size;
            this.sites.push(s);
          }
        }
      }
    }
    for (const s of this.sites) {
      let sum = 0;
      for (let k = 0; k < 24; k++) {
        sum += this.raw(s.x + Math.cos(k * 2.4) * (k * 2), s.z + Math.sin(k * 2.4) * (k * 2));
      }
      s.y = Math.max(6, sum / 24);
      s.yaw = r() * Math.PI * 2;
    }
    this.hq = hq;
    this.bases = this.sites.filter((s) => s.type === 'base').sort((a, b) => far(a, hq) - far(b, hq));
    this.villages = this.sites.filter((s) => s.type === 'village');
  }

  fillHeights() {
    const H = (this.H = new Float32Array((N + 1) * (N + 1)));
    for (let j = 0; j <= N; j++) {
      for (let i = 0; i <= N; i++) {
        const x = i * CELL - HALF;
        const z = j * CELL - HALF;
        const { d: off, w } = this.river(x, z);
        const inland = smooth(w + 30, w + 170, off) * smooth(985, 850, Math.max(Math.abs(x), Math.abs(z)));
        const room = Math.min(
          ...this.sites.map((s) => smooth(s.r * 1.4, s.r * 3, Math.hypot(x - s.x, z - s.z))),
        );
        let h = this.shapeLand(x, z, this.raw(x, z), inland * room);
        for (const s of this.sites) {
          const d = Math.hypot(x - s.x, z - s.z);
          if (d < s.r * 2.3) {
            h = lerp(s.y, h, smooth(s.r * 1.05, s.r * 2.3, d));
          }
        }
        H[j * (N + 1) + i] = h;
      }
    }
  }

  /** Change every point of the ground: change(x, z, height) returns the new height. */
  shapeGround(change) {
    for (let j = 0; j <= N; j++) {
      for (let i = 0; i <= N; i++) {
        const k = j * (N + 1) + i;
        this.H[k] = change(i * CELL - HALF, j * CELL - HALF, this.H[k]);
      }
    }
  }

  /** Height of the ground mesh, using the same triangles that are drawn. */
  heightAt(x, z) {
    const gx = clamp((x + HALF) / CELL, 0, N - 0.001);
    const gz = clamp((z + HALF) / CELL, 0, N - 0.001);
    const i = Math.floor(gx);
    const j = Math.floor(gz);
    const fx = gx - i;
    const fz = gz - j;
    const H = this.H;
    const k = j * (N + 1) + i;
    const b = H[k + 1];
    const c = H[k + N + 1];
    if (fx + fz < 1) {
      const a = H[k];
      return a + (b - a) * fx + (c - a) * fz;
    }
    const d = H[k + N + 2];
    return d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  }

  /** Ground including bridge decks. */
  groundAt(x, z) {
    let h = this.heightAt(x, z);
    for (const b of this.bridges) {
      const dx = x - b.x;
      const dz = z - b.z;
      const along = dx * b.sin + dz * b.cos;
      const side = dx * b.cos - dz * b.sin;
      if (Math.abs(side) > b.hw) {
        continue;
      }
      h = Math.max(h, this.deckHeight(b, along));
    }
    return h;
  }

  /** Height of a bridge at this distance from its middle: the deck, then the ramps. */
  deckHeight(b, along) {
    const past = Math.abs(along) - b.len / 2;
    if (past < 0) {
      return b.y;
    }
    return past < RAMP ? lerp(b.y, b.ends[along > 0 ? 1 : 0], past / RAMP) : -Infinity;
  }

  /** Up direction of the ground, written into out = { x, y, z }. On a bridge that is the deck, not the drop beside it. */
  normalAt(x, z, out, d = 3) {
    const on = this.bridgeUnder({ x, z });
    if (on && this.deckHeight(on.bridge, on.along) > this.heightAt(x, z)) {
      const { bridge: b, along } = on;
      const ahead = this.bridgePoint(b, along + d, 0);
      const behind = this.bridgePoint(b, along - d, 0);
      const fall = this.groundAt(behind.x, behind.z) - this.groundAt(ahead.x, ahead.z);
      const l = Math.hypot(fall, 2 * d);
      out.x = (fall / l) * b.sin;
      out.y = (2 * d) / l;
      out.z = (fall / l) * b.cos;
      return out;
    }
    const a = this.heightAt(x - d, z) - this.heightAt(x + d, z);
    const c = this.heightAt(x, z - d) - this.heightAt(x, z + d);
    const l = Math.hypot(a, 2 * d, c);
    out.x = a / l;
    out.y = (2 * d) / l;
    out.z = c / l;
    return out;
  }

  slopeAt(x, z) {
    const d = 5;
    return (
      Math.hypot(
        this.heightAt(x + d, z) - this.heightAt(x - d, z),
        this.heightAt(x, z + d) - this.heightAt(x, z - d),
      ) /
      (2 * d)
    );
  }
}

Object.assign(
  World.prototype,
  biomeMethods,
  roadMethods,
  bridgeMethods,
  trackMethods,
  featureMethods,
  forestMethods,
  obstacleMethods,
  pathMethods,
);
