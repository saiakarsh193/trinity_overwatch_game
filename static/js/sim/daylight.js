// Day and night. In the dark everyone sees less, players most of all, unless they use the thermal camera.
import { NIGHT, TIME_CHOICES } from './config.js';
import { lerp, smooth } from '../world/maths.js';

const FIXED = { day: 0, dusk: 0.5, night: 1 };
const WARNING = 20; // seconds

/** How far into the night it is, 0 (day) to 1 (night), at a moment of the cycle. 0.5 is dusk or dawn. */
function nightAt(t) {
  const { day, change, night } = NIGHT;
  if (t < day) {
    return 0;
  }
  if (t < day + change) {
    return (t - day) / change;
  }
  return t < day + change + night ? 1 : 1 - (t - day - change - night) / change;
}

export const daylightMethods = {
  /** choice: a key of TIME_CHOICES. */
  startDay(choice = 'day') {
    const kind = TIME_CHOICES[choice] ? choice : 'day';
    this.day = { cycles: kind === 'cycle', t: NIGHT.start, night: FIXED[kind] ?? 0, warned: false };
  },

  updateDay(dt) {
    const { day } = this;
    if (!day.cycles) {
      return;
    }
    const nightfall = NIGHT.day + NIGHT.change / 2;
    day.t += dt;
    if (day.t >= NIGHT.day + NIGHT.night + 2 * NIGHT.change) {
      day.t = 0;
      day.warned = false;
    }
    if (!day.warned && day.t > nightfall - WARNING) {
      day.warned = true;
      this.note('Night is falling. Use thermal, Y / △ or R', 'both', 'warn');
    }
    day.night = nightAt(day.t);
  },

  /** 0 in daylight and at dusk, 1 in full darkness. */
  darkness() {
    return smooth(0.5, 0.95, this.day.night);
  },

  /** Share of the normal distance this player notices enemies at, from the weather, the dark and the thermal camera. */
  sightOf(unit) {
    if (unit.thermal) {
      return this.weather.thermal;
    }
    return this.weather.sight * lerp(1, NIGHT.sight, this.darkness());
  },

  /** The same for enemies. They lose less in the dark than players without the thermal camera. */
  enemySight() {
    return this.weather.sight * lerp(1, NIGHT.enemySight, this.darkness());
  },
};
