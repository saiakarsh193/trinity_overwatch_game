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

/** How far each player weapon reaches, in metres. Shells and bullets stop there. missile: the tank's laser-guided missiles, measured from the tank. */
export const RANGE = { hawk: 400, mg: 150, cannon: 480, heavyMg: 75, rocket: 450, missile: 450 };

/** Muzzle speeds in m/s. Slow enough to see rounds arc; the guns elevate and lead by themselves, so the crosshair still marks the hit. */
export const SPEED = { hawk: 430, mg: 400, cannon: 230, heavyMg: 440, rocket: 190 };

export const CEILING = 450;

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

/** Capturing a base: seconds the tank has to hold the ring. */
export const CAPTURE = { seconds: 15 };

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
};

/** Name and number of bases. */
export const LENGTH = { short: ['Short', 3], standard: ['Standard', 5], long: ['Long', 7] };

/** Seconds one kind of weather takes to turn into the next. */
export const SHIFT = 14;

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
 * Attack waves on home base: one for each captured sector, in this order. Squads are scaled by difficulty.
 * start: metres from home by road. pace: top speed in m/s, so a wave stays together.
 * reach: metres from home at which repairs there stop. gap: metres it starts away from the tanks, if it can.
 * capture: seconds a wave has to stay at home base to take it, which loses the match.
 * farthest: vehicles with a longer way home than this many steps (about 14 m each) stay behind.
 */
export const WAVE = { start: 900, pace: 8, reach: 75, gap: 300, farthest: 110, capture: 60 };
export const WAVES = [
  { squad: ['tank', 'apc', 'tank', 'technical', 'apc'], gunships: 0 },
  { squad: ['tank', 'tank', 'apc', 'tank', 'technical', 'apc'], gunships: 0 },
  { squad: ['tank', 'tank', 'aaa', 'tank', 'apc', 'tank', 'technical'], gunships: 0 },
  { squad: ['heavy', 'tank', 'tank', 'aaa', 'tank', 'apc', 'tank', 'apc'], gunships: 1 },
  { squad: ['heavy', 'tank', 'tank', 'aaa', 'tank', 'tank', 'apc', 'tank', 'apc'], gunships: 1 },
  { squad: ['heavy', 'tank', 'tank', 'aaa', 'heavy', 'tank', 'tank', 'apc', 'tank', 'aaa'], gunships: 2 },
  {
    squad: ['heavy', 'tank', 'heavy', 'aaa', 'tank', 'tank', 'tank', 'heavy', 'aaa', 'tank', 'tank'],
    gunships: 2,
  },
];

/** Goliath sets out this far outside the home sector, in metres, and must hold home this long, in seconds. */
export const GOLIATH_START = 230;
export const HOME_HOLD = 10;

/** Seconds between beating the last wave and Goliath, and the longest it waits for that wave to end. */
export const GOLIATH_DELAY = 45;
export const GOLIATH_LATEST = 240;

/** Goliath's guards at the start, scaled by difficulty, and the help it calls when its health drops to a share. */
export const GOLIATH_GUARDS = ['tank', 'tank', 'aaa', 'heavy', 'tank', 'tank', 'apc', 'tank', 'heavy'];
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
      range: 150,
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
      range: 150,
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
    arty: { range: 850, every: 13, dmg: 120 },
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
    nest: { every: 28, count: 2 },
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
    hp: 6100,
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
