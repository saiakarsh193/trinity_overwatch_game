// Mission flow: sectors, artillery, and calling in the boss.
import { GOLIATH_CONVOY, GOLIATH_GUARDS, TWISTS } from './config.js';
import { V3, dist, flat } from './geometry.js';

export const missionMethods = {
  updateSupport(dt) {
    this.tanks.forEach((t, i) => {
      t.spotted = this.alive.some((e) => e.sees[i + 1] && e.group.alert > 0);
    });
    for (const unit of this.units) {
      if (unit.hp > 0) {
        const sector = this.sectorAt(unit);
        if (sector !== unit.sector) {
          unit.sector = sector;
          if (sector && !sector.done) {
            this.note(`Sector ${sector.letter}: ${TWISTS[sector.twist]}`, unit.kind);
            this.enterBonus(sector);
          }
        }
      }
    }
    this.homeDown = Math.max(0, this.homeDown - dt);
    for (const smoke of this.smokes) {
      smoke.life -= dt;
    }
    this.smokes = this.smokes.filter((s) => s.life > 0);
    for (const mark of this.marks) {
      mark.life -= dt;
    }
    this.marks = this.marks.filter((m) => m.life > 0);
    for (const tank of this.tanks) {
      if (tank.pulse !== undefined) {
        tank.pulse += dt * 520;
        if (tank.pulse > 1330) {
          tank.pulse = undefined;
        }
      }
    }
    this.landStrikes(dt);
    for (const enemy of this.foes) {
      if (enemy.hp <= 0) {
        enemy.dead += dt;
      }
    }
  },

  /** Artillery shells that are on their way down. */
  landStrikes(dt) {
    for (const strike of this.strikes) {
      if (!strike.told) {
        strike.told = true;
        strike.y = Math.max(0, this.world.groundAt(strike.x, strike.z));
        this.emit('incoming', { s: strike });
      }
      strike.t -= dt;
      if (strike.t > 0) {
        continue;
      }
      const p = V3(strike.x, strike.y, strike.z);
      this.emit('blast', { p, r: strike.r * 0.6, big: true });
      for (const target of this.friendlies()) {
        if (target.hp > 0) {
          const distance = dist(p, target) - target.r * 0.5;
          if (distance < strike.r) {
            this.hurt(target, strike.dmg * (1 - (Math.max(0, distance) / strike.r) * 0.7), null);
          }
        }
      }
    }
    this.strikes = this.strikes.filter((s) => s.t > 0);
  },

  updateMission(dt) {
    this.countEnemies();
    for (const sector of this.tasks) {
      if (!sector.quiet && !this.jammersIn(sector).length) {
        sector.quiet = true;
        this.emit('perk');
      }
    }
    for (const sector of this.tasks) {
      if (!sector.done) {
        this.updateFlag(sector, dt);
      }
    }
    this.updateWave(dt);
    this.updateGoliathTimer(dt);
    if (this.boss && this.boss.hp <= 0) {
      this.huntConvoy(dt);
    }
    this.updateSideJob(dt);
  },

  /** Goliath is gone, but the match is only won once everything that came with it is destroyed too. */
  huntConvoy(dt) {
    const left = this.alive.filter((e) => e.group.goliath && e.hp > 0);
    if (!left.length) {
      this.remnant = null;
      this.endMatch(true, 'Goliath and its convoy destroyed');
      return;
    }
    const { hq } = this.world;
    if (!this.remnant) {
      this.remnant = { left: 0, x: 0, z: 0, timer: 0 };
      this.siege = null;
      this.emit('perk');
      this.note(`Goliath destroyed. Now finish its convoy, ${left.length} left`, 'both', 'good');
    }
    const { remnant } = this;
    const next = left.sort((a, b) => flat(a, hq) - flat(b, hq))[0];
    Object.assign(remnant, { left: left.length, x: next.x, y: next.y, z: next.z });
    if ((remnant.timer -= dt) <= 0) {
      remnant.timer = 2;
      for (const enemy of left) {
        this.radarHit(enemy, 12); // nobody has to search the whole map for the last one
        enemy.group.alert = Math.max(enemy.group.alert, 30);
        enemy.group.last = { x: hq.x, z: hq.z }; // they go on to home base
      }
    }
  },

  /** The boss and its convoy set out from outside the home sector. */
  bringGoliath() {
    const world = this.world;
    const hq = world.hq;
    const start = this.goliathStart();
    this.boss = this.spawn('goliath', start.x, start.z, { alert: 99999, goliath: true });
    this.boss.yaw = Math.atan2(hq.x - start.x, hq.z - start.z);
    this.boss.y = world.groundAt(start.x, start.z);
    this.reportContact(this.boss, 'eye', 0);
    this.spawnSquad(GOLIATH_GUARDS.slice(0, Math.round(5 * this.difficulty.count) + 1), start, {
      alert: 999,
      last: hq,
      escort: this.boss,
      goliath: true,
    });
    const convoy = { alert: 9999, last: hq, escort: this.boss, goliath: true };
    for (const { type, side, back } of GOLIATH_CONVOY.units) {
      const p = world.spot(start.x, start.z, 25, 60);
      const enemy = this.spawn(type, p.x, p.z, convoy);
      Object.assign(enemy, { drive: GOLIATH_CONVOY.speed, slot: { side, back } });
    }
    this.emit('boss');
    this.note('Goliath is coming. Destroy its jammers first', 'both', 'alert');
  },
};
