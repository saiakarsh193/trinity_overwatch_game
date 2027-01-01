// Hidden finds: places worth a detour. They unlock an escort tank, a drone, repairs and better weapons.
import { FINDS, REWARD } from './config.js';
import { addDrone } from './drones.js';
import { unlockEscort } from './escorts.js';
import { flat } from './geometry.js';
import { rng } from '../world/maths.js';
import { EDGE } from '../world/world.js';

/** What each find gives. Returns the words that follow its name on screen. */
const REWARDS = {
  escort(game, find) {
    if (game.ghost) {
      for (const tank of game.tanks) {
        tank.max *= 1 + REWARD.armour;
        tank.hp = tank.hp > 0 ? tank.max : 0;
      }
      return `its mechanics add ${Math.round(REWARD.armour * 100)}% armour to both tanks`;
    }
    unlockEscort(game, find);
    return 'an escort tank joins you';
  },
  drone(game, find) {
    addDrone(game, { x: find.x, y: find.y + 3, z: find.z });
    return 'a drone now flies with the helicopter';
  },
  health(game) {
    for (const unit of [...game.units, ...game.helpers]) {
      unit.hp = unit.hp > 0 ? unit.max : unit.hp;
    }
    return 'its mechanics repaired everyone to full health';
  },
  rapid(game) {
    game.gunPace = REWARD.pace;
    return `all your guns fire ${Math.round((1 / REWARD.pace - 1) * 100)}% faster for the rest of the operation`;
  },
  ammo(game) {
    for (const unit of [game.hawk, game.hammer]) {
      unit.rackMax += REWARD.missiles;
      unit.rack = unit.hp > 0 ? unit.rackMax : unit.rack;
    }
    game.hawk.ammoMax += REWARD.rounds;
    game.hawk.ammo = game.hawk.ammoMax;
    const both = `${REWARD.missiles} more missile${REWARD.missiles > 1 ? 's' : ''} for the tank and helicopter, ${REWARD.rounds} more helicopter rounds`;
    if (!game.ghost) {
      return both;
    }
    game.ghost.heatRate *= REWARD.heat; // about 5.2 seconds of fire instead of 4.5, as it also cools while firing
    game.ghost.heat = 0;
    return `${both}, slower overheating for the Ghost`;
  },
  intel(game) {
    for (const find of game.finds) {
      find.hinted ||= !find.secret;
    }
    for (const enemy of game.alive) {
      if (game.goal && game.sectorAt(enemy) === game.goal) {
        game.radarHit(enemy, 12);
      }
    }
    return 'every hidden find and the target sector are on your map';
  },
  coffee(game) {
    game.coffee = true;
    return `missiles, radar and smoke are ready ${Math.round(REWARD.coffee * 100)}% sooner`;
  },
};

export const findMethods = {
  /** Scatter the finds away from bases, roads and each other, the first one close to home. */
  placeFinds() {
    this.gunPace = 1; // time between the players' shots; lower is faster
    const world = this.world;
    const rnd = rng(world.seed + 77);
    this.finds = [];
    for (const [kind, spec] of Object.entries(FINDS)) {
      let best = null;
      for (let i = 0; i < 90 && !best; i++) {
        const ease = i / 90; // settle for less room as tries run out
        const p = world.spot((rnd() * 2 - 1) * EDGE * 0.88, (rnd() * 2 - 1) * EDGE * 0.88, 0, 40, rnd);
        const home = flat(p, world.hq);
        const clear =
          home > spec.from &&
          home < spec.to * (1 + ease) &&
          world.groundAt(p.x, p.z) > 1 &&
          world.roadAt(p.x, p.z) > 22 * (1 - ease) &&
          this.tasks.every((t) => flat(t.site, p) > 200 - ease * 60) &&
          world.villages.every((v) => flat(v, p) > 90) &&
          this.finds.every((f) => flat(f, p) > 300 - ease * 120);
        if (clear) {
          const way = world.path(world.hq, p);
          best = way.length && flat(way[way.length - 1], p) < 30 ? p : null;
        }
      }
      if (best) {
        this.addFind(kind, spec, best, rnd);
      }
    }
  },

  addFind(kind, spec, p, rnd) {
    const world = this.world;
    const find = {
      kind,
      ...spec,
      x: p.x,
      y: Math.max(0, world.groundAt(p.x, p.z)),
      z: p.z,
      yaw: rnd() * 6.28,
      hinted: false, // a question mark on the map
      found: false, // seen up close, so its name is known
      done: false,
      progress: 0,
      guards: [],
    };
    if (spec.solid) {
      const [hw, hd, h] = spec.solid;
      world.addSolid({ x: p.x, z: p.z, hw, hd, h, yaw: find.yaw });
    }
    const group = { alert: 0, home: p };
    for (const type of spec.guards || []) {
      const q = world.spot(p.x, p.z, 16, 34, rnd);
      find.guards.push(this.spawn(type, q.x, q.z, group));
    }
    this.finds.push(find);
  },

  /** A radar pulse shows odd echoes nearby as question marks. */
  hintFinds(tank) {
    let fresh = false;
    for (const find of this.finds) {
      if (!find.hinted && !find.secret && flat(find, tank) < 750) {
        find.hinted = fresh = true;
      }
    }
    if (fresh) {
      this.note('Something odd nearby. Look for the ? on the map', 'both', 'good');
    }
  },

  updateFinds(dt) {
    if (this.coffee) {
      for (const tank of this.tanks) {
        tank.rackTimer += dt * REWARD.coffee;
        tank.radarTimer -= dt * REWARD.coffee;
        tank.smokeTimer -= dt * REWARD.coffee;
      }
    }
    for (const find of this.finds) {
      if (!find.done) {
        this.updateFind(find, dt);
      }
    }
  },

  updateFind(find, dt) {
    const near = (reach) => this.units.some((u) => u.hp > 0 && flat(u, find) < reach * (u.tank ? 1 : 1.4));
    if (!find.found && near(find.secret ? 60 : 210)) {
      find.found = find.hinted = true;
      this.emit('contact', {});
      this.note(`Found: ${find.name}. ${find.how}`, 'both', 'good');
    }
    find.guarded = find.guards.filter((e) => e.hp > 0).length;
    find.helper = find.guarded ? null : this.units.find((u) => this.canOpen(u, find));
    find.progress = find.helper ? find.progress + dt : Math.max(0, find.progress - dt * 0.5);
    if (find.progress >= find.seconds) {
      find.done = true;
      this.stats.finds++;
      this.note(`${find.name}: ${REWARDS[find.gives](this, find)}`, 'both', 'good');
      this.emit('found', { find });
    }
  },

  /** Tanks park beside a find, the helicopter hovers low over it. */
  canOpen(unit, find) {
    if (unit.hp <= 0 || (find.by !== 'any' && find.by !== (unit.tank ? 'tank' : 'heli'))) {
      return false;
    }
    return unit.tank
      ? flat(unit, find) < 18 && Math.abs(unit.speed) < 4 && this.hawk.hook !== unit
      : flat(unit, find) < 20 && unit.alt < 26;
  },
};
