// Upgrades: after each captured sector, every player picks one of three for their own vehicle.
// None of them adds missile or bullet capacity. Only the weapons cache does that.
import { STEALTH } from './config.js';
import { rng } from '../world/maths.js';

/** Seconds the cards stay open without a button press. */
const OPEN_FOR = 12;

const armour = {
  name: 'Extra armour',
  text: '20% more health',
  levels: 2,
  fit(unit) {
    const more = unit.max * 0.2;
    unit.max += more;
    unit.hp += unit.hp > 0 ? more : 0;
  },
};
const repairs = {
  name: 'Field repairs',
  text: 'Repairs itself up to 60% health when out of a fight',
  levels: 1,
  fit: (unit) => (unit.selfRepair = 9),
};
const engine = {
  name: 'Stronger engine',
  text: '12% faster',
  levels: 2,
  fit(tank) {
    tank.spec.speed *= 1.12;
    tank.spec.back *= 1.12;
  },
};
const smoke = {
  name: 'Repair smoke',
  text: 'Smoke also repairs 15% of your health',
  levels: 1,
  fit: (tank) => (tank.smokeRepair = 0.15),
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
      text: 'Cannon reloads 15% faster',
      levels: 2,
      fit: (tank) => (tank.cannonPace *= 0.85),
    },
    loader: {
      name: 'Missile loader',
      text: 'Guided missiles reload 25% faster',
      levels: 2,
      fit: (tank) => (tank.spec.load *= 0.75),
    },
    warhead: {
      name: 'Bigger warhead',
      text: 'Guided missiles hit 20% harder',
      levels: 1,
      fit: (tank) => (tank.missilePower = 1.2),
    },
    radar: {
      name: 'Fast radar',
      text: 'Radar is ready in 10 s instead of 16',
      levels: 1,
      fit: (tank) => (tank.radarEvery = 10),
    },
    seeker: {
      name: 'Quick seeker',
      text: 'Anti-air missiles lock twice as fast',
      levels: 1,
      fit: (tank) => (tank.seeker = 2),
    },
  },
  ghost: {
    armour,
    engine,
    repairs,
    smoke,
    quiet: {
      name: 'Quieter tank',
      text: 'Between 25 and 35 m, enemies take 4 s to detect you, not 2',
      levels: 1,
      fit: (tank) => (tank.hideFor = 4),
    },
    rounds: {
      name: 'Heavy rounds',
      text: 'Machine gun hits 15% harder',
      levels: 2,
      fit: (tank) => (tank.gunPower *= 1.15),
    },
    cooling: {
      name: 'Gun cooling',
      text: 'Machine gun heats up a third slower',
      levels: 1,
      fit: (tank) => (tank.heatRate *= 0.67),
    },
    loader: {
      name: 'Missile loader',
      text: 'Small missiles reload 25% faster',
      levels: 2,
      fit: (tank) => (tank.spec.load *= 0.75),
    },
  },
  hawk: {
    armour,
    repairs,
    rounds: {
      name: 'Heavy rounds',
      text: 'Gun hits 15% harder',
      levels: 2,
      fit: (heli) => (heli.gunPower *= 1.15),
    },
    rotor: {
      name: 'Stronger engine',
      text: '10% faster',
      levels: 2,
      fit: (heli) => (heli.topSpeed *= 1.1),
    },
    laser: {
      name: 'Steady laser',
      text: 'Laser is ready 40% sooner',
      levels: 1,
      fit: (heli) => (heli.laserRate = 1 / 0.6),
    },
    flares: {
      name: 'Flare loader',
      text: 'A new flare every 8 s instead of 13',
      levels: 1,
      fit: (heli) => (heli.flareEvery = 8),
    },
    medic: {
      name: 'Repair crew',
      text: 'Hovering low by a tank repairs the tank too',
      levels: 1,
      fit: (heli) => (heli.medic = 14),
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
        topSpeed: 46,
        laserRate: 1,
        flareEvery: 13,
        radarEvery: unit === this.ghost ? 10 : 16,
        selfRepair: 0,
        smokeRepair: 0,
        medic: 0,
        beside: 0,
        heard: 0,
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
    if (unit.hp > 0 && unit.selfRepair && unit.last > 8 && unit.hp < unit.max * 0.6) {
      unit.hp = Math.min(unit.max * 0.6, unit.hp + unit.selfRepair * dt);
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
