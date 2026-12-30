// Weather that changes during the match. It treats both sides the same: whatever hides an enemy also hides you.
import { SHIFT, WEATHER } from './config.js';
import { V3 } from './geometry.js';
import { clamp, lerp } from '../world/maths.js';

const FORECAST = 20; // seconds of warning before a change
const NUMBERS = ['sight', 'thermal', 'laser', 'wind', 'mud', 'fog', 'rain', 'dark'];
const CHARGE = 7; // seconds a helicopter can stay high in a storm before lightning hits it

const seconds = ([from, to]) => from + Math.random() * (to - from);

export const weatherMethods = {
  /** choice: a kind from WEATHER to keep all match, or 'changing'. */
  startWeather(choice = 'clear') {
    const kind = WEATHER[choice] ? choice : 'clear';
    this.weather = {
      kind,
      next: null,
      left: choice === 'changing' ? 75 : Infinity,
      told: false,
      charge: 0, // how close the helicopter is to being struck, 0 to 1
      strikeTimer: 5,
      windYaw: Math.random() * 6.28,
      push: V3(), // wind on the helicopter now, in m/s
      ...Object.fromEntries(NUMBERS.map((k) => [k, WEATHER[kind][k]])),
    };
  },

  updateWeather(dt) {
    const weather = this.weather;
    weather.left -= dt;
    if (weather.left < FORECAST && !weather.next) {
      const odds = WEATHER[weather.kind].next;
      weather.next = odds[Math.floor(Math.random() * odds.length)];
      this.tip(WEATHER[weather.next].forecast, 'both', weather.next === 'clear' ? 'good' : 'warn');
    }
    if (weather.left <= 0) {
      weather.kind = weather.next;
      weather.next = null;
      weather.left = seconds(WEATHER[weather.kind].lasts);
    }
    this.blendWeather(dt);
    this.blowWind(dt);
    this.updateLightning(dt);
  },

  /** Every number slides to its new value over SHIFT seconds. */
  blendWeather(dt) {
    const weather = this.weather;
    const goal = WEATHER[weather.kind];
    for (const k of NUMBERS) {
      const full = Math.max(...Object.values(WEATHER).map((w) => w[k]));
      const step = (full * dt) / SHIFT;
      weather[k] += clamp(goal[k] - weather[k], -step, step);
    }
  },

  /** Gusts come and go, and the wind slowly turns. */
  blowWind(dt) {
    const weather = this.weather;
    const t = this.time;
    weather.windYaw += Math.sin(t * 0.05) * 0.03 * dt;
    const gust = 0.55 + 0.3 * Math.sin(t * 0.7) + 0.25 * Math.sin(t * 1.9 + 1);
    weather.push.x = Math.sin(weather.windYaw) * weather.wind * gust;
    weather.push.z = Math.cos(weather.windYaw) * weather.wind * gust;
  },

  /** Storms: bolts around the map, and one for a helicopter that stays high for too long. */
  updateLightning(dt) {
    const weather = this.weather;
    const heli = this.hawk;
    const storm = weather.kind === 'storm' && weather.dark > 0.8;
    const high = storm && heli.hp > 0 && heli.alt > WEATHER.storm.ceiling;
    weather.charge = clamp(weather.charge + (high ? dt / CHARGE : -dt / 3), 0, 1);
    if (weather.charge >= 1) {
      weather.charge = 0;
      this.emit('lightning', { p: V3(heli.x, heli.y, heli.z), hit: true });
      this.hurt(heli, WEATHER.storm.bolt, null);
      this.note('Struck by lightning. Fly lower in storms', 'hawk', 'warn');
    }
    if (storm && (weather.strikeTimer -= dt) <= 0) {
      weather.strikeTimer = 4 + Math.random() * 9;
      const near = this.units[Math.floor(Math.random() * this.units.length)];
      const a = Math.random() * 6.28;
      const d = 350 + Math.random() * 600;
      const p = V3(near.x + Math.cos(a) * d, 0, near.z + Math.sin(a) * d);
      p.y = Math.max(0, this.world.groundAt(p.x, p.z));
      this.emit('lightning', { p });
    }
  },

  /** How far the helicopter's laser reaches now, in metres. */
  laserReach() {
    return this.weather.laser;
  },

  /** Rain softens the ground: tanks lose speed there, but not on roads. */
  mudSlows(onRoad) {
    return onRoad ? 1 : lerp(1, 0.78, this.weather.mud);
  },
};
