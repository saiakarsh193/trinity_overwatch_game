// Guided missiles: laser-guided, anti-air and enemy SAMs.
import { AIR, GUIDED, RANGE, SAM } from './config.js';
import { V3, dirOf, dist, flat, len, sub } from './geometry.js';
import { clamp, lerp } from '../world/maths.js';

export const missileMethods = {
  /** Keep an aircraft near the crosshair to lock it. Twice as fast when the helicopter sees it too. */
  updateAirLock(tank, dt) {
    const { eye, dir } = this.view(tank);
    let best = null;
    let bestAngle = tank.zoom ? 0.07 : 0.15;
    for (const enemy of this.alive) {
      if (enemy.spec.air) {
        const offset = V3(enemy.x - eye.x, enemy.y + enemy.h - eye.y, enemy.z - eye.z);
        const distance = len(offset);
        if (distance > AIR.range) {
          continue;
        }
        const angle =
          Math.acos(clamp((offset.x * dir.x + offset.y * dir.y + offset.z * dir.z) / distance, -1, 1)) -
          enemy.r / distance -
          (enemy === tank.air ? 0.05 : 0);
        if (angle < bestAngle && this.world.sees(eye, enemy, 60) && !this.smokeBlocks(eye, enemy)) {
          bestAngle = angle;
          best = enemy;
        }
      }
    }
    if (best !== tank.air) {
      tank.air = best;
      tank.airLock = 0;
    }
    if (best && tank.airLock < 1) {
      tank.airLock = Math.min(1, tank.airLock + (dt / AIR.lock) * tank.seeker * (best.track?.fused ? 2 : 1));
      if (tank.airLock >= 1 && tank.airMissiles > 0) {
        this.emit('lock', { e: best, by: tank, to: tank.kind });
      }
    }
  },

  launch(tank) {
    const laser = this.laser;
    const refuse = (t) => {
      this.note(t, tank.kind, 'warn');
      this.emit('nope', { to: tank.kind });
    };
    if (tank.launchTimer > 0) {
      return;
    }
    if (tank.air && tank.airLock >= 1 && tank.airMissiles > 0) {
      return this.launchAir(tank);
    }
    if (tank.air && !this.laser?.ready) {
      return refuse(tank.airMissiles > 0 ? 'Still locking the aircraft' : 'Anti-air rack empty');
    }
    if (tank.rack <= 0) {
      return refuse('Missile rack empty');
    }
    if (this.laserJam) {
      return refuse(
        this.laserJam === 'tower'
          ? 'No laser here until the radio tower is hacked'
          : 'Laser jammed. Destroy the jammers in that sector',
      );
    }
    if (!laser) {
      return refuse('No laser spot. Ask the helicopter to hold its laser on a target');
    }
    if (!laser.ready) {
      return refuse('Laser still settling');
    }
    const distance = flat(tank, laser.p);
    if (distance > RANGE.missile) {
      return refuse(`Target ${Math.round(distance)} m away. Missiles reach ${RANGE.missile} m`);
    }
    tank.rack--;
    tank.shot = 0;
    tank.launchTimer = 0.45;
    this.stats.launched++;
    const side = tank.rack % 2 ? 1 : -1;
    const y = tank.gunYaw;
    const p = V3(tank.x + Math.cos(y) * 2 * side, tank.y + 3.6, tank.z - Math.sin(y) * 2 * side);
    const { pitch, climb, arm, dive } = this.launchPath(p, laser);
    const v = dirOf(Math.atan2(laser.p.x - p.x, laser.p.z - p.z), pitch);
    this.missiles.push({
      ...p,
      vx: v.x * 40,
      vy: v.y * 40,
      vz: v.z * 40,
      speed: 45,
      climb,
      arm,
      dive,
      life: 32,
      goal: { ...laser.p },
      unit: laser.unit,
      fused: laser.fused,
      lost: 0,
      id: this.id++,
      guided: true,
      dmg: GUIDED.dmg * tank.missilePower,
      from: tank,
      start: { x: tank.x, z: tank.z },
    });
    this.emit('launch', { p, u: tank });
    tank.loud = 1;
  },

  /**
   * How a laser-guided missile leaves the tank. pitch: launch angle. climb: seconds before it turns to the laser.
   * arm: seconds before it can explode. dive: how sharply it turns near the target. Close targets get a flat, direct shot, or a high one if a hill is in the way.
   */
  launchPath(from, laser) {
    const distance = flat(from, laser.p);
    if (distance > 110) {
      return { pitch: 1.05, climb: 0.35, arm: 0.3, dive: 4.2 };
    }
    const target = V3(laser.p.x, laser.p.y + 1, laser.p.z);
    if (this.world.sees(from, target, 6)) {
      return { pitch: Math.atan2(target.y - from.y, Math.max(1, distance)), climb: 0, arm: 0, dive: 10 };
    }
    return { pitch: 1.45, climb: 0.7, arm: 0.3, dive: 10 };
  },

  launchAir(tank) {
    const target = tank.air;
    const p = V3(tank.x, tank.y + 4, tank.z);
    const delta = sub(target, p);
    const distance = len(delta) || 1;
    tank.airMissiles--;
    tank.shot = 0;
    tank.launchTimer = 0.45;
    tank.loud = 1;
    this.stats.launched++;
    this.missiles.push({
      ...p,
      air: true,
      vx: (delta.x / distance) * 50,
      vy: (delta.y / distance) * 50 + 22,
      vz: (delta.z / distance) * 50,
      speed: 60,
      life: 7,
      target,
      goal: { x: target.x, y: target.y, z: target.z },
      fused: !!target.track?.fused,
      lost: 0,
      id: this.id++,
      dmg: AIR.dmg,
      from: tank,
    });
    this.emit('launch', { p, u: tank });
  },

  launchSam(enemy, target, dmg) {
    const delta = sub(target, enemy);
    const distance = len(delta);
    this.missiles.push({
      foe: true,
      x: enemy.x,
      y: enemy.y + 4,
      z: enemy.z,
      vx: (delta.x / distance) * 30,
      vy: 45,
      vz: (delta.z / distance) * 30,
      speed: 50,
      life: 13,
      target,
      goal: { ...target },
      lost: 0,
      id: this.id++,
      dmg,
      from: enemy,
    });
    this.emit('samLaunch', { e: enemy, p: V3(enemy.x, enemy.y + 4, enemy.z) });
  },

  moveMissiles(dt) {
    for (const missile of this.missiles) {
      missile.life -= dt;
      missile.age = (missile.age || 0) + dt;
      const top = missile.foe ? 165 : missile.air ? 270 : 215;
      const boost = missile.foe ? 85 : missile.air ? 160 : 75;
      missile.speed = Math.min(top, missile.speed + boost * dt);
      const homing = missile.foe || missile.air;
      const { steerTo, turn } = homing ? this.followTarget(missile, dt) : this.followLaser(missile, dt);
      if (!homing && missile.age > Math.min(0.6, missile.arm * 2) && this.shotDown(missile)) {
        continue;
      }
      const from = V3(missile.x, missile.y, missile.z);
      this.flyMissile(missile, steerTo, turn, dt);
      this.checkMissileHit(missile, from);
    }
    this.missiles = this.missiles.filter((m) => !m.done);
  },

  /** Anti-air missiles and SAMs chase their target until they lose sight of it. */
  followTarget(missile, dt) {
    const world = this.world;
    if (missile.air && !(missile.target?.hp > 0)) {
      missile.target =
        this.alive
          .filter((e) => e.spec.air && e.hp > 0 && dist(e, missile) < 260)
          .sort((a, b) => dist(a, missile) - dist(b, missile))[0] || null;
    }
    if (missile.target?.hp > 0) {
      const target = missile.target;
      const t = dist(missile, target) / missile.speed;
      missile.goal = V3(
        target.x + target.vx * t * 0.8,
        target.y + (target.vy || 0) * t * 0.8,
        target.z + target.vz * t * 0.8,
      );
      const outOfReach = missile.from?.spec?.sam && !this.inSectorOf(missile.from, target);
      if (outOfReach) {
        missile.target = null; // it gives up at its sector's border
      } else if (!world.sees(missile, target, 80)) {
        missile.lost += dt;
        if (missile.lost > (missile.air ? 0.5 : SAM.memory)) {
          missile.target = null;
        }
      }
    } else if (missile.fool) {
      missile.goal = missile.fool;
    }
    const turn = missile.air ? (missile.age < 0.2 ? 0.4 : 3.4) : missile.age < 0.5 ? 0.3 : SAM.turn;
    return { steerTo: missile.goal, turn };
  },

  /** Laser-guided missiles fly high over the hills, then dive on the laser spot. */
  followLaser(missile, dt) {
    const oldGoal = missile.goal;
    const laser = this.laser;
    const inRange = laser && flat(laser.p, missile.start) <= RANGE.missile;
    if (inRange && flat(laser.p, missile.goal) < 420) {
      missile.goal = { ...laser.p };
      missile.unit = laser.unit;
      missile.fused = laser.fused;
      missile.lost = 0;
    } else {
      missile.lost += dt;
      if (missile.lost > 0.4 && !missile.told) {
        missile.told = true;
        this.emit('lostGuide');
      }
      if (missile.lost < 0.1) {
        missile.told = false;
      }
    }
    const goal = missile.goal;
    const distance = flat(missile, goal);
    if (distance <= 170) {
      return { steerTo: oldGoal, turn: missile.age < missile.climb ? 0 : missile.dive };
    }
    const hillAhead = this.world.heightAt(missile.x + missile.vx * 0.8, missile.z + missile.vz * 0.8);
    const cruise = Math.max(hillAhead, goal.y) + 75;
    const steerTo = V3(
      missile.x + ((goal.x - missile.x) / distance) * 100,
      Math.min(cruise, goal.y + 75 + distance * 0.25),
      missile.z + ((goal.z - missile.z) / distance) * 100,
    );
    return { steerTo, turn: missile.age < missile.climb ? 0 : 2.1 };
  },

  /** Enemy missile defence. True when it stops this missile. */
  shotDown(missile) {
    const enemy = this.alive.find(
      (q) => q.spec.ward && q.hp > 0 && q.wardTimer <= 0 && dist(q, missile) < q.spec.ward.range,
    );
    if (!enemy) {
      return false;
    }
    enemy.wardTimer = enemy.spec.ward.every;
    missile.done = true;
    this.emit('intercept', { p: V3(missile.x, missile.y, missile.z), e: enemy });
    this.reportContact(enemy, 'eye', 0);
    if (!(this.wardNoteUntil > this.time)) {
      this.wardNoteUntil = this.time + 40;
      this.tip('Missile shot down. Fire two together', 'both', 'warn');
    }
    return true;
  },

  /** Swing the missile towards a point, at most `turn` radians a second, and move it. */
  flyMissile(missile, steerTo, turn, dt) {
    const velocity = V3(missile.vx, missile.vy, missile.vz);
    const speed = len(velocity) || 1;
    const want = sub(steerTo, missile);
    const wantLength = len(want) || 1;
    const angle = Math.acos(
      clamp((velocity.x * want.x + velocity.y * want.y + velocity.z * want.z) / speed / wantLength, -1, 1),
    );
    const blend = angle > 0.001 ? Math.min(1, (turn * dt) / angle) : 1;
    const heading = V3(
      lerp(velocity.x / speed, want.x / wantLength, blend),
      lerp(velocity.y / speed, want.y / wantLength, blend),
      lerp(velocity.z / speed, want.z / wantLength, blend),
    );
    const headingLength = len(heading) || 1;
    missile.vx = (heading.x / headingLength) * missile.speed;
    missile.vy = (heading.y / headingLength) * missile.speed;
    missile.vz = (heading.z / headingLength) * missile.speed;
    missile.x += missile.vx * dt;
    missile.y += missile.vy * dt;
    missile.z += missile.vz * dt;
  },

  checkMissileHit(missile, from) {
    const world = this.world;
    const armed = missile.age > (missile.air ? 0.1 : (missile.arm ?? 0.3));
    const list = missile.foe
      ? this.units.filter((u) => u.hp > 0 && !(missile.fooled && u === this.hawk))
      : missile.air
        ? this.alive.filter((e) => e.spec.air && e.hp > 0)
        : this.alive;
    const hit =
      armed && list.find((e) => this.passesThrough(from, missile, e, missile.foe || missile.air ? 5 : 1.5));
    if (hit) {
      this.explodeMissile(missile, hit);
    } else if (
      missile.life <= 0 ||
      missile.y < Math.max(0, world.heightAt(missile.x, missile.z)) ||
      (armed && world.hitSolid(missile.x, missile.y, missile.z))
    ) {
      this.explodeMissile(missile, null);
    }
  },

  explodeMissile(missile, hit) {
    missile.done = true;
    if (missile.foe) {
      this.emit('blast', { p: V3(missile.x, missile.y, missile.z), r: 5, air: true });
      if (hit) {
        this.hurt(hit, missile.dmg * this.difficulty.dmg, missile.from, missile);
      }
      return;
    }
    if (missile.air) {
      this.emit('blast', { p: V3(missile.x, missile.y, missile.z), r: 6, air: true });
      if (hit) {
        this.stats.hits++;
        if (missile.fused) {
          this.stats.fused++;
        }
        this.hurt(hit, missile.dmg * (missile.fused ? GUIDED.fused : 1), missile.from, missile);
        for (const enemy of this.alive) {
          if (enemy !== hit && enemy.spec.air && enemy.hp > 0 && dist(enemy, missile) < 14) {
            this.hurt(enemy, missile.dmg * 0.4, missile.from, missile);
          }
        }
      }
      return;
    }
    if (hit?.spec.boss && hit.shield > 0) {
      hit.shield--;
      hit.shieldTimer = 0;
      this.emit('intercept', { p: V3(missile.x, missile.y, missile.z), e: hit });
      if (!hit.shield) {
        this.note('Goliath point defence down. Hit it now', 'both', 'good');
      }
      return;
    }
    const p = V3(missile.x, missile.y, missile.z);
    const bonus = missile.fused ? GUIDED.fused : 1;
    this.emit('blast', { p, r: 10, big: true });
    if (hit) {
      this.stats.hits++;
      if (missile.fused) {
        this.stats.fused++;
      }
      this.hurt(hit, missile.dmg * bonus, missile.from, missile);
    }
    for (const enemy of this.alive) {
      if (enemy !== hit) {
        const distance = dist(p, V3(enemy.x, enemy.y + enemy.h, enemy.z)) - enemy.r;
        if (distance < GUIDED.splash) {
          if (!hit) {
            this.stats.hits++;
          }
          this.hurt(
            enemy,
            missile.dmg * GUIDED.near * (1 - Math.max(0, distance) / GUIDED.splash),
            missile.from,
            missile,
          );
        }
      }
    }
    for (const tree of this.world.treesNear(p.x, p.z, 9)) {
      tree.up = false;
      this.emit('tree', { t: tree, dir: Math.atan2(tree.x - p.x, tree.z - p.z) });
    }
  },
};
