// Reinforcements that Goliath calls in: squads and gunships.
import { flat } from './geometry.js';
import { clamp } from '../world/maths.js';
import { EDGE } from '../world/world.js';

export const attackMethods = {
  /** A squad that drives in from one side. */
  sendSquad(at, list, far) {
    const world = this.world;
    const n = Math.max(2, Math.round(list.length * this.difficulty.count));
    const a = Math.random() * 6.28;
    let p = null;
    for (let i = 0; i < 12; i++) {
      p = world.spot(
        clamp(at.x + Math.cos(a + i) * far, -EDGE, EDGE),
        clamp(at.z + Math.sin(a + i) * far, -EDGE, EDGE),
        0,
        70,
      );
      if (flat(p, at) > far * 0.65 && this.tanks.every((t) => flat(p, t) > 260) && world.path(p, at).length) {
        break;
      }
    }
    const group = { alert: 240, last: { x: at.x, z: at.z }, goliath: true };
    for (let i = 0; i < n; i++) {
      const q = world.spot(p.x, p.z, 0, 45);
      const enemy = this.spawn(list[i % list.length], q.x, q.z, group);
      this.reportContact(enemy, 'radar', 30);
    }
  },

  sendGunships(n, at) {
    const a = Math.random() * 6.28;
    for (let i = 0; i < n; i++) {
      this.spawn(
        'gunship',
        clamp(at.x + Math.cos(a) * 750 + i * 16, -1000, 1000),
        clamp(at.z + Math.sin(a) * 750, -1000, 1000),
        { alert: 120, last: { x: at.x, z: at.z }, goliath: true },
      );
    }
  },
};
