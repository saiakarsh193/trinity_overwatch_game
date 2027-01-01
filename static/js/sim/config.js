// Every balance number: ranges, vehicles, enemies, bases, difficulty and operation length.

/** Every ground enemy detects the Ghost at once within `near` metres of its hull, and after `seconds` within `far`.
 * Being spotted or using a weapon gives it away: for `heardFor` seconds they detect it at once within `heard`. Aircraft and scenery never do. */
export const STEALTH = {
  near: 25,
  far: 35,
  seconds: 2,
  heard: 70,
  heardFor: 10,
};

/** How far each player weapon reaches, in metres. Shells and bullets stop there. heavyMg: the Ghost's machine gun. missile: the tank's laser-guided missiles, measured from the tank. */
export const RANGE = { hawk: 400, mg: 120, cannon: 480, heavyMg: 85, rocket: 450, missile: 450 };

/** Muzzle speeds in m/s. Slow enough to see rounds arc; the guns elevate and lead by themselves, so the crosshair still marks the hit. */
export const SPEED = { hawk: 430, mg: 400, cannon: 230, heavyMg: 440, rocket: 190 };

export const CEILING = 450;

/** The helicopter. speed, climb: m/s. */
/** speed, climb: top speeds in m/s. It gets to `cruise` quickly, and gains only `push` m/s every second above that. */
export const HELICOPTER = { hp: 600, speed: 66.7, cruise: 50, push: 4, climb: 22 };

/**
 * The players' guns. every: seconds between rounds. heat: added by each round, the gun stops at 1 and `cool` is lost every
 * second. jam: seconds it stops for. splash: metres.
 */
export const GUNS = {
  hawk: { dmg: 11, every: 0.1, splash: 1.6, rounds: 700 },
  mg: { dmg: 9, every: 0.1, heat: 0.055, cool: 0.28, jam: 1.6 },
  cannon: { dmg: 230, every: 2.7, splash: 5 },
  heavyMg: { dmg: 4.05, every: 0.067, heat: 0.0283, cool: 0.2, jam: 1.4 },
};

/** The tank's laser-guided missile. fused: times the damage if both sensors see the target. near: share that others within `splash` metres take. */
export const GUIDED = { dmg: 1050, fused: 1.5, near: 0.6, splash: 13 };

/** How far players see enemies, in metres, plain and zoomed in. */
export const SIGHT = { hawk: [720, 1700], tank: [480, 1100] };

/** Smoke of both player tanks. r: metres. life, every: seconds. */
export const SMOKE = { r: 24, life: 10, every: 20 };

/** Radar pulses. every: seconds. range: metres. targets: how far the Ghost's finds jammers and SAM launchers. */
export const RADAR = {
  hammer: { every: 16, range: 950 },
  ghost: { every: 10, range: 600, targets: 1330 },
};

/** Health repaired a second. beside: a helicopter hovering low by a tank. Captured bases are slower, see OUTPOST_RATE. */
export const REPAIR = { tank: 40, hawk: 45, beside: 26 };

/** Laser: seconds on target until it is ready. Twice as fast if both sensors see the target. */
export const LASER = { time: 1.3 };

/**
 * Driving, as shares of a tank's top speed. rush: extra after a few seconds without shooting. mud, forest, wade and swim:
 * what is left in full mud, thick woods, the deepest water, and for the floating Ghost. Climbs up to `small` (metres up
 * per metre forward) cost little, `steepest` is the limit, and `slowest` is always left.
 */
export const DRIVE = {
  rush: 0.4,
  road: 1.25,
  track: 1.12,
  mud: 0.78,
  forest: 0.68,
  wade: 0.45,
  swim: 0.75,
  small: 0.35,
  steepest: 1.5,
  slowest: 0.32,
};

/** The escort tank. back: seconds until a lost one is replaced. heal: health a second when out of a fight. */
export const ESCORT = {
  cannon: {
    name: 'Escort',
    hp: 300,
    r: 2.7,
    h: 1.4,
    back: 120,
    heal: 5,
    gun: { land: 1, kind: 'cannon', dmg: 45, every: 6.5, range: 360, v: 300, spread: 0.006, air: 0 },
  },
};

