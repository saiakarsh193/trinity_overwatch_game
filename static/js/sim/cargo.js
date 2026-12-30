// The helicopter hook, airlifted tanks and supply crates.
import { AIR } from './config.js';
import { approach, flat, turnTo } from './geometry.js';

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
      .filter((k) => flat(k, heli) < 14 && heli.y - k.y < 34)
      .sort((a, b) => flat(a, heli) - flat(b, heli))[0];
    if (!found) {
      this.note('Hover low over a crate or the tank to hook it', 'hawk');
      return;
    }
    heli.hook = found;
    found.fall = false;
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
        crate.vy = Math.max(-14, crate.vy - 14 * dt);
        crate.y = Math.max(ground, crate.y + crate.vy * dt);
      }
      for (const tank of this.tanks) {
        if (
          !crate.used &&
          tank.hp > 0 &&
          crate.y <= ground + 1 &&
          flat(crate, tank) < 15 &&
          !(crate.at === 'hq' && flat(crate, world.hq) < 70)
        ) {
          crate.used = true;
          tank.rack = tank.rackMax;
          tank.airMissiles = AIR.max;
          for (const escort of this.team) {
            if (flat(escort, tank) < 40) {
              escort.hp = escort.max;
            }
          }
          tank.hp = Math.min(tank.max, tank.hp + tank.max * 0.5);
          this.note('Resupplied: full rack and repairs', tank.kind, 'good');
          this.emit('supply', { u: tank });
        }
      }
    }
    if (this.crates.some((c) => c.used)) {
      this.crates = this.crates.filter((c) => !c.used);
    }
    if (
      !this.crates.some((c) => c.at === 'hq' && flat(c, this.pad) < 40) &&
      (this.crateTimer = (this.crateTimer || 0) + dt) > 25
    ) {
      this.crateTimer = 0;
      this.crates = this.crates.slice(-3);
      this.crates.push({
        x: this.pad.x + 13,
        y: world.heightAt(this.pad.x + 13, this.pad.z),
        z: this.pad.z,
        vy: 0,
        id: this.id++,
        at: 'hq',
      });
    }
  },
};
