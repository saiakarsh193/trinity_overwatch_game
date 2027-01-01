// What the host sends about each kind of object, how exactly, and what the others work out by themselves.
const words = (s) => s.trim().split(/\s+/);
const set = (s) => new Set(words(s));

/**
 * Kinds of object. only: the keys to send. except: send everything but these. timers: keys that run by themselves,
 * with their speed per second, so they are only sent when they jump.
 */
export const KINDS = {
  match: {
    only: set(`foes missiles crates marks pings smokes strikes over team drones finds homeDown laser mines supplyRun
      weather day hammer tanks ghost hawk units hold crew tasks gunPace goal wave wires sideJob laserJam split boss
      bossTimer siege remnant pad difficulty solids`),
    timers: {},
  },
  enemy: {
    only: set(`id type spec foe x y z yaw speed gunYaw gunPitch hp max r h track fired nose roll turnRate shield wards
      turrets exposed pulsedAt`),
    timers: { fired: 1 },
  },
  helper: {
    only: set('id kind type spec n x y z yaw speed gunYaw gunPitch hp max r h fired nose roll'),
    timers: { fired: 1 },
  },
  track: {
    only: set('eye tank radar age err x y z known fused live'),
    timers: { eye: 1, tank: 1, radar: 1, age: 1 },
  },
  player: {
    except: set('aim range over near on onAim noAssist'),
    timers: {
      mgCooldown: -1,
      launchTimer: -1,
      radarTimer: -1,
      smokeTimer: -1,
      safe: -1,
      reload: -1,
      wait: -1,
      last: 1,
      shot: 1,
    },
  },
  sector: { except: set('area group guard'), timers: {} },
  flag: { except: set('ringTimer calledAt'), timers: {} },
  missile: {
    only: set('x y z vx vy vz foe target guided air unit id'),
    timers: {},
  },
  wires: { except: set(''), timers: { left: -1 } },
  weather: { except: set('told strikeTimer windYaw'), timers: { left: -1 } },
  day: { except: set(''), timers: { t: 1 } },
  job: { except: set('list checkAt pushes'), timers: { t: -1 } },
  plain: { except: set('list'), timers: { life: -1, t: -1 } },
};

export const KIND_NAMES = Object.keys(KINDS);

/** Which kind an object is. key: where it was found. */
export function kindOf(o, key) {
  if (key === 'weather' || key === 'day' || key === 'wires' || key === 'flag') {
    return key;
  }
  if (key === 'sideJob' || key === 'supplyRun' || key === 'wave') {
    return 'job';
  }
  if (key === 'missiles') {
    return 'missile';
  }
  if (o.foe && o.spec) {
    return 'enemy';
  }
  if (o.kind === 'escort') {
    return 'helper';
  }
  if ('radar' in o && 'eye' in o) {
    return 'track';
  }
  if ('spare' in o && 'tilt' in o) {
    return 'player';
  }
  return 'letter' in o && 'site' in o ? 'sector' : 'plain';
}

/** Always sent whole instead of being followed by number, because the rules replace them all the time. */
export const WHOLE = set('laser p up push');

/** How exact a number is sent: it is rounded to 1 / this. */
const ROUGH = {
  vx: 10,
  vy: 10,
  vz: 10,
  speed: 10,
  hp: 10,
  rackTimer: 10,
  flareTimer: 10,
  airMissileTimer: 10,
  metres: 1,
  ammo: 1,
  alt: 10,
  floor: 10,
  loud: 10,
  hot: 10,
  raised: 1000,
  held: 1000,
  night: 1000,
  charge: 100,
};

const FINE = set('look tilt yaw gunYaw gunPitch turnRate nose roll rush');

/** Players need finer numbers than enemies: their own browser continues from them. */
const PLAYER_FINE = set('x y z vx vy vz speed hp heat recoil');

export function exactness(kind, key) {
  if (kind === 'player') {
    return FINE.has(key) ? 10000 : PLAYER_FINE.has(key) ? 1000 : ROUGH[key] || 100;
  }
  return ROUGH[key] || 100;
}

/** How far a timer may be off before it is sent again, in seconds. */
export const slack = (kind) => (kind === 'player' ? 0.015 : 0.3);

/** Keys that slide from one update to the next. Angles take the short way round. */
export const SLIDES = set('x y z yaw look tilt roll nose gunYaw gunPitch turnRate speed alt raised pulse');

export const ANGLES = set('yaw look gunYaw');

/** Sounds and messages meant for nobody else, or that only matter to the rules. */
export const PRIVATE_EVENTS = set('spawn');

/** Effects that play at their exact moment instead of together with the next update. */
export const EXACT_EVENTS = set('fire spark blast');