/** The drone that flies with the helicopter. speed: m/s. back and heal as for the escort. */
export const DRONE = {
  name: 'Drone',
  air: true,
  hp: 90,
  speed: 64,
  back: 75,
  heal: 3,
  gun: {
    kind: 'mg',
    dmg: 3,
    every: 0.13,
    range: 300,
    v: 440,
    spread: 0.014,
    burst: [6, 1.7],
    air: 1,
    land: 1,
  },
};

/**
 * Supply crates at home and at captured bases. every: seconds until a base has a new one. repair: share of full health.
 * base: a crate does nothing within this many metres of where it came from. loose: most that can lie around elsewhere.
 */
export const CRATE = { every: 25, repair: 0.5, base: 70, loose: 3 };

/** Crates on a parachute, anywhere on the map. every, lasts: seconds, `lasts` counts from the landing. height: metres it starts at. fall: m/s. */
export const DROP = { every: 60, lasts: 60, height: 160, fall: 8 };

/**
 * How much each upgrade gives. Shares are added (0.2 is 20% more), except `cannon`, `loader` and `cooling`, which are the
 * share of time or heat that is left. repair, medic: health a second, `repairTo` is where repairs stop. radar, flares, quiet: seconds.
 */
export const UPGRADE = {
  armour: 0.2,
  engine: 0.12,
  rotor: 0.1,
  repair: 9,
  repairTo: 0.6,
  smoke: 0.15,
  cannon: 0.85,
  loader: 0.75,
  warhead: 0.2,
  rounds: 0.15,
  cooling: 0.67,
  radar: 10,
  seeker: 2,
  quiet: 4,
  laser: 0.4,
  flares: 8,
  medic: 14,
};

/**
 * What hidden finds give. armour: with a Ghost in play, instead of an escort. pace: share of time left between shots.
 * missiles, rounds and heat: the weapons cache, heat being the share left for the Ghost's gun. coffee: how much sooner things are ready.
 */
export const REWARD = { armour: 0.15, pace: 0.8, missiles: 1, rounds: 300, heat: 0.922, coffee: 0.3 };

/** Bonus objectives. fast: seconds. fused, missiles: how many enemies. */
export const BONUS = { fast: 480, fused: 5, missiles: 4 };

/** Side jobs, in seconds: until the first, between them, and how long each stays open. */
export const SIDE_JOB = { first: 130, every: 170, scouts: 240, convoy: 260 };

/** Seconds a ping stays on screen. */
export const PING_LASTS = 15;

/** Enemy sight is multiplied by one of these while they are not alarmed, by `awake` once they are, and by `loud` while you shoot. low and high: the helicopter under 14 m and over 60 m. */
export const NOTICE = {
  low: 0.55,
  middle: 0.9,
  high: 1.15,
  parked: 0.65,
  moving: 0.85,
  awake: 1.15,
  loud: 1.25,
};

/** Tank's anti-air missile. Lock and reload in seconds. */
export const AIR = { range: 900, lock: 1, dmg: 520, reload: 14, max: 4 };

/** Small missile of the Ghost and the helicopter. It flies straight, needs no laser. From the Ghost it destroys a jammer or SAM launcher in one hit. load: seconds each. max: how many the helicopter carries. */
export const SMALL_MISSILE = { dmg: 260, splash: 5, wait: 0.8, load: 7, max: 4 };

/** Player tanks. turn, aim: hull and turret speed. load: seconds per missile. rack: missiles carried. */
export const TANKS = {
  hammer: {
    hp: 1000,
    speed: 22,
    back: 12,
    turn: 1.6,
    pull: 1.15,
    aim: 2.1,
    r: 3.3,
    h: 1.6,
    load: 15,
    rack: 4,
    v: SPEED.cannon,
    range: RANGE.cannon,
    high: 3.7,
  },
  ghost: {
    hp: 600,
    speed: 32,
    back: 18,
    turn: 2.5,
    pull: 1.7,
    aim: 4,
    r: 2.6,
    h: 1.3,
    load: SMALL_MISSILE.load,
    rack: 3,
    v: SPEED.rocket,
    range: RANGE.rocket,
    high: 3,
  },
};

