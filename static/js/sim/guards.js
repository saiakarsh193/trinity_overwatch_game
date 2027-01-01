// Guard groups around jammers, SAM launchers, radio towers and missile defences: they patrol, hunt whoever shoots, and stop missiles fired from far away.
import { GUARDS } from './config.js';
import { dist, flat } from './geometry.js';

export const guardMethods = {
  /** Place `count` guards around a station. They circle it, evenly spread. */
  postGuards(group, station, count, types) {
    group.guards = [];
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * 6.283 + this.rnd();
      const radius = GUARDS.near + (GUARDS.far - GUARDS.near) * this.rnd();
      const at = this.world.spot(
        station.x + Math.sin(angle) * radius,
        station.z + Math.cos(angle) * radius,
        0,
        14,
        this.rnd,
      );
      const guard = this.spawn(types[i % types.length], at.x, at.z, group);
      guard.beat = { x: station.x, z: station.z, angle, radius };
      guard.hunter = i % 2 === 0; // the others never leave the station
      group.guards.push(guard);
    }
  },

  /** Does this guard keep to its round? Hunters leave it for ground targets, everyone does once the station is gone. */
  onGuard(enemy) {
    const { group } = enemy;
    if (!enemy.beat || group.wave || !group.stations.some((e) => e.hp > 0)) {
      return false;
    }
    const hunting = enemy.target ? enemy.target !== this.hawk : group.alert > 0 && group.last?.search;
    return !(enemy.hunter && hunting);
  },

  /** Next point on a guard's round, or null while no player is around to see it. */
  beatPoint(guard) {
    if (!this.units.some((u) => u.hp > 0 && flat(u, guard) < GUARDS.awake)) {
      return null;
    }
    const { beat } = guard;
    const point = () => ({
      x: beat.x + Math.sin(beat.angle) * beat.radius,
      z: beat.z + Math.cos(beat.angle) * beat.radius,
    });
    if (flat(guard, point()) < 16) {
      beat.angle += GUARDS.step;
    }
    for (let i = 0; i < 6 && !this.canStand(point()); i++) {
      beat.angle += GUARDS.step;
    }
    return point();
  },

  canStand(p) {
    const { world } = this;
    return !!world.nav[world.cellOf(p.x, p.z)] && world.heightAt(p.x, p.z) > 1;
  },

  /** Guards search where a shot of the Ghost came from, even those that do not know where it is. */
  searchFor(attacker, group) {
    const off = () => (Math.random() - 0.5) * 2 * GUARDS.guess;
    group.alert = 22;
    group.last = { x: attacker.x + off(), z: attacker.z + off(), search: true };
  },

  /** Guards near a jammer or launcher stop a small missile that was fired at it from too far away. */
  stoppedByGuards(shot) {
    if (shot.foe || shot.kind !== 'rocket') {
      return false;
    }
    const target = this.alive.find(
      (e) =>
        this.isGhostTarget(e) &&
        e.hp > 0 &&
        dist(e, shot) < GUARDS.catch &&
        Math.hypot(shot.from.x - e.x, shot.from.z - e.z) > GUARDS.stops,
    );
    const guard = target?.group.guards?.find((e) => e.hp > 0 && flat(e, target) < GUARDS.cover);
    if (!guard) {
      return false;
    }
    this.searchFor(shot.by, target.group);
    this.emit('intercept', { p: { x: shot.x, y: shot.y, z: shot.z }, e: guard });
    this.tip(
      `Guards shot it down. Fire from within ${GUARDS.stops} m, or clear them first`,
      shot.by.kind,
      'alert',
    );
    return true;
  },
};
