// Host side: remembers where enemies were, so a distant player's aim is judged against what that player saw.
import { lerp } from '../world/maths.js';

const KEEP = 0.6; // seconds

export class Timeline {
  constructor(game) {
    this.game = game;
    this.past = []; // { time, at: Map of enemy -> [x, y, z] }, oldest first
    this.moved = [];
  }

  /** Remember this moment. */
  record() {
    const at = new Map();
    for (const e of this.game.foes) {
      at.set(e, [e.x, e.y, e.z]);
    }
    this.past.push({ time: this.game.time, at });
    while (this.past[0].time < this.game.time - KEEP) {
      this.past.shift();
    }
  }

  /** Put every enemy back to where it was at that time. `now` on the enemy keeps its real position for the guns' lead. */
  rewind(time) {
    const { past } = this;
    this.moved = [];
    const i = past.findIndex((p) => p.time > time);
    if (i <= 0) {
      return; // newer than anything remembered, or too long ago
    }
    const [a, b] = [past[i - 1], past[i]];
    const k = (time - a.time) / (b.time - a.time || 1);
    for (const e of this.game.alive) {
      const p = a.at.get(e);
      const q = b.at.get(e);
      if (p && q && (p[0] !== e.x || p[1] !== e.y || p[2] !== e.z)) {
        this.moved.push([e, e.x, e.y, e.z]);
        e.now = { x: e.x, y: e.y, z: e.z };
        e.x = lerp(p[0], q[0], k);
        e.y = lerp(p[1], q[1], k);
        e.z = lerp(p[2], q[2], k);
      }
    }
  }

  restore() {
    for (const [e, x, y, z] of this.moved) {
      Object.assign(e, { x, y, z, now: null });
    }
    this.moved = [];
  }
}
