// The ping wheel: hold D-pad down (or G), pick a call with the aim stick, let go to send it to the team.
import { PING_LASTS } from './config.js';
import { V3 } from './geometry.js';

/** A press shorter than this is a tap: it marks what the player is looking at. */
const HOLD = 0.25;

/** Four calls, clockwise from the top. say: the message the others get. at: where the marker goes. */
export const CALLS = [
  { id: 'attack', name: 'Attack this', say: 'attack this', at: 'aim' },
  { id: 'help', name: 'Help me', say: 'help me', at: 'self' },
  { id: 'meet', name: 'Meet here', say: 'meet here', at: 'aim' },
  { id: 'back', name: 'Fall back', say: 'fall back', at: 'base' },
];

export const pingMethods = {
  /** Runs before the vehicle reads its buttons: a hold opens the wheel, a tap is handed on when the button comes up. */
  updateWheel(unit, input, dt) {
    if (unit.hp <= 0) {
      unit.wheel = null;
      return;
    }
    if (input.hit.order && !unit.cards.open) {
      unit.wheel = { held: 0, pick: -1, mouse: [0, 0] };
      input.hit.order = false;
    }
    const { wheel } = unit;
    if (!wheel) {
      return;
    }
    if (!input.down.order) {
      unit.wheel = null;
      if (wheel.held < HOLD) {
        input.hit.order = true;
      } else if (wheel.pick >= 0) {
        this.ping(unit, CALLS[wheel.pick]);
      }
      return;
    }
    wheel.held += dt;
    wheel.open = wheel.held >= HOLD;
    if (wheel.open) {
      this.turnWheel(wheel, input);
      input.aim = [0, 0]; // the view stays still while choosing
      input.mouse = null;
    }
  },

  turnWheel(wheel, input) {
    const { mouse } = wheel;
    mouse[0] += input.mouse?.[0] || 0;
    mouse[1] += input.mouse?.[1] || 0;
    const byStick = Math.hypot(...input.aim) > 0.5;
    if (!byStick && Math.hypot(...mouse) < 30) {
      return;
    }
    const [x, y] = byStick ? input.aim : mouse;
    wheel.pick = Math.abs(y) >= Math.abs(x) ? (y < 0 ? 0 : 2) : x > 0 ? 1 : 3;
    wheel.mouse = [0, 0];
  },

  /** Mark the locked or aimed-at enemy, or the ground in view. */
  markView(unit) {
    const target = unit.lock || unit.over;
    this.mark(unit.kind, target ? V3(target.x, target.y, target.z) : this.lookingAt(unit));
  },

  /** Put the call on everyone's screen and map. Each player has one at a time. */
  ping(unit, call) {
    const target = call.id === 'attack' ? unit.lock || unit.over : null;
    const place = call.at === 'self' ? unit : call.at === 'base' ? this.nearestFriendlyBase(unit).site : null;
    const spot = target || place || this.lookingAt(unit);
    const follow = target?.foe ? target : call.at === 'self' ? unit : null;
    this.pings = this.pings.filter((p) => p.by !== unit.kind);
    this.pings.push({
      by: unit.kind,
      call,
      follow,
      p: V3(spot.x, spot.y ?? Math.max(0, this.world.groundAt(spot.x, spot.z)), spot.z),
      life: PING_LASTS,
    });
    this.emit('ping', { u: unit });
    for (const mate of this.units) {
      if (mate !== unit) {
        this.note(`${this.name(unit)}: ${call.say}`, mate.kind, call.id === 'help' ? 'alert' : 'good');
      }
    }
  },

  /** The ground in the middle of a player's view. */
  lookingAt(unit) {
    const { eye, dir } = this.view(unit);
    const distance = Math.min(1900, this.world.castRay(eye, dir, 1900) ?? 1900);
    return V3(eye.x + dir.x * distance, eye.y + dir.y * distance, eye.z + dir.z * distance);
  },

  /** Calls follow what they point at and fade after a while, or when their target is gone. */
  updatePings(dt) {
    for (const ping of this.pings) {
      ping.life -= dt;
      if (ping.follow?.hp > 0) {
        const { x, y, z } = ping.follow;
        ping.p = V3(x, y, z);
      } else if (ping.follow) {
        ping.life = 0;
      }
    }
    this.pings = this.pings.filter((ping) => ping.life > 0);
  },
};
