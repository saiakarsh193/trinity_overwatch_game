// Enemy behaviour: spotting players, driving, flying and shooting.
import { NOTICE, WAVE } from './config.js';
import { V3, approach, dirOf, dist, flat, sub, turnTo } from './geometry.js';
import { clamp, wrap } from '../world/maths.js';

/** Enemies stop at water deeper than this. */
const SHALLOW = 0.6;

/** Metres between two vehicles that pass each other on a bridge. */
const PASSING = 4.4;

/** Vehicles further apart than this, in metres, cannot be in each other's way. */
const NEAR = 30;

export const enemyMethods = {
  updateEnemy(enemy, dt) {
    const spec = enemy.spec;
    enemy.fired += dt;
    enemy.thinkTimer -= dt;
    enemy.pathTimer -= dt;
    enemy.cooldown -= dt;
    enemy.wardTimer = (enemy.wardTimer || 0) - dt;
    enemy.lased = Math.max(0, (enemy.lased || 0) - dt * 0.5);
    if (enemy.thinkTimer <= 0) {
      enemy.thinkTimer = 0.45;
      this.lookForTargets(enemy);
    }
    if (spec.boss) {
      return this.updateGoliath(enemy, dt);
    }
    if (spec.air) {
      return this.flyEnemy(enemy, dt);
    }
    if (spec.speed || enemy.drive) {
      this.driveEnemy(enemy, dt);
    }
    const target = enemy.target;
    if (enemy.group.alert > 0 && enemy === (enemy.group.lead ||= enemy)) {
      enemy.group.alert -= dt;
    }
    if (enemy.group.lead?.hp <= 0) {
      enemy.group.lead = null;
    }
    if (spec.gun) {
      this.aimAndFire(enemy, target, spec.gun, dt);
    }
    if (spec.sam) {
      this.updateSamLock(enemy, dt);
    }
    if (spec.arty) {
      this.updateArtillery(enemy, dt);
    }
  },

  lookForTargets(enemy) {
    const spec = enemy.spec;
    const eye = V3(enemy.x, enemy.y + enemy.h + 2, enemy.z);
    const awake = enemy.group.alert > 0;
    let best = null;
    let score = 1e9;
    this.units.forEach((unit, i) => {
      enemy.sees[i] = false;
      if (unit.hp <= 0 || this.hidesFrom(enemy, unit)) {
        return;
      }
      if (spec.sam && !this.inSectorOf(enemy, unit)) {
        return; // launchers only see their own sector
      }
      const distance = dist(enemy, unit);
      const quiet =
        unit === this.hawk
          ? unit.alt < 14
            ? NOTICE.low
            : unit.alt > 60
              ? NOTICE.high
              : NOTICE.middle
          : Math.abs(unit.speed) < 1
            ? NOTICE.parked
            : NOTICE.moving;
      const r =
        spec.see * this.enemySight() * (awake ? NOTICE.awake : quiet) * (unit.loud > 0 ? NOTICE.loud : 1);
      if (
        distance > r ||
        !this.world.sees(eye, V3(unit.x, unit.y + unit.h + 1, unit.z), 40) ||
        this.smokeBlocks(eye, unit)
      ) {
        return;
      }
      enemy.sees[i] = true;
      const gun = spec.gun;
      const w2 = gun ? (i ? gun.land : gun.air) : spec.sam ? (i ? 0 : 1) : 1;
      if (w2 && distance / w2 < score) {
        score = distance / w2;
        best = unit;
      }
    });
    enemy.mate = null;
    if (spec.gun || spec.boss) {
      for (const unit of this.helpers) {
        const distance = dist(enemy, unit);
        const weight = unit.spec.air ? (spec.gun?.air || 0) * 0.7 : spec.gun?.land || (spec.boss ? 1 : 0);
        if (
          unit.hp <= 0 ||
          !weight ||
          distance > spec.see * this.enemySight() * (awake ? 1 : 0.6) ||
          (enemy.mate && distance > dist(enemy, enemy.mate)) ||
          !this.world.sees(eye, V3(unit.x, unit.y + unit.h + 1, unit.z), 40) ||
          this.smokeBlocks(eye, unit)
        ) {
          continue;
        }
        enemy.mate = unit;
        if (spec.gun && (distance * 1.3) / weight < score) {
          score = (distance * 1.3) / weight;
          best = unit;
        }
      }
    }
    if (best) {
      enemy.notice = (enemy.notice || 0) + 0.45;
      if (enemy.notice > this.difficulty.react || awake || best === this.ghost) {
        if (!awake) {
          this.emit('alerted', { e: enemy });
        }
        enemy.group.alert = 22;
        if (best !== this.ghost) {
          enemy.group.last = { x: best.x, z: best.z };
        }
        enemy.target = best;
      }
    } else {
      enemy.notice = Math.max(0, (enemy.notice || 0) - 0.2);
      enemy.target = null;
    }
  },

  driveEnemy(enemy, dt) {
    const world = this.world;
    const spec = enemy.spec;
    const group = enemy.group;
    const target = enemy.target;
    const onGuard = this.onGuard(enemy);
    let goal = null;
    let stop = 6;
    if (group.wave && target && spec.gun.kind !== 'cannon' && flat(enemy, target) < WAVE.hunt) {
      goal = target; // the fast ones of an attack wave go for the players
      stop = spec.gun.range * (0.4 + ((enemy.id * 0.37) % 1) * 0.35);
    } else if (group.convoy) {
      goal = group.convoy;
      stop = 25;
    } else if (onGuard) {
      goal = this.beatPoint(enemy);
      stop = 10;
    } else if (target && spec.gun) {
      goal = target;
      stop = spec.gun.range * (0.55 + ((enemy.id * 0.37) % 1) * 0.3);
    } else if (group.escort?.hp > 0) {
      const boss = group.escort; // the guards keep just ahead of Goliath, the rest of its convoy beside and behind it
      const { side, back } = enemy.slot || { side: 0, back: -60 };
      const [sin, cos] = [Math.sin(boss.yaw), Math.cos(boss.yaw)];
      goal = { x: boss.x - sin * back + cos * side, z: boss.z - cos * back - sin * side };
      stop = enemy.slot ? 12 : 35;
    } else if (enemy.onGhost > 0 && spec.gun?.land) {
      goal = this.ghost; // lost sight of it: keep coming
      stop = 15;
    } else if (group.alert > 0 && group.last && (spec.gun || enemy.drive)) {
      goal = group.last;
      stop = group.last.search ? 15 : 60;
    } else if (group.patrol) {
      const p = group.patrol[group.leg || 0];
      goal = p;
      stop = 70;
      if (flat(enemy, p) < 75) {
        group.leg = ((group.leg || 0) + 1) % group.patrol.length;
      }
    } else if (flat(enemy, enemy.home) > 40) {
      goal = enemy.home;
      stop = 12;
    }
    if (
      goal &&
      !group.convoy &&
      group.home &&
      flat(goal, group.home) > 520 &&
      flat(enemy, group.home) > 420
    ) {
      goal = null;
    }
    let wantSpeed = 0;
    if (goal && flat(enemy, goal) > stop) {
      if (
        (enemy.pathTimer <= 0 && (!enemy.path.length || flat(goal, enemy.goal || goal) > 60)) ||
        !enemy.goal
      ) {
        if (this.pathQueue > 0) {
          this.pathQueue--;
          enemy.path = world.path(enemy, goal);
          enemy.goal = { x: goal.x, z: goal.z };
          enemy.pathTimer = 5 + Math.random() * 3;
        }
      }
      while (enemy.path.length && flat(enemy, enemy.path[0]) < 9) {
        enemy.path.shift();
      }
      const p = enemy.path[0];
      if (p) {
        const next = world.steerPoint(enemy, p, SHALLOW);
        const to = Math.atan2(next.x - enemy.x, next.z - enemy.z) + this.dodge(enemy, dt);
        const off = Math.abs(wrap(to - enemy.yaw));
        enemy.yaw = turnTo(enemy.yaw, to, dt * 1.5);
        const top = enemy.drive || spec.speed;
        const cruise = group.pace
          ? Math.min(top, group.pace)
          : top * (group.convoy ? 0.75 : group.alert > 0 && !onGuard ? 1 : 0.5);
        wantSpeed = cruise * (off > 0.9 ? 0.15 : 1);
      }
    } else {
      enemy.path = [];
    }
    const from = { x: enemy.x, z: enemy.z };
    const onBridge = !!world.bridgeUnder(enemy);
    for (const other of this.alive) {
      const near = Math.abs(other.x - enemy.x) < NEAR && Math.abs(other.z - enemy.z) < NEAR;
      if (near && other !== enemy && !other.spec.air) {
        const distance = flat(enemy, other);
        const r = onBridge ? PASSING : enemy.r + other.r + 1; // two lanes on a bridge
        if (distance < r + 6 && distance > 0.01) {
          const ahead =
            ((other.x - enemy.x) * Math.sin(enemy.yaw) + (other.z - enemy.z) * Math.cos(enemy.yaw)) /
            distance;
          if (ahead > 0.6 && other.id < enemy.id) {
            wantSpeed *= 0.2;
          }
          if (distance < r) {
            const x = enemy.x + ((enemy.x - other.x) / distance) * dt * 4;
            const z = enemy.z + ((enemy.z - other.z) / distance) * dt * 4;
            if (world.groundAt(x, z) > -SHALLOW) {
              enemy.x = x;
              enemy.z = z;
            }
          }
        }
      }
    }
    enemy.speed = approach(enemy.speed, wantSpeed, 1 - Math.exp(-dt * 1.6));
    enemy.pushing = wantSpeed > 3;
    const p = {
      x: enemy.x + Math.sin(enemy.yaw) * enemy.speed * dt,
      z: enemy.z + Math.cos(enemy.yaw) * enemy.speed * dt,
    };
    world.pushOut(p, enemy.r * 0.8);
    world.keepOnDeck(from, p);
    if (world.groundAt(p.x, p.z) > -SHALLOW) {
      enemy.x = p.x;
      enemy.z = p.z;
    } else if (world.groundAt(p.x, enemy.z) > -SHALLOW) {
      enemy.x = p.x; // slide along the shore
    } else if (world.groundAt(enemy.x, p.z) > -SHALLOW) {
      enemy.z = p.z;
    }
    this.settleOnGround(enemy, dt);
    enemy.vx = Math.sin(enemy.yaw) * enemy.speed;
    enemy.vz = Math.cos(enemy.yaw) * enemy.speed;
    if (enemy.speed > 3 && enemy.r > 3) {
      for (const tree of world.treesNear(enemy.x, enemy.z, 2.2)) {
        tree.up = false;
        this.emit('tree', { t: tree, dir: enemy.yaw });
      }
    }
  },

  /** Wedged against a wreck or a wall: turn aside for a moment, left and right in turn. Returns the angle to add. */
  dodge(enemy, dt) {
    const was = (enemy.wedge ||= { x: enemy.x, z: enemy.z, time: 0, aside: 0, turn: 1 });
    if (was.aside > 0) {
      was.aside -= dt;
      return was.turn * 1.2;
    }
    if (!enemy.pushing || flat(enemy, was) > 2.5) {
      Object.assign(was, { x: enemy.x, z: enemy.z, time: 0 });
    } else if ((was.time += dt) > 2) {
      Object.assign(was, { x: enemy.x, z: enemy.z, time: 0, aside: 1.6, turn: -was.turn });
    }
    return 0;
  },

  settleOnGround(enemy, dt) {
    enemy.y = approach(enemy.y, this.world.groundAt(enemy.x, enemy.z), 1 - Math.exp(-dt * 12));
    const n = this.world.normalAt(enemy.x, enemy.z, V3());
    for (const k of ['x', 'y', 'z']) {
      enemy.up[k] = approach(enemy.up[k], n[k], 1 - Math.exp(-dt * 6));
    }
  },

  aimAndFire(enemy, target, weapon, dt, mount = enemy, height = enemy.h + 1) {
    if (!target) {
      mount.gunYaw = turnTo(mount.gunYaw, enemy.yaw, dt * 0.6);
      mount.gunPitch = approach(mount.gunPitch, 0, dt);
      return;
    }
    const muzzle = V3(mount.mx ?? enemy.x, enemy.y + height, mount.mz ?? enemy.z);
    const distance = dist(muzzle, target);
    const aimAt = this.leadTarget(muzzle, null, target, weapon.v);
    const delta = sub(aimAt, muzzle);
    const yaw = Math.atan2(delta.x, delta.z);
    mount.gunYaw = turnTo(mount.gunYaw, yaw, dt * (weapon.kind === 'cannon' ? 0.85 : 2));
    mount.gunPitch = approach(
      mount.gunPitch,
      Math.atan2(delta.y, Math.hypot(delta.x, delta.z)),
      1 - Math.exp(-dt * 5),
    );
    if (
      mount.cooldown > 0 ||
      distance > weapon.range ||
      Math.abs(wrap(yaw - mount.gunYaw)) > 0.06 ||
      !(enemy.foe
        ? target.kind === 'escort'
          ? enemy.mate === target
          : enemy.sees[this.units.indexOf(target)]
        : true)
    ) {
      return;
    }
    const slow = enemy.foe
      ? this.difficulty.rate * this.supplyFactor(enemy) * (enemy.group.wave ? WAVE.fire : 1)
      : 1;
    if (weapon.burst) {
      mount.burst = (mount.burst || 0) + 1;
      mount.cooldown = weapon.every * slow;
      if (mount.burst >= weapon.burst[0]) {
        mount.burst = 0;
        mount.cooldown = weapon.burst[1] * slow * (0.8 + Math.random() * 0.6);
      }
    } else {
      mount.cooldown = weapon.every * slow * (0.9 + Math.random() * 0.4);
    }
    const dodge = 1 + Math.hypot(target.vx, target.vz) / 22;
    const error = (enemy.foe ? this.difficulty.aim : 1) * dodge;
    const miss = distance * weapon.spread * error * 0.9;
    enemy.fired = 0;
    this.shoot(
      enemy,
      V3(
        muzzle.x + Math.sin(mount.gunYaw) * enemy.r * 0.9,
        muzzle.y,
        muzzle.z + Math.cos(mount.gunYaw) * enemy.r * 0.9,
      ),
      V3(
        aimAt.x + (Math.random() - 0.5) * miss * 2,
        aimAt.y + (Math.random() - 0.5) * miss,
        aimAt.z + (Math.random() - 0.5) * miss * 2,
      ),
      {
        ...weapon,
        dmg: weapon.dmg * (enemy.foe ? this.difficulty.dmg : 1),
        spread: weapon.spread * 0.4,
        splash: weapon.kind === 'cannon' ? 4 : 0,
      },
    );
  },

  /** SAM launcher: needs an unbroken lock, so hills, trees and flares all work. */
  updateSamLock(enemy, dt) {
    const sam = enemy.spec.sam;
    const target = this.hawk;
    const distance = dist(enemy, target);
    const ok =
      target.hp > 0 &&
      enemy.sees[0] &&
      distance < sam.range &&
      !target.decoy &&
      this.inSectorOf(enemy, target);
    enemy.lockOn = clamp(enemy.lockOn + (ok ? dt : -dt * 1.6), 0, sam.lock * this.difficulty.react + 0.1);
    if (ok) {
      enemy.gunYaw = turnTo(enemy.gunYaw, Math.atan2(target.x - enemy.x, target.z - enemy.z), dt * 1.4);
      enemy.gunPitch = approach(enemy.gunPitch, 0.55, dt * 2);
      target.painted = this.time;
      target.paintedBy = enemy;
    }
    if (ok && enemy.lockOn > sam.lock * this.difficulty.react && enemy.cooldown <= 0) {
      enemy.cooldown = sam.every * (0.85 + this.difficulty.react * 0.25);
      enemy.lockOn = 0;
      enemy.fired = 0;
      this.launchSam(enemy, target, sam.dmg);
    }
  },

  updateArtillery(enemy, dt) {
    const gun = enemy.spec.arty;
    const target =
      this.tanks
        .filter((t) => t.hp > 0 && t.spotted && !this.hidesFrom(enemy, t))
        .sort((p, q) => flat(p, enemy) - flat(q, enemy))[0] || this.hammer;
    const seen = target.hp > 0 && target.spotted && !this.hidesFrom(enemy, target);
    const distance = flat(enemy, target);
    enemy.gunPitch = approach(enemy.gunPitch, seen ? 0.85 : 0.2, dt);
    if (seen) {
      enemy.gunYaw = turnTo(enemy.gunYaw, Math.atan2(target.x - enemy.x, target.z - enemy.z), dt * 0.6);
    }
    if (!seen || distance > gun.range || distance < gun.near || enemy.cooldown > 0) {
      return;
    }
    enemy.cooldown =
      gun.every * this.difficulty.rate * this.supplyFactor(enemy) * (0.8 + Math.random() * 0.5);
    enemy.fired = 0;
    const flightTime = gun.flight;
    const lead = 0.55;
    this.emit('fire', {
      by: enemy,
      kind: 'arty',
      p: V3(enemy.x + Math.sin(enemy.gunYaw) * 6, enemy.y + 7, enemy.z + Math.cos(enemy.gunYaw) * 6),
      d: dirOf(enemy.gunYaw, 0.85),
    });
    for (let i = 0; i < gun.shells; i++) {
      this.strikes.push({
        x: target.x + target.vx * flightTime * lead + (Math.random() - 0.5) * 34 * this.difficulty.aim,
        z: target.z + target.vz * flightTime * lead + (Math.random() - 0.5) * 34 * this.difficulty.aim,
        t: flightTime + i * 0.5,
        r: gun.splash,
        dmg: gun.dmg * this.difficulty.dmg,
      });
    }
  },

  flyEnemy(enemy, dt) {
    const world = this.world;
    const spec = enemy.spec;
    const target =
      enemy.target ||
      (enemy.group.wave && this.world.hq) ||
      this.units
        .filter((u) => u.hp > 0 && !this.hidesFrom(enemy, u))
        .sort((a, b) => dist(a, enemy) - dist(b, enemy))[0];
    if (!target) {
      return;
    }
    const distance = flat(enemy, target);
    const drone = !!spec.ram;
    enemy.phase = (enemy.phase ?? enemy.id) + dt;
    const bearing = Math.atan2(target.x - enemy.x, target.z - enemy.z);
    const orbit = drone ? 0 : distance < 260 ? 1.4 * Math.sign(Math.sin(enemy.phase * 0.13)) : 0;
    let topSpeed = spec.speed;
    if (!drone && distance < 170) {
      topSpeed *= 0.6;
    }
    const dir = bearing + orbit;
    const blend = 1 - Math.exp(-dt * (drone ? 2 : 0.9));
    enemy.vx = approach(enemy.vx, Math.sin(dir) * topSpeed, blend);
    enemy.vz = approach(enemy.vz, Math.cos(dir) * topSpeed, blend);
    const ground = Math.max(
      0,
      world.heightAt(enemy.x + enemy.vx, enemy.z + enemy.vz),
      world.heightAt(enemy.x, enemy.z),
    );
    const y =
      drone && distance < 120
        ? target.y + target.h + (distance > 40 ? 10 : 0)
        : ground + (drone ? 26 : 34 + Math.sin(enemy.phase * 0.4) * 12);
    enemy.vy = clamp((y - enemy.y) * 1.3, -16, 16);
    enemy.x += enemy.vx * dt;
    enemy.z += enemy.vz * dt;
    enemy.y = Math.max(enemy.y + enemy.vy * dt, ground + 1.5);
    const was = enemy.yaw;
    enemy.yaw = turnTo(enemy.yaw, bearing, dt * 2);
    enemy.turnRate = approach(enemy.turnRate || 0, (enemy.yaw - was) / dt, 1 - Math.exp(-dt * 5));
    enemy.speed = Math.hypot(enemy.vx, enemy.vz);
    const sin = Math.sin(enemy.yaw);
    const cos = Math.cos(enemy.yaw);
    enemy.nose = approach(enemy.nose || 0, (enemy.vx * sin + enemy.vz * cos) * 0.006, dt * 3);
    enemy.roll = approach(
      enemy.roll || 0,
      -(enemy.vx * cos - enemy.vz * sin) * 0.01 - enemy.turnRate * 0.2,
      dt * 3,
    );
    if (drone) {
      if (dist(enemy, target) < 6) {
        this.hurt(target, spec.ram * this.difficulty.dmg, enemy, enemy);
        this.emit('blast', { p: V3(enemy.x, enemy.y, enemy.z), r: 5 });
        this.hurt(enemy, 999, null);
      }
    } else {
      this.aimAndFire(enemy, enemy.target, spec.gun, dt, enemy, -1);
    }
  },

  /** Closest player tank this enemy can see. */
  tankSeen(enemy) {
    return (
      this.tanks
        .filter((t, i) => t.hp > 0 && enemy.sees[i + 1])
        .sort((a, b) => flat(a, enemy) - flat(b, enemy))[0] || null
    );
  },
};
