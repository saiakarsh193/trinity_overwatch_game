// Sectors: which ground belongs to which base, and the base everyone is heading for.
import { flat } from './geometry.js';
import { honeycomb } from './honeycomb.js';

export const sectorMethods = {
  /** Split the map into sectors, one per base plus home. Each gets an `area` of hexagon tiles. */
  divideIntoSectors() {
    this.map = honeycomb([this.world.hq, ...this.tasks.map((t) => t.site)]);
    [this.homeArea] = this.map.areas;
    this.tasks.forEach((sector, i) => {
      sector.area = this.map.areas[i + 1];
    });
  },

  /** The enemy sector a point is in, or null on home ground. */
  sectorAt(p) {
    return this.tasks[this.map.ownerAt(p) - 1] || null;
  },

  /** SAM launchers and jammers only work inside the sector they stand in. Is this point in it? */
  inSectorOf(enemy, p) {
    return this.sectorAt(p) === this.sectorAt(enemy);
  },

  /** Home and every captured base. Only captured ones have a letter. */
  friendlyBases() {
    return [{ site: this.world.hq }, ...this.tasks.filter((t) => t.done)];
  },

  /** Jammers still working in a sector. */
  jammersIn(sector) {
    return [...sector.jammers, ...sector.core].filter((e) => e.spec.jam && e.hp > 0);
  },

  /** Choose the base everyone is heading for. */
  setGoal(sector, by) {
    if (!sector || sector.done) {
      return;
    }
    this.goal = sector;
    this.routeTimer = 0;
    if (by) {
      this.emit('mark', { by, p: sector.site });
    }
  },

  nearestBase() {
    const far = (t) => Math.min(...this.tanks.map((k) => flat(t.site, k)));
    return this.tasks.filter((t) => !t.done).sort((a, b) => far(a) - far(b))[0] || null;
  },

  /** Road route from each tank to the current target, for the maps. */
  updateRoutes(dt) {
    if ((this.routeTimer = (this.routeTimer || 0) - dt) > 0) {
      return;
    }
    this.routeTimer = 3;
    for (const tank of this.tanks) {
      tank.route = this.goal && tank.hp > 0 ? this.world.path(tank, this.goal.site) : [];
    }
  },
};