/** Capturing a base: seconds the tank has to hold the ring. slip: how fast the flag drops when nobody holds it, compared with raising it. */
export const CAPTURE = { seconds: 15, slip: 0.6 };

/** Hacking a radio tower: match `wires` within `seconds`, at most `reach` metres away. penalty: share of full health everyone loses on a mistake. */
export const HACK = { wires: 6, seconds: 12, penalty: 0.5, reach: 14 };

/** Outside watched sectors, the maps only show this many metres around each player. Radar pulses add enemies for `pulse` seconds. */
export const MAP_SIGHT = { hawk: 250, hammer: 125, ghost: 125, pulse: 26 };

/** How deep the Ghost sits in the water, in metres. It floats, so it can cross anywhere. */
export const FLOAT = 0.9;

/** Deepest water a tank can drive into, in metres. The turret stays above it. */
export const WADE = 2.2;

/** Multipliers on the enemy numbers below. rate: time between shots, so higher is slower. goliath: added to its speed in m/s. */
export const DIFFICULTY = {
  easy: { name: 'Easy', hp: 0.75, dmg: 0.585, aim: 2, react: 2, rate: 2.85, count: 0.75, goliath: 0 },
  medium: { name: 'Medium', hp: 1.1, dmg: 0.755, aim: 1.2, react: 1.2, rate: 1.9, count: 1, goliath: 0 },
  hard: { name: 'Hard', hp: 1.25, dmg: 1.105, aim: 0.85, react: 0.8, rate: 1.6, count: 1.25, goliath: 2 },
  brutal: { name: 'Brutal', hp: 1.35, dmg: 1.56, aim: 0.6, react: 0.5, rate: 1.35, count: 1.5, goliath: 4 },
  doomed: {
    name: 'You ain’t winning',
    hp: 1.6,
    dmg: 2,
    aim: 0.42,
    react: 0.3,
    rate: 1.1,
    count: 2,
    goliath: 6,
  },
};

/** How many more enemies there are with a Ghost in play. */
export const TRIO = 1.05;

/** Name and number of bases. */
export const LENGTH = { short: ['Short', 3], standard: ['Standard', 5], long: ['Long', 7] };

/** Seconds one kind of weather takes to turn into the next. */
export const SHIFT = 14;

/** Seconds of warning before the weather or the time of day changes. */
export const FORECAST = 20;

/**
 * Weather. sight, thermal: share of normal sight distance, thermal being the heat camera every player has.
 * laser: reach in metres. wind: push on the helicopter in m/s. mud: 0 to 1, slows tanks off the road.
 * fog, rain, dark: 0 to 1, how it looks. lasts: seconds, from and to. next: what can follow.
 */
export const WEATHER = {
  clear: {
    name: 'Clear',
    forecast: 'Clear skies coming',
    sight: 1,
    thermal: 1,
    laser: 2000,
    wind: 0,
    mud: 0,
    fog: 0,
    rain: 0,
    dark: 0,
    lasts: [90, 150],
    next: ['fog', 'rain', 'rain'],
  },
  fog: {
    name: 'Fog',
    forecast: 'Fog coming. The laser only reaches 600 m',
    sight: 0.42,
    thermal: 0.65,
    laser: 600,
    wind: 0,
    mud: 0,
    fog: 1,
    rain: 0,
    dark: 0.25,
    lasts: [75, 120],
    next: ['clear', 'clear', 'rain'],
  },
  rain: {
    name: 'Rain',
    forecast: 'Rain coming. Tanks are slower off the road',
    sight: 0.8,
    thermal: 0.85,
    laser: 1400,
    wind: 3,
    mud: 0.7,
    fog: 0.25,
    rain: 0.6,
    dark: 0.6,
    lasts: [70, 110],
    next: ['storm', 'storm', 'clear'],
  },
  storm: {
    name: 'Storm',
    forecast: 'Storm coming. Lightning above 120 m',
    sight: 0.62,
    thermal: 0.72,
    laser: 950,
    wind: 13,
    mud: 1,
    fog: 0.45,
    rain: 1,
    dark: 1,
    ceiling: 120, // metres above the ground, higher draws lightning
    bolt: 130, // damage
    charge: 7, // seconds up there until it hits
    lasts: [70, 110],
    next: ['rain', 'clear', 'clear'],
  },
};

