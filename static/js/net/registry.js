// Objects that both browsers already have, because they come from the same code and the same battlefield seed.
// The network sends their number instead of their contents.
import * as config from '../sim/config.js';
import { DRONE } from '../sim/drones.js';
import { ESCORT } from '../sim/escorts.js';
import { CALLS } from '../sim/pings.js';

/** Every shared object of this battlefield, in the same order in every browser. */
export function sharedObjects(world) {
  const list = [];
  const seen = new Set();
  const add = (o, depth) => {
    if (!o || typeof o !== 'object' || ArrayBuffer.isView(o) || seen.has(o)) {
      return;
    }
    seen.add(o);
    list.push(o);
    if (depth > 0) {
      Object.values(o).forEach((v) => add(v, depth - 1));
    }
  };
  Object.keys(config)
    .sort()
    .forEach((k) => add(config[k], 6));
  [DRONE, ESCORT, CALLS].forEach((o) => add(o, 4));
  [world.hq, ...world.sites, ...world.villages, ...world.bases].forEach((o) => add(o, 0));
  world.node.forEach((o) => add(o, 0));
  world.trees.forEach((o) => add(o, 0));
  return list;
}

/** A number that differs when two browsers built different battlefields from the same seed. */
export function fingerprint(world) {
  let sum = world.trees.length * 31 + world.node.length + world.sites.length * 7;
  for (let i = 0; i < 60; i++) {
    const x = Math.sin(i * 12.9) * 1000;
    const z = Math.cos(i * 78.2) * 1000;
    sum = (sum * 33 + Math.round(world.heightAt(x, z) * 50)) % 1000003;
  }
  return sum;
}
