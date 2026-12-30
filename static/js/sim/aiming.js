// Player cameras, the crosshair, light gun assist and ballistics.
import { RANGE } from './config.js';
import { G, V3, dirOf, dist, len, sub, turnTo } from './geometry.js';
import { clamp, lerp, wrap } from '../world/maths.js';

export const aimingMethods = {
  /** Where a player's camera sits and looks. Shared by drawing and aiming, so the reticle is always honest. */
  view(unit) {
    const world = this.world;
    const dir = dirOf(unit.look, unit.tilt);
    if (unit.zoom) {
      const eye =
        unit.kind === 'hawk'
          ? V3(unit.x + Math.sin(unit.yaw) * 4.7, unit.y - 0.9, unit.z + Math.cos(unit.yaw) * 4.7)
          : V3(unit.x + dir.x * 2.4, unit.y + unit.spec.high, unit.z + dir.z * 2.4);
      return { eye, dir };
    }
    const back = unit.kind === 'hawk' ? 19 : 14.5;
    const high = unit.kind === 'hawk' ? 5.6 : 6;
    const side = unit.kind === 'hawk' ? 0 : 1.6;
    let closeness = 1;
    const eyeAt = () =>
      V3(
        unit.x - dir.x * back * closeness - Math.cos(unit.look) * side * closeness,
        unit.y + high * (0.4 + 0.6 * closeness) - dir.y * back * 0.75 * closeness,
        unit.z - dir.z * back * closeness + Math.sin(unit.look) * side * closeness,
      );
    let eye = eyeAt();
    for (; closeness > 0.35; closeness -= 0.13) {
      eye = eyeAt();
      if (!world.hitSolid(eye.x, eye.y, eye.z)) {
        break;
      }
    }
    eye.y = Math.max(eye.y, world.heightAt(eye.x, eye.z) + 1.3, 1.2);
    return { eye, dir };
  },

  /** Jammers and SAM launchers. */
  isGhostTarget(enemy) {
    return !!(enemy.spec?.jam || enemy.spec?.sam);
  },

  /** While the Ghost is in the match, jammers and SAM launchers are its job alone: nobody else can lock on to them or damage them. */
  canTarget(unit, enemy) {
    return !(this.isGhostTarget(enemy) && this.ghost && !this.isOut(this.ghost) && unit !== this.ghost);
  },

  /** First thing along a ray: { distance, unit }. */
  traceRay(eye, dir, max, units) {
    const world = this.world;
    let distance = world.castRay(eye, dir, max);
    let hit = null;
    for (const unit of units) {
      const offset = V3(unit.x - eye.x, unit.y + unit.h - eye.y, unit.z - eye.z);
      const along = offset.x * dir.x + offset.y * dir.y + offset.z * dir.z;
      if (along < 4 || along > distance + unit.r) {
        continue;
      }
      const off = Math.sqrt(Math.max(0, offset.x ** 2 + offset.y ** 2 + offset.z ** 2 - along ** 2));
      if (off < unit.r * 1.05) {
        distance = Math.max(0, along - unit.r * 0.5);
        hit = unit;
      }
    }
    for (let step = 6; step < Math.min(distance, 700); step += 3) {
      if (world.hitSolid(eye.x + dir.x * step, eye.y + dir.y * step, eye.z + dir.z * step)) {
        distance = step;
        hit = null;
        break;
      }
    }
    return { distance, unit: hit };
  },

  updateLook(unit, input, dt, rate) {
    const sens = input.sens || 1;
    rate *= sens;
    const top = unit.kind === 'hawk' ? 0.6 : 0.95;
    if (input.mouse) {
      const k = (unit.zoom ? 0.0005 : 0.0024) * sens;
      unit.look = wrap(unit.look - input.mouse[0] * k);
      unit.tilt = clamp(
        unit.tilt - input.mouse[1] * k * (input.invert ? -1 : 1),
        unit.kind === 'hawk' ? -1.35 : -0.5,
        top,
      );
    }
    const slow = (unit.zoom ? (unit.kind === 'hawk' ? 0.2 : 0.26) : 1) * (unit.near ? 0.8 : 1);
    const curve = (v) => v * Math.abs(v) ** 0.6;
    unit.look = wrap(unit.look - curve(input.aim[0]) * rate * slow * dt);
    unit.tilt = clamp(
      unit.tilt - curve(input.aim[1]) * (input.invert ? -1 : 1) * rate * 0.62 * slow * dt,
      unit.kind === 'hawk' ? -1.35 : -0.5,
      top,
    );
    this.aimAssist(unit, dt);
    const { eye, dir } = this.view(unit);
    const { distance, unit: seen } = this.traceRay(eye, dir, 2200, this.livingEnemies());
    unit.aim = V3(eye.x + dir.x * distance, eye.y + dir.y * distance, eye.z + dir.z * distance);
    unit.over = seen && this.canTarget(unit, seen) ? seen : null;
    unit.range = distance;
  },

  /** Light gun assist: a target just off the crosshair pulls the sight a little and bends shots part of the way. It never holds on. */
  aimAssist(unit, dt) {
    unit.near = null;
    if (unit.hp <= 0 || unit.lock || unit.noAssist) {
      return;
    }
    const { eye, dir } = this.view(unit);
    const reach = unit.kind === 'hawk' ? RANGE.hawk : unit.spec.range;
    let bestAngle = unit.zoom ? 0.012 : 0.035;
    let best = null;
    let to = null;
    for (const enemy of this.alive) {
      if (!enemy.track || !this.canTarget(unit, enemy)) {
        continue;
      }
      const offset = V3(enemy.x - eye.x, enemy.y + enemy.h - eye.y, enemy.z - eye.z);
      const distance = len(offset);
      if (distance > reach || distance < 12) {
        continue;
      }
      const angle =
        Math.acos(clamp((offset.x * dir.x + offset.y * dir.y + offset.z * dir.z) / distance, -1, 1)) -
        (enemy.r * 0.6) / distance;
      if (angle < bestAngle) {
        bestAngle = angle;
        best = enemy;
        to = { yaw: Math.atan2(offset.x, offset.z), tilt: Math.asin(offset.y / distance) };
      }
    }
    if (!best || !this.world.sees(eye, V3(best.x, best.y + best.h + 1, best.z), 46)) {
      return;
    }
    unit.near = best;
    if (bestAngle <= 0) {
      return;
    }
    const blend = (unit.zoom ? 0.03 : 0.09) * dt;
    unit.look = turnTo(unit.look, to.yaw, blend);
    unit.tilt += clamp(to.tilt - unit.tilt, -blend, blend);
  },

  /** Where a gun should point: at a locked target, dead on when the crosshair touches the target, a third of the way when it is close. */
  gunAimPoint(unit, from, v) {
    if (unit.lock) {
      return this.leadTarget(from, null, unit.lock, v);
    }
    if (unit.over) {
      return this.leadTarget(from, unit.aim, unit.over, v);
    }
    if (!unit.near) {
      return unit.aim;
    }
    const { eye, dir } = this.view(unit);
    const distance = dist(eye, unit.near);
    const lead = this.leadTarget(from, null, unit.near, v);
    return V3(
      lerp(eye.x + dir.x * distance, lead.x, 0.35),
      lerp(eye.y + dir.y * distance, lead.y, 0.35),
      lerp(eye.z + dir.z * distance, lead.z, 0.35),
    );
  },

  arcPitch(distance, height, speed) {
    const root = speed ** 4 - G * (G * distance * distance + 2 * height * speed * speed);
    return root < 0 ? null : Math.atan2(speed * speed - Math.sqrt(root), G * distance);
  },

  leadTarget(from, at, unit, speed) {
    if (!unit) {
      return at;
    }
    const now = unit.now || unit; // where it really is, if it stands where a distant player saw it
    const time = dist(from, now) / speed;
    return V3(now.x + unit.vx * time, now.y + unit.h + (unit.vy || 0) * time, now.z + unit.vz * time);
  },

  passesThrough(from, to, target, extra = 0) {
    const d = sub(to, from);
    const lengthSq = d.x ** 2 + d.y ** 2 + d.z ** 2 || 1e-6;
    const t = clamp(
      ((target.x - from.x) * d.x + (target.y + target.h - from.y) * d.y + (target.z - from.z) * d.z) /
        lengthSq,
      0,
      1,
    );
    return (
      Math.hypot(
        from.x + d.x * t - target.x,
        from.y + d.y * t - target.y - target.h,
        from.z + d.z * t - target.z,
      ) <
      target.r + extra
    );
  },
};
