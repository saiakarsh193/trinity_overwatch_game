// Bullets and shells: firing, flight with gravity, and hits.
import { G, V3, dirOf, dist, sub } from './geometry.js';
import { clamp, lerp } from '../world/maths.js';

export const gunMethods = {
  /** Wait before a player's next machine gun round. Time left over from the last frame carries on, so the rate is exact. */
  spaceShots(unit, seconds) {
    unit.mgCooldown = Math.max(unit.mgCooldown, -0.02) + seconds * this.gunPace;
  },

  shoot(by, from, at, round) {
    let dir = round.dir;
    if (!dir) {
      const delta = sub(at, from);
      const flatDistance = Math.hypot(delta.x, delta.z);
      const pitch = this.arcPitch(flatDistance, delta.y, round.v) ?? 0.4;
      dir = dirOf(Math.atan2(delta.x, delta.z), pitch);
    }
    const jitter = () => (Math.random() + Math.random() - 1) * round.spread;
    const shotYaw = Math.atan2(dir.x, dir.z) + jitter();
    const shotPitch = Math.asin(clamp(dir.y, -1, 1)) + jitter();
    const aimed = dirOf(shotYaw, shotPitch);
    this.shots.push({
      x: from.x,
      y: from.y,
      z: from.z,
      vx: aimed.x * round.v,
      vy: aimed.y * round.v,
      vz: aimed.z * round.v,
      dmg: round.dmg,
      splash: round.splash || 0,
      kind: round.kind,
      foe: !!by.foe,
      from: { x: from.x, z: from.z },
      by,
      life: 4,
      left: (round.range || 500) * (by.foe ? 1.12 : 1),
      px: from.x,
      py: from.y,
      pz: from.z,
    });
    const { left } = this.shots.at(-1);
    this.emit('fire', { by, kind: round.kind, p: from, d: aimed, v: round.v, left });
  },

  moveShots(dt) {
    const world = this.world;
    const ours = this.friendlies();
    for (const shot of this.shots) {
      shot.life -= dt;
      shot.vy -= G * dt;
      shot.px = shot.x;
      shot.py = shot.y;
      shot.pz = shot.z;
      // the last step is cut short, so a shot never goes past its range
      const travel = Math.hypot(shot.vx, shot.vy, shot.vz) * dt;
      const step = dt * Math.min(1, shot.left / travel);
      shot.x += shot.vx * step;
      shot.y += shot.vy * step;
      shot.z += shot.vz * step;
      if (this.stoppedByGuards(shot)) {
        shot.done = true;
        continue;
      }
      const from = V3(shot.px, shot.py, shot.pz);
      const hit = (shot.foe ? ours : this.alive).find(
        (e) => e.hp > 0 && e !== shot.by && this.passesThrough(from, shot, e),
      );
      let end = hit;
      if (!hit) {
        for (const k of [0.33, 0.66, 1]) {
          const x = lerp(from.x, shot.x, k);
          const y = lerp(from.y, shot.y, k);
          const z = lerp(from.z, shot.z, k);
          const ground = world.groundAt(x, z);
          if (y < Math.max(0, ground) || world.hitSolid(x, y, z)) {
            shot.x = x;
            shot.y = Math.max(y, ground, 0);
            shot.z = z;
            shot.water = ground < 0;
            end = true;
            break;
          }
        }
      }
      if (!end) {
        if ((shot.left -= travel) <= 0) {
          shot.done = true;
          if (shot.kind === 'cannon' || shot.kind === 'rocket') {
            this.emit('blast', { p: V3(shot.x, shot.y, shot.z), r: 1.6, air: true });
          }
        }
        continue;
      }
      shot.done = true; // shells burst at the end of their range
      const big = shot.kind === 'cannon' || shot.kind === 'rocket';
      if (hit) {
        this.hurt(hit, shot.dmg * (hit.foe ? hit.spec.plate + (big ? 0.12 : 0) : 1), shot.by, shot);
      }
      this.emit(big ? 'blast' : 'spark', {
        p: V3(shot.x, shot.y, shot.z),
        r: 4,
        hit: !!hit,
        water: shot.water,
      });
      if (shot.splash) {
        for (const target of shot.foe ? ours : this.alive) {
          if (target !== hit && target.hp > 0) {
            const distance = dist(shot, V3(target.x, target.y + target.h, target.z)) - target.r;
            if (distance < shot.splash) {
              this.hurt(
                target,
                shot.dmg *
                  0.5 *
                  (1 - Math.max(0, distance) / shot.splash) *
                  (target.foe ? target.spec.plate + 0.1 : 1),
                shot.by,
                shot,
              );
            }
          }
        }
      }
    }
    this.shots = this.shots.filter((s) => !s.done && s.life > 0);
  },
};
