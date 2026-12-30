// What each biome looks like: colours of the ground, stones and leaves, and how much grows there.
import * as THREE from 'three';

/**
 * grass: painted colours of low and high ground. floor: under trees. stone: tint of rock, soil and dirt.
 * grows: share of the open ground with grass on it. stones: how many lie around. clay: how much bare ground is cracked.
 * oak, pine, bush: two tints of the leaves, every plant lies somewhere between them. frost: snow on the leaves.
 */
export const LOOKS = {
  meadow: {
    grass: [
      [76, 90, 50],
      [122, 115, 80],
    ],
    floor: [58, 62, 36],
    stone: [1, 1, 1],
    grows: 1,
    stones: 1,
  },
  snow: {
    grass: [
      [104, 102, 82],
      [116, 114, 98],
    ],
    floor: [92, 88, 76],
    stone: [0.9, 0.96, 1.06],
    grows: 0.45,
    stones: 1.3,
    frost: { pine: 1, oak: 0.8, bush: 0.75 },
  },
  highland: {
    grass: [
      [84, 90, 60],
      [108, 106, 84],
    ],
    floor: [70, 72, 52],
    stone: [1, 1.03, 1.06],
    grows: 0.72,
    stones: 3,
    oak: [
      [1, 0.95, 0.9],
      [1.25, 1.05, 0.8],
    ],
  },
  pinewood: {
    grass: [
      [58, 76, 42],
      [84, 92, 58],
    ],
    floor: [70, 56, 38],
    stone: [0.88, 0.9, 0.86],
    grows: 0.95,
    stones: 1,
    pine: [
      [0.72, 0.86, 0.84],
      [0.95, 1, 0.9],
    ],
  },
  marsh: {
    grass: [
      [78, 80, 42],
      [98, 90, 54],
    ],
    floor: [56, 56, 36],
    stone: [0.66, 0.68, 0.56],
    clay: 0.45,
    grows: 0.85,
    stones: 0.3,
    oak: [
      [1.15, 0.95, 0.7],
      [0.85, 0.85, 0.75],
    ],
    bush: [
      [1.5, 1.15, 0.7],
      [1, 1, 0.8],
    ],
  },
  golden: {
    grass: [
      [128, 108, 54],
      [156, 130, 76],
    ],
    floor: [116, 84, 44],
    stone: [1.16, 1.02, 0.8],
    grows: 0.92,
    stones: 1,
    oak: [
      [3.3, 1.55, 0.6],
      [2.9, 0.72, 0.5],
    ],
    pine: [
      [1.1, 1, 0.8],
      [1.25, 1.05, 0.8],
    ],
    bush: [
      [2.8, 1.2, 0.6],
      [1.7, 1.15, 0.7],
    ],
  },
  badland: {
    grass: [
      [142, 102, 66],
      [166, 118, 78],
    ],
    floor: [128, 92, 60],
    stone: [1.42, 0.9, 0.6],
    clay: 1,
    grows: 0.2,
    stones: 2.4,
    oak: [
      [1.8, 1.05, 0.7],
      [1.4, 1, 0.7],
    ],
    bush: [
      [2, 1.15, 0.7],
      [1.5, 1.05, 0.7],
    ],
  },
};

const PLAIN = [
  [1, 1, 1],
  [1, 1, 1],
];

/** A colour that differs by biome, blended at the borders. pick gets the look. Returns (x, z) => [r, g, b]. */
export function biomeColor(world, pick) {
  const parts = [0, 1, 2].map((c) => world.biomeValue((key) => pick(LOOKS[key])[c]));
  return (x, z) => parts.map((at) => at(x, z));
}

/** Colour for one plant. Blue above 2 means snow on the leaves, which the shader in plants.js draws. */
export function leafTint(world, { x, z, a, kind }) {
  const look = LOOKS[world.biomeAt(x, z)];
  const [one, other] = look[kind] || PLAIN;
  const luck = (a * 5.7) % 1;
  const bright = 0.8 + ((a * 7.3) % 1) * 0.4;
  const [r, g, b] = one.map((v, i) => (v + (other[i] - v) * luck) * bright);
  const frost = look.frost?.[kind] || 0;
  return [r * (1 + ((a * 3.1) % 1) * 0.16), g, frost ? 2 + frost * (0.6 + luck * 0.4) : b * 0.92];
}

const SIZE = 256;

/** A small picture of the whole map. colorAt gives four numbers from 0 to 1 for a place. */
function regionMap(colorAt) {
  const data = new Uint8Array(SIZE * SIZE * 4);
  const half = 1024;
  for (let j = 0; j < SIZE; j++) {
    for (let i = 0; i < SIZE; i++) {
      const c = colorAt((i + 0.5) * 8 - half, (j + 0.5) * 8 - half);
      data.set(
        c.map((v) => v * 255),
        (j * SIZE + i) * 4,
      );
    }
  }
  return Object.assign(new THREE.DataTexture(data, SIZE, SIZE), {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    needsUpdate: true,
  });
}

/** The tint of rock and soil, at half strength so that it can go above 1. Alpha = cracked clay. */
export function stoneMap(world) {
  const tint = biomeColor(world, (look) => look.stone);
  const clay = world.biomeValue((key) => LOOKS[key].clay || 0);
  return regionMap((x, z) => [...tint(x, z).map((v) => v / 2), clay(x, z)]);
}

/** Where special plants grow: red = marsh, green = badlands, blue = autumn hills, alpha = snow. */
export const wildMap = (world) =>
  regionMap((x, z) => ['marsh', 'badland', 'golden', 'snow'].map((key) => world.biomeShare(key, x, z)));
