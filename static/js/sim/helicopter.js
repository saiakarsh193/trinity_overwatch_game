// The helicopter: flight, gun, small missiles, flares and rearming.
import { CEILING, FLARES, OUTPOST_RATE, RANGE, SMALL_MISSILE, SPEED } from './config.js';
import { V3, approach, dist, flat } from './geometry.js';
import { clamp, lerp, wrap } from '../world/maths.js';
import { EDGE } from '../world/world.js';

export const helicopterMethods = {
  updateHelicopter(heli, input, dt) {
    if (this.updateDestroyed(heli, input, dt)) {
      return;
    }
    heli.zoom = input.item;
    heli.hot = Math.max(0, heli.hot - dt);
    heli.safe -= dt;
    heli.last += dt;
    this.updateLook(heli, input, dt, 2.5);
    if (heli.lock) {
      this.followLock(heli, input, dt);
    }
    this.flyHelicopter(heli, input, dt);
    heli.mgCooldown -= dt;
    if (input.fire && heli.mgCooldown <= 0 && heli.ammo >= 1) {
      this.fireHelicopterGun(heli);
    }
    heli.loud = Math.max(0, (heli.loud || 0) - dt * 0.5);
    this.updatePods(heli, dt, input);
    this.updateFlares(heli, dt, input);
    if (input.hit.order) {
      this.markView(heli);
    }
    if (input.hit.x) {
      this.toggleHook(heli);
    }
    this.rearm(heli, dt);
  },

  /** Small missiles from the stub wings, left and right in turn. They fly to the crosshair and need no laser. */
  updatePods(heli, dt, input) {
    heli.launchTimer -= dt;
    if (heli.rack < heli.rackMax && (heli.rackTimer += dt) > SMALL_MISSILE.load) {
      heli.rack++;
      heli.rackTimer = 0;
      this.emit('rack', { to: 'hawk' });
    }
    if (!input.hit.r3) {
      return;
    }
    if (heli.hook) {
      this.note('Carrying a load: only the gun works', 'hawk', 'warn');
      this.emit('nope', { to: 'hawk' });
      return;
    }
    const side = heli.rack % 2 ? 2.4 : -2.4;
    const from = V3(
      heli.x + Math.sin(heli.yaw) * 2 + Math.cos(heli.yaw) * side,
      heli.y - 0.8,
      heli.z + Math.cos(heli.yaw) * 2 - Math.sin(heli.yaw) * side,
    );
    const { eye, dir } = this.view(heli);
    const aim =
      heli.range > RANGE.rocket
        ? V3(eye.x + dir.x * RANGE.rocket, eye.y + dir.y * RANGE.rocket, eye.z + dir.z * RANGE.rocket)
        : this.gunAimPoint(heli, from, SPEED.rocket);
    this.fireSmallMissile(heli, from, aim, null);
  },

  /** Flares draw off every missile in range. */
  updateFlares(heli, dt, input) {
    if (heli.flares < FLARES && (heli.flareTimer += dt) > heli.flareEvery) {
      heli.flares++;
      heli.flareTimer = 0;
    }
    if (input.hit.b && heli.flares > 0) {
      heli.flares--;
      this.emit('flare', { u: heli });
      heli.decoy = 2.2;
      for (const missile of this.missiles) {
        if (missile.foe && missile.target === heli && dist(missile, heli) < 520) {
          missile.target = null;
          missile.fool = V3(heli.x - heli.vx, heli.y - 20, heli.z - heli.vz);
        }
      }
    }
    heli.decoy = Math.max(0, (heli.decoy || 0) - dt);
  },

  /** Hovering low by a tank or the home pad repairs, rearms and refills flares. Captured bases do it slowly. */
  rearm(heli, dt) {
    const beside = this.tanks.filter((t) => t.hp > 0 && flat(heli, t) < 32);
    const near = beside.length > 0 && heli.alt < 30 && Math.hypot(heli.vx, heli.vz) < 14;
    if (near && heli.medic) {
      for (const tank of beside.filter((t) => t.last > 3)) {
        tank.hp = Math.min(tank.max, tank.hp + heli.medic * dt);
      }
    }
    const home = heli.alt < 32 && !(this.homeDown > 0) && flat(heli, this.pad) < 34;
    const outpost = heli.alt < 32 && this.atCapturedBase(heli);
    heli.service = near || home || outpost;
    heli.slowService = !near && !home;
    if (heli.service && heli.last > 3) {
      const rate = heli.slowService ? OUTPOST_RATE : 1;
      heli.ammo = Math.min(heli.ammoMax, heli.ammo + dt * 90 * rate);
      heli.hp = Math.min(heli.max, heli.hp + dt * (near && !home ? 26 : 45 * rate));
      if (heli.flares < FLARES) {
        heli.flareTimer += dt * 3 * rate;
      }
      if (heli.rack < heli.rackMax) {
        heli.rackTimer += dt * 2 * rate;
      }
    }
  },

  fireHelicopterGun(heli) {
    const sin = Math.sin(heli.yaw);
    const cos = Math.cos(heli.yaw);
    this.spaceShots(heli, 0.1);
    heli.ammo--;
    const muzzle = V3(heli.x + sin * 4.6, heli.y - 1.4, heli.z + cos * 4.6);
    this.shoot(heli, muzzle, this.gunAimPoint(heli, muzzle, SPEED.hawk), {
      kind: 'auto',
      range: RANGE.hawk,
      dmg: 11 * heli.gunPower,
      v: SPEED.hawk,
      spread: 0.0055,
      splash: 1.6,
    });
    heli.loud = 1;
  },

  /** Speed, height, turning and leaning. */
  flyHelicopter(heli, input, dt) {
    const world = this.world;
    const heavy = heli.hook ? (heli.hook.tank ? 0.5 : 0.8) : 1;
    const top = heli.topSpeed * heavy;
    const forward = V3(Math.sin(heli.look), 0, Math.cos(heli.look));
    const wind = this.weather.push;
    const wantX = (forward.x * -input.move[1] - forward.z * input.move[0]) * top + wind.x;
    const wantZ = (forward.z * -input.move[1] + forward.x * input.move[0]) * top + wind.z;
    const blend = 1 - Math.exp(-dt * (Math.hypot(...input.move) > 0.1 ? 1.15 : 1.5));
    const gainX = (wantX - heli.vx) * blend;
    const gainZ = (wantZ - heli.vz) * blend;
    heli.vx += gainX;
    heli.vz += gainZ;
    heli.vy = approach(
      heli.vy,
      ((input.down.rb ? 1 : 0) - (input.down.lb ? 1 : 0)) * 22 * (heli.hook ? 0.75 : 1),
      1 - Math.exp(-dt * 2.4),
    );
    heli.x = clamp(heli.x + heli.vx * dt, -EDGE - 30, EDGE + 30);
    heli.z = clamp(heli.z + heli.vz * dt, -EDGE - 30, EDGE + 30);
    heli.y += heli.vy * dt;
    const ground = Math.max(
      0,
      world.groundAt(heli.x, heli.z),
      world.groundAt(heli.x + heli.vx * 0.5, heli.z + heli.vz * 0.5),
    );
    const floor =
      ground + lerp(3, 12, clamp(world.forestAt(heli.x, heli.z) * 1.4, 0, 1)) + (heli.hook ? 9 : 0);
    const roof = world
      .solidsNear(heli.x, heli.z)
      .reduce(
        (m, s) => (Math.hypot(s.x - heli.x, s.z - heli.z) < s.reach + 6 ? Math.max(m, s.y + s.h + 4) : m),
        0,
      );
    heli.floor = Math.max(floor, roof);
    heli.alt = heli.y - world.groundAt(heli.x, heli.z);
    if (heli.y < heli.floor) {
      heli.y = approach(heli.y, heli.floor, 1 - Math.exp(-dt * 6));
      heli.vy = Math.max(heli.vy, 0);
    }
    if (heli.alt > CEILING) {
      heli.y = world.groundAt(heli.x, heli.z) + CEILING;
      heli.vy = Math.min(0, heli.vy);
    }
    const spin = heli.hook ? 1.5 : 2.8;
    heli.turnRate = clamp(
      heli.turnRate + (wrap(heli.look - heli.yaw) * 40 - heli.turnRate * 10.5) * dt,
      -spin,
      spin,
    );
    heli.yaw += heli.turnRate * dt;
    const tiltBlend = 1 - Math.exp(-dt * 4);
    const sin = Math.sin(heli.yaw);
    const cos = Math.cos(heli.yaw);
    const ahead = heli.vx * sin + heli.vz * cos;
    const side = heli.vx * cos - heli.vz * sin;
    heli.nose = approach(
      heli.nose,
      clamp(
        ahead * 0.0062 +
          ((gainX * sin + gainZ * cos) / dt) * 0.006 -
          Math.abs(heli.turnRate) * (ahead * 0.0022 - 0.03),
        -0.6,
        0.6,
      ),
      tiltBlend,
    );
    heli.roll = approach(
      heli.roll,
      clamp(
        -side * 0.0085 -
          ((gainX * cos - gainZ * sin) / dt) * 0.005 -
          heli.turnRate * (0.15 + Math.max(0, ahead) * 0.004) * (heli.hook ? 0.5 : 1),
        -0.9,
        0.9,
      ),
      tiltBlend,
    ); // bank into turns, nose up when pulling round at speed
  },
};
