// Both player tanks: driving, turret, cannon, radar and smoke.
import { AIR, DRIVE, FLOAT, GUNS, OUTPOST_RATE, RADAR, RANGE, REPAIR, SMOKE, SPEED, WADE } from './config.js';
import { order } from './escorts.js';
import { V3, approach, dirOf, flat, turnTo } from './geometry.js';
import { clamp, lerp, wrap } from '../world/maths.js';
import { EDGE, RIM } from '../world/world.js';

const HULL = { halfWidth: 2.3, halfLength: 3.6 }; // metres, for the railings of bridges
const LOWEST_GUN = -0.6; // radians, a bit more than a player can look down

/** The hills around the outside of the map. Player tanks can climb them however steep they are. */
const inOuterHills = (p) => Math.max(Math.abs(p.x), Math.abs(p.z)) > EDGE - 60;

/** Share of its speed a tank keeps on a slope. Small climbs cost little, steep ones a lot; downhill is faster. */
function onSlope(grade) {
  if (grade < 0) {
    return Math.min(1.2, 1.05 - grade * 1.15);
  }
  return 1.05 - Math.min(grade, DRIVE.small) * 0.25 - Math.max(0, grade - DRIVE.small) * 1.5;
}

const keepOnMap = (p) => {
  p.x = clamp(p.x, -RIM, RIM);
  p.z = clamp(p.z, -RIM, RIM);
};

