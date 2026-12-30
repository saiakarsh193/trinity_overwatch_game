// Light tanks found on the map that follow the player's tank, cover it, and hold on request.
import { WADE } from './config.js';
import { approach, flat, turnTo } from './geometry.js';
import { clamp, wrap } from '../world/maths.js';

const gun = (o) => ({ land: 1, ...o });

export const ESCORT = {
  cannon: {
    name: 'Escort',
    hp: 300,
    r: 2.7,
    h: 1.4,
    gun: gun({ kind: 'cannon', dmg: 45, every: 6.5, range: 360, v: 300, spread: 0.006, air: 0 }),
  },
};

const TYPES = ['cannon']; // one entry per escort you can have

const GAP = [30];

const SLACK = 14;

const SPREAD = [[21, -13]];

const RELIEF = 120;

function add(game, n, p, yaw) {
  const type = TYPES[n];
  const spec = ESCORT[type];
  const y = game.world.groundAt(p.x, p.z);
  game.team.push({
    id: game.id++,
    kind: 'escort',
    type,
    spec,
    n,
    x: p.x,
    y,
    z: p.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw,
    speed: 0,
    gunYaw: yaw,
    gunPitch: 0,
    hp: spec.hp,
    max: spec.hp,
    r: spec.r,
    h: spec.h,
    up: { x: 0, y: 1, z: 0 },
    cooldown: 1,
    burst: 0,
    fired: 9,
    thinkTimer: Math.random() * 0.3,
    target: null,
    safe: 4,
    last: 99,
    path: [],
    pathTimer: 0,
    stuck: 0,
    far: 0,
    post: null,
    spot: null,
    go: false,
  });
}

export function resetEscorts(game) {
  game.team = [];
  game.relief = [];
  game.trail = [];
  game.hold = false;
  game.wing = game.hammer.yaw;
  game.crew = 0;
}

/** A crew found on the map joins the tank for the rest of the match. */
export function unlockEscort(game, at) {
  if (game.crew >= TYPES.length) {
    return;
  }
  add(game, game.crew++, at, game.hammer.yaw);
  if (game.crew === 1) {
    game.note('Escort joined. Right stick (V): wait or follow', 'hammer');
  }
}

/** Switch between following the tank and holding this ground. */
export function order(game) {
  if (!game.crew) {
    return;
  }
  game.hold = !game.hold;
  for (const escort of game.team) {
    escort.post = { x: escort.x, z: escort.z };
    escort.path = [];
  }
  game.emit('order', { u: game.hammer });
}

export function loseEscort(game, escort) {
  game.relief.push({ n: escort.n, t: RELIEF });
  game.note(`Escort lost. A replacement arrives in ${RELIEF} s`, 'hammer', 'warn');
}

export function updateEscorts(game, dt) {
  const tank = game.hammer;
  const world = game.world;
  const airborne = game.hawk.hook === tank || !!tank.fall;
  const trail = game.trail;
  if (airborne) {
    trail.length = 0;
  } else if (!trail.length || flat(trail[trail.length - 1], tank) > 7) {
    trail.push({ x: tank.x, z: tank.z });
    if (trail.length > 70) {
      trail.shift();
    }
  }
  game.still = Math.abs(tank.speed) > 2 || airborne ? 0 : (game.still || 0) + dt;
  if (tank.speed > 3) {
    game.wing = turnTo(game.wing, tank.yaw, dt * 1.5);
  }
  for (const order of game.relief) {
    if ((order.t -= dt) <= 0 && tank.hp > 0 && !airborne) {
      const b = game.nearestFriendlyBase(tank).site;
      add(game, order.n, world.spot(b.x, b.z, 20, 50), game.wing);
      order.done = true;
      game.note('Replacement escort on its way', 'hammer', 'good');
    }
  }
  game.relief = game.relief.filter((r) => !r.done);
  game.team = game.team.filter((e) => e.hp > 0);
  for (const escort of game.team) {
    act(game, escort, dt, airborne);
  }
}