/** What the lobby offers: weather that changes, or one kind all match. */
export const WEATHER_CHOICES = {
  changing: 'Changing',
  ...Object.fromEntries(Object.entries(WEATHER).map(([k, w]) => [k, w.name])),
};

/** Time of day in the lobby. The cycle starts in daylight. */
export const TIME_CHOICES = { cycle: 'Dynamic', day: 'Day', dusk: 'Dusk', night: 'Night' };

/**
 * The cycle in seconds: daylight, each change between the two, night, and where a match starts in it.
 * sight, enemySight: share of normal sight left in the dark.
 */
export const NIGHT = {
  day: 200,
  change: 60,
  night: 170,
  start: 60,
  sight: 0.32,
  enemySight: 0.7,
};

/** Supply runs. slower: how much each lost run slows a sector's fire. most: lost runs that count. */
export const SUPPLY = {
  first: 95,
  every: 130,
  slower: 0.04,
  most: 3,
  trucks: ['technical', 'truck', 'truck'],
};

/** What makes a sector special, told to players when they enter. */
export const TWISTS = {
  mines: 'Minefield. Watch for red lights',
  fuel: 'Fuel tanks here. Shoot them to blow up enemies',
  nest: 'Drone nest here. Destroy it early',
  decoys: 'Decoy tanks here. They show no heat in thermal',
};

/** Mines. least, most: share of a tank's health one takes. reach: metres. */
export const MINE = { count: 18, reach: 3.6, least: 0.03, most: 0.05 };

/** Flags: how close a tank must stay to raise one, in metres. */
export const ZONE = 58;

/**
 * Attack waves on home base: one for each captured sector, in this order. A wave comes in several pushes, each from
 * another side if the roads allow it. Squads are scaled by difficulty. after: seconds into the wave a push sets off at
 * the latest; it comes sooner if everything before it is destroyed.
 * start, later: metres from home by road, for pushes that set off at once and for the ones after them.
 * pace: top speed in m/s, so a push stays together. reach: metres from home at which repairs there stop.
 * gap: metres it starts away from the tanks, if it can. apart: metres between the starts of two pushes, if possible.
 * hunt: gun trucks and armoured cars leave the road to attack a player this close.
 * tough, fire: health and time between shots, compared to the same vehicle elsewhere.
 * trio: how much bigger squads are with a Ghost in play.
 * capture: seconds a wave has to stay at home base to take it, which loses the match.
 * farthest: vehicles with a longer way home than this many steps (about 14 m each) stay behind.
 */
