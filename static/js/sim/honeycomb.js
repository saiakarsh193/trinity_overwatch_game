// Divides the map into areas made of hexagon tiles, one area per site. Used by the rules, the maps and the borders.
import { flat } from './geometry.js';
import { EDGE } from '../world/world.js';

const TILE = 120; // metres from the middle of a tile to a corner
const ROW = Math.sqrt(3) * TILE;

/** Neighbour across each side, starting at the side facing 30 degrees. */
const SIDES = [
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1],
];

/** One number per tile: this runs for every vehicle on every step. */
const keyOf = (q, r) => (q + 512) * 1024 + r + 512;

const corner = (tile, i) => {
  const angle = (i * Math.PI) / 3;
  return [tile.x + Math.cos(angle) * TILE, tile.z + Math.sin(angle) * TILE];
};

/** Column and row of the tile a point is in. */
function tileAt(p) {
  const q = p.x / (1.5 * TILE);
  const r = p.z / ROW - q / 2;
  const s = -q - r;
  let tileQ = Math.round(q);
  let tileR = Math.round(r);
  const errorQ = Math.abs(tileQ - q);
  const errorR = Math.abs(tileR - r);
  const errorS = Math.abs(Math.round(s) - s);
  if (errorQ > errorR && errorQ > errorS) {
    tileQ = -tileR - Math.round(s);
  } else if (errorR > errorS) {
    tileR = -tileQ - Math.round(s);
  }
  return keyOf(tileQ, tileR);
}

/** Which site is nearest to a point, as an index. */
const nearest = (sites, p) =>
  sites.reduce((best, site, i) => (flat(site, p) < flat(sites[best], p) ? i : best), 0);

/**
 * Give every tile to its nearest site.
 * areas: for each site its outline, as corners [x, z, isMapEdge], its tiles, and a clear spot for its name.
 * ownerAt: index of the site whose area a point is in.
 */
export function honeycomb(sites) {
  const tiles = new Map();
  const span = Math.ceil(EDGE / TILE);
  for (let q = -span; q <= span; q++) {
    for (let r = -2 * span; r <= 2 * span; r++) {
      const tile = { q, r, x: 1.5 * TILE * q, z: ROW * (r + q / 2) };
      tile.corners = SIDES.map((_, i) => corner(tile, i));
      if (Math.max(Math.abs(tile.x), Math.abs(tile.z)) < EDGE) {
        tile.owner = nearest(sites, tile);
        tiles.set(keyOf(q, r), tile);
      }
    }
  }
  sites.forEach((site, i) => {
    const own = tiles.get(tileAt(site));
    if (own) {
      own.owner = i;
    }
  });
  const areas = sites.map((site, i) => {
    const own = [...tiles.values()].filter((t) => t.owner === i);
    return { tiles: own, outline: outlineOf(own, tiles), label: labelSpot(own, site) };
  });
  /** Metres from a point outside an area to the nearest tile of it, roughly. */
  const distanceTo = (area, p) => Math.min(...area.tiles.map((t) => flat(t, p))) - ROW / 2;
  return { areas, distanceTo, ownerAt: (p) => tiles.get(tileAt(p))?.owner ?? nearest(sites, p) };
}

/** Walk round the outside of a group of tiles. */
function outlineOf(own, tiles) {
  const id = ([x, z]) => `${Math.round(x)},${Math.round(z)}`;
  const sides = new Map(); // start corner -> side
  for (const tile of own) {
    SIDES.forEach(([dq, dr], i) => {
      const next = tiles.get(keyOf(tile.q + dq, tile.r + dr));
      if (next?.owner !== tile.owner) {
        const from = tile.corners[i];
        sides.set(id(from), { from, to: id(tile.corners[(i + 1) % 6]), isMapEdge: !next });
      }
    });
  }
  let longest = [];
  while (sides.size) {
    const loop = [];
    let at = sides.keys().next().value;
    while (sides.has(at)) {
      const side = sides.get(at);
      sides.delete(at);
      loop.push([...side.from, side.isMapEdge]);
      at = side.to;
    }
    if (loop.length > longest.length) {
      longest = loop;
    }
  }
  return longest;
}

/** A tile near the middle of the area where the name and the line under it do not cover the base. */
function labelSpot(own, site) {
  const middle = {
    x: own.reduce((sum, t) => sum + t.x, 0) / own.length,
    z: own.reduce((sum, t) => sum + t.z, 0) / own.length,
  };
  const inside = own.filter((t) => Math.abs(t.x) < 820 && Math.abs(t.z) < 850);
  const free = inside.filter((t) => t.z - site.z > 100 || site.z - t.z > 330 || Math.abs(t.x - site.x) > 330);
  const [best] = [...(free.length ? free : own)].sort((a, b) => flat(a, middle) - flat(b, middle));
  return { x: best.x, z: best.z };
}