function act(game, escort, dt, airborne) {
  escort.thinkTimer -= dt;
  escort.cooldown -= dt;
  escort.pathTimer -= dt;
  escort.fired += dt;
  escort.last += dt;
  escort.safe -= dt;
  if (escort.last > 8) {
    escort.hp = Math.min(escort.max, escort.hp + dt * 5);
  }
  if (escort.thinkTimer <= 0) {
    escort.thinkTimer = 0.35;
    pickTarget(game, escort);
  }
  if (escort.target?.hp <= 0) {
    escort.target = null;
  }
  game.aimAndFire(escort, escort.target, escort.spec.gun, dt);
  const toTank = flat(escort, game.hammer);
  const { next, speed } = chooseMove(game, escort, dt, airborne, toTank);
  drive(game, escort, next, speed, dt);
  // Lost or stuck for a while: come back beside the tank.
  escort.far = toTank > 170 && !game.hold && !airborne ? escort.far + dt : 0;
  if ((escort.far > 25 || escort.stuck > 6) && !game.hold && !airborne && game.hammer.hp > 0) {
    regroup(game, escort);
  }
}

/** Where to drive and how fast: hold a post, chase the airlift, spread out round a parked tank, or trail behind it. */
function chooseMove(game, escort, dt, airborne, toTank) {
  const top = escort.fired > 2.5 ? 62 : 36; // quick while not shooting, like the tank
  const stay = { next: null, speed: 0 };
  if (game.hold && escort.post) {
    const left = flat(escort, escort.post);
    return left > 4 ? { next: escort.post, speed: clamp(left * 0.8, 3, top) } : stay;
  }
  if (airborne) {
    escort.spot = null;
    escort.spread = 0;
    return toTank > 40 ? { next: pathPoint(game, escort), speed: clamp((toTank - 25) * 0.8, 3, top) } : stay;
  }
  if (game.still > 2.5 && toTank < 75) {
    // pick one spot, once, and stay there
    if (escort.stuck > 0.8 || escort.spread > 7) {
      escort.spot = { x: escort.x, z: escort.z };
      escort.stuck = 0;
    }
    escort.spot ||= spread(game, escort);
    escort.spread = (escort.spread || 0) + dt;
    escort.go = false;
    const left = flat(escort, escort.spot);
    return left > 5 ? { next: escort.spot, speed: clamp(left * 0.6, 3, 12) } : stay;
  }
  escort.spot = null;
  escort.spread = 0;
  const trail = behind(game, escort);
  const over = trail.dist - GAP[escort.n];
  if (over > SLACK) {
    escort.go = true;
  } else if (over < -8 || (over < 2 && game.still > 0)) {
    escort.go = false;
  }
  if (!escort.go) {
    return stay;
  }
  const speed = clamp(Math.max(0, game.hammer.speed) + over * 0.4, over > 0 ? 3 : 0, top);
  return { next: trail.next || pathPoint(game, escort), speed };
}

function drive(game, escort, next, speed, dt) {
  const world = game.world;
  let wantSpeed = next ? speed : 0;
  if (next) {
    const aim = world.steerPoint(escort, next, WADE);
    const to = Math.atan2(aim.x - escort.x, aim.z - escort.z);
    const off = Math.abs(wrap(to - escort.yaw));
    escort.yaw = turnTo(escort.yaw, to, dt * 2.3);
    if (off > 0.9) {
      wantSpeed *= 0.2;
    }
  }
  for (const other of [game.hammer, ...game.team, ...game.alive]) {
    if (other !== escort && !other.spec?.air && Math.abs(other.y - escort.y) < 5) {
      const distance = flat(escort, other);
      const r = escort.r + other.r + 1;
      if (distance < r && distance > 0.01) {
        const k = (Math.min(1, dt * 5) * (r - distance)) / distance;
        escort.x += (escort.x - other.x) * k;
        escort.z += (escort.z - other.z) * k;
      }
    }
  }
  escort.speed = approach(escort.speed, wantSpeed, 1 - Math.exp(-dt * 2.8));
  const p = {
    x: escort.x + Math.sin(escort.yaw) * escort.speed * dt,
    z: escort.z + Math.cos(escort.yaw) * escort.speed * dt,
  };
  const oldX = escort.x;
  const oldZ = escort.z;
  world.pushOut(p, escort.r * 0.8);
  world.keepOnDeck(escort, p);
  if (world.groundAt(p.x, p.z) > -WADE) {
    escort.x = p.x;
    escort.z = p.z;
  }
  game.settleOnGround(escort, dt);
  escort.vx = Math.sin(escort.yaw) * escort.speed;
  escort.vz = Math.cos(escort.yaw) * escort.speed;
  if (escort.speed > 3) {
    for (const tree of world.treesNear(escort.x, escort.z, 2)) {
      tree.up = false;
      game.emit('tree', { t: tree, dir: escort.yaw });
    }
  }
  const moved = Math.hypot(escort.x - oldX, escort.z - oldZ);
  escort.stuck = wantSpeed > 4 && moved < 1.2 * dt ? escort.stuck + dt : Math.max(0, escort.stuck - dt);
}