export const WAVE = {
  start: 900,
  later: 650,
  pace: 8,
  reach: 75,
  gap: 300,
  apart: 260,
  hunt: 280,
  tough: 1.2,
  fire: 0.8,
  trio: 1.25,
  capture: 60,
  farthest: 110,
};
export const WAVES = [
  [
    { after: 0, squad: ['tank', 'apc', 'tank', 'technical', 'apc'], gunships: 0 },
    { after: 30, squad: ['tank', 'technical', 'tank', 'apc'], gunships: 0 },
    { after: 65, squad: ['tank', 'tank', 'apc'], gunships: 0 },
  ],
  [
    { after: 0, squad: ['tank', 'tank', 'apc', 'technical'], gunships: 0 },
    { after: 0, squad: ['tank', 'apc', 'tank', 'technical'], gunships: 0 },
    { after: 40, squad: ['tank', 'aaa', 'tank', 'apc'], gunships: 1 },
    { after: 75, squad: ['tank', 'tank', 'apc'], gunships: 0 },
  ],
  [
    { after: 0, squad: ['tank', 'tank', 'aaa', 'tank', 'apc'], gunships: 0 },
    { after: 0, squad: ['tank', 'apc', 'tank', 'technical'], gunships: 0 },
    { after: 40, squad: ['heavy', 'tank', 'tank', 'apc'], gunships: 1 },
    { after: 75, squad: ['tank', 'tank', 'apc'], gunships: 0 },
  ],
  [
    { after: 0, squad: ['heavy', 'tank', 'aaa', 'tank', 'apc'], gunships: 1 },
    { after: 0, squad: ['tank', 'tank', 'apc', 'technical'], gunships: 0 },
    { after: 40, squad: ['heavy', 'tank', 'aaa', 'tank', 'apc', 'apc'], gunships: 1 },
    { after: 80, squad: ['tank', 'tank', 'apc'], gunships: 0 },
  ],
  [
    { after: 0, squad: ['heavy', 'tank', 'aaa', 'tank', 'apc'], gunships: 1 },
    { after: 0, squad: ['tank', 'tank', 'tank', 'apc', 'technical'], gunships: 0 },
    { after: 40, squad: ['heavy', 'tank', 'aaa', 'tank'], gunships: 1 },
    { after: 80, squad: ['tank', 'tank', 'apc', 'apc'], gunships: 0 },
  ],
  [
    { after: 0, squad: ['heavy', 'tank', 'aaa', 'tank', 'tank'], gunships: 1 },
    { after: 0, squad: ['heavy', 'tank', 'tank', 'apc', 'apc'], gunships: 0 },
    { after: 40, squad: ['heavy', 'tank', 'aaa', 'tank', 'apc'], gunships: 2 },
    { after: 80, squad: ['tank', 'tank', 'apc', 'technical'], gunships: 0 },
  ],
  [
    { after: 0, squad: ['heavy', 'tank', 'aaa', 'tank', 'heavy'], gunships: 1 },
    { after: 0, squad: ['heavy', 'tank', 'tank', 'apc', 'apc'], gunships: 1 },
    { after: 40, squad: ['heavy', 'tank', 'aaa', 'tank', 'tank'], gunships: 1 },
    { after: 80, squad: ['heavy', 'tank', 'tank', 'apc', 'apc'], gunships: 1 },
  ],
];

/** Goliath sets out at least `outside` metres from the home sector, with `road` metres to drive if the map has them, and must hold home this long, in seconds. */
export const GOLIATH_START = { outside: 400, road: 1300 };
export const HOME_HOLD = 10;

/** Seconds between beating the last wave and Goliath, and the longest it waits for that wave to end. */
export const GOLIATH_DELAY = 45;
export const GOLIATH_LATEST = 330;

/** Goliath's weapons, before difficulty. wards: missiles its point defence stops before it needs `recharge` seconds, plain and below half health. shells: a salvo of `count` from the main gun. */
export const GOLIATH_ARMS = {
  cannon: { kind: 'cannon', dmg: 80, every: 5, v: 300, spread: 0.011 },
  flak: { kind: 'flak', dmg: 8, every: 0.12, v: 500, spread: 0.024, burst: [10, 2.6] },
  shells: { dmg: 115, every: 11, count: 4, splash: 13 },
  sam: { dmg: 180, every: 19 },
  wards: [2, 3],
  recharge: 9,
  faster: 1.3, // times its speed below half health
};

