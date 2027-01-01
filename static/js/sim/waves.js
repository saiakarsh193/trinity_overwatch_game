// Attack waves: every captured sector sends one wave to the home base. Goliath follows the last one.
import { GOLIATH_DELAY, GOLIATH_LATEST, WAVE, WAVES } from './config.js';
import { V3, flat } from './geometry.js';

export const waveMethods = {
  /** Fresh troops set off for home. The captured sector itself is empty by then. */
  launchWave() {
    const captured = this.tasks.filter((t) => t.done).length;
    const last = captured === this.tasks.length;
    const plan = WAVES[Math.min(captured, WAVES.length) - 1];
    this.wave ||= {
      list: [],
      pushes: [],
      left: 0,
      metres: WAVE.start,
      atHome: false,
      held: 0,
      x: 0,
      y: 0,
      z: 0,
    };
    const share = this.difficulty.count * (this.ghost ? WAVE.trio : 1);
    const starts = []; // of this wave's pushes, to keep them on different sides
    for (const { after, squad, gunships } of plan) {
      const size = Math.max(2, Math.round(squad.length * share));
      const types = Array.from({ length: size }, (_, i) => squad[i % squad.length]);
      this.wave.pushes.push({
        at: this.time + after,
        metres: after ? WAVE.later : WAVE.start,
        types,
        gunships,
        starts,
      });
    }
    this.sendPushes();
    this.trackWave();
    if (last) {
      this.goliathLimit = GOLIATH_LATEST;
    }
    this.emit('counter');
    this.note(
      last ? 'Last wave heading for home. Goliath is next' : 'Attack wave heading for your home base',
      'both',
      'alert',
    );
  },

  /** Send off every push that is due. With nobody left to fight, the next one does not wait. */
  sendPushes() {
    const { wave } = this;
    const quiet = !wave.list.some((e) => e.hp > 0);
    const next = Math.min(...wave.pushes.map((push) => push.at));
    const due = wave.pushes.filter((push) => push.at <= Math.max(this.time, quiet ? next : 0));
    if (!due.length) {
      return false;
    }
    wave.pushes = wave.pushes.filter((push) => !due.includes(push));
    for (const push of due) {
      const group = { alert: 0, convoy: this.world.hq, pace: WAVE.pace, wave: true };
      const list = this.spawnColumn(push, group);
      for (const enemy of list) {
        enemy.hp = enemy.max *= WAVE.tough;
        this.reportContact(enemy, 'radar', 30);
      }
      wave.list.push(...list);
    }
    return true;
  },

  /** Fresh troops in a column on a road to home, with any gunships above them. */
  spawnColumn({ types, gunships, metres, starts }, group) {
    const { hq } = this.world;
    const { way, at } = this.waveStart(metres, starts);
    starts.push(way[at]);
    const column = types.map((type, i) => {
      const p = way[Math.max(0, at - i)];
      const enemy = this.spawn(type, p.x, p.z, group);
      enemy.yaw = Math.atan2(hq.x - p.x, hq.z - p.z);
      return enemy;
    });
    for (let i = 0; i < gunships; i++) {
      column.push(this.spawn('gunship', way[at].x + i * 16, way[at].z, group));
    }
    return column;
  },

  /**
   * A way home (home first) and where on it a push starts, this far from home by road: away from the tanks and from the
   * starts already used, and from a sector still in enemy hands if there is a choice.
   */
  waveStart(start, used) {
    const { world } = this;
    const open = this.tasks.filter((t) => !t.done).map((t) => t.site);
    const starts = world.bases
      .map((base) => {
        const way = world.path(world.spot(base.x, base.z, 0, 30), world.hq).reverse();
        let at = 0;
        for (let metres = 0; at < way.length - 1 && metres < start; at++) {
          metres += flat(way[at], way[at + 1]);
        }
        return { way, at, open: open.includes(base) };
      })
      .filter(({ way }) => way.length);
    const gap = ({ way, at }) =>
      Math.min(WAVE.gap, ...this.tanks.map((tank) => (tank.hp > 0 ? flat(tank, way[at]) : 1e4)));
    const apart = ({ way, at }) => Math.min(WAVE.apart, ...used.map((p) => flat(p, way[at])));
    const [best] = starts.sort(
      (a, b) => gap(b) + apart(b) - gap(a) - apart(a) || b.open - a.open || b.at - a.at,
    );
    return best || { way: [world.spot(world.hq.x, world.hq.z, 700, 900)], at: 0 };
  },

  /** Leave behind whoever faces a huge detour, and help along whoever is wedged against something. */
  keepWaveMoving() {
    const { wave } = this;
    wave.list = wave.list.filter((enemy) => {
      const stays = enemy.path.length > WAVE.farthest;
      if (stays) {
        enemy.group = { alert: 0, home: { x: enemy.x, z: enemy.z } };
        Object.assign(enemy, { home: V3(enemy.x, enemy.y, enemy.z), path: [], goal: null });
      }
      return !stays;
    });
    if (this.time < (wave.checkAt ?? 0)) {
      return;
    }
    wave.checkAt = this.time + 8;
    for (const enemy of wave.list) {
      const { was } = enemy;
      enemy.was = { x: enemy.x, z: enemy.z };
      const next = enemy.path[Math.min(2, enemy.path.length - 1)];
      const wedged = enemy.hp > 0 && !enemy.target && next && was && flat(was, enemy) < 5;
      if (wedged && this.units.every((u) => u.hp <= 0 || flat(u, next) > 150)) {
        Object.assign(enemy, { x: next.x, z: next.z, y: this.world.groundAt(next.x, next.z) });
      }
    }
  },

  /** Count the wave and follow its front vehicle. */
  trackWave() {
    const { wave } = this;
    const { hq } = this.world;
    const left = wave.list.filter((e) => e.hp > 0).sort((a, b) => flat(a, hq) - flat(b, hq));
    const ground = left.filter((e) => !e.spec.air);
    const front = ground[0] || left[0];
    wave.left = left.length + wave.pushes.reduce((sum, push) => sum + push.types.length + push.gunships, 0);
    wave.atHome = ground.length > 0 && flat(front, hq) < WAVE.reach;
    if (front) {
      wave.metres = flat(front, hq);
      this.followOnMap(wave, front);
    }
  },

  /** While any of them is at home, nobody gets repairs there. If they stay long enough, home is lost. */
  updateWave(dt) {
    const { wave } = this;
    if (!wave) {
      return;
    }
    this.keepWaveMoving();
    if (wave.pushes.length && this.sendPushes()) {
      this.emit('counter');
      this.note('More of the wave is coming, from another side', 'both', 'alert');
    }
    this.trackWave();
    if (!wave.left) {
      this.wave = null;
      this.note('Wave beaten. Home base is safe', 'both', 'good');
      this.emit('cleared', { side: true });
      return;
    }
    if (!wave.atHome) {
      wave.held = Math.max(0, wave.held - (dt / WAVE.capture) * 2);
      return;
    }
    wave.held = Math.min(1, wave.held + dt / WAVE.capture);
    if (wave.held >= 1) {
      return this.endMatch(false, 'An attack wave captured your home base');
    }
    this.homeDown = Math.max(this.homeDown, 2);
    if (!wave.told) {
      wave.told = true;
      const { hq } = this.world;
      this.emit('counter');
      this.emit('blast', { p: V3(hq.x, this.world.heightAt(hq.x, hq.z), hq.z), r: 10, big: true });
      this.note(`Enemies at home base. They take it in ${WAVE.capture} s`, 'both', 'alert');
    }
  },

  /** With every sector taken, Goliath comes once the last wave is beaten, or when it has waited long enough. */
  updateGoliathTimer(dt) {
    if (this.boss || !this.tasks.every((t) => t.done)) {
      return;
    }
    if (this.bossTimer === undefined) {
      this.goliathLimit -= dt;
      if (!this.wave || this.goliathLimit <= 0) {
        this.bossTimer = GOLIATH_DELAY;
        this.note(`Goliath sets out in ${GOLIATH_DELAY} s. Repair and rearm`, 'both', 'alert');
      }
    } else if ((this.bossTimer -= dt) <= 0) {
      this.bringGoliath();
    }
  },
};
