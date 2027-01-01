// Upgrades: after each captured sector, every player picks one of three for their own vehicle.
// None of them adds missile or bullet capacity. Only the weapons cache does that.
import { FLARE, HELICOPTER, RADAR, STEALTH, UPGRADE } from './config.js';
import { rng } from '../world/maths.js';

/** Seconds the cards stay open without a button press. */
const OPEN_FOR = 12;

/** 0.2 becomes '20%'. */
const pct = (share) => `${Math.round(share * 100)}%`;

const armour = {
  name: 'Extra armour',
  text: `${pct(UPGRADE.armour)} more health`,
  levels: 2,
  fit(unit) {
    const more = unit.max * UPGRADE.armour;
    unit.max += more;
    unit.hp += unit.hp > 0 ? more : 0;
  },
};
const repairs = {
  name: 'Field repairs',
  text: `Repairs itself up to ${pct(UPGRADE.repairTo)} health when out of a fight`,
  levels: 1,
  fit: (unit) => (unit.selfRepair = UPGRADE.repair),
};
const engine = {
  name: 'Stronger engine',
  text: `${pct(UPGRADE.engine)} faster`,
  levels: 2,
  fit(tank) {
    tank.spec.speed *= 1 + UPGRADE.engine;
    tank.spec.back *= 1 + UPGRADE.engine;
  },
};
const smoke = {
  name: 'Repair smoke',
  text: `Smoke also repairs ${pct(UPGRADE.smoke)} of your health`,
  levels: 1,
  fit: (tank) => (tank.smokeRepair = UPGRADE.smoke),
};

/** What each vehicle can be offered. levels: how many times it can be picked. fit: applies one level. */
export const UPGRADES = {
  hammer: {
    armour,
    engine,
    repairs,
    smoke,
    cannon: {
      name: 'Autoloader',
      text: `Cannon reloads ${pct(1 - UPGRADE.cannon)} faster`,
      levels: 2,
      fit: (tank) => (tank.cannonPace *= UPGRADE.cannon),
    },
    loader: {
      name: 'Missile loader',
      text: `Guided missiles reload ${pct(1 - UPGRADE.loader)} faster`,
      levels: 2,
      fit: (tank) => (tank.spec.load *= UPGRADE.loader),
    },
    warhead: {
      name: 'Bigger warhead',
      text: `Guided missiles hit ${pct(UPGRADE.warhead)} harder`,
      levels: 1,
      fit: (tank) => (tank.missilePower = 1 + UPGRADE.warhead),
    },
    radar: {
      name: 'Fast radar',
      text: `Radar is ready in ${UPGRADE.radar} s instead of ${RADAR.hammer.every}`,
      levels: 1,
      fit: (tank) => (tank.radarEvery = UPGRADE.radar),
    },
    seeker: {
      name: 'Quick seeker',
      text: 'Anti-air missiles lock twice as fast',
      levels: 1,
      fit: (tank) => (tank.seeker = UPGRADE.seeker),
    },
  },
  ghost: {
    armour,
    engine,
    repairs,
    smoke,
    quiet: {
      name: 'Quieter tank',
      text: `Between ${STEALTH.near} and ${STEALTH.far} m, enemies take ${UPGRADE.quiet} s to detect you, not ${STEALTH.seconds}`,
      levels: 1,
      fit: (tank) => (tank.hideFor = UPGRADE.quiet),
    },
    rounds: {
      name: 'Heavy rounds',
      text: `Machine gun hits ${pct(UPGRADE.rounds)} harder`,
      levels: 2,
      fit: (tank) => (tank.gunPower *= 1 + UPGRADE.rounds),
    },
    cooling: {
      name: 'Gun cooling',
      text: `Machine gun heats up ${pct(1 - UPGRADE.cooling)} slower`,
      levels: 1,
      fit: (tank) => (tank.heatRate *= UPGRADE.cooling),
    },
    loader: {
      name: 'Missile loader',
      text: `Small missiles reload ${pct(1 - UPGRADE.loader)} faster`,
      levels: 2,
      fit: (tank) => (tank.spec.load *= UPGRADE.loader),
    },
  },
  hawk: {
    armour,
    repairs,
    rounds: {
      name: 'Heavy rounds',
      text: `Gun hits ${pct(UPGRADE.rounds)} harder`,
      levels: 2,
      fit: (heli) => (heli.gunPower *= 1 + UPGRADE.rounds),
    },
    rotor: {
      name: 'Stronger engine',
      text: `${pct(UPGRADE.rotor)} faster`,
      levels: 2,
      fit: (heli) => (heli.topSpeed *= 1 + UPGRADE.rotor),
    },
    laser: {
      name: 'Steady laser',
      text: `Laser is ready ${pct(UPGRADE.laser)} sooner`,
      levels: 1,
      fit: (heli) => (heli.laserRate = 1 / (1 - UPGRADE.laser)),
    },
    flares: {
      name: 'Flare loader',
      text: `A new flare every ${UPGRADE.flares} s instead of ${FLARE.every}`,
      levels: 1,
      fit: (heli) => (heli.flareEvery = UPGRADE.flares),
    },
    medic: {
      name: 'Repair crew',
      text: 'Hovering low by a tank repairs the tank too',
      levels: 1,
      fit: (heli) => (heli.medic = UPGRADE.medic),
    },
  },
};