/** Goliath's guards at the start, scaled by difficulty, and the help it calls when its health drops to a share. */
export const GOLIATH_GUARDS = [
  'tank',
  'tank',
  'aaa',
  'heavy',
  'tank',
  'tank',
  'apc',
  'tank',
  'heavy',
  'heavy',
  'aaa',
  'tank',
];
/** Vehicles that drive beside and behind Goliath: metres to its right and behind it. They keep up at `speed` m/s. */
export const GOLIATH_CONVOY = {
  speed: 11,
  units: [
    { type: 'ward', side: -34, back: 0 },
    { type: 'ward', side: 34, back: 0 },
    { type: 'jammer', side: -22, back: 38 },
    { type: 'jammer', side: 22, back: 38 },
  ],
};
export const GOLIATH_CALLS = [
  { at: 0.75, squad: ['tank', 'tank', 'apc', 'apc'], gunships: 0 },
  { at: 0.5, squad: ['heavy', 'tank', 'tank', 'aaa', 'apc'], gunships: 1 },
  { at: 0.25, squad: ['tank', 'tank', 'apc', 'apc'], gunships: 0 },
];

/** Enemy types. prop: harmless scenery that does not block a flag. r = hit radius, h = hit centre height, see = sight range, plate = share of gun damage that gets through (missiles ignore it). */
export const FOES = {
  technical: {
    name: 'Gun truck',
    hp: 90,
    speed: 17,
    r: 2.2,
    h: 1.2,
    see: 420,
    plate: 1,
    gun: {
      kind: 'mg',
      dmg: 5,
      every: 0.13,
      range: 120,
      v: 420,
      spread: 0.02,
      burst: [8, 1.6],
      air: 1,
      land: 0.6,
    },
  },
  apc: {
    name: 'Armoured car',
    hp: 260,
    speed: 14,
    r: 2.8,
    h: 1.5,
    see: 480,
    plate: 0.6,
    gun: {
      kind: 'auto',
      dmg: 13,
      every: 0.24,
      range: 120,
      v: 480,
      spread: 0.014,
      burst: [5, 1.9],
      air: 0.8,
      land: 1,
    },
  },
  tank: {
    name: 'Battle tank',
    hp: 560,
    speed: 10,
    r: 3.4,
    h: 1.6,
    see: 560,
    plate: 0.55,
    gun: { kind: 'cannon', dmg: 95, every: 5.2, range: 500, v: 300, spread: 0.009, air: 0, land: 1 },
  },
  heavy: {
    name: 'Heavy tank',
    hp: 1200,
    speed: 7,
    r: 4,
    h: 1.9,
    see: 600,
    plate: 0.3,
    gun: { kind: 'cannon', dmg: 150, every: 6.4, range: 550, v: 320, spread: 0.007, air: 0, land: 1 },
  },
  sam: {
    name: 'SAM launcher',
    hp: 220,
    speed: 0,
    r: 3.4,
    h: 1.9,
    see: 1050,
    plate: 0.8,
    sam: { range: 1000, lock: 3.2, every: 12, dmg: 210 },
  },
  aaa: {
    name: 'Flak tank',
    hp: 380,
    speed: 9,
    r: 3.4,
    h: 1.7,
    see: 760,
    plate: 0.6,
    gun: {
      kind: 'flak',
      dmg: 9,
      every: 0.1,
      range: 500,
      v: 520,
      spread: 0.02,
      burst: [14, 1.8],
      air: 1,
      land: 0.5,
    },
  },
  arty: {
    name: 'Artillery',
    hp: 320,
    speed: 0,
    r: 3.6,
    h: 1.8,
    see: 300,
    plate: 0.6,
    arty: { range: 850, near: 130, every: 13, dmg: 120, shells: 2, flight: 3.6, splash: 12 },
  },
  jammer: { name: 'Jammer', hp: 170, speed: 0, r: 3.4, h: 2, see: 200, plate: 1, jam: 300 },
  ward: {
    name: 'Missile defence',
    hp: 260,
    speed: 0,
    r: 3.4,
    h: 1.8,
    see: 200,
    plate: 0.8,
    ward: { range: 150, every: 7 },
  },
  truck: { name: 'Supply truck', hp: 150, speed: 11, r: 3.4, h: 1.8, see: 200, plate: 1 },
  bunker: {
    name: 'Command bunker',
    hp: 2600,
    speed: 0,
    r: 6,
    h: 2,
    see: 600,
    plate: 0.06,
    solid: true,
    gun: { kind: 'cannon', dmg: 90, every: 5.5, range: 520, v: 300, spread: 0.01, air: 0, land: 1 },
  },
  gunship: {
    name: 'Gunship',
    hp: 420,
    speed: 34,
    r: 3.4,
    h: 0,
    see: 800,
    plate: 0.8,
    air: true,
    gun: {
      kind: 'auto',
      dmg: 11,
      every: 0.16,
      range: 380,
      v: 460,
      spread: 0.02,
      burst: [9, 2.2],
      air: 1,
      land: 1,
    },
  },
  drone: { name: 'Attack drone', hp: 30, speed: 24, r: 1.5, h: 0, see: 700, plate: 1, air: true, ram: 110 },
  fuel: {
    name: 'Fuel tank',
    hp: 60,
    speed: 0,
    r: 2.6,
    h: 1.4,
    see: 1,
    plate: 1,
    prop: true,
    blast: { r: 24, dmg: 420, toPlayers: 90 },
  },
  nest: {
    name: 'Drone nest',
    hp: 300,
    speed: 0,
    r: 3.6,
    h: 1.8,
    see: 200,
    plate: 0.7,
    nest: { every: 28, count: 2, range: 520 },
  },
  decoy: {
    name: 'Decoy',
    hp: 40,
    speed: 0,
    r: 3.4,
    h: 1.6,
    see: 1,
    plate: 1,
    prop: true,
    decoy: 'Battle tank',
  },
  goliath: {
    name: 'Goliath',
    hp: 18300,
    speed: 3.9,
    r: 10,
    h: 5,
    see: 900,
    plate: 0.05,
    boss: true,
    reach: { land: 520, air: 500 },
  },
};

