// Supply runs: trucks drive between enemy sectors. Stopping one leaves its destination slightly weaker.
import { SUPPLY } from './config.js';
import { flat } from './geometry.js';

export const supplyMethods = {
  updateSupply(dt) {
    const run = this.supplyRun;
    if (!run) {
      this.supplyTimer -= dt;
      if (this.supplyTimer <= 0) {
        this.startSupplyRun();
      }
      return;
    }
    const trucks = run.list.filter((e) => e.type === 'truck' && e.hp > 0);
    if (!trucks.length) {
      return this.cutSupplies(run.to);
    }
    Object.assign(run, { x: trucks[0].x, y: trucks[0].y, z: trucks[0].z });
    if (run.to.done || trucks.some((e) => flat(e, run.to.site) < 60)) {
      this.endSupplyRun();
    }
  },

  startSupplyRun() {
    this.supplyTimer = SUPPLY.every;
    const open = this.tasks.filter((t) => !t.done);
    if (!open.length || this.boss || this.sideJob?.kind === 'convoy') {
      return;
    }
    const to = this.goal || open[0];
    const others = open.filter((t) => t !== to).map((t) => t.site);
    const [from] = (others.length ? others : this.world.villages)
      .filter((p) => flat(p, to.site) > 300)
      .sort(() => Math.random() - 0.5);
    const route = from && this.world.path(from, to.site);
    if (!route?.length) {
      return;
    }
    const group = { alert: 0, convoy: to.site };
    const list = SUPPLY.trucks.map((type, i) => {
      const p = route[Math.min(route.length - 1, (SUPPLY.trucks.length - i) * 2)];
      const enemy = this.spawn(type, p.x, p.z, group);
      enemy.yaw = Math.atan2(to.site.x - p.x, to.site.z - p.z);
      this.reportContact(enemy, 'radar', 30);
      return enemy;
    });
    this.supplyRun = { list, to, route, x: list[0].x, y: list[0].y, z: list[0].z };
    this.tip('Supply trucks on the move. Stop them to weaken the sector');
  },

  cutSupplies(sector) {
    sector.short = Math.min(SUPPLY.most, (sector.short || 0) + 1);
    const slower = Math.round(sector.short * SUPPLY.slower * 100);
    this.note(`Supplies cut. Sector ${sector.letter} fires ${slower}% slower`, 'both', 'good');
    this.emit('perk');
    this.supplyRun = null;
  },

  /** The trucks arrived: they park and nothing changes. */
  endSupplyRun() {
    for (const enemy of this.supplyRun.list) {
      enemy.group.convoy = null;
    }
    this.supplyRun = null;
  },

  /** Longer pauses between shots for enemies in a sector that is short of supplies. */
  supplyFactor(enemy) {
    return 1 + (this.sectorAt(enemy)?.short || 0) * SUPPLY.slower;
  },
};
