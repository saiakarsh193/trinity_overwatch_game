// World: driving over bridges. Finding the way onto the deck, keeping to the right on it, and not slipping off the side.
import { clamp, lerp, smooth } from './maths.js';
import { CELL, HALF, N, RAMP } from './world.js';

const LANE = 2.4; // metres right of the middle, so two vehicles can pass each other
const RAIL = 1.4; // the middle of a vehicle stays this far from the edge of the deck
const SLAB = 0.9; // thickness of the deck, so the ground stays below it
const KERB = 0.45; // width of the railing's foot
const BESIDE = 1.5; // and the middle of one next to a bridge this far from its side

export const bridgeMethods = {
  /**
   * Fit the ground to a bridge: under the deck and ramps it stays below the concrete, and where a ramp ends it is level
   * with it over the whole width. Otherwise grass shows through the ramp and splits the road.
   */
  seatBridge(b) {
    b.ends = [-1, 1].map((end) => {
      const p = this.bridgePoint(b, end * (b.len / 2 + RAMP), 0);
      return this.heightAt(p.x, p.z);
    });
    const wide = b.hw + CELL * 1.5; // the grid points next to the concrete shape the ground under it
    const far = b.len / 2 + RAMP + CELL * 3;
    const cells = Math.ceil((far + wide) / CELL);
    const gi = Math.round((b.x + HALF) / CELL);
    const gj = Math.round((b.z + HALF) / CELL);
    for (let j = Math.max(0, gj - cells); j <= Math.min(N, gj + cells); j++) {
      for (let i = Math.max(0, gi - cells); i <= Math.min(N, gi + cells); i++) {
        const { along, side } = this.onBridgeAxes(b, { x: i * CELL - HALF, z: j * CELL - HALF });
        const past = Math.abs(along) - b.len / 2;
        const share = 1 - smooth(wide, wide + 8, Math.abs(side));
        if (past > RAMP + CELL * 3 || share === 0) {
          continue;
        }
        const k = j * (N + 1) + i;
        const ground = this.H[k];
        const end = b.ends[along > 0 ? 1 : 0];
        let fitted;
        if (past < 0) {
          fitted = Math.min(ground, b.y - SLAB);
        } else if (past < RAMP) {
          fitted = lerp(b.y - SLAB, end - 0.06, past / RAMP);
        } else {
          fitted = lerp(end, ground, smooth(RAMP + CELL, RAMP + CELL * 3, past));
        }
        this.H[k] = lerp(ground, fitted, share);
      }
    }
  },

  /** The bridge whose deck or ramps carry this point, as { bridge, along, side }, or null. along: 0 is the middle. */
  bridgeUnder(p) {
    for (const bridge of this.bridges) {
      const at = this.onBridgeAxes(bridge, p);
      if (Math.abs(at.side) <= bridge.hw && Math.abs(at.along) < bridge.len / 2 + RAMP) {
        return { bridge, ...at };
      }
    }
    return null;
  },

  onBridgeAxes(bridge, p) {
    const dx = p.x - bridge.x;
    const dz = p.z - bridge.z;
    return { along: dx * bridge.sin + dz * bridge.cos, side: dx * bridge.cos - dz * bridge.sin };
  },

  bridgePoint: (b, along, side) => ({
    x: b.x + b.sin * along + b.cos * side,
    z: b.z + b.cos * along - b.sin * side,
  }),

  /** Does the straight line run into water, or up the side of a deck? */
  lineBlocked(from, to, deepest) {
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const steps = Math.ceil(length / 2);
    let before = this.groundAt(from.x, from.z);
    for (let i = 1; i <= steps; i++) {
      const x = from.x + ((to.x - from.x) * i) / steps;
      const z = from.z + ((to.z - from.z) * i) / steps;
      const ground = this.groundAt(x, z);
      if (ground < -deepest || ground - before > 1.6) {
        return true;
      }
      before = ground;
    }
    return false;
  },

  /** Where to steer to reach the next way point: along the lane on a bridge, or round to its entrance from beside it. */
  steerPoint(from, to, deepest) {
    const here = this.bridgeUnder(from);
    if (here) {
      const { bridge, along } = here;
      const { along: goal, side } = this.onBridgeAxes(bridge, to);
      const overWater = Math.abs(goal) < bridge.len / 2 && Math.abs(side) < bridge.hw + 8;
      const further = overWater || this.bridgeUnder(to)?.bridge === bridge;
      const way = Math.sign(further ? goal - along : goal) || 1; // a point off the bridge: leave by the end on its side
      return this.bridgePoint(bridge, along + way * 14, -way * LANE);
    }
    const near = this.bridges.find((b) => Math.hypot(b.x - from.x, b.z - from.z) < b.len / 2 + 60);
    if (!near || !this.lineBlocked(from, to, deepest)) {
      return to;
    }
    const { along, side } = this.onBridgeAxes(near, from);
    const end = Math.sign(along) || 1;
    const entrance = near.len / 2 + RAMP;
    if (Math.abs(along) < entrance) {
      return this.bridgePoint(near, end * (entrance + 8), side); // beside the deck: first away from the water
    }
    if (this.onBridgeAxes(near, to).along * end > near.len / 2) {
      return to; // already across, no need to go back
    }
    return this.bridgePoint(near, end * (entrance - 2), end * LANE);
  },

  /** Railings: whoever is on a deck stays on it. Changes `to`. */
  keepOnDeck(from, to) {
    const here = this.bridgeUnder(from);
    if (!here || this.groundAt(from.x, from.z) - this.heightAt(from.x, from.z) < 0.6) {
      return;
    }
    const { bridge } = here;
    const { along, side } = this.onBridgeAxes(bridge, to);
    const most = bridge.hw - RAIL;
    if (Math.abs(side) > most) {
      Object.assign(to, this.bridgePoint(bridge, along, clamp(side, -most, most)));
    }
  },

  /**
   * Railings and side walls for a player's tank, as wide as its hull reaches with this yaw. They start where the ramp
   * leaves the ground, so it can still turn off the road there. Changes `to`, and says whether the tank touched one.
   */
  keepBetweenRails(from, to, yaw, halfWidth, halfLength) {
    for (const bridge of this.bridges) {
      const { along, side } = this.onBridgeAxes(bridge, to);
      const past = Math.abs(along) - bridge.len / 2;
      if (past > RAMP || Math.abs(side) > bridge.hw + halfLength) {
        continue;
      }
      const turned = yaw - bridge.yaw;
      const reach = Math.abs(Math.cos(turned)) * halfWidth + Math.abs(Math.sin(turned)) * halfLength;
      const inside = Math.abs(this.onBridgeAxes(bridge, from).side) <= bridge.hw;
      // how high the deck is above the bank or water right beside it
      const beside = this.bridgePoint(bridge, along, Math.sign(side || 1) * (bridge.hw + 1));
      const drop = this.deckHeight(bridge, along) - this.heightAt(beside.x, beside.z);
      const wall = clamp((drop - 0.5) / 0.7, 0, 1);
      if (wall === 0) {
        continue;
      }
      const limit = inside ? bridge.hw - (KERB + reach) * wall : bridge.hw + BESIDE * wall;
      if (inside ? Math.abs(side) > limit : Math.abs(side) < limit) {
        Object.assign(to, this.bridgePoint(bridge, along, Math.sign(side || 1) * Math.max(0, limit)));
        return true;
      }
    }
    return false;
  },
};
