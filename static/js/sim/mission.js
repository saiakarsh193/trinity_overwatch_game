// Mission flow: sectors, artillery, and calling in the boss.
import { GOLIATH_GUARDS, TWISTS } from './config.js';
import { V3, dist } from './geometry.js';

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
      return this.endMatch(true, 'Goliath destroyed');
    }
    this.updateSideJob(dt);
  },

  /** The boss and its guards set out from just outside the home sector. */
  bringGoliath() {
    const world = this.world;
    const hq = world.hq;
    const start = this.goliathStart();
    this.boss = this.spawn('goliath', start.x, start.z, { alert: 99999 });
    this.boss.yaw = Math.atan2(hq.x - start.x, hq.z - start.z);
    this.boss.y = world.groundAt(start.x, start.z);
    this.reportContact(this.boss, 'eye', 0);
    this.spawnSquad(GOLIATH_GUARDS.slice(0, Math.round(5 * this.difficulty.count) + 1), start, {
      alert: 999,
      last: hq,
      escort: this.boss,
    });
    this.emit('boss');
    this.note('Goliath is near home. Fire missiles in salvos', 'both', 'alert');
  },
};