export const tankMethods = {
  updateTank(tank, input, dt) {
    const carried = this.hawk.hook === tank;
    if (this.updateDestroyed(tank, input, dt)) {
      return;
    }
    tank.zoom = input.item;
    tank.safe -= dt;
    tank.last += dt;
    this.updateLook(tank, input, dt, 2.3);
    if (input.hit.a) {
      this.tryLock(tank);
    }
    if (tank.lock) {
      this.followLock(tank, input, dt);
    }
    if (input.hit.order) {
      this.markView(tank);
    }
    tank.shot += dt;
    tank.rush = clamp(tank.rush + (tank.shot > 2.5 ? dt * 0.8 : -dt * 2.5), 0, 1);
    if (input.hit.y) {
      tank.thermal = !tank.thermal;
      this.emit('thermal', { to: tank.kind });
    }
    if (tank !== this.ghost) {
      this.updateAirLock(tank, dt);
    }
    const spec = tank.spec;
    if (!carried) {
      this.driveTank(tank, input, dt);
    }
    const muzzle = V3(tank.x, tank.y + 2.9, tank.z);
    this.aimTurret(tank, muzzle, dt);
    tank.reload -= dt;
    tank.mgCooldown -= dt;
    tank.recoil = Math.max(0, tank.recoil - dt * 2.2);
    tank.launchTimer -= dt;
    tank.radarTimer -= dt;
    tank.smokeTimer -= dt;
    const aimDir = dirOf(tank.gunYaw, tank.gunPitch);
    const tip = V3(muzzle.x + aimDir.x * 5.6, muzzle.y + aimDir.y * 5.6, muzzle.z + aimDir.z * 5.6);
    const onHook = carried || tank.fall;
    const refuseOnHook = () => {
      this.note('On the hook: only the guns work', tank.kind, 'warn');
      this.emit('nope', { to: tank.kind });
    };
    if (tank.rack < tank.rackMax && (tank.rackTimer += dt) > spec.load) {
      tank.rack++;
      tank.rackTimer = 0;
      this.emit('rack', { to: tank.kind });
    }
    if (tank === this.ghost) {
      return this.updateGhostWeapons(tank, input, dt, tip, aimDir, onHook, refuseOnHook);
    }
    if (input.fire && tank.reload <= 0) {
      this.fireCannon(tank, tip, aimDir);
    }
    if (input.down.lb && tank.mgCooldown <= 0) {
      this.fireMachineGun(tank);
    }
    tank.heat = Math.max(0, tank.heat - dt * GUNS.mg.cool);
    tank.loud = Math.max(0, (tank.loud || 0) - dt * 0.4);
    if (tank.airMissiles < AIR.max && (tank.airMissileTimer += dt) > AIR.reload) {
      tank.airMissiles++;
      tank.airMissileTimer = 0;
      this.emit('rack', { to: tank.kind });
    }
    if (input.hit.r3) {
      order(this);
    }
    if (input.hit.rb) {
      onHook ? refuseOnHook() : this.launch(tank);
    }
    if (input.hit.x) {
      this.sweepRadar(tank);
    }
    this.useSmoke(tank, input, onHook, refuseOnHook);
    this.refitAtBase(tank, dt);
  },

  /** One radar pulse: rough positions for everything in reach. Close enemies notice it. */
  sweepRadar(tank) {
    if (tank.radarTimer <= 0) {
      tank.radarTimer = tank.radarEvery;
      tank.pulse = 0;
      this.emit('radar', { u: tank });
      this.hintFinds(tank);
      for (const enemy of this.alive) {
        const distance = flat(enemy, tank);
        if (distance < RADAR.hammer.range) {
          this.radarHit(enemy, 40);
        }
        if (distance < 420) {
          enemy.group.alert = Math.max(enemy.group.alert, 8);
        }
      }
    } else {
      this.emit('nope', { to: tank.kind });
    }
  },

  fireMachineGun(tank) {
    tank.heat += GUNS.mg.heat * this.gunPace;
    this.spaceShots(tank, GUNS.mg.every);
    if (tank.heat > 1) {
      tank.mgCooldown = GUNS.mg.jam;
      tank.heat = 0.4;
    }
    tank.shot = 0;
    const mgMuzzle = V3(tank.x + Math.sin(tank.look) * 2.4, tank.y + 3.6, tank.z + Math.cos(tank.look) * 2.4);
    this.shoot(tank, mgMuzzle, this.gunAimPoint(tank, mgMuzzle, SPEED.mg), {
      kind: 'mg',
      range: RANGE.mg,
      dmg: GUNS.mg.dmg,
      v: SPEED.mg,
      spread: 0.007,
    });
    tank.loud = Math.max(tank.loud || 0, 0.5);
  },

  fireCannon(tank, tip, aimDir) {
    tank.reload = GUNS.cannon.every * this.gunPace * tank.cannonPace;
    tank.recoil = 1;
    tank.shot = 0;
    this.shoot(tank, tip, null, {
      kind: 'cannon',
      range: RANGE.cannon,
      dmg: GUNS.cannon.dmg,
      v: SPEED.cannon,
      spread: 0.0012,
      splash: GUNS.cannon.splash,
      dir: aimDir,
    });
    tank.speed -= Math.cos(wrap(tank.gunYaw - tank.yaw)) * 1.2;
    tank.loud = 1;
  },

  /** Turn the turret and raise the gun so the shell lands under the crosshair. */
  aimTurret(tank, muzzle, dt) {
    const spec = tank.spec;
    let aim = this.gunAimPoint(tank, muzzle, spec.v);
    if (flat(aim, muzzle) > spec.range) {
      // too far to reach: point along the line of sight, instead of raising the gun to lob a shell that far
      const { eye, dir } = this.view(tank);
      aim = V3(eye.x + dir.x * spec.range, eye.y + dir.y * spec.range, eye.z + dir.z * spec.range);
    }
    const delta = V3(aim.x - muzzle.x, aim.y - muzzle.y, aim.z - muzzle.z);
    const flatDistance = Math.hypot(delta.x, delta.z);
    const arc = this.arcPitch(flatDistance, delta.y, spec.v);
    tank.gunYaw = turnTo(tank.gunYaw, Math.atan2(delta.x, delta.z), dt * spec.aim);
    tank.gunPitch += clamp(
      clamp(arc ?? 0.35, LOWEST_GUN, 0.5) - tank.gunPitch,
      -dt * 0.45 * spec.aim,
      dt * 0.45 * spec.aim,
    );
    tank.onAim = Math.abs(wrap(tank.gunYaw - Math.atan2(delta.x, delta.z))) < 0.02 && arc !== null;
  },

  /** Height a tank drives at: the ground, or the water for the Ghost, which floats. */
  surfaceFor(tank, x, z) {
    const ground = this.world.groundAt(x, z);
    return tank === this.ghost ? Math.max(ground, -FLOAT) : ground;
  },

  tooDeep(tank, x, z) {
    return this.surfaceFor(tank, x, z) < -WADE;
  },

  /** Share of its speed a tank keeps here: wading is slow, the Ghost swims at three quarters. */
  waterDrag(tank) {
    const depth = -this.surfaceFor(tank, tank.x, tank.z);
    return tank === this.ghost
      ? lerp(1, DRIVE.swim, clamp(depth / FLOAT, 0, 1))
      : lerp(1, DRIVE.wade, clamp(depth / WADE, 0, 1));
  },

  /** Can the tank move from where it is to this point: not too deep or too steep? */
  canEnter(tank, x, z) {
    const step = this.surfaceFor(tank, x, z) - this.surfaceFor(tank, tank.x, tank.z);
    const rise = step / (Math.hypot(x - tank.x, z - tank.z) || 1);
    const outOfWater = this.surfaceFor(tank, tank.x, tank.z) < 0.5 && !this.world.onBridge(x, z);
    const climbs =
      rise <= DRIVE.steepest || inOuterHills(tank) || outOfWater || (step < 3 && this.world.onBridge(x, z));
    return climbs && !this.tooDeep(tank, x, z);
  },

  /** Steering, speed, slopes, collisions and trees. */
  driveTank(tank, input, dt) {
    const world = this.world;
    const spec = tank.spec;
    let want = 0;
    // only pulling the stick back reverses; pushing it forward always turns the hull round
    const push = Math.hypot(...input.move);
    if (push > 0.1) {
      const to = tank.look + Math.atan2(-input.move[0], -input.move[1]);
      const diff = wrap(to - tank.yaw);
      const reversing = input.move[1] > 0.25 * push && Math.abs(diff) > (tank.speed < -0.5 ? 1.35 : 2.0);
      tank.yaw = turnTo(tank.yaw, reversing ? to + Math.PI : to, dt * spec.turn);
      want =
        (reversing ? -spec.back : spec.speed) *
        (1 + DRIVE.rush * tank.rush) *
        push *
        Math.max(0.15, Math.cos(reversing ? wrap(to + Math.PI - tank.yaw) : diff));
    }
    const road = world.mainRoadAt(tank.x, tank.z) < 5;
    const track = world.roadAt(tank.x, tank.z) < 4;
    const grade =
      ((this.surfaceFor(tank, tank.x + Math.sin(tank.yaw) * 4, tank.z + Math.cos(tank.yaw) * 4) -
        this.surfaceFor(tank, tank.x - Math.sin(tank.yaw) * 4, tank.z - Math.cos(tank.yaw) * 4)) /
        8) *
      Math.sign(want || 1);
    want *=
      (road ? DRIVE.road : track ? DRIVE.track : 1) *
      this.mudSlows(road || world.onBridge(tank.x, tank.z)) *
      lerp(1, DRIVE.forest, world.forestAt(tank.x, tank.z)) *
      this.waterDrag(tank) *
      Math.max(onSlope(grade), DRIVE.slowest);
    tank.speed = approach(
      tank.speed,
      want,
      1 - Math.exp(-dt * (Math.abs(want) > Math.abs(tank.speed) ? spec.pull : 2.6)),
    );
    const oldX = tank.x;
    const oldZ = tank.z;
    const p = {
      x: tank.x + Math.sin(tank.yaw) * tank.speed * dt,
      z: tank.z + Math.cos(tank.yaw) * tank.speed * dt,
    };
    if (world.pushOut(p, 3)) {
      tank.speed *= 1 - dt * 2;
    }
    if (world.keepBetweenRails({ x: oldX, z: oldZ }, p, tank.yaw, HULL.halfWidth, HULL.halfLength)) {
      tank.speed *= 1 - dt * 1.5; // scrapes along the railing
    }
    // the edge of the map stops a tank that drives straight at it, and lets it slide along otherwise
    const over = Math.hypot(p.x - clamp(p.x, -RIM, RIM), p.z - clamp(p.z, -RIM, RIM));
    if (over > 0) {
      const headOn = Math.min(1, over / (Math.abs(tank.speed) * dt || 1));
      tank.speed *= 1 - Math.min(1, dt * 10 * headOn ** 4);
      keepOnMap(p);
    }
    if (this.canEnter(tank, p.x, p.z)) {
      tank.x = p.x;
      tank.z = p.z;
    } else {
      // blocked: slide along the shore, a steep bank or the side of a bridge
      if (this.canEnter(tank, p.x, oldZ)) {
        tank.x = p.x;
      } else if (this.canEnter(tank, oldX, p.z)) {
        tank.z = p.z;
      }
      tank.speed *= 0.8;
    }
    const before = { x: tank.x, z: tank.z };
    this.keepClear(tank);
    world.keepBetweenRails(before, tank, tank.yaw, HULL.halfWidth, HULL.halfLength); // nor pushed off by others
    if (Math.abs(tank.speed) > 2.2) {
      this.crushTrees(tank);
    }
    const surface = this.surfaceFor(tank, tank.x, tank.z);
    tank.y = approach(tank.y, surface, 1 - Math.exp(-dt * 16));
    const afloat = surface > world.groundAt(tank.x, tank.z);
    const normal = afloat ? V3(0, 1, 0) : world.normalAt(tank.x, tank.z, V3());
    for (const k of ['x', 'y', 'z']) {
      tank.up[k] = approach(tank.up[k], normal[k], 1 - Math.exp(-dt * 7));
    }
    tank.vx = Math.sin(tank.yaw) * tank.speed;
    tank.vz = Math.cos(tank.yaw) * tank.speed;
  },

  crushTrees(tank) {
    for (const tree of this.world.treesHitBy(tank)) {
      this.emit('tree', { t: tree, dir: this.world.knockedBy(tank, tree) });
      tree.up = false;
      tank.speed *= 0.86;
    }
  },

  /** Push the tank out of other vehicles and out of deep water. Ramming crushes light enemies. */
  keepClear(tank) {
    const world = this.world;
    for (const enemy of this.alive) {
      if (!enemy.spec.air) {
        const distance = flat(enemy, tank);
        const r = enemy.r + 2.8;
        if (distance < r && Math.abs(enemy.y - tank.y) < 5) {
          if (Math.abs(tank.speed) > 8 && enemy.spec.hp < 100) {
            this.hurt(enemy, 200, tank);
          }
          const k = (r - distance) / (distance || 1);
          const x = tank.x + (tank.x - enemy.x) * k;
          const z = tank.z + (tank.z - enemy.z) * k;
          if (!this.tooDeep(tank, x, z)) {
            tank.x = x;
            tank.z = z;
          }
        }
      }
    }
    for (const other of this.tanks) {
      if (other !== tank && Math.abs(other.y - tank.y) < 5) {
        const distance = flat(other, tank);
        if (distance < 6.4) {
          const k = (6.4 - distance) / (distance || 1);
          const p = { x: tank.x + (tank.x - other.x) * k, z: tank.z + (tank.z - other.z) * k };
          world.pushOut(p, 3);
          if (!this.tooDeep(tank, p.x, p.z)) {
            tank.x = p.x;
            tank.z = p.z;
          }
        }
      }
    }
    keepOnMap(tank); // whatever pushed it
    if (this.tooDeep(tank, tank.x, tank.z)) {
      const p = world.spot(tank.x, tank.z, 0, 90);
      tank.x = p.x;
      tank.z = p.z;
      tank.speed = 0;
    } // never leave the tank in deep water
  },

  useSmoke(tank, input, onHook, refuseOnHook) {
    if (input.hit.b) {
      if (onHook) {
        refuseOnHook();
      } else if (tank.smokeTimer <= 0) {
        tank.smokeTimer = SMOKE.every;
        tank.hp = Math.min(tank.max, tank.hp + tank.max * tank.smokeRepair);
        this.smokes.push({ x: tank.x, y: tank.y + 3, z: tank.z, r: SMOKE.r, life: SMOKE.life });
        this.emit('smoke', { u: tank });
        for (const missile of this.missiles) {
          if (missile.foe && missile.target === tank) {
            missile.target = null;
          }
        }
      } else {
        this.emit('nope', { to: tank.kind });
      }
    }
  },

  /** Home base repairs a tank and reloads its missiles faster. Captured bases do the same, slowly. */
  refitAtBase(tank, dt) {
    const lacking = tank.hp < tank.max || tank.rack < tank.rackMax || tank.airMissiles < AIR.max;
    const home = !(this.homeDown > 0) && flat(tank, this.world.hq) < 60;
    tank.service = lacking && (home || this.atCapturedBase(tank));
    tank.slowService = !home;
    if (tank.service && tank.last > 4) {
      const rate = home ? 1 : OUTPOST_RATE;
      tank.hp = Math.min(tank.max, tank.hp + dt * REPAIR.tank * rate);
      if (tank.rack < tank.rackMax) {
        tank.rackTimer += dt * 2 * rate;
      }
      if (tank.airMissiles < AIR.max) {
        tank.airMissileTimer += dt * 2 * rate;
      }
    }
  },
};
