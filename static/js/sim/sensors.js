// Sensor fusion: the laser, jamming, smoke and what each vehicle knows about each enemy.
import { LASER, SIGHT } from './config.js';
import { V3, dist, flat, len, sub } from './geometry.js';
import { clamp } from '../world/maths.js';

export const sensorMethods = {
  /** Is there a working jammer near this point, in the same sector? */
  jammed(p) {
    return this.alive.some((e) => e.spec.jam && flat(e, p) < e.spec.jam && this.inSectorOf(e, p));
  },

  smokeBlocks(from, to) {
    return this.smokes.some((smoke) => {
      const delta = sub(to, from);
      const distance = len(delta) || 1;
      const along = clamp(
        ((smoke.x - from.x) * delta.x + (smoke.y - from.y) * delta.y + (smoke.z - from.z) * delta.z) /
          distance,
        0,
        distance,
      );
      const closest = V3(
        from.x + (delta.x / distance) * along,
        from.y + (delta.y / distance) * along,
        from.z + (delta.z / distance) * along,
      );
      return dist(closest, smoke) < smoke.r * Math.min(1, smoke.life / 2);
    });
  },

  updateLaser(dt, input) {
    const heli = this.hawk;
    if (heli.hp > 0) {
      if (input.hit.a) {
        this.tryLock(heli);
      }
      if (input.hit.y) {
        heli.thermal = !heli.thermal;
        this.emit('thermal', { to: 'hawk' });
      }
    }
    const active = heli.hp > 0 && heli.zoom && heli.range < this.laserReach();
    const point =
      active &&
      (heli.lock && !heli.lockLost ? V3(heli.lock.x, heli.lock.y + heli.lock.h, heli.lock.z) : heli.aim);
    const blocked = active ? this.laserBlock(point) : null; // 'tower' or 'jammer'
    const target = active ? heli.lock || heli.over : null;
    if (!active || blocked || (target && this.smokeBlocks(heli, target))) {
      this.laser = null;
      this.laserJam = blocked;
      heli.laser = 0;
      return;
    }
    this.laserJam = null;
    const fused = !!target?.track?.fused;
    const rate = fused ? 2 : 1;
    if (heli.on !== target) {
      heli.on = target;
      heli.laser = Math.min(heli.laser, 0.35);
    }
    heli.laser = Math.min(1, heli.laser + (dt / LASER.time) * rate * heli.laserRate);
    this.laser = { p: point, unit: target, ready: heli.laser >= 1, fused };
    if (target) {
      target.lased = (target.lased || 0) + dt;
      if (target.lased > 2.5 * this.difficulty.react) {
        target.group.alert = Math.max(target.group.alert, 12);
      }
    }
  },

  /** Report a contact from one sensor. err = how wrong its position may be, in metres. */
  reportContact(enemy, sensor, err) {
    const track = (enemy.track ||= {
      eye: 99,
      tank: 99,
      radar: 99,
      err: 200,
      x: enemy.x,
      z: enemy.z,
      y: enemy.y,
      known: false,
      age: 0,
      fused: false,
    });
    track[sensor] = 0;
    const fresh = sensor !== 'radar' || (track.eye > 1.5 && track.tank > 1.5);
    if (fresh) {
      if (sensor === 'radar') {
        const a = Math.random() * 6.28;
        const r = Math.random() * err;
        track.x = enemy.x + Math.cos(a) * r;
        track.z = enemy.z + Math.sin(a) * r;
        track.err = err;
      } else {
        if (!track.known) {
          track.known = true;
          if (sensor !== 'tower') {
            this.emit('contact', { e: enemy, by: sensor });
          }
        }
        track.x = enemy.x;
        track.z = enemy.z;
        track.err = 0;
      }
      track.y = enemy.y;
      track.age = 0;
    }
  },

  updateSensors(dt) {
    this.senseTimer = (this.senseTimer || 0) - dt;
    const { hawk: heli, world } = this;
    for (const enemy of this.alive) {
      const track = enemy.track;
      if (!track) {
        continue;
      }
      track.eye += dt;
      track.tank += dt;
      track.radar += dt;
      track.age += dt;
      const moves = enemy.spec.speed || enemy.drive;
      if (track.age > 0.6 && moves) {
        track.err = Math.min(160, track.err + dt * 7);
      }
      const was = track.fused;
      track.fused = track.eye < 2.5 && Math.min(track.tank, track.radar) < 6 && !this.split;
      if (track.fused && !was) {
        this.emit('fused', { e: enemy });
        this.countBonus('fused', enemy);
      }
      if (track.age < 0.3 && track.err === 0) {
        track.x = enemy.x;
        track.y = enemy.y;
        track.z = enemy.z;
      }
      if (track.age > 26 && moves) {
        enemy.track = null;
      }
    }
    if (this.senseTimer > 0) {
      return;
    }
    this.senseTimer = 0.22;
    this.split = this.units.some((u) => u.hp > 0 && this.jammed(u));
    this.sweep = ((this.sweep || 0) + 1) % 11;
    const see = (unit, enemy, range, cone, cover) => {
      const { eye, dir } = this.view(unit);
      const offset = V3(enemy.x - eye.x, enemy.y + enemy.h - eye.y, enemy.z - eye.z);
      const distance = len(offset);
      return distance < 130 * Math.min(1, 0.4 + this.sightOf(unit)) ||
        (distance < range * this.sightOf(unit) &&
          (offset.x * dir.x + offset.y * dir.y + offset.z * dir.z) / distance > cone)
        ? world.sees(eye, V3(enemy.x, enemy.y + enemy.h + 1.2, enemy.z), cover) &&
            !this.smokeBlocks(eye, enemy)
        : false;
    };
    for (const enemy of this.alive) {
      if (
        heli.hp > 0 &&
        see(heli, enemy, SIGHT.hawk[heli.zoom ? 1 : 0], heli.zoom ? 0.985 : 0.72, heli.thermal ? 115 : 48)
      ) {
        this.reportContact(enemy, 'eye', 0);
      }
      for (const tank of this.tanks) {
        if (
          tank.hp > 0 &&
          see(tank, enemy, SIGHT.tank[tank.zoom ? 1 : 0], tank.zoom ? 0.975 : 0.74, tank.thermal ? 115 : 46)
        ) {
          this.reportContact(enemy, 'tank', 0);
        }
      }
      for (const tank of this.tanks) {
        if (
          tank.hp > 0 &&
          this.sweep === 0 &&
          flat(tank, enemy) < 520 &&
          (Math.abs(enemy.speed) > 2 || enemy.fired < 4 || enemy.spec.air)
        ) {
          this.reportContact(enemy, 'radar', 32);
        }
      }
    }
    this.watchSectors();
    for (const sector of this.tasks) {
      if (!sector.seen && sector.core.some((e) => e.track?.known)) {
        sector.seen = true;
        this.note(`${sector.name} found. ${sector.advice}`);
      }
    }
  },
};
