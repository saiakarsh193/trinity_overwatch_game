// Placing enemies: base garrisons, guarded jamming stations and squads.
import { FOES, GUARDS, TASKS } from './config.js';
import { V3, flat } from './geometry.js';

export const baseMethods = {
  /** Jamming stations spread around a base. Lasers fail in the sector until all of them are gone. */
  addJammingStations(sector) {
    const world = this.world;
    const site = sector.site;
    const n = this.tanks.length > 1 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      let p = null;
      for (let j = 0; j < 40; j++) {
        p = world.spot(site.x, site.z, 140, 235, this.rnd);
        if (
          this.sectorAt(p) === sector &&
          world.roadAt(p.x, p.z) > 8 &&
          sector.jammers.every((q) => flat(q, p) > 130) &&
          flat(sector.tower, p) > 100
        ) {
          break;
        }
      }
      const group = { alert: 0, home: p };
      const jammer = this.spawn('jammer', p.x, p.z, group);
      sector.jammers.push(jammer);
      group.stations = [jammer];
      const withSam = i === 0 && !TASKS[sector.kind].core.includes('sam');
      if (withSam) {
        group.stations.push(this.addSamLauncher(p, group));
      }
      const guards = GUARDS.count[this.tanks.length - 1] + (withSam ? 1 : 0) + sector.n * 0.2;
      this.postGuards(
        group,
        p,
        Math.max(2, Math.round(guards * this.difficulty.count)),
        sector.n ? ['technical', 'apc', 'tank', 'technical'] : ['technical', 'apc', 'technical'],
      );
    }
  },

  /** Every sector has a launcher. Unless the base itself has some, it stands next to the first jammer and shares its guards. */
  addSamLauncher(jammer, group) {
    const p = this.world.spot(jammer.x, jammer.z, 13, 22, this.rnd);
    return this.spawn('sam', p.x, p.z, group);
  },

  fillBase(sector) {
    const world = this.world;
    const site = sector.site;
    const group = { alert: 0, home: site };
    const put = (type, r0, r1) => {
      let p;
      for (let i = 0; i < 20; i++) {
        p = world.spot(site.x, site.z, r0, r1, this.rnd);
        if (type !== 'bunker' || world.roadAt(p.x, p.z) > 13) {
          break;
        }
      }
      return this.spawn(type, p.x, p.z, group);
    };
    sector.group = group;
    sector.core = sector.core.length ? sector.core : TASKS[sector.kind].core.map((t) => put(t, 12, 40));
    const extra = Math.round((TASKS[sector.kind].guard.length + sector.n * 0.45) * this.difficulty.count);
    group.guards = Array.from({ length: extra }, (_, i) =>
      put(TASKS[sector.kind].guard[i % TASKS[sector.kind].guard.length], 30, 95),
    );
    // bases further out shoot missiles down
    for (let i = 0; i < Math.min(2, Math.ceil(sector.n / 2)); i++) {
      put('ward', 14, 45);
    }
    this.addRadioTower(sector);
    this.addJammingStations(sector);
    this.addMissileDefence(sector);
  },

  /** Batteries out in the sector that shoot missiles down, each with its own guard group. */
  addMissileDefence(sector) {
    const { world } = this;
    const { site } = sector;
    const apart = [sector.tower, ...sector.jammers];
    for (let i = 0; i < (sector.n ? 2 : 1); i++) {
      let p = null;
      for (let j = 0; j < 40; j++) {
        p = world.spot(site.x, site.z, 90, 250, this.rnd);
        if (
          this.sectorAt(p) === sector &&
          world.roadAt(p.x, p.z) > 8 &&
          apart.every((q) => flat(q, p) > 90)
        ) {
          break;
        }
      }
      apart.push(p);
      const group = { alert: 0, home: p };
      group.stations = [this.spawn('ward', p.x, p.z, group)];
      this.postGuards(
        group,
        p,
        this.lightGuard(),
        sector.n ? ['apc', 'tank', 'technical'] : ['technical', 'apc'],
      );
    }
  },

  spawn(type, x, z, group = { alert: 0 }) {
    const spec = FOES[type];
    const world = this.world;
    const y = world.groundAt(x, z);
    const hp = spec.hp * (spec.boss ? 0.7 + this.difficulty.hp * 0.4 : this.difficulty.hp);
    const yaw = Math.random() * 6.28;
    const enemy = {
      id: this.id++,
      type,
      spec,
      foe: true,
      x,
      z,
      y: spec.air ? y + 40 : y,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw,
      speed: 0,
      gunYaw: yaw,
      gunPitch: 0,
      hp,
      max: hp,
      r: spec.r,
      h: spec.h,
      up: V3(0, 1, 0),
      group,
      home: V3(x, y, z),
      thinkTimer: Math.random() * 0.5,
      cooldown: 1 + Math.random() * 3,
      burst: 0,
      path: [],
      pathTimer: Math.random() * 2,
      target: null,
      lockOn: 0,
      move: 0,
      fired: 9,
      sees: [false, false],
      track: null,
    };
    if (spec.solid) {
      world.addSolid({ x, z, hw: 4.8, hd: 4, h: 3.6, yaw });
      enemy.gunYaw = yaw;
    }
    this.foes.push(enemy);
    this.emit('spawn', { e: enemy });
    return enemy;
  },

  spawnSquad(types, near, o = {}) {
    const group = { alert: 0, ...o };
    return types.map((t) => {
      const p = this.world.spot(near.x, near.z, 48, 80);
      return this.spawn(t, p.x, p.z, group);
    });
  },
};
