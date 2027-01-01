// One twist per sector: a minefield, fuel tanks, a drone nest or decoys. None of them touches the laser or missiles.
import { MINE, TWISTS } from './config.js';
import { V3, dist, flat } from './geometry.js';

const SETUP = {
  mines(game, sector) {
    const { site } = sector;
    for (let i = 0; i < MINE.count; i++) {
      const p = game.world.spot(site.x, site.z, 75, 210, game.rnd);
      if (game.sectorAt(p) === sector) {
        game.mines.push({ x: p.x, y: game.world.groundAt(p.x, p.z), z: p.z, sector, seen: false });
      }
    }
  },
  fuel: (game, sector) => game.placeAround(sector, 'fuel', 5, 18, 60),
  nest: (game, sector) => game.placeAround(sector, 'nest', 1, 65, 95),
  decoys: (game, sector) => game.placeAround(sector, 'decoy', 4, 60, 130),
};

export const twistMethods = {
  addTwists() {
    this.mines = [];
    const kinds = Object.keys(TWISTS).sort(() => this.rnd() - 0.5);
    this.tasks.forEach((sector, i) => {
      sector.twist = kinds[i % kinds.length];
      SETUP[sector.twist](this, sector);
    });
  },

  placeAround(sector, type, count, from, to) {
    for (let i = 0; i < count; i++) {
      const p = this.world.spot(sector.site.x, sector.site.z, from, to, this.rnd);
      this.spawn(type, p.x, p.z, sector.group);
    }
  },

  updateTwists(dt) {
    this.checkMines();
    for (const enemy of this.alive) {
      if (enemy.spec.nest) {
        this.launchFromNest(enemy, dt);
      }
      if (enemy.spec.decoy && enemy.track?.fused && !enemy.exposed) {
        enemy.exposed = true;
        this.tip('That tank is a decoy');
      }
    }
  },

  /** Mines cost a tank a few percent of its health and most of its speed for a moment. */
  checkMines() {
    const drivers = [...this.tanks, ...this.team].filter((u) => u.hp > 0 && this.hawk.hook !== u);
    this.mines = this.mines.filter((mine) => {
      if (mine.sector.done) {
        return false; // capturing the sector clears them
      }
      const unit = drivers.find((u) => flat(u, mine) < MINE.reach);
      mine.seen ||= this.tanks.some((t) => t.hp > 0 && flat(t, mine) < (t.thermal ? 70 : 50));
      if (!unit) {
        return true;
      }
      this.emit('blast', { p: V3(mine.x, mine.y + 0.5, mine.z), r: 4 });
      unit.speed *= 0.5;
      this.hurt(unit, unit.max * (MINE.least + Math.random() * (MINE.most - MINE.least)), null);
      return false;
    });
  },

  launchFromNest(nest, dt) {
    const near = this.units.some(
      (u) => u.hp > 0 && !this.hidesFrom(nest, u) && flat(u, nest) < nest.spec.nest.range,
    );
    const sector = this.sectorAt(nest);
    if (!near || sector?.done || (nest.launchTimer = (nest.launchTimer ?? 6) - dt) > 0) {
      return;
    }
    nest.launchTimer = nest.spec.nest.every * this.difficulty.rate;
    for (let i = 0; i < nest.spec.nest.count; i++) {
      this.spawn('drone', nest.x + i * 5, nest.z, { alert: 60, last: { x: nest.x, z: nest.z } });
    }
    this.tip('Drone nest launching. Destroy it', 'both', 'warn');
  },

  /** A fuel tank goes up and takes whatever stands next to it along, other fuel tanks included. */
  explodeFuel(tank, attacker) {
    const { r, dmg, toPlayers } = tank.spec.blast;
    this.emit('blast', { p: V3(tank.x, tank.y + 1, tank.z), r: 12, big: true });
    for (const other of [...this.alive, ...this.friendlies()]) {
      const gap = dist(other, tank) - other.r;
      if (other !== tank && other.hp > 0 && gap < r) {
        const share = 1 - Math.max(0, gap) / r;
        this.hurt(other, share * (other.foe ? dmg * (other.spec.plate + 0.1) : toPlayers), attacker);
      }
    }
  },

  /** What the display calls an enemy. A decoy passes for a tank until both sensors have seen it. */
  nameOfEnemy(enemy) {
    return enemy.spec.decoy && !enemy.exposed ? enemy.spec.decoy : enemy.spec.name;
  },
};
