// The third player's Ghost: heavy machine gun, small unguided missile and jammer scan.
import { GUNS, RADAR, RANGE, SMALL_MISSILE, SPEED, STEALTH } from './config.js';
import { V3, dist, flat } from './geometry.js';

export const ghostMethods = {
  /** Aircraft and scenery (fuel tanks, decoys) never notice the Ghost. */
  canDetectGhost(enemy) {
    return !enemy.spec.air && !enemy.spec.prop;
  },

  /** Ground enemies detect the Ghost at once when very close, and after a moment a little further out. Nobody else knows about it, except those who are told. */
  updateStealth(dt) {
    const { ghost } = this;
    if (!ghost) {
      return;
    }
    const close = [];
    for (const enemy of this.alive) {
      enemy.onGhost = ghost.hp > 0 ? Math.max(0, (enemy.onGhost || 0) - dt) : 0;
      const height = Math.abs(enemy.y - ghost.y);
      if (ghost.hp > 0 && height < 8 && this.canDetectGhost(enemy)) {
        const gap = Math.hypot(flat(enemy, ghost), height) - enemy.r;
        if (gap < STEALTH.far) {
          close.push({ enemy, gap });
        }
      }
    }
    ghost.beside = close.length ? ghost.beside + dt : 0;
    for (const { enemy, gap } of close) {
      if (gap < STEALTH.near || ghost.beside > ghost.hideFor) {
        this.sendAfterGhost(enemy);
      }
    }
    ghost.hunted = Math.max(0, ...this.alive.map((enemy) => enemy.onGhost));
    ghost.exposed = ghost.hunted > 0;
  },

  /** This enemy found the Ghost or was hit by it: it goes after the Ghost, and so does every enemy right beside it. */
  sendAfterGhost(enemy) {
    for (const other of this.alive) {
      if (!other.spec.prop && dist(other, enemy) <= STEALTH.help) {
        other.onGhost = STEALTH.huntFor;
      }
    }
  },

  /** Does this enemy have no idea where this unit is? Only ever true for the Ghost. */
  hidesFrom(enemy, unit) {
    return !!this.ghost && unit === this.ghost && !(enemy.onGhost > 0);
  },

  /** Small missile of the Ghost and the helicopter. `aim` is a point, or null to fire along `dir`. */
  fireSmallMissile(unit, from, aim, dir) {
    if (unit.launchTimer > 0 || unit.rack <= 0) {
      if (unit.rack <= 0) {
        this.note('Missile rack empty', unit.kind, 'warn');
      }
      this.emit('nope', { to: unit.kind });
      return;
    }
    unit.rack--;
    unit.launchTimer = SMALL_MISSILE.wait;
    unit.recoil = 0.6;
    unit.shot = 0;
    unit.loud = 1;
    this.shoot(unit, from, aim, {
      kind: 'rocket',
      range: RANGE.rocket,
      dmg: SMALL_MISSILE.dmg,
      v: SPEED.rocket,
      spread: 0.001,
      splash: SMALL_MISSILE.splash,
      dir,
    });
  },

  /** The jammer ghost's weapons: a heavy machine gun and a small unguided missile, which one-shots jammers and SAM launchers. Neither needs the laser. */
  updateGhostWeapons(ghost, input, dt, muzzle, aimDir, onHook, refuseOnHook) {
    if ((input.fire || input.down.lb) && ghost.mgCooldown <= 0) {
      ghost.heat += GUNS.heavyMg.heat * this.gunPace * ghost.heatRate;
      this.spaceShots(ghost, GUNS.heavyMg.every);
      if (ghost.heat > 1) {
        ghost.mgCooldown = GUNS.heavyMg.jam;
        ghost.heat = 0.4;
      }
      ghost.shot = 0;
      const mgMuzzle = V3(
        ghost.x + Math.sin(ghost.look) * 2.2,
        ghost.y + 2.8,
        ghost.z + Math.cos(ghost.look) * 2.2,
      );
      this.shoot(ghost, mgMuzzle, this.gunAimPoint(ghost, mgMuzzle, SPEED.heavyMg), {
        kind: 'auto',
        range: RANGE.heavyMg,
        dmg: GUNS.heavyMg.dmg * ghost.gunPower,
        v: SPEED.heavyMg,
        spread: 0.005,
      });
      ghost.loud = 1;
    }
    ghost.heat = Math.max(0, ghost.heat - dt * GUNS.heavyMg.cool);
    ghost.loud = Math.max(0, (ghost.loud || 0) - dt * 0.6);
    if (input.hit.rb || input.hit.r3) {
      onHook ? refuseOnHook() : this.fireSmallMissile(ghost, muzzle, null, aimDir);
    }
    if (input.hit.x) {
      if (ghost.radarTimer <= 0) {
        ghost.radarTimer = ghost.radarEvery;
        ghost.pulse = 0;
        this.emit('radar', { u: ghost });
        for (const enemy of this.alive) {
          const distance = flat(enemy, ghost);
          if (this.isGhostTarget(enemy) && distance < RADAR.ghost.targets) {
            this.radarHit(enemy, 6);
          } else if (distance < RADAR.ghost.range) {
            this.radarHit(enemy, 40);
          }
        }
      } else {
        this.emit('nope', { to: ghost.kind });
      }
    }
    this.useSmoke(ghost, input, onHook, refuseOnHook);
    this.refitAtBase(ghost, dt);
  },
};
