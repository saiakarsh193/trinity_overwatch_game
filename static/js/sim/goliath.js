// Goliath, the final boss.
import { GOLIATH_ARMS, GOLIATH_CALLS, GOLIATH_START, HOME_HOLD, ZONE } from './config.js';
import { V3, approach, dirOf, flat, turnTo } from './geometry.js';
import { wrap } from '../world/maths.js';

export const goliathMethods = {
  /** Once Goliath is in the ring around home, nothing but its destruction stops the clock. */
  captureHome(enemy, dt) {
    const { hq } = this.world;
    const siege = (this.siege ||= { held: 0, ringTimer: 0 });
    if (!siege.held) {
      this.emit('counter');
      this.note('Goliath is in your home base', 'both', 'alert');
    }
    siege.held = Math.min(1, siege.held + dt / HOME_HOLD);
    this.homeDown = Math.max(this.homeDown, 2); // no repairs while the base is under attack
    if ((siege.ringTimer -= dt) <= 0) {
      siege.ringTimer = 1.4;
      const y = Math.max(0, this.world.groundAt(hq.x, hq.z));
      this.emit('zone', { p: V3(hq.x, y, hq.z), state: 'lost' });
    }
    if (siege.held >= 1) {
      this.endMatch(false, 'Goliath captured your home base');
    }
  },

  /** A place on a road to home, far enough out to leave time for the fight, and away from the tanks. */
  goliathStart() {
    const { world } = this;
    const starts = world.bases
      .map((base) => {
        const way = world.path(world.spot(base.x, base.z, 0, 30), world.hq).reverse();
        let road = 0;
        let start = null;
        for (const [i, q] of way.entries()) {
          road += i ? flat(q, way[i - 1]) : 0;
          if (this.map.distanceTo(this.homeArea, q) > GOLIATH_START.outside) {
            start = { x: q.x, z: q.z, road };
            if (road >= GOLIATH_START.road) {
              break;
            }
          }
        }
        return start;
      })
      .filter(Boolean);
    const gap = (p) => Math.min(...this.tanks.map((tank) => (tank.hp > 0 ? flat(tank, p) : 1e4)));
    const long = starts.filter((p) => p.road >= GOLIATH_START.road);
    const best = long.length ? long.sort((a, b) => gap(b) - gap(a)) : starts.sort((a, b) => b.road - a.road);
    return best[0] || world.spot(world.hq.x, world.hq.z, 700, 900);
  },

  /** Each time its health drops past the next mark, more enemies come to help. */
  callForHelp(enemy) {
    const calls = this.ghost ? GOLIATH_CALLS : GOLIATH_CALLS.filter((c) => c.at === 0.5); // one call for two players
    const call = calls[enemy.calls || 0];
    if (!call || enemy.hp > enemy.max * call.at) {
      return;
    }
    enemy.calls = (enemy.calls || 0) + 1;
    this.sendSquad(enemy, call.squad, 420);
    if (call.gunships) {
      this.sendGunships(call.gunships, enemy);
    }
    this.emit('counter');
    this.note('Goliath called reinforcements', 'both', 'alert');
  },

  /** Final boss: point defence stops the first missiles of a salvo, so ripple-fire while the laser stays on. */
  updateGoliath(enemy, dt) {
    const world = this.world;
    const hq = world.hq;
    const { wards } = GOLIATH_ARMS;
    if (enemy.shield === undefined) {
      enemy.wards = wards[0];
      enemy.shield = wards[0];
      enemy.shieldTimer = 0;
      enemy.turrets = [
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ].map(([s, z], i) => ({ s, z, gunYaw: enemy.yaw, gunPitch: 0, cooldown: i, flak: i > 1 }));
      enemy.main = { gunYaw: enemy.yaw, gunPitch: 0, cooldown: 6 };
    }
    enemy.shieldTimer += dt;
    if (enemy.shield < enemy.wards && enemy.shieldTimer > GOLIATH_ARMS.recharge) {
      enemy.shield = enemy.wards;
      this.emit('shieldUp', { e: enemy });
    }
    if (enemy.wards < wards[1] && enemy.hp < enemy.max * 0.5) {
      enemy.wards = wards[1];
      this.note('Goliath at half health and faster. Spare lives are back', 'both', 'warn');
      this.restoreSpareLives();
    }
    this.callForHelp(enemy);
    if (!enemy.path.length && enemy.pathTimer <= 0) {
      enemy.path = world.path(enemy, hq);
      enemy.pathTimer = 6;
    }
    while (enemy.path.length && flat(enemy, enemy.path[0]) < 14) {
      enemy.path.shift();
    }
    const p = enemy.path[0];
    const left = flat(enemy, hq);
    let want =
      (enemy.spec.speed + this.difficulty.goliath) * (enemy.wards > wards[0] ? GOLIATH_ARMS.faster : 1);
    if (p) {
      const to = Math.atan2(p.x - enemy.x, p.z - enemy.z);
      if (Math.abs(wrap(to - enemy.yaw)) > 0.8) {
        want *= 0.2;
      }
      enemy.yaw = turnTo(enemy.yaw, to, dt * 0.3);
    }
    enemy.speed = approach(enemy.speed, left < 45 ? 0 : want, dt);
    enemy.vx = Math.sin(enemy.yaw) * enemy.speed;
    enemy.vz = Math.cos(enemy.yaw) * enemy.speed;
    enemy.x += enemy.vx * dt;
    enemy.z += enemy.vz * dt;
    this.settleOnGround(enemy, dt);
    if (left < ZONE) {
      this.captureHome(enemy, dt);
    }
    for (const tree of world.treesNear(enemy.x, enemy.z, 10)) {
      tree.up = false;
      this.emit('tree', { t: tree, dir: enemy.yaw });
    }
    const sin = Math.sin(enemy.yaw);
    const cos = Math.cos(enemy.yaw);
    const cannon = { ...GOLIATH_ARMS.cannon, range: enemy.spec.reach.land };
    const flak = { ...GOLIATH_ARMS.flak, range: enemy.spec.reach.air };
    const { shells, sam } = GOLIATH_ARMS;
    const tankTarget = this.tankSeen(enemy);
    for (const turret of enemy.turrets) {
      turret.cooldown -= dt;
      turret.mx = enemy.x + cos * turret.s * 6.6 + sin * turret.z * 6;
      turret.mz = enemy.z - sin * turret.s * 6.6 + cos * turret.z * 6;
      const target = turret.flak
        ? enemy.sees[0]
          ? this.hawk
          : tankTarget || enemy.mate
        : tankTarget || enemy.mate;
      this.aimAndFire(enemy, target?.hp > 0 ? target : null, turret.flak ? flak : cannon, dt, turret, 9);
    }
    const main = enemy.main;
    const target = tankTarget;
    main.cooldown -= dt;
    if (target) {
      main.gunYaw = turnTo(main.gunYaw, Math.atan2(target.x - enemy.x, target.z - enemy.z), dt * 0.35);
      if (
        main.cooldown < 0 &&
        Math.abs(wrap(main.gunYaw - Math.atan2(target.x - enemy.x, target.z - enemy.z))) < 0.05
      ) {
        main.cooldown = shells.every * this.difficulty.rate;
        for (let i = 0; i < shells.count; i++) {
          this.strikes.push({
            x: target.x + target.vx * 2 + (Math.random() - 0.5) * 30,
            z: target.z + target.vz * 2 + (Math.random() - 0.5) * 30,
            t: 2.6 + i * 0.35,
            r: shells.splash,
            dmg: shells.dmg * this.difficulty.dmg,
          });
        }
        this.emit('fire', {
          by: enemy,
          kind: 'arty',
          p: V3(enemy.x + Math.sin(main.gunYaw) * 14, enemy.y + 9, enemy.z + Math.cos(main.gunYaw) * 14),
          d: dirOf(main.gunYaw, 0.2),
        });
      }
    }
    enemy.gunYaw = main.gunYaw;
    enemy.gunPitch = 0.1;
    if ((enemy.samTimer = (enemy.samTimer ?? 8) - dt) < 0 && enemy.sees[0] && this.hawk.hp > 0) {
      enemy.samTimer = sam.every * this.difficulty.react + 4;
      this.hawk.painted = this.time;
      this.hawk.paintedBy = enemy;
      this.launchSam(enemy, this.hawk, sam.dmg);
    }
  },
};
