// The helicopter hook, airlifted tanks and supply crates.
import { AIR, CRATE, DROP } from './config.js';
import { approach, flat, pick, turnTo } from './geometry.js';

export const cargoMethods = {
  toggleHook(heli) {
    if (heli.hook) {
      const load = heli.hook;
      heli.hook = null;
      if (load.tank) {
        if (this.tooDeep(load, load.x, load.z)) {
          heli.hook = load;
          this.note('Too deep to drop here', 'hawk', 'warn');
          return;
        }
        load.fall = true;
      } else {
        load.vy = heli.vy;
      }
      this.emit('drop', { u: heli });
      return;
    }
    const found = [...this.crates, ...this.tanks.filter((t) => t.hp > 0)]
      .filter((k) => flat(k, heli) < 14 && heli.y - k.y < 34 && (!k.chute || heli.y > k.y))
      .sort((a, b) => flat(a, heli) - flat(b, heli))[0];
    if (!found) {
      this.note('Hover low over a crate or the tank to hook it', 'hawk');
      return;
    }
    heli.hook = found;
    found.fall = false;
    if (found.drop) {
      Object.assign(found, { drop: false, chute: false, life: undefined }); // it stays for good once it is picked up
    }
    this.emit('hook', { u: heli, c: found });
    if (found.tank) {
      found.speed = 0;
      this.note(`${this.name(found)} on the hook`, 'both', 'good');
    } else {
      this.note('Supplies hooked. Drop them beside the tank', 'hawk');
    }
  },

  /** Swing whatever hangs under the helicopter along behind it. */
  carryLoad(dt) {
    const world = this.world;
    const heli = this.hawk;
    const load = heli.hook;
    if (load) {
      if (heli.hp <= 0) {
        heli.hook = null;
        load.fall = true;
      } else {
        const blend = 1 - Math.exp(-dt * 3.4);
        const rope = 13;
        const oldX = load.x;
        const oldZ = load.z;
        load.x = approach(load.x, heli.x, blend);
        load.z = approach(load.z, heli.z, blend);
        load.y = approach(
          load.y,
          Math.max(heli.y - rope, world.groundAt(load.x, load.z)),
          1 - Math.exp(-dt * 4),
        );
        if (load.tank) {
          const tank = load;
          tank.vx = (load.x - oldX) / dt;
          tank.vz = (load.z - oldZ) / dt;
          tank.yaw = turnTo(tank.yaw, heli.yaw, dt * 0.6);
          for (const a of ['x', 'z']) {
            tank.up[a] = approach(tank.up[a], 0, dt * 3);
          }
          tank.up.y = approach(tank.up.y, 1, dt * 3);
        }
      }
    }
  },

  moveCrates(dt) {
    const world = this.world;
    const load = this.hawk.hook;
    this.carryLoad(dt);
    for (const tank of this.tanks) {
      if (tank.fall) {
        tank.vy = (tank.vy || 0) - 18 * dt;
        tank.y += tank.vy * dt;
        const ground = this.surfaceFor(tank, tank.x, tank.z);
        if (tank.y <= ground) {
          if (tank.vy < -17) {
            this.hurt(tank, 150, null);
          }
          tank.y = ground;
          tank.fall = false;
          tank.vy = 0;
          this.emit('thud', { u: tank });
        }
      }
    }
    for (const crate of this.crates) {
      if (crate === load) {
        continue;
      }
      const ground = Math.max(0, world.groundAt(crate.x, crate.z));
      if (crate.y > ground) {
        crate.vy = Math.max(crate.chute ? -DROP.fall : -14, crate.vy - 14 * dt);
        crate.y = Math.max(ground, crate.y + crate.vy * dt);
      } else if (crate.chute) {
        crate.chute = false;
        crate.life = DROP.lasts;
      } else if (crate.drop && (crate.life -= dt) <= 0) {
        crate.used = true; // nobody came for it
      }
      for (const tank of this.tanks) {
        if (
          !crate.used &&
          tank.hp > 0 &&
          crate.y <= ground + 1 &&
          flat(crate, tank) < 15 &&
          !(crate.from && flat(crate, crate.from) < CRATE.base)
        ) {
          crate.used = true;
          tank.rack = tank.rackMax;
          tank.airMissiles = AIR.max;
          for (const escort of this.team) {
            if (flat(escort, tank) < 40) {
              escort.hp = escort.max;
            }
          }
          tank.hp = Math.min(tank.max, tank.hp + tank.max * CRATE.repair);
          this.note('Resupplied: full rack and repairs', tank.kind, 'good');
          this.emit('supply', { u: tank });
        }
      }
    }
    if (this.crates.some((c) => c.used)) {
      this.crates = this.crates.filter((c) => !c.used);
    }
    this.restockCrates(dt);
    this.dropTimer += dt;
    if (this.dropTimer > DROP.every) {
      this.dropTimer = 0;
      this.dropSupplies();
    }
  },

  /** A crate on a parachute, somewhere on the map. Everyone sees it on their maps. */
  dropSupplies() {
    const tile = pick(this.map.areas.flatMap((area) => area.tiles));
    const { x, z } = this.world.spot(tile.x, tile.z, 0, 90);
    const y = this.world.groundAt(x, z) + DROP.height;
    this.crates.push({ x, y, z, vy: 0, id: this.id++, drop: true, chute: true });
    this.tip(`Supply drop: marked with a parachute on your map. It stays ${DROP.lasts} s after landing`);
  },

  /** Home and every captured base get a new crate a while after the last one was taken. */
  restockCrates(dt) {
    const { crates, crateTimers, pad } = this;
    const bases = [
      { base: 'home', spot: () => ({ x: pad.x + 13, z: pad.z }) },
      ...this.tasks
        .filter((sector) => sector.done)
        .map(({ letter, flag }) => ({ base: letter, spot: () => this.world.spot(flag.x, flag.z, 18, 32) })),
    ];
    for (const { base, spot } of bases) {
      if (crates.some((c) => c.base === base && this.isStored(c))) {
        crateTimers[base] = 0;
        continue;
      }
      crateTimers[base] = (crateTimers[base] ?? CRATE.every) + dt; // the first one is there right after the capture
      if (crateTimers[base] > CRATE.every) {
        this.dropOldCrates();
        this.addCrate(base, spot());
      }
    }
  },

  /** Is this crate still where it came from? */
  isStored(crate) {
    return !!crate.from && crate !== this.hawk.hook && flat(crate, crate.from) < 40;
  },

  dropOldCrates() {
    const loose = this.crates.filter((c) => c !== this.hawk.hook && !this.isStored(c) && !c.drop);
    const old = loose.slice(0, -CRATE.loose);
    this.crates = this.crates.filter((c) => !old.includes(c));
  },

  addCrate(base, { x, z }) {
    this.crates.push({ x, y: this.world.heightAt(x, z), z, vy: 0, id: this.id++, base, from: { x, z } });
  },
};