/** The kinds of base: core units stand near the flag, guards further out. */
/**
 * Guards of jammers and SAM launchers. count: per station, alone and with a Ghost in play. near, far: metres from the
 * station they patrol. step: how far round they go at a time. awake: they only drive while a player is this close.
 * guess: how far off they are about a hidden attacker. stops: small missiles fired from further away than this are shot
 * down while a guard is within `cover` of the target; `catch` is how close they get.
 */
export const GUARDS = {
  count: [2, 3],
  near: 35,
  far: 65,
  step: 0.9,
  awake: 700,
  guess: 25,
  stops: 150,
  cover: 120,
  catch: 45,
};

/** Enemies between the bases that have to be captured, so the land in between is not empty. */
export const OUTPOSTS = {
  garrison: ['tank', 'apc', 'technical', 'technical'], // around the anti-air gun of a base without a flag, times the difficulty's count
  picket: ['technical', 'apc'], // small posts in open country
  pickets: 2, // per sector, times the difficulty's count
  apart: 230, // metres from any other enemy
  fromHome: 380,
  baseRing: [30, 120], // how far from a flag the guards of its base stand
};

export const TASKS = {
  sam: {
    name: 'SAM site',
    advice: 'Three SAM launchers guard the flag. Low flying keeps the helicopter safe',
    core: ['sam', 'sam', 'sam'],
    guard: ['aaa', 'technical', 'technical', 'apc'],
  },
  jammer: {
    name: 'Jammer command',
    advice: 'Its base is full of jammers. The laser fails until all are gone',
    core: ['jammer', 'jammer', 'jammer'],
    guard: ['tank', 'technical', 'apc', 'aaa'],
  },
  arty: {
    name: 'Artillery battery',
    advice: 'Artillery shells anyone who stops nearby. Silence the guns',
    core: ['arty', 'arty', 'arty', 'arty'],
    guard: ['tank', 'apc', 'technical', 'technical'],
  },
  bunker: {
    name: 'Command bunker',
    advice: 'Its bunker shrugs off guns. Use guided missiles',
    core: ['bunker'],
    guard: ['heavy', 'tank', 'aaa', 'apc'],
  },
  depot: {
    name: 'Fuel depot',
    advice: 'A supply base, well guarded by tanks',
    core: ['truck', 'truck', 'truck', 'truck', 'truck'],
    guard: ['tank', 'tank', 'technical', 'aaa'],
  },
  flak: {
    name: 'Air defence nest',
    advice: 'Flak tanks and a SAM launcher. The tank should go in first',
    core: ['aaa', 'aaa', 'sam'],
    guard: ['technical', 'apc', 'tank', 'technical'],
  },
  armour: {
    name: 'Tank park',
    advice: 'Heavy tanks are parked around the flag. Lase them from far away',
    core: ['heavy', 'heavy', 'tank'],
    guard: ['apc', 'aaa', 'technical', 'apc'],
  },
};

