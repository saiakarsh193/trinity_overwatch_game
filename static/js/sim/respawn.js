// Spare lives: a destroyed player picks a friendly base and is back there after a short wait.
import { AIR, FLARES, RESPAWN, SAFE } from './config.js';
import { approach, flat } from './geometry.js';

export const respawnMethods = {
  /** A player was destroyed. With a spare life they are on their way back, otherwise they sit out (`wait` is null). */
  loseVehicle(unit) {
    const name = this.name(unit);
    const back = unit.spare > 0;
    Object.assign(unit, {
      wait: back ? RESPAWN : null,
      spare: 0,
      spawnAt: this.nearestFriendlyBase(unit),
      landed: false,
      hook: null,
    });
    if (this.hawk.hook === unit) {
      this.hawk.hook = null;
    }
    this.stats.lost++;
    this.emit('down', { u: unit });
    this.note(
      back ? `${name} destroyed. Back in ${RESPAWN} s` : `${name} is out. A captured flag brings it back`,
      'both',
      'alert',
    );
  },

  isOut(unit) {
    return unit.hp <= 0 && unit.wait === null;
  },

  nearestFriendlyBase(p) {
    return this.friendlyBases().sort((a, b) => flat(a.site, p) - flat(b.site, p))[0];
  },

  /** Runs a destroyed player's wait. Returns true while they are gone. */
  updateDestroyed(unit, input, dt) {
    if (unit.hp > 0) {
      return false;
    }
    unit.zoom = false;
    this.updateLook(unit, input, dt, 2);
    if (unit === this.hawk && !unit.landed) {
      this.crashHelicopter(unit, dt);
    }
    if (this.isOut(unit)) {
      if (this.tanks.every((tank) => this.isOut(tank))) {
        this.endMatch(false, 'No tank left to fight on'); // only tanks can take flags and launch missiles
      }
      return true;
    }
    this.chooseBase(unit, input.hit);
    unit.wait -= dt;
    if (unit.wait <= 0) {
      this.respawn(unit);
    }
    return true;
  },

  crashHelicopter(heli, dt) {
    heli.vy -= 13 * dt;
    heli.x += heli.vx * dt;
    heli.z += heli.vz * dt;
    heli.y += heli.vy * dt;
    heli.yaw += dt * 4;
    heli.nose = approach(heli.nose, 0.3, dt);
    heli.vx *= 1 - dt * 0.4;
    heli.vz *= 1 - dt * 0.4;
    const ground = Math.max(0, this.world.groundAt(heli.x, heli.z));
    if (heli.y < ground + 1.4) {
      heli.y = ground + 1.4;
      heli.landed = true;
      heli.vx = heli.vz = heli.vy = 0;
      this.emit('crash', { u: heli });
    }
  },

  /** Bumpers, left stick or D-pad step through the friendly bases. */
  chooseBase(unit, hit) {
    const step = (hit.rb || hit.lr ? 1 : 0) - (hit.lb || hit.ll ? 1 : 0);
    const bases = this.friendlyBases();
    if (step && bases.length > 1) {
      const i = bases.findIndex((b) => b.site === unit.spawnAt.site);
      unit.spawnAt = bases[(i + step + bases.length) % bases.length];
      this.emit('choose', { u: unit, to: unit.kind });
    }
  },

  respawn(unit) {
    const { site, letter } = unit.spawnAt;
    const world = this.world;
    const heli = unit === this.hawk;
    const p = heli && !letter ? this.pad : world.spot(site.x, site.z, 8, 40);
    const ground = Math.max(0, world.groundAt(p.x, p.z));
    Object.assign(unit, {
      x: p.x,
      z: p.z,
      y: heli ? ground + (letter ? 16 : 9) : ground,
      hp: unit.max,
      vx: 0,
      vy: 0,
      vz: 0,
      speed: 0,
      safe: SAFE,
      last: 99,
      landed: false,
      lock: null,
      heard: 0,
      turnRate: 0,
      fall: false,
      look: this.facingTarget(p),
    });
    if (heli) {
      Object.assign(unit, { ammo: unit.ammoMax, flares: FLARES, rack: unit.rackMax, tilt: -0.1 });
    } else {
      Object.assign(unit, { rack: unit.rackMax, airMissiles: AIR.max });
      unit.yaw = unit.gunYaw = unit.look;
    }
    this.emit('revive', { u: unit });
  },

  /** Used spare lives come back, and anyone sitting out returns. Nobody ever holds more than one. */
  restoreSpareLives() {
    for (const unit of this.units) {
      if (unit.gone) {
        continue; // that player left an online match
      }
      if (this.isOut(unit)) {
        unit.wait = RESPAWN;
        unit.spawnAt = this.nearestFriendlyBase(unit);
      } else {
        unit.spare = 1;
      }
    }
  },

  /** An online player left for good: their vehicle leaves the match, so the others can carry on without it. */
  benchPlayer(unit) {
    if (unit.gone) {
      return;
    }
    unit.gone = true;
    if (unit.hp > 0) {
      unit.hp = 0;
      this.emit('down', { u: unit });
    }
    if (this.hawk.hook === unit) {
      this.hawk.hook = null;
    }
    Object.assign(unit, { wait: null, spare: 0, hook: null, lock: null });
    this.note(`${this.name(unit)} left the match`, 'both', 'alert');
  },

  /** They came back: the vehicle returns the way a destroyed one does. */
  unbenchPlayer(unit) {
    if (unit.gone) {
      unit.gone = false;
      Object.assign(unit, { wait: RESPAWN, spawnAt: this.nearestFriendlyBase(unit), spare: 1, landed: true });
      this.note(`${this.name(unit)} is back. On the field in ${RESPAWN} s`, 'both', 'good');
    }
  },

  /** Whose eyes to look through: a teammate's while this player sits out. */
  viewpoint(unit) {
    const mate = this.isOut(unit) && this.units.find((m) => m.hp > 0);
    return mate ? { ...mate, zoom: false } : unit;
  },

  facingTarget(p) {
    const t = this.goal?.site || this.world.bases[0];
    return Math.atan2(t.x - p.x, t.z - p.z);
  },
};
