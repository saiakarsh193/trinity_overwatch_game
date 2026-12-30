// World: farms, trenches, pits and the spots for scenery. Data only, drawn by models/scenery.js.
import { clamp, rng, smooth } from './maths.js';
import { CELL, HALF, N } from './world.js';

const COUNT = {
  farms: 5,
  quarries: 2,
  craters: 44,
  mills: 3,
  jetties: 3,
  boats: 5,
  ruins: 5,
  wrecks: 10,
  masts: 2,
};

/** Trenches: length in ground cells of 4 m, depth in metres, cells between corners and sideways step at each one. */
const TRENCH = { cells: 14, depth: 1.9, straight: 4, jog: 3 };

const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** A point given in metres from the middle of a farm, turned with it. */
const onYard = (farm, x, z) => ({
  x: farm.x + x * Math.cos(farm.yaw) + z * Math.sin(farm.yaw),
  z: farm.z - x * Math.sin(farm.yaw) + z * Math.cos(farm.yaw),
});

/** On the land side of something at the water. */
const behind = (p, metres) => ({
  x: p.x - Math.sin(p.yaw) * metres,
  z: p.z - Math.cos(p.yaw) * metres,
});

export const featureMethods = {
  /** Everything here has its own random numbers, so hills, rivers and bases stay as they were. */
  addFeatures() {
    this.dice = rng(this.seed + 4021);
    this.surveyTracks();
    this.clearings = []; // circles without trees
    this.farms = this.pickFarms();
    this.quarries = this.pickQuarries();
    this.turbines = this.pickTurbines();
    this.masts = this.pickSpots(COUNT.masts, 420, (p) => p.y > 40 && this.slopeAt(p.x, p.z) < 0.3, 10);
    this.mills = this.pickBanks(COUNT.mills, 9, 11);
    this.jetties = this.pickBanks(COUNT.jetties, 6, 6);
    this.ruins = this.pickSpots(COUNT.ruins, 200, (p) => this.slopeAt(p.x, p.z) < 0.16, 13);
    this.layTracks([
      ...this.farms.map((at) => ({ at, lane: [onYard(at, 13, -11), onYard(at, 13, -40)] })),
      ...this.quarries.map((at) => ({ at })),
      ...this.turbines.map((at) => ({ at, stop: 6 })),
      ...this.masts.map((at) => ({ at, stop: 8 })),
      ...this.mills.map((at) => ({ at, lane: [behind(at, 7), behind(at, 13)] })),
      ...this.jetties.map((at) => ({ at, lane: [behind(at, 2), behind(at, 8)] })),
      ...this.ruins.map((at) => ({ at, stop: 9 })),
    ]);
    const ways = this.waySpots();
    this.trenches = this.digTrenches(ways);
    this.craters = this.digCraters(ways);
    this.boats = this.pickBoats();
    this.wrecks = this.pickSpots(COUNT.wrecks, 120, (p) => this.roadAt(p.x, p.z) < 26, 6);
    this.poles = this.placePoles();
    this.digPools();
  },

  /** Far enough from sites, roads, water and everything placed before? */
  isFree(p, r, fromSites = 1.6, fromRoads = r + 7) {
    return (
      p.y > 3 &&
      this.roadAt(p.x, p.z) > fromRoads &&
      this.sites.every((s) => gap(s, p) > s.r * fromSites + r) &&
      this.clearings.every((c) => gap(c, p) > c.r + r)
    );
  },

  randomPoint(reach = 1700) {
    const x = (this.dice() - 0.5) * reach;
    const z = (this.dice() - 0.5) * reach;
    return { x, z, y: this.heightAt(x, z), yaw: this.dice() * 6.283 };
  },

  /** A few free spots, `apart` metres from each other, each with a clearing of r metres. */
  pickSpots(count, apart, suits, r) {
    const found = [];
    for (let i = 0; i < 2500 && found.length < count; i++) {
      const p = this.randomPoint();
      if (found.every((q) => gap(p, q) > apart) && this.isFree(p, r) && this.canReach(p) && suits(p)) {
        found.push(p);
        this.clearings.push({ x: p.x, z: p.z, r });
      }
    }
    return found;
  },

  /** A yard with fields around it, on level ground close to a road. */
  pickFarms() {
    const farms = this.pickSpots(
      COUNT.farms,
      260,
      (p) => {
        const level = [0, 1, 2, 3, 4, 5].every(
          (k) => Math.abs(this.heightAt(p.x + Math.cos(k) * 40, p.z + Math.sin(k) * 40) - p.y) < 6,
        );
        return (
          level &&
          ['snow', 'badland', 'marsh'].every((key) => this.biomeShare(key, p.x, p.z) < 0.3) &&
          this.slopeAt(p.x, p.z) < 0.14 &&
          this.canReach(onYard({ ...p }, 13, -40)) &&
          this.toMainRoad(p) < 220
        );
      },
      54,
    );
    for (const farm of farms) {
      const sin = Math.sin(farm.yaw);
      const cos = Math.cos(farm.yaw);
      farm.fields = [
        [35, 2, 34, 44],
        [-36, 0, 34, 40],
        [0, 36, 32, 26],
      ]
        .map(([x, z, w, d], i) => ({
          x: farm.x + x * cos + z * sin,
          z: farm.z - x * sin + z * cos,
          w,
          d,
          yaw: farm.yaw,
          crop: ['wheat', 'plough', 'hay'][(i + Math.floor(this.dice() * 3)) % 3],
        }))
        .filter((f) => this.slopeAt(f.x, f.z) < 0.24 && this.heightAt(f.x, f.z) > 3);
    }
    return farms;
  },

  /** Wide gravel pits close to a paved road. */
  pickQuarries() {
    const quarries = this.pickSpots(
      COUNT.quarries,
      400,
      (p) => p.y > 8 && this.slopeAt(p.x, p.z) < 0.24 && this.toMainRoad(p) < 120,
      36,
    );
    for (const q of quarries) {
      Object.assign(q, { r: 31, depth: 5 });
      this.digRound(q, (d) => -q.depth * (1 - smooth(0.4, 1, d)));
    }
    return quarries;
  },

  /** Change the height around a point. shape gets the distance as a share of p.r and returns metres. */
  digRound(p, shape) {
    const reach = Math.ceil((p.r * 1.5) / CELL);
    const gi = Math.round((p.x + HALF) / CELL);
    const gj = Math.round((p.z + HALF) / CELL);
    for (let j = Math.max(0, gj - reach); j <= Math.min(N, gj + reach); j++) {
      for (let i = Math.max(0, gi - reach); i <= Math.min(N, gi + reach); i++) {
        const d = Math.hypot(i * CELL - HALF - p.x, j * CELL - HALF - p.z) / p.r;
        this.H[j * (N + 1) + i] += shape(d);
      }
    }
  },

  /** Zigzag trenches on the ground grid, so their walls stay straight. Two near each base and two near home, all beside a road or track. */
  digTrenches(ways) {
    const trenches = [];
    for (const site of [this.hq, ...this.bases]) {
      const close = ways.filter((p) => gap(p, site) > site.r * 1.9 && gap(p, site) < site.r + 230);
      for (let i = 0, dug = 0; i < 400 && dug < 2 && close.length; i++) {
        const p = close[Math.floor(this.dice() * close.length)];
        const side = this.dice() < 0.5 ? 1 : -1;
        const off = 17 + this.dice() * 9;
        const out = { x: Math.cos(p.yaw) * side, z: -Math.sin(p.yaw) * side };
        const trench = this.planTrench(p.x + out.x * off, p.z + out.z * off, Math.atan2(-out.z, -out.x));
        if (trench) {
          this.digTrench(trench);
          trenches.push(trench);
          dug++;
        }
      }
    }
    return trenches;
  },

  /** A trench across direction a, or null where it does not fit. */
  planTrench(x, z, a) {
    const alongX = Math.abs(Math.sin(a)) > Math.abs(Math.cos(a));
    const gi = Math.round((x + HALF) / CELL);
    const gj = Math.round((z + HALF) / CELL);
    const at = (s, side) => ({
      x: (gi + (alongX ? s : side)) * CELL - HALF,
      z: (gj + (alongX ? side : s)) * CELL - HALF,
    });
    const floor = [];
    const line = [];
    const edges = [];
    for (let s = -TRENCH.cells / 2; s <= TRENCH.cells / 2; s++) {
      const step = s + TRENCH.cells / 2;
      const side = Math.floor(step / TRENCH.straight) % 2 ? TRENCH.jog : 0;
      const corner = step % TRENCH.straight === 0 && step > 0;
      const [from, to] = corner ? [0, TRENCH.jog + 1] : [side, side + 1];
      for (let q = from; q <= to; q++) {
        floor.push(at(s, q));
      }
      if (corner) {
        line.push(at(s, (side ? 0 : TRENCH.jog) + 0.5));
      }
      line.push(at(s, side + 0.5));
      for (const [q, front] of [
        [from - 1.1, Math.sin(a) + Math.cos(a) < 0],
        [to + 1.1, Math.sin(a) + Math.cos(a) >= 0],
      ]) {
        edges.push({ ...at(s, q), yaw: alongX ? 0 : Math.PI / 2, front });
      }
    }
    const fits = line.every((p) => {
      const spot = { ...p, y: this.heightAt(p.x, p.z) };
      return spot.y > 4 && this.slopeAt(p.x, p.z) < 0.3 && this.isFree(spot, 9, 1.5, 9);
    });
    const besideRoad = line.some((p) => this.roadAt(p.x, p.z) < 19);
    return fits && besideRoad ? { floor, line, edges } : null;
  },

  digTrench({ floor, line }) {
    const { H } = this;
    const index = (p) => Math.round((p.z + HALF) / CELL) * (N + 1) + Math.round((p.x + HALF) / CELL);
    const deep = new Set(floor.map(index));
    const rim = new Set();
    for (const k of deep) {
      for (const next of [1, -1, N + 1, -N - 1]) {
        if (!deep.has(k + next)) {
          rim.add(k + next);
        }
      }
    }
    for (const k of deep) {
      H[k] -= TRENCH.depth;
    }
    for (const k of rim) {
      H[k] += 0.35;
    }
    line.filter((_, i) => i % 3 === 0).forEach((p) => this.clearings.push({ ...p, r: 10 }));
  },

  /** Shell craters along the roads and tracks around the bases, some of them right on the road. */
  digCraters(ways) {
    const craters = [];
    const close = ways.filter((p) => this.bases.some((b) => gap(p, b) > b.r * 1.5 && gap(p, b) < b.r + 230));
    for (let i = 0; i < 1500 && craters.length < COUNT.craters && close.length; i++) {
      const way = close[Math.floor(this.dice() * close.length)];
      const r = 5 + this.dice() * 4;
      const side = this.dice() < 0.5 ? 1 : -1;
      const off = side * (craters.length % 5 ? 7 + r + this.dice() * 9 : this.dice() * 3);
      const x = way.x + Math.cos(way.yaw) * off;
      const z = way.z - Math.sin(way.yaw) * off;
      const p = { x, z, y: this.heightAt(x, z), r, onRoad: Math.abs(off) < 4 };
      const apart = craters.every((c) => gap(c, p) > c.r + r + 6);
      if (apart && this.slopeAt(x, z) < 0.26 && this.isFree(p, r, 1.4, p.onRoad ? -1 : r)) {
        this.digRound(p, (d) => (d < 1 ? -r * 0.21 * (1 - d * d) : 0.35 * (1 - smooth(1, 1.5, d))));
        this.clearings.push({ x, z, r });
        craters.push(p);
      }
    }
    return craters;
  },

  /** Three wind turbines side by side on the highest hill with room for them. */
  pickTurbines() {
    let best = null;
    for (let i = 0; i < 500; i++) {
      const p = this.randomPoint(1500);
      const row = [-62, 0, 62].map((s) => {
        const x = p.x + Math.cos(this.turn) * s;
        const z = p.z + Math.sin(this.turn) * s;
        return { x, z, y: this.heightAt(x, z), yaw: 0.6 };
      });
      const lowest = Math.min(...row.map((q) => q.y));
      if (
        (!best || lowest > best.lowest) &&
        row.every((q) => this.slopeAt(q.x, q.z) < 0.4 && this.isFree(q, 9) && this.canReach(q))
      ) {
        best = { lowest, row };
      }
    }
    for (const { x, z } of best?.row || []) {
      this.clearings.push({ x, z, r: 9 });
    }
    return best?.row || [];
  },

  /** Spots on a river bank. yaw points at the water, which is deep `reach` metres out. A track arrives `back` metres behind. */
  pickBanks(count, reach, back) {
    const found = [];
    for (let i = 0; i < 9000 && found.length < count; i++) {
      const p = this.randomPoint();
      if (p.y < 0.9 || p.y > 2.4) {
        continue;
      }
      const yaw = Math.atan2(
        this.heightAt(p.x - 5, p.z) - this.heightAt(p.x + 5, p.z),
        this.heightAt(p.x, p.z - 5) - this.heightAt(p.x, p.z + 5),
      );
      const out = (m) => this.heightAt(p.x + Math.sin(yaw) * m, p.z + Math.cos(yaw) * m);
      if (
        out(reach) < -1 &&
        out(reach + 7) < -1.6 &&
        out(-6) > 1 &&
        out(-6) < 6 &&
        this.isFree({ ...p, y: 9 }, 9) &&
        this.canReach(behind({ ...p, yaw }, back)) &&
        this.bridges.every((b) => gap(b, p) > b.len / 2 + 28)
      ) {
        found.push({ ...p, yaw });
        this.clearings.push({ x: p.x, z: p.z, r: 26 });
      }
    }
    return found;
  },

  /** Boats lie along the river: one at each jetty, the rest out on the water. */
  pickBoats() {
    const boats = this.jetties.map(({ x, z, yaw }) => ({
      x: x + Math.sin(yaw) * 11 + Math.cos(yaw) * 3.1,
      z: z + Math.cos(yaw) * 11 - Math.sin(yaw) * 3.1,
      yaw,
      kind: 'fishing',
    }));
    for (let i = 0, afloat = 0; i < 9000 && afloat < COUNT.boats; i++) {
      const p = this.randomPoint();
      const yaw = this.flowAt(p.x, p.z);
      const room = (m) =>
        [-m, 0, m].every((s) => this.heightAt(p.x + Math.sin(yaw) * s, p.z + Math.cos(yaw) * s) < -2.4);
      if (
        room(9) &&
        boats.every((b) => gap(b, p) > 90) &&
        this.bridges.every((b) => gap(b, p) > b.len / 2 + 20)
      ) {
        boats.push({ x: p.x, z: p.z, yaw, kind: afloat === 0 ? 'barge' : afloat % 2 ? 'sail' : 'fishing' });
        afloat++;
      }
    }
    return boats;
  },

  /** Power lines beside the two longest main roads: groups of poles joined by wires. */
  placePoles() {
    const roads = [...this.roads].sort((a, b) => b.length - a.length).slice(0, 2);
    return roads.flatMap((road) => {
      const lines = [[]];
      for (let i = 6; i < road.length - 6; i += 11) {
        const p = road[i];
        const q = road[i + 2];
        const yaw = Math.atan2(q.x - p.x, q.z - p.z);
        const x = p.x + Math.cos(yaw) * 10.5;
        const z = p.z - Math.sin(yaw) * 10.5;
        const y = this.heightAt(x, z);
        const free =
          y > 2 &&
          this.roadAt(x, z) > 7 &&
          this.sites.every((s) => gap(s, { x, z }) > s.r * 1.2) &&
          this.clearings.every((c) => gap(c, { x, z }) > c.r);
        if (free) {
          lines[lines.length - 1].push({ x, z, y, yaw });
        } else {
          lines.push([]);
        }
      }
      return lines.filter((line) => line.length > 1);
    });
  },

  /** 0 in a clearing, 1 out of it. */
  outsideClearings(x, z) {
    let share = 1;
    for (const c of this.clearings) {
      const d = Math.hypot(x - c.x, z - c.z);
      if (d < c.r * 1.25) {
        share = Math.min(share, clamp((d - c.r) / (c.r * 0.25), 0, 1));
      }
    }
    return share;
  },
};
