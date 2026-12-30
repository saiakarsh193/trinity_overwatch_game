// World: dirt tracks. Every building outside the bases gets one to the paved roads, and villages get a lane past their houses.
import { HALF, N, NN } from './world.js';
import { cellCentre, resample, roundCorners } from './roads.js';

const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Lowest ground a track is laid on, in metres above the water. */
const DRY = 1.2;

export const trackMethods = {
  /** What it costs to lay a track through each cell, 0 where it cannot go, and which cells lie on a road. */
  surveyTracks() {
    this.tracks = [];
    this.trackD = new Float32Array((N + 1) * (N + 1)).fill(99);
    const cost = (this.trackCost = new Float32Array(NN * NN));
    this.onWay = new Uint8Array(NN * NN);
    for (let k = 0; k < NN * NN; k++) {
      const { x, z } = cellCentre(k);
      const h = this.heightAt(x, z);
      const edge = Math.max(Math.abs(x), Math.abs(z)) > 900;
      const site = this.sites.some((s) => gap(s, { x, z }) < s.r);
      cost[k] = h < DRY || edge ? 0 : 1 + (this.slopeAt(x, z) * 6) ** 2 + (h < 3 ? 3 : 0) + (site ? 6 : 0);
    }
    for (const road of this.roads) {
      road.forEach((p, i) => {
        if (p.deck) {
          const last = road[i - 1] || p;
          cost[this.cellOf(p.x, p.z)] = 40; // tracks join the road before a bridge, not on it
          cost[this.cellOf(last.x, p.z)] ||= 40; // so a way across has no gaps at the corners of cells
        }
      });
    }
    for (const p of this.roads.flat().filter((q) => !q.deck)) {
      this.markWay(p);
    }
    this.findOpenLand();
  },

  markWay(p) {
    const k = this.cellOf(p.x, p.z);
    this.onWay[k] = 1;
    this.trackCost[k] = 0.6;
  },

  /** Every cell a track from home could get to. Buildings are only placed there. */
  findOpenLand() {
    const open = (this.openLand = new Uint8Array(NN * NN));
    const queue = [this.cellOf(this.hq.x, this.hq.z)];
    open[queue[0]] = 1;
    while (queue.length) {
      const k = queue.pop();
      const i = k % NN;
      for (const next of [i > 0 && k - 1, i < NN - 1 && k + 1, k - NN, k + NN]) {
        if (next !== false && this.trackCost[next] > 0 && !open[next]) {
          open[next] = 1;
          queue.push(next);
        }
      }
    }
  },

  canReach(p) {
    return !!this.openLand[this.cellOf(p.x, p.z)];
  },

  /** Metres to the nearest paved road, however far away it is. */
  toMainRoad(p) {
    return Math.min(...this.roads.map((road) => Math.min(...road.map((q) => gap(p, q)))));
  },

  /**
   * Connect every building, nearest to a road first, so later ones can join the tracks that are already there.
   * lane: where its track starts. stop: the track ends this far from the building.
   */
  layTracks(buildings) {
    this.villages.forEach((v) => this.layVillageLane(v));
    for (const { x, z, r } of this.clearings) {
      const cells = new Set();
      for (let a = -r - 8; a <= r + 8; a += 8) {
        for (let b = -r - 8; b <= r + 8; b += 8) {
          if (Math.hypot(a, b) < r + 8) {
            cells.add(this.cellOf(x + a, z + b));
          }
        }
      }
      for (const k of cells) {
        if (this.trackCost[k] && !this.onWay[k]) {
          this.trackCost[k] += 20; // go around other buildings
        }
      }
    }
    const order = buildings.map((b) => ({ ...b, far: this.toMainRoad(b.at) })).sort((a, b) => a.far - b.far);
    for (const { at, lane = [at], stop = 0 } of order) {
      this.connect(at, lane, stop);
    }
  },

  /** Lay a track from a building to the nearest road or track. */
  connect(at, lane, stop) {
    const door = lane[lane.length - 1];
    const cells = this.search(
      this.cellOf(door.x, door.z),
      this.cellOf(this.hq.x, this.hq.z),
      (k) => this.trackCost[k],
    );
    const end = cells ? cells.findIndex((k) => this.onWay[k]) : -1;
    if (end < 0) {
      return;
    }
    const join = this.nearestWay(end ? cellCentre(cells[end]) : door);
    const line = [...lane, ...cells.slice(1, end).map(cellCentre), join];
    this.layTrack(line, (p) => gap(p, at) >= stop);
  },

  /** Closest point on a road or track that is already there. */
  nearestWay(p) {
    let best = p;
    let least = 40;
    for (const way of [...this.roads, ...this.tracks]) {
      for (const q of way) {
        if (!q.deck && gap(p, q) < least) {
          least = gap(p, q);
          best = q;
        }
      }
    }
    return best;
  },

  /** A lane around the middle of a village. The paved road crosses it and houses stand on both sides. */
  layVillageLane({ x, z }) {
    const ring = Array.from({ length: 17 }, (_, i) => ({
      x: x + Math.cos((i / 16) * Math.PI * 2) * 26,
      z: z + Math.sin((i / 16) * Math.PI * 2) * 26,
    }));
    this.layTrack(ring);
  },

  layTrack(line, keep = () => true) {
    const pts = resample(roundCorners(line.map((p) => [p.x, p.z])), 4).filter(([x, z]) => keep({ x, z }));
    if (pts.length < 2) {
      return;
    }
    const y = pts.map(([x, z]) => this.heightAt(x, z));
    const level = y.map((_, i) => {
      const near = y.slice(Math.max(0, i - 3), i + 4);
      return Math.max(DRY, near.reduce((sum, v) => sum + v, 0) / near.length);
    });
    this.flattenAlong(pts, level, [2.5, 9], this.trackD);
    const track = pts.map(([x, z], i) => ({ x, z, y: level[i] }));
    this.tracks.push(track);
    track.forEach((p) => this.markWay(p));
  },

  /** Points along all roads and tracks with the direction they run in. Bridges and their ramps are left out. */
  waySpots() {
    const spots = [];
    for (const way of [...this.roads, ...this.tracks]) {
      for (let i = 2; i < way.length - 2; i++) {
        const p = way[i];
        if (
          this.bridges.every((b) => gap(b, p) > b.len / 2 + 32) &&
          Math.max(Math.abs(p.x), Math.abs(p.z)) < HALF - 130
        ) {
          spots.push({ ...p, yaw: Math.atan2(way[i + 1].x - way[i - 1].x, way[i + 1].z - way[i - 1].z) });
        }
      }
    }
    return spots;
  },
};