/** Seconds until a destroyed player is back. Everyone holds one spare life at most. */
export const RESPAWN = 15;

/** Seconds nothing can hurt a player who has just come back. */
export const SAFE = 5;

/** How fast a captured base repairs and rearms, compared with home base. */
export const OUTPOST_RATE = 0.36;

/**
 * Hidden finds. by: who can open it. gives: the reward, see finds.js. from, to: distance from home in metres.
 * solid: half width, half depth and height of what stands there. secret: never shown as a question mark.
 */
export const FINDS = {
  crew: {
    name: 'Stranded tank crew',
    how: 'Park a tank beside it to repair it',
    by: 'tank',
    gives: 'escort',
    seconds: 5,
    from: 220,
    to: 620,
  },
  plane: {
    name: 'Crashed cargo plane',
    how: 'Helicopter: hover low over it to salvage a drone',
    by: 'heli',
    gives: 'drone',
    seconds: 5,
    from: 300,
    to: 850,
    solid: [2, 6.5, 3.4],
  },
  camp: {
    name: 'Prison camp',
    how: 'Beat the guards, then park a tank at the gate to free the mechanics',
    by: 'tank',
    gives: 'health',
    seconds: 5,
    from: 450,
    to: 1500,
    guards: ['technical', 'apc', 'technical'],
  },
  van: {
    name: 'Enemy fire-control van',
    how: 'Beat the guards, then hover the helicopter low over it to take its aiming computer',
    by: 'heli',
    gives: 'rapid',
    seconds: 7,
    from: 450,
    to: 1500,
    guards: ['technical', 'technical'],
    solid: [1.7, 3.6, 3.4],
  },
  cache: {
    name: 'Weapons cache',
    how: 'Anyone can open it: park beside it or hover low over it',
    by: 'any',
    gives: 'ammo',
    seconds: 5,
    from: 350,
    to: 1500,
    solid: [3.2, 1.6, 2.8],
  },
  mast: {
    name: 'Old listening post',
    how: 'Anyone can use it: park beside it or hover low over it',
    by: 'any',
    gives: 'intel',
    seconds: 4,
    from: 300,
    to: 1100,
    solid: [1.5, 1.5, 14],
  },
  mug: {
    name: 'A very large coffee mug',
    how: 'Someone left it here. Stop beside it for a sip',
    by: 'any',
    gives: 'coffee',
    seconds: 4,
    from: 300,
    to: 1500,
    solid: [2.6, 2.6, 6],
    secret: true,
  },
};

/** Flares the helicopter carries. */
export const FLARES = 3;

/**
 * Flares only draw off a missile that is this many seconds from hitting: at most `early`, at least `late`.
 * every: seconds until a used flare is back. chance: share of well-timed flares that work. Each missile falls for it at most once, so a second flare does not help.
 */
export const FLARE = { early: 1.3, late: 0.5, chance: 0.75, every: 13 };

/** SAM missiles. turn: radians a second. memory: seconds they keep coming after losing sight of the helicopter. */
export const SAM = { turn: 2.1, memory: 0.8 };
