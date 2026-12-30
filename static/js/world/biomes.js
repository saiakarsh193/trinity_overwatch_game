// World: every base lies in its own kind of country. This decides where each biome is and how it shapes the land.
// What the biomes look like is in render/biome-looks.js.
import { clamp, lerp, rng, smooth } from './maths.js';
import { HALF } from './world.js';

/**
 * warmth: neighbours should not differ too much, so that snow does not lie next to desert.
 * woods: added to the noise that grows forests. pines: above 0 favours pines, below 0 broad-leaved trees.
 */
export const BIOMES = {
  meadow: { name: 'Meadow', warmth: 2, woods: 0, pines: 0 },
  snow: { name: 'Snowfields', warmth: 0, woods: -0.02, pines: 1.5 },
  highland: { name: 'Highlands', warmth: 1, woods: -0.16, pines: 0.4 },
  pinewood: { name: 'Pine forest', warmth: 1, woods: 0.24, pines: 1.5 },
  marsh: { name: 'Marsh', warmth: 2, woods: -0.14, pines: -0.6 },
  golden: { name: 'Autumn hills', warmth: 3, woods: 0.05, pines: -1.2 },
  badland: { name: 'Badlands', warmth: 4, woods: -0.6, pines: -1.2 },
};

export const BIOME_KEYS = Object.keys(BIOMES);

const GRID = 257; // points along each side
const STEP = 8; // metres between them
const BLEND = 110; // metres over which one biome turns into the next
const TERRACE = 11; // metres between the steps of the badlands

const shuffle = (list, r) => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};

