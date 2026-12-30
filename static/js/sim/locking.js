// Auto-lock, the same for every player: one press holds the sight on an enemy, and the guns lead it.
import { V3, approach, len } from './geometry.js';
import { clamp, wrap } from '../world/maths.js';

/** How far this player can lock on. Tanks lock a little further than their gun reaches. */
const lockReach = (unit) => (unit.kind === 'hawk' ? 1700 : unit.spec.range * 1.25);

export const lockingMethods = {
  /** Lock on to the enemy nearest the crosshair, or let go of the current one. */
  tryLock(unit) {
    if (unit.lock) {
      unit.lock = null;
      this.emit('unlock', { to: unit.kind });
      return;
    }
    const { eye, dir } = this.view(unit);
    let best = null;
    let bestAngle = unit.zoom ? 0.09 : 0.24;
    let forGhost = false;
    for (const enemy of this.alive) {
      const offset = V3(enemy.x - eye.x, enemy.y + enemy.h - eye.y, enemy.z - eye.z);
      const distance = len(offset);
      const angle =
        Math.acos(clamp((offset.x * dir.x + offset.y * dir.y + offset.z * dir.z) / distance, -1, 1)) -
        enemy.r / distance;
      if (
        distance < lockReach(unit) * this.sightOf(unit) &&
        angle < bestAngle &&
        this.seesTarget(unit, eye, enemy)
      ) {
        if (this.canTarget(unit, enemy)) {
          bestAngle = angle;
          best = enemy;
        } else {
          forGhost = true;
        }
      }
    }
    if (best) {
      unit.lock = best;
      unit.lockLost = 0;
      this.emit('lock', { e: best, to: unit.kind });
      return;
    }
    if (forGhost) {
      this.explainJammers(unit);
    }
    this.emit('nope', { to: unit.kind });
  },

  seesTarget(unit, eye, enemy) {
    return this.world.sees(eye, V3(enemy.x, enemy.y + enemy.h + 1, enemy.z), unit.thermal ? 120 : 60);
  },

  /** Keep the sight on a locked target. The stick can still nudge or break the lock. */
  followLock(unit, input, dt) {
    const target = unit.lock;
    const { eye } = this.view(unit);
    const offset = V3(target.x - eye.x, target.y + target.h - eye.y, target.z - eye.z);
    const distance = len(offset);
    const ok =
      target.hp > 0 &&
      distance < lockReach(unit) * 1.12 * this.sightOf(unit) &&
      this.seesTarget(unit, eye, target) &&
      !this.smokeBlocks(eye, target);
    unit.lockLost = ok ? 0 : unit.lockLost + dt;
    if (
      target.hp <= 0 ||
      unit.lockLost > 1.6 ||
      Math.hypot(...input.aim) > 0.85 ||
      (input.mouse && Math.hypot(...input.mouse) > 60)
    ) {
      unit.lock = null;
      if (target.hp > 0) {
        this.emit('unlock', { to: unit.kind });
      }
      return;
    }
    const blend = 1 - Math.exp(-dt * 14);
    unit.look = wrap(unit.look + wrap(Math.atan2(offset.x, offset.z) - unit.look) * blend);
    unit.tilt = clamp(
      approach(unit.tilt, Math.asin(offset.y / distance), blend),
      unit.kind === 'hawk' ? -1.35 : -0.5,
      unit.kind === 'hawk' ? 0.6 : 0.95,
    );
  },
};