/** Too far behind or wedged: rejoin out of the driver's sight. */
function regroup(game, escort) {
  const tank = game.hammer;
  const world = game.world;
  let p = null;
  for (let i = 0; i < 8; i++) {
    p = world.spot(tank.x, tank.z, 35, 65);
    if ((p.x - tank.x) * Math.sin(tank.look) + (p.z - tank.z) * Math.cos(tank.look) < 0) {
      break;
    }
  }
  Object.assign(escort, {
    x: p.x,
    z: p.z,
    y: world.groundAt(p.x, p.z),
    speed: 0,
    stuck: 0,
    far: 0,
    path: [],
    safe: 2,
    yaw: Math.atan2(tank.x - p.x, tank.z - p.z),
  });
}

/** Where this escort is on the tank's own tracks, which are known to be passable: distance left to the tank and the next point. */
function behind(game, escort) {
  const trail = game.trail;
  const tank = game.hammer;
  const end = trail.length - 1;
  let at = -1;
  let near = 45;
  for (let i = end; i >= 0; i--) {
    const distance = flat(trail[i], escort);
    if (distance < 12) {
      at = i;
      break;
    }
    if (distance < near) {
      near = distance;
      at = i;
    }
  }
  if (at < 0) {
    return { dist: flat(escort, tank), next: null };
  }
  const on = flat(trail[at], escort) < 12;
  return {
    dist: flat(trail[at], escort) + (end - at) * 7 + flat(trail[end], tank),
    next: trail[Math.min(end, at + (on ? 2 : 1))],
  };
}

/** A firing position off to one side and behind the parked tank. Stays put if that ground is no good. */
function spread(game, escort) {
  const tank = game.hammer;
  const world = game.world;
  const sin = Math.sin(tank.yaw);
  const cos = Math.cos(tank.yaw);
  const [x, z] = SPREAD[escort.n];
  const place = { x: tank.x + cos * x + sin * z, z: tank.z - sin * x + cos * z };
  return world.groundAt(place.x, place.z) > -0.3 &&
    world.nav[world.cellOf(place.x, place.z)] &&
    !world.solidsNear(place.x, place.z).some((o) => Math.hypot(o.x - place.x, o.z - place.z) < o.reach + 4)
    ? place
    : { x: escort.x, z: escort.z };
}

function pathPoint(game, escort) {
  if (escort.pathTimer <= 0 && game.pathQueue > 0) {
    game.pathQueue--;
    escort.path = game.world.path(escort, game.hammer);
    escort.pathTimer = 4;
  }
  while (escort.path.length && flat(escort, escort.path[0]) < 9) {
    escort.path.shift();
  }
  return escort.path[0] || null;
}

/** Back up the driver: their target and marked spots first. Stay quiet until the shooting starts. */
function pickTarget(game, escort) {
  const tank = game.hammer;
  const weapon = escort.spec.gun;
  const eye = { x: escort.x, y: escort.y + escort.h + 1.5, z: escort.z };
  const inAction = tank.loud > 0 || tank.last < 8 || tank.shot < 8;
  let best = null;
  let score = 1e9;
  for (const enemy of game.alive) {
    const distance = Math.hypot(enemy.x - escort.x, enemy.y - escort.y, enemy.z - escort.z);
    const rate = enemy.spec.air ? weapon.air : weapon.land;
    if (
      !rate ||
      distance > weapon.range * 0.97 ||
      (!inAction && !(enemy.group.alert > 0) && distance > 140)
    ) {
      continue;
    }
    const rating =
      (distance / rate) *
      (tank.over === enemy ||
      [...game.marks, ...game.pings.filter((q) => q.call.id === 'attack')].some((m) => flat(m.p, enemy) < 50)
        ? 0.35
        : 1) *
      (enemy.target === tank ? 0.7 : 1);
    if (
      rating < score &&
      game.world.sees(eye, { x: enemy.x, y: enemy.y + enemy.h + 1, z: enemy.z }, 40) &&
      !game.smokeBlocks(eye, enemy)
    ) {
      score = rating;
      best = enemy;
    }
  }
  escort.target = best;
  if (best) {
    game.reportContact(best, 'mate', 0);
  }
}
