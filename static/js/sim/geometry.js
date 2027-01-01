// Vector and angle helpers. Yaw 0 looks along +z, y is up, distances are in metres.
import { FLARE } from './config.js';
import { clamp, wrap } from '../world/maths.js';

export const G = 9.8;

export const V3 = (x = 0, y = 0, z = 0) => ({ x, y, z });

export const sub = (a, b) => V3(a.x - b.x, a.y - b.y, a.z - b.z);

export const len = (a) => Math.hypot(a.x, a.y, a.z);

export const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Seconds until a missile reaches its target if both keep their course. Infinity while it is not getting closer. */
export function secondsToHit(missile, target) {
  const gap = sub(target, missile);
  const distance = len(gap) || 1;
  const closing =
    ((missile.vx - target.vx) * gap.x +
      (missile.vy - (target.vy || 0)) * gap.y +
      (missile.vz - target.vz) * gap.z) /
    distance;
  return closing > 5 ? distance / closing : Infinity;
}

/** Is now the moment to drop flares against this missile? */
export function flaresWork(missile, target) {
  const left = secondsToHit(missile, target);
  return left <= FLARE.early && left >= FLARE.late;
}

export const dirOf = (yaw, pitch) =>
  V3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));

export const turnTo = (a, b, step) => a + clamp(wrap(b - a), -step, step);

export const approach = (a, b, k) => a + (b - a) * k;

export const pick = (a) => a[Math.floor(Math.random() * a.length)];
