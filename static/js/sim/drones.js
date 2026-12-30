// Drone wingmen: found on the map, they fly beside the helicopter and shoot what threatens it.
import { approach, dist, flat, turnTo } from './geometry.js';
import { clamp, wrap } from '../world/maths.js';

export const DRONE = {
  name: 'Drone',
  air: true,
  hp: 90,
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

const RELIEF = 75; // seconds until a lost drone is replaced
const TOP = 64; // m/s, enough to catch up with the helicopter

/** Place in the formation: metres to the side, up and behind. A little ahead, so the pilot sees them. */
const SLOTS = [
  // one entry per drone you can have
  [10, 0.5, -5],
];

export function addDrone(game, at) {
  if (game.drones.length >= SLOTS.length) {
    return;
  }
  const n = SLOTS.findIndex((_, i) => !game.drones.some((d) => d.n === i));
  game.drones.push({
    id: game.id++,
    kind: 'escort',
    type: 'drone',
    spec: DRONE,
    n: Math.max(0, n),
    x: at.x,
    y: at.y,
    z: at.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    roll: 0,
    nose: 0,
    speed: 0,
    gunYaw: 0,
    gunPitch: 0,
    hp: DRONE.hp,
    max: DRONE.hp,
    r: 1.4,
    h: 0,
    cooldown: 1,
    burst: 0,
    fired: 9,
    thinkTimer: 0,
    target: null,
    safe: 4,
    last: 99,
  });
}

export function loseDrone(game) {
  game.droneRelief.push(RELIEF);
  game.note(`Drone lost. A new one arrives in ${RELIEF} s`, 'hawk', 'warn');
}

export function updateDrones(game, dt) {
  const heli = game.hawk;
  game.drones = game.drones.filter((d) => d.hp > 0);
  if (heli.hp > 0 && game.droneRelief.length) {
    game.droneRelief = game.droneRelief.map((t) => t - dt);
    if (game.droneRelief[0] <= 0) {
      game.droneRelief.shift();
      const { site } = game.nearestFriendlyBase(heli);
      addDrone(game, { x: site.x, y: game.world.heightAt(site.x, site.z) + 25, z: site.z });
      game.note('New drone on its way', 'hawk', 'good');
    }
  }
  for (const drone of game.drones) {
    fly(game, drone, dt);
    drone.thinkTimer -= dt;
    drone.cooldown -= dt;
    drone.fired += dt;
    drone.last += dt;
    drone.safe -= dt;
    if (drone.last > 8) {
      drone.hp = Math.min(drone.max, drone.hp + dt * 3);
    }
    if (drone.thinkTimer <= 0) {
      drone.thinkTimer = 0.4;
      drone.target = pickTarget(game, drone);
    }
    if (drone.target?.hp <= 0) {
      drone.target = null;
    }
    game.aimAndFire(drone, drone.target, DRONE.gun, dt, drone, -0.4);
  }
}

/** Hold formation, leaning out towards a target. Without a helicopter they circle over the tank. */
function fly(game, drone, dt) {
  const lead = game.hawk.hp > 0 ? game.hawk : game.tanks.find((t) => t.hp > 0) || game.hawk;
  const [side, up, back] = SLOTS[drone.n];
  const yaw = lead === game.hawk ? lead.yaw : game.time * 0.5;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const bob = Math.sin(game.time * 1.4 + drone.n * 3);
  let x = lead.x + cos * side - sin * back;
  let y = lead.y + up + bob * 0.7 + (lead === game.hawk ? 0 : 24);
  let z = lead.z - sin * side - cos * back;
  if (drone.target) {
    const away = Math.max(1, dist(drone.target, lead));
    x += ((drone.target.x - lead.x) / away) * 22;
    z += ((drone.target.z - lead.z) / away) * 22;
  }
  y = Math.max(y, game.world.groundAt(x, z) + 7, game.world.groundAt(drone.x, drone.z) + 5, 6);
  const dx = x - drone.x;
  const dy = y - drone.y;
  const dz = z - drone.z;
  const left = Math.hypot(dx, dy, dz) || 0.01;
  const speed = Math.min(TOP, left * 1.8);
  const blend = 1 - Math.exp(-dt * 4);
  drone.vx += ((dx / left) * speed + lead.vx * 0.55 - drone.vx) * blend;
  drone.vy += ((dy / left) * speed - drone.vy) * blend;
  drone.vz += ((dz / left) * speed + lead.vz * 0.55 - drone.vz) * blend;
  drone.x += drone.vx * dt;
  drone.y += drone.vy * dt;
  drone.z += drone.vz * dt;
  const face = drone.target
    ? Math.atan2(drone.target.x - drone.x, drone.target.z - drone.z)
    : (lead.look ?? yaw);
  drone.yaw = turnTo(drone.yaw, face, dt * 3);
  drone.speed = Math.hypot(drone.vx, drone.vz);
  const heading = wrap(Math.atan2(drone.vx, drone.vz) - drone.yaw);
  const lean = clamp(drone.speed / 110, 0, 0.45);
  drone.nose = approach(drone.nose, Math.cos(heading) * lean, blend);
  drone.roll = approach(drone.roll, -Math.sin(heading) * lean, blend);
}

/** The pilot's locked target first, then whatever is nearest. Quiet until the shooting starts. */
function pickTarget(game, drone) {
  const heli = game.hawk;
  const inAction = heli.loud > 0 || heli.last < 8;
  let best = null;
  let score = 1e9;
  for (const enemy of game.alive) {
    const distance = dist(enemy, drone);
    if (
      distance > DRONE.gun.range * 0.97 ||
      flat(enemy, heli) > 340 ||
      !game.canTarget(drone, enemy) ||
      (!inAction && !(enemy.group.alert > 0))
    ) {
      continue;
    }
    const rating =
      distance *
      (heli.lock === enemy ? 0.2 : 1) *
      (enemy.spec.air ? 0.5 : 1) *
      (1.4 - enemy.spec.plate * 0.5);
    if (rating < score && game.world.sees(drone, { x: enemy.x, y: enemy.y + enemy.h + 1, z: enemy.z }, 40)) {
      score = rating;
      best = enemy;
    }
  }
  return best;
}
