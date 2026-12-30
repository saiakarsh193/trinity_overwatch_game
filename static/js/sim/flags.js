// Capture the flag: every sector has one at its base. Once no enemy is left in the sector and every living player
// is in it, the tank raises yours by holding the ring around it.
import { AIR, CAPTURE, FLARES, ZONE } from './config.js';
import { V3, flat } from './geometry.js';

/** A lost flag slips back down this much slower than it went up. */
const SLIP = 0.6;

export const flagMethods = {
  /** Put up the enemy flag near the middle of a base. */
  plantFlag(sector) {
    const world = this.world;
    const spot = world.spot(sector.site.x, sector.site.z, 0, 16, this.rnd);
    world.addSolid({ x: spot.x, z: spot.z, hw: 0.8, hd: 0.8, h: 1, yaw: 0 });
    sector.flag = {
      x: spot.x,
      y: Math.max(0, world.groundAt(spot.x, spot.z)),
      z: spot.z,
      raised: 0, // 0 = enemy flag at the top, 1 = ours
      state: 'enemy', // enemy, blocked (by enemies), waiting (for players), rising or slipping
      missing: [], // players who still have to come into the sector
      seconds: CAPTURE.seconds, // time to raise it
      ringTimer: 0,
    };
  },

  /** Is this flag being fought over right now? */
  isContested(sector) {
    return !sector.done && sector.flag.state !== 'enemy';
  },

  /** The sector whose flag is being fought over, if any. */
  flagFight() {
    return this.tasks.find((sector) => this.isContested(sector));
  },

  updateFlag(sector, dt) {
    const { flag } = sector;
    const tank = this.flagHolder();
    flag.missing = this.missingFrom(sector);
    this.holdRing(sector, tank.hp > 0 && this.hawk.hook !== tank && flat(tank, flag) < ZONE, dt);
    this.pulseRing(flag, dt);
    if (flag.raised >= 1) {
      this.captureSector(sector);
    }
  },

  /** How many enemies stand in each sector. All of them have to go before its flag moves. */
  countEnemies() {
    for (const sector of this.tasks) {
      sector.enemies = 0;
    }
    for (const enemy of this.alive) {
      const sector = this.sectorAt(enemy);
      if (sector && enemy.hp > 0 && !enemy.spec.prop) {
        sector.enemies++;
      }
    }
  },

  /** The tank takes the flag. The Ghost only does when the tank is out of the match. */
  flagHolder() {
    return this.ghost && this.isOut(this.hammer) ? this.ghost : this.hammer;
  },

  holdRing(sector, tankThere, dt) {
    const { flag } = sector;
    if (tankThere && sector.enemies) {
      flag.state = 'blocked';
    } else if (tankThere && flag.missing.length) {
      flag.state = 'waiting';
      this.callEveryone(sector);
    } else if (tankThere) {
      flag.state = 'rising';
      this.raiseFlag(sector, dt);
    } else {
      flag.raised = Math.max(0, flag.raised - (dt / flag.seconds) * SLIP);
      flag.state = flag.raised > 0 ? 'slipping' : 'enemy';
    }
  },

  callEveryone(sector) {
    const { flag } = sector;
    if (flag.missing.length && this.time - (flag.calledAt ?? -99) > 20) {
      flag.calledAt = this.time;
      for (const unit of flag.missing) {
        this.note(`Everyone is needed in Sector ${sector.letter}`, unit.kind, 'alert');
      }
    }
  },

  /** Living players who are not in this sector. */
  missingFrom(sector) {
    return this.units.filter((unit) => unit.hp > 0 && this.sectorAt(unit) !== sector);
  },

  raiseFlag(sector, dt) {
    const flag = sector.flag;
    if (!flag.startedAt) {
      flag.startedAt = this.time;
      sector.seen = true;
      this.setGoal(sector);
    }
    flag.raised = Math.min(1, flag.raised + dt / flag.seconds);
  },

  /** A ring on the ground shows where the tank has to stay. */
  pulseRing(flag, dt) {
    flag.ringTimer -= dt;
    if (flag.state !== 'enemy' && flag.ringTimer <= 0) {
      flag.ringTimer = 1.4;
      this.emit('zone', { p: V3(flag.x, flag.y, flag.z), state: flag.state });
    }
  },

  /** The sector is ours: spare lives are back, everyone is repaired and restocked, and a wave sets off for home. */
  captureSector(sector) {
    sector.done = true;
    sector.tower.hacked = true;
    this.restoreSpareLives();
    this.restockEveryone();
    this.grantUpgrades();
    const extra = this.bonusMet(sector);
    if (extra) {
      this.stats.bonuses++;
      this.grantUpgrades();
    }
    if (this.goal === sector) {
      this.goal = null;
      for (const tank of this.tanks) {
        tank.route = [];
      }
      this.setGoal(this.nearestBase());
    }
    this.emit('cleared', { t: sector });
    this.note(
      `Sector ${sector.letter} captured. ${extra ? 'Pick two upgrades' : 'Pick an upgrade'}`,
      'both',
      'good',
    );
    this.launchWave();
    this.sideJobTimer = Math.min(this.sideJobTimer, 45);
  },

  /** Captured bases repair and rearm, slower than home. */
  atCapturedBase(unit) {
    return this.tasks.some((sector) => sector.done && flat(unit, sector.flag) < ZONE);
  },

  restockEveryone() {
    for (const unit of [...this.units, ...this.helpers]) {
      if (unit.hp > 0) {
        unit.hp = unit.max;
      }
    }
    for (const tank of this.tanks) {
      tank.rack = tank.rackMax;
      tank.airMissiles = AIR.max;
    }
    this.hawk.ammo = this.hawk.ammoMax;
    this.hawk.flares = FLARES;
    this.hawk.rack = this.hawk.rackMax;
  },
};
