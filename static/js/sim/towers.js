// Radio towers: one per enemy sector. Hacking it (wires.js) keeps the whole sector on every map and lets the laser work there.
import { HACK, MAP_SIGHT } from './config.js';
import { V3, flat } from './geometry.js';

export const towerMethods = {
  /** Put a tower on ground a tank can drive to, away from the base, with a guard group around it. */
  addRadioTower(sector) {
    const { world } = this;
    const { site } = sector;
    let p = null;
    for (let i = 0; i < 80; i++) {
      p = world.spot(site.x, site.z, 110, 210, this.rnd);
      if (this.sectorAt(p) === sector && world.roadAt(p.x, p.z) > 9 && this.canDriveTo(p)) {
        break;
      }
    }
    world.addSolid({ x: p.x, z: p.z, hw: 1.9, hd: 1.9, h: 26, yaw: 0 });
    sector.tower = { x: p.x, y: world.heightAt(p.x, p.z), z: p.z, hp: 1, hacked: false };
    const group = { alert: 0, home: p, stations: [sector.tower] };
    this.postGuards(group, p, this.lightGuard(), ['technical', 'apc']);
  },

  /** Size of the smaller guard groups, at towers and missile defences. */
  lightGuard() {
    return Math.max(1, Math.round(2 * this.difficulty.count));
  },

  canDriveTo(p) {
    const way = this.world.path(this.world.hq, p);
    return way.length > 0 && flat(way[way.length - 1], p) < 30;
  },

  /** Who can hack: the Ghost, or the tank when there is none in the match. */
  hacker() {
    return this.ghost && !this.isOut(this.ghost) ? this.ghost : this.hammer;
  },

  /** The sector whose tower the hacker stands next to, if it still has to be hacked. */
  towerInReach() {
    const by = this.hacker();
    if (by.hp <= 0 || this.hawk.hook === by) {
      return null;
    }
    return this.tasks.find((t) => !t.done && !t.tower.hacked && flat(t.tower, by) < HACK.reach) || null;
  },

  takeTower(sector) {
    const { tower } = sector;
    tower.hacked = true;
    this.watchSectors();
    this.emit('blast', { p: V3(tower.x, tower.y + 24, tower.z), r: 3 });
    this.emit('perk');
  },

  /** Is this ground ours to watch: home, a captured sector or one with a hacked tower? */
  isWatched(sector) {
    return !sector || sector.done || sector.tower.hacked;
  },

  /** Every enemy on watched ground is known exactly, all the time. */
  watchSectors() {
    for (const enemy of this.alive) {
      if (this.isWatched(this.sectorAt(enemy))) {
        this.reportContact(enemy, 'tower', 0);
      }
    }
  },

  inMapSight(unit, p) {
    return unit.hp > 0 && flat(unit, p) < MAP_SIGHT[unit.kind];
  },

  /** A radar pulse caught this enemy: it shows on the maps for a while, even in the fog. */
  radarHit(enemy, err) {
    this.reportContact(enemy, 'radar', err);
    enemy.pulsedAt = this.time;
  },

  wasPulsed(enemy) {
    return this.time - (enemy.pulsedAt ?? -1e9) < MAP_SIGHT.pulse;
  },

  /** Does this known enemy show on the maps? */
  enemyOnMap(enemy) {
    return enemy.spec.boss || this.onMap(enemy.track) || this.wasPulsed(enemy);
  },

  /** Is this point visible on the maps? Only watched ground and a small area around each player are. */
  onMap(p) {
    return this.isWatched(this.sectorAt(p)) || this.units.some((unit) => this.inMapSight(unit, p));
  },

  /** A tower has to be found: a player only gets its position from close by, or once it is hacked. */
  knowsTower(unit, tower) {
    return tower.hacked || this.inMapSight(unit, tower);
  },

  /** Why the laser fails at a point: 'tower', 'jammer', or null when it works. */
  laserBlock(p) {
    const sector = this.sectorAt(p);
    if (sector && !sector.done) {
      if (!sector.tower.hacked) {
        return 'tower';
      }
      if (this.jammersIn(sector).length) {
        return 'jammer';
      }
    }
    return this.jammed(this.hawk) || this.jammed(p) ? 'jammer' : null; // Goliath brings its own jammers
  },
};
