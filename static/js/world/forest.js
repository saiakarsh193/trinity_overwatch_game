// World: trees, and quick lookups of the ones near a point.
import { BIOMES } from './biomes.js';
import { rng, smooth } from './maths.js';
import { FC, FN, HALF } from './world.js';

export const forestMethods = {
  plantForest() {
    const F = (this.F = new Float32Array(FN * FN));
    const n = this.noise;
    const r = rng(this.seed + 77);
    const woods = this.biomeValue((key) => BIOMES[key].woods);
    const pines = this.biomeValue((key) => BIOMES[key].pines);
    for (let j = 0; j < FN; j++) {
      for (let i = 0; i < FN; i++) {
        const x = (i + 0.5) * FC - HALF;
        const z = (j + 0.5) * FC - HALF;
        const { d, w } = this.river(x, z);
        let f = smooth(0.0, 0.2, n.fbm(x / 270 + 70, z / 270, 3) + n.at(x / 45, z / 45) * 0.08 + woods(x, z));
        f *= 1 - smooth(0.5, 0.85, this.slopeAt(x, z));
        f *= smooth(w + 10, w + 32, d) * smooth(9, 20, this.roadAt(x, z));
        for (const s of this.sites) {
          f *= smooth(s.r * 1.1, s.r * 1.55, Math.hypot(x - s.x, z - s.z));
        }
        F[j * FN + i] = f && f * this.outsideClearings(x, z);
      }
    }
    this.trees = [];
    for (let j = 0; j < FN; j++) {
      for (let i = 0; i < FN; i++) {
        const f = F[j * FN + i];
        const x0 = i * FC - HALF;
        const z0 = j * FC - HALF;
        const lone = f < 0.05 && r() < 0.018;
        const n2 = f > 0.05 ? (r() < f * 0.95 ? 1 : 0) + (r() < f * 0.35 ? 1 : 0) : lone ? 1 : 0;
        for (let k = 0; k < n2; k++) {
          const x = x0 + r() * FC;
          const z = z0 + r() * FC;
          const y = this.heightAt(x, z);
          if (
            y < 1.2 ||
            this.slopeAt(x, z) > 0.8 ||
            this.roadAt(x, z) < 9 ||
            this.sites.some((s) => Math.hypot(x - s.x, z - s.z) < s.r) ||
            this.outsideClearings(x, z) === 0
          ) {
            continue;
          }
          const pine = n.at(x / 190 + 12, z / 190) + (y - 34) * 0.012 + (r() - 0.5) * 0.5 + pines(x, z) > 0;
          this.trees.push({
            x,
            y,
            z,
            kind: pine ? 'pine' : 'oak',
            s: 0.75 + r() * 0.6,
            a: r() * 6.28,
            up: true,
          });
        }
      }
    }
    this.treeHash = new Map();
    for (const t of this.trees) {
      const k = this.key(t.x, t.z, 8);
      if (!this.treeHash.has(k)) {
        this.treeHash.set(k, []);
      }
      this.treeHash.get(k).push(t);
    }
  },

  key(x, z, c) {
    return Math.floor((x + HALF) / c) * 4096 + Math.floor((z + HALF) / c);
  },

  treesNear(x, z, r) {
    const out = [];
    for (let a = -r; a <= r + 7; a += 8) {
      for (let b = -r; b <= r + 7; b += 8) {
        for (const t of this.treeHash.get(this.key(x + Math.min(a, r), z + Math.min(b, r), 8)) || []) {
          if (t.up && !out.includes(t) && Math.hypot(t.x - x, t.z - z) < r) {
            out.push(t);
          }
        }
      }
    }
    return out;
  },

  /** Standing trees under a tank or right in front of it, so they topple ahead of it and not behind. */
  treesHitBy(tank) {
    const ahead = tank.speed < 0 ? -3.5 : 3.5;
    const nose = this.treesNear(
      tank.x + Math.sin(tank.yaw) * ahead,
      tank.z + Math.cos(tank.yaw) * ahead,
      2.6,
    );
    return [...new Set([...nose, ...this.treesNear(tank.x, tank.z, 2.6)])];
  },

  /** Which way a tank knocks a tree: forward and out to the side it stands on, where the driver can see it fall. */
  knockedBy(tank, tree) {
    const along = tank.yaw + (tank.speed < 0 ? Math.PI : 0);
    const side = (tree.x - tank.x) * Math.cos(along) - (tree.z - tank.z) * Math.sin(along);
    return along + (side < 0 ? -0.85 : 0.85);
  },

  forestAt(x, z) {
    const i = Math.floor((x + HALF) / FC);
    const j = Math.floor((z + HALF) / FC);
    return i < 0 || j < 0 || i >= FN || j >= FN ? 0 : this.F[j * FN + i];
  },
};
