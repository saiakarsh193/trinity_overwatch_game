// World: solid buildings, collisions, and what blocks a line of sight.
import { clamp } from './maths.js';
import { CANOPY } from './world.js';

export const obstacleMethods = {
  /** Oriented box that blocks vehicles and shells: { x, z, hw, hd, h, yaw }. */
  addSolid(s) {
    const c = this.cellOf(s.x, s.z);
    if (this.nav[c] > 0.5) {
      this.nav[c] += 9;
    }
    Object.assign(s, {
      sin: Math.sin(s.yaw || 0),
      cos: Math.cos(s.yaw || 0),
      y: this.heightAt(s.x, s.z),
      reach: Math.hypot(s.hw, s.hd),
    });
    this.solids.push(s);
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        const k = this.key(s.x + a * 32, s.z + b * 32, 32);
        if (!this.hash.has(k)) {
          this.hash.set(k, []);
        }
        this.hash.get(k).push(s);
      }
    }
  },

  solidsNear(x, z) {
    return this.hash.get(this.key(x, z, 32)) || [];
  },

  hitSolid(x, y, z) {
    for (const s of this.solidsNear(x, z)) {
      if (y > s.y + s.h) {
        continue;
      }
      const dx = x - s.x;
      const dz = z - s.z;
      if (Math.abs(dx * s.cos - dz * s.sin) < s.hw && Math.abs(dx * s.sin + dz * s.cos) < s.hd) {
        return s;
      }
    }
    return null;
  },

  /** Push a circle out of any solids. Returns true when it touched one. */
  pushOut(p, r) {
    let hit = false;
    for (const s of this.solidsNear(p.x, p.z)) {
      const dx = p.x - s.x;
      const dz = p.z - s.z;
      if (dx * dx + dz * dz > (s.reach + r) ** 2) {
        continue;
      }
      let lx = dx * s.cos - dz * s.sin;
      let lz = dx * s.sin + dz * s.cos;
      const cx = clamp(lx, -s.hw, s.hw);
      const cz = clamp(lz, -s.hd, s.hd);
      const ox = lx - cx;
      const oz = lz - cz;
      const d = Math.hypot(ox, oz);
      if (d >= r) {
        continue;
      }
      hit = true;
      if (d > 0.001) {
        lx = cx + (ox / d) * r;
        lz = cz + (oz / d) * r;
      } else if (s.hw - Math.abs(lx) < s.hd - Math.abs(lz)) {
        lx = Math.sign(lx || 1) * (s.hw + r);
      } else {
        lz = Math.sign(lz || 1) * (s.hd + r);
      }
      p.x = s.x + lx * s.cos + lz * s.sin;
      p.z = s.z - lx * s.sin + lz * s.cos;
    }
    return hit;
  },

  /** Clear line between two points? Hills block it, and so does more than `cover` metres of tree canopy. */
  sees(a, b, cover = 42) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dy, dz);
    const n = Math.max(2, Math.ceil(len / 8));
    const step = len / n;
    let thick = 0;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const x = a.x + dx * t;
      const y = a.y + dy * t;
      const z = a.z + dz * t;
      const h = this.heightAt(x, z);
      if (y < h) {
        return false;
      }
      if (y < h + CANOPY) {
        thick += step * this.forestAt(x, z);
        if (thick > cover) {
          return false;
        }
      }
    }
    return true;
  },

  /** Distance along a ray to the ground, or max. d must be unit length. */
  castRay(o, d, max) {
    let t = 0;
    while (t < max) {
      const y = o.y + d.y * t;
      const h = this.heightAt(o.x + d.x * t, o.z + d.z * t);
      if (y <= Math.max(h, 0)) {
        let lo = Math.max(0, t - 12);
        let hi = t;
        for (let i = 0; i < 9; i++) {
          const m = (lo + hi) / 2;
          if (o.y + d.y * m <= Math.max(0, this.heightAt(o.x + d.x * m, o.z + d.z * m))) {
            hi = m;
          } else {
            lo = m;
          }
        }
        return hi;
      }
      t += clamp((y - h) * 0.45, 0.7, 12);
    }
    return max;
  },
};