export const upgradeMethods = {
  /** Every vehicle starts plain. Call once the units exist. */
  startUpgrades() {
    this.upgradeRnd = rng(this.world.seed + 131);
    for (const unit of this.units) {
      if (unit.spec) {
        unit.spec = { ...unit.spec }; // upgrades change this copy only
      }
      Object.assign(unit, {
        fitted: {},
        picks: 0,
        offer: null,
        cards: { open: 0, at: 0 },
        gunPower: 1,
        cannonPace: 1,
        missilePower: 1,
        heatRate: 1,
        seeker: 1,
        topSpeed: HELICOPTER.speed,
        laserRate: 1,
        flareEvery: FLARE.every,
        radarEvery: RADAR[unit === this.ghost ? 'ghost' : 'hammer'].every,
        selfRepair: 0,
        smokeRepair: 0,
        medic: 0,
        beside: 0,
        hunted: 0,
        exposed: false,
        hideFor: STEALTH.seconds,
      });
    }
  },

  /** One more pick for everyone, also for players who are waiting to come back. */
  grantUpgrades() {
    for (const unit of this.units) {
      unit.picks++;
      this.dealCards(unit);
    }
  },

  /** Lay out three different upgrades that still have a level left. */
  dealCards(unit) {
    if (unit.offer || !unit.picks) {
      return;
    }
    const left = Object.entries(UPGRADES[unit.kind])
      .filter(([id, upgrade]) => (unit.fitted[id] || 0) < upgrade.levels)
      .map(([id]) => ({ id, order: this.upgradeRnd() }))
      .sort((a, b) => a.order - b.order);
    if (!left.length) {
      unit.picks = 0;
      return;
    }
    unit.offer = left.slice(0, 3).map((card) => card.id);
    unit.cards = { open: 0, at: 0 };
  },

  /** Left and right open the cards and move between them, down takes one. On the keyboard the first press opens, the next takes. */
  updateUpgrades(unit, input, dt) {
    if (unit.hp > 0 && unit.selfRepair && unit.last > 8 && unit.hp < unit.max * UPGRADE.repairTo) {
      unit.hp = Math.min(unit.max * UPGRADE.repairTo, unit.hp + unit.selfRepair * dt);
    }
    if (!unit.offer || unit.hp <= 0) {
      return;
    }
    const { cards, offer } = unit;
    const { hit } = input;
    const direct = [hit.pick1, hit.pick2, hit.pick3].findIndex(Boolean);
    if (cards.open && direct >= 0 && direct < offer.length) {
      return this.takeUpgrade(unit, offer[direct]);
    }
    cards.open = Math.max(0, cards.open - dt);
    const move = (hit.next ? 1 : 0) - (hit.prev ? 1 : 0);
    if (move || direct >= 0) {
      if (cards.open) {
        cards.at = (cards.at + move + offer.length) % offer.length;
      }
      cards.open = OPEN_FOR;
      this.emit('choose', { u: unit, to: unit.kind });
    } else if (cards.open && hit.order) {
      hit.order = false; // this press picks a card, so it must not also mark a spot
      this.takeUpgrade(unit, offer[cards.at]);
    }
  },

  takeUpgrade(unit, id) {
    const upgrade = UPGRADES[unit.kind][id];
    unit.fitted[id] = (unit.fitted[id] || 0) + 1;
    upgrade.fit(unit);
    unit.picks--;
    unit.offer = null;
    this.emit('upgrade', { u: unit, id });
    this.note(`${upgrade.name} fitted`, unit.kind, 'good');
    this.dealCards(unit);
  },
};