export const biomeMethods = {
  /** Meadow around home, and a different biome for each base. */
  placeBiomes() {
    const r = rng(this.seed + 9051);
    const others = BIOME_KEYS.slice(1);
    const clash = (order) => {
      let sum = 0;
      const all = [{ ...this.hq, biome: 'meadow' }, ...this.bases.map((b, i) => ({ ...b, biome: order[i] }))];
      all.forEach((a, i) =>
        all.slice(i + 1).forEach((b) => {
          const apart = Math.hypot(a.x - b.x, a.z - b.z);
          sum +=
            Math.max(0, Math.abs(BIOMES[a.biome].warmth - BIOMES[b.biome].warmth) - 1) * (400 / apart) ** 2;
        }),
      );
      return sum;
    };
    let best = null;
    for (let i = 0; i < 40; i++) {
      const order = [...shuffle([...others], r), 'meadow'];
      const cost = clash(order);
      if (!best || cost < best.cost) {
        best = { cost, order };
      }
    }
    this.hq.biome = 'meadow';
    this.bases.forEach((b, i) => {
      b.biome = best.order[i];
    });
    this.fillBiomes();
    for (const site of this.sites) {
      site.y = Math.max(6, this.shapeLand(site.x, site.z, site.y, 1));
    }
  },

  /** How much of each biome lies at every grid point. */
  fillBiomes() {
    const n = this.noise;
    const shares = (this.biomeShares = Object.fromEntries(
      BIOME_KEYS.map((k) => [k, new Float32Array(GRID * GRID)]),
    ));
    const homes = [this.hq, ...this.bases];
    const far = {};
    for (let j = 0; j < GRID; j++) {
      for (let i = 0; i < GRID; i++) {
        const x = i * STEP - HALF;
        const z = j * STEP - HALF;
        const wx = x + n.at(x / 290 + 3, z / 290) * 95 + n.at(x / 71, z / 71 + 9) * 26;
        const wz = z + n.at(x / 290, z / 290 + 60) * 95 + n.at(x / 71 + 30, z / 71) * 26;
        let nearest = 1e9;
        for (const k of BIOME_KEYS) {
          far[k] = 1e9;
        }
        for (const s of homes) {
          const d = Math.hypot(wx - s.x, wz - s.z);
          far[s.biome] = Math.min(far[s.biome], d);
          nearest = Math.min(nearest, d);
        }
        let sum = 0;
        for (const k of BIOME_KEYS) {
          far[k] = smooth(BLEND, 0, far[k] - nearest);
          sum += far[k];
        }
        for (const k of BIOME_KEYS) {
          shares[k][j * GRID + i] = far[k] / sum;
        }
      }
    }
  },

  /** 0 to 1: how much of a biome is at a point. */
  biomeShare(key, x, z) {
    return this.readGrid(this.biomeShares[key], x, z);
  },

  /** The biome there is most of at a point. */
  biomeAt(x, z) {
    return BIOME_KEYS.reduce((a, b) => (this.biomeShare(b, x, z) > this.biomeShare(a, x, z) ? b : a));
  },

  /** Any number that differs by biome, blended. valueOf gets the biome's key. Returns a lookup by place. */
  biomeValue(valueOf) {
    const grid = new Float32Array(GRID * GRID);
    for (const key of BIOME_KEYS) {
      const value = valueOf(key);
      this.biomeShares[key].forEach((share, i) => {
        grid[i] += share * value;
      });
    }
    return (x, z) => this.readGrid(grid, x, z);
  },

  readGrid(grid, x, z) {
    const gx = clamp((x + HALF) / STEP, 0, GRID - 1.001);
    const gz = clamp((z + HALF) / STEP, 0, GRID - 1.001);
    const i = Math.floor(gx);
    const j = Math.floor(gz);
    const k = j * GRID + i;
    return lerp(lerp(grid[k], grid[k + 1], gx - i), lerp(grid[k + GRID], grid[k + GRID + 1], gx - i), gz - j);
  },

  /** Height h as the biomes at this point shape it. amount: 0 leaves it alone. */
  shapeLand(x, z, h, amount) {
    if (amount <= 0) {
      return h;
    }
    const n = this.noise;
    const share = (key) => this.biomeShare(key, x, z) * amount;
    const crest = (size, shift) => 1 - Math.abs(n.at(x / size + shift, z / size)) * 1.6;
    let y = h;
    const rocky = share('highland');
    if (rocky) {
      // rounded ridges, with a low pass through them every hundred metres or so
      const ridge = (size, shift) =>
        Math.max(0, 1.2 - Math.hypot(n.at(x / size + shift, z / size), 0.14) * 1.6);
      const pass = smooth(-0.05, 0.3, n.at(x / 62 + 31, z / 62));
      y = lerp(y, 12 + (y - 12) * 0.75, rocky);
      y += rocky * (ridge(150, 7) ** 2 * 21 * (1 - pass * 0.8) + ridge(60, 21) ** 2 * 3 - 7);
    }
    const snowy = share('snow');
    if (snowy) {
      y += snowy * (Math.max(0, crest(230, 44)) ** 2 * 26 - 6);
    }
    const flat = share('marsh');
    if (flat) {
      y = lerp(y, 2.7 + (h - 5) * 0.03 + n.at(x / 34, z / 34) * 0.5, flat);
    }
    const gentle = share('golden');
    if (gentle) {
      y = lerp(y, 14 + (h - 14) * 0.62, gentle);
    }
    const stepped = share('badland') * smooth(-0.22, 0.12, n.at(x / 170 + 5, z / 170));
    if (stepped) {
      const level = y / TERRACE;
      y = lerp(y, (Math.floor(level) + smooth(0.34, 0.66, level % 1)) * TERRACE, stepped);
    }
    return Math.max(y, 2.4);
  },

  /** Shallow pools between the roads of the marsh. Everything that drives can wade through them. */
  digPools() {
    this.shapeGround((x, z, h) => {
      const wet = this.biomeShare('marsh', x, z);
      if (wet < 0.5 || h < 0 || h > 7) {
        return h;
      }
      const pool = smooth(
        0.02,
        0.34,
        this.noise.at(x / 52 + 90, z / 52) + this.noise.at(x / 17, z / 17) * 0.12,
      );
      const free =
        smooth(0.5, 0.8, wet) *
        smooth(11, 22, this.roadAt(x, z)) *
        this.outsideClearings(x, z) *
        Math.min(...this.sites.map((s) => smooth(s.r * 1.25, s.r * 1.7, Math.hypot(x - s.x, z - s.z))));
      return lerp(h, -0.9, pool * free);
    });
  },
};
