// World: driving over bridges. Finding the way onto the deck, keeping to the right on it, and not slipping off the side.
import { clamp } from './maths.js';
import { RAMP } from './world.js';

const LANE = 2.4; // metres right of the middle, so two vehicles can pass each other
const RAIL = 1.4; // the middle of a vehicle stays this far from the edge of the deck

export const bridgeMethods = {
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
};
