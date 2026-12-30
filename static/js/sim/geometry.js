// Vector and angle helpers. Yaw 0 looks along +z, y is up, distances are in metres.
import { clamp, wrap } from '../world/maths.js';

export const G = 9.8;

export const V3 = (x = 0, y = 0, z = 0) => ({ x, y, z });

export const sub = (a, b) => V3(a.x - b.x, a.y - b.y, a.z - b.z);

export const len = (a) => Math.hypot(a.x, a.y, a.z);

export const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export const dirOf = (yaw, pitch) =>
  V3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));

export const turnTo = (a, b, step) => a + clamp(wrap(b - a), -step, step);

export const approach = (a, b, k) => a + (b - a) * k;

export const pick = (a) => a[Math.floor(Math.random() * a.length)];
