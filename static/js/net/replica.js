// Guest side: rebuilds the host's match from its updates and plays it back a moment later, so everything moves smoothly
// even when updates arrive unevenly.
import { approach } from '../sim/geometry.js';
import { lerp, wrap } from '../world/maths.js';
import { Reader, Words } from './codec.js';
import { INTERVAL, START } from './publisher.js';
import { fingerprint, sharedObjects } from './registry.js';
import { ANGLES, EXACT_EVENTS, KINDS, KIND_NAMES, SLIDES } from './schema.js';

/** Playback runs this many seconds behind the newest update, more on a shaky connection. */
const LEAST_DELAY = 0.07;
const MOST_DELAY = 0.4;

/** Further than this in one update is a jump, not a movement. */
const JUMP = 45;

export class Replica {
  /** own: the vehicle this player drives. Its newest state is kept apart in `truth`. */
  constructor(game, own) {
    this.game = game;
    this.own = own;
    this.shared = sharedObjects(game.world);
    this.playedAt = 0; // match time shown on this screen
    this.delay = 0.1;
    this.ready = false;
    this.sameMap = true;
  }

  /** Take in one message from the host. */
  receive(bytes, now) {
    if (bytes[0] === START) {
      this.startOver(new Reader(bytes, null, this.resolver()));
      return;
    }
    if (this.ready) {
      const update = this.readUpdate(new Reader(bytes, this.words, this.resolver()));
      this.queue.push(update);
      this.newest = update;
      this.measure(now, update.time);
      this.updateTruth(update);
    }
  }

  resolver() {
    return { entity: (id) => this.entity(id).o, shared: (i) => this.shared[i] };
  }

  entity(id) {
    let entry = this.objects?.get(id);
    if (!entry) {
      entry = { id, o: {}, kind: 'plain', timers: {} };
      this.objects.set(id, entry);
    }
    return entry;
  }

  startOver(r) {
    r.byte();
    const { words, map, felled } = JSON.parse(r.text());
    r.words = this.words = new Words(words);
    this.objects = new Map();
    this.queue = [];
    this.moving = new Set();
    this.arrivals = [];
    this.truth = null;
    this.lagging = {}; // the player's own vehicle as everyone else is shown: a moment ago
    this.sameMap = map === fingerprint(this.game.world);
    const update = this.readBody(r);
    this.newest = this.shown = update;
    this.playedAt = update.time;
    this.game.events.length = 0;
    this.game.shots = [];
    this.game.told ||= new Set();
    this.updateTruth(update);
    this.apply(update);
    this.felled = felled.map((i) => this.game.world.trees[i]);
    this.felled.forEach((tree) => (tree.up = false));
    this.game.divideIntoSectors();
    this.ready = true;
    this.restarted = true;
  }

  readUpdate(r) {
    r.byte();
    return this.readBody(r);
  }

  readBody(r) {
    const time = r.exact();
    const acks = {};
    for (let n = r.count(); n > 0; n--) {
      const role = r.word();
      acks[role] = r.count();
    }
    const changes = Array.from({ length: r.count() }, () => this.readChange(r));
    const gone = Array.from({ length: r.count() }, () => r.count());
    const events = Array.from({ length: r.count() }, () => ({
      at: time - r.count() / 1000,
      event: r.record(),
    }));
    return { time, acks, changes, gone, events, next: 0 };
  }

  readChange(r) {
    const entry = this.entity(r.count());
    const n = r.count();
    if (n % 2) {
      entry.kind = KIND_NAMES[r.byte()];
      if (entry.kind === 'match') {
        entry.o = this.game;
      }
    }
    const change = { entry, keys: [], values: [], from: null };
    for (let i = (n - (n % 2)) / 2; i > 0; i--) {
      change.keys.push(r.word());
      change.values.push(r.value());
    }
    return change;
  }

  /** The newest state of the player's own vehicle, before it is shown. Prediction starts from it. */
  updateTruth({ time, changes }) {
    for (const { entry, keys, values } of changes) {
      if (entry.kind === 'player' && keys.includes('kind') && values[keys.indexOf('kind')] === this.own) {
        this.truth = { entry, values: {}, timers: {}, time };
      }
      if (this.truth?.entry === entry) {
        keys.forEach((k, i) => {
          this.truth.values[k] = values[i];
          if (k in KINDS.player.timers) {
            this.truth.timers[k] = { v: values[i], at: time };
          }
        });
      }
    }
    if (this.truth) {
      this.truth.time = time;
    }
  }

  /** The own vehicle's keys and values as the host had them in its newest update. */
  *ownState() {
    const { values, timers, time } = this.truth;
    for (const k in values) {
      const timer = timers[k];
      yield [
        k,
        timer && typeof timer.v === 'number'
          ? timer.v + KINDS.player.timers[k] * (time - timer.at)
          : values[k],
      ];
    }
  }

  /** How unevenly do updates arrive? The playback delay follows that. */
  measure(now, time) {
    const { arrivals } = this;
    arrivals.push(now / 1000 - time);
    if (arrivals.length > 60) {
      arrivals.shift();
    }
    const sorted = [...arrivals].sort((a, b) => a - b);
    const shaky = sorted[Math.floor(sorted.length * 0.92)] - sorted[0];
    const want = Math.min(MOST_DELAY, Math.max(LEAST_DELAY, INTERVAL * 1.2 + shaky));
    this.delay = approach(this.delay, want, want > this.delay ? 0.2 : 0.02);
  }

  /** The host paused or stood still, so old arrival times say nothing about the connection. */
  forgetArrivals() {
    this.arrivals = [];
  }

  /** Move playback on by dt seconds and update every object to that moment. */
  advance(dt) {
    const { queue, game } = this;
    const behind = this.newest.time - this.delay - this.playedAt;
    if (Math.abs(behind) > 1) {
      this.playedAt += behind; // the page was asleep: catch up at once
      this.late = true;
    } else {
      this.playedAt += dt * (1 + Math.max(-0.15, Math.min(0.15, behind * 1.5)));
    }
    this.playedAt = Math.min(this.playedAt, this.newest.time);
    while (queue.length && queue[0].time <= this.playedAt) {
      this.apply(queue.shift());
    }
    this.late = false;
    game.time = this.playedAt;
    game.alive = game.livingEnemies();
    if (queue.length) {
      this.slide(queue[0]);
      this.playExactEvents(queue[0]);
    }
    this.runTimers();
    this.settle(dt);
  }

  /** Where an object's shown values go. The player's own vehicle is predicted, so its late copy is kept apart. */
  target(entry) {
    return this.truth?.entry === entry ? this.lagging : entry.o;
  }

  apply(update) {
    const { game } = this;
    for (const { entry, keys, values } of update.changes) {
      const o = this.target(entry);
      keys.forEach((k, i) => {
        if (values[i] === undefined) {
          delete o[k];
        } else if (k === 'solids' && o === game) {
          this.addSolids(values[i]);
        } else {
          o[k] = values[i];
        }
        if (k in KINDS[entry.kind].timers) {
          entry.timers[k] = { v: values[i], at: update.time };
        }
      });
      if (entry.kind === 'enemy' || entry.kind === 'helper') {
        o.up ||= game.world.normalAt(o.x, o.z, { x: 0, y: 1, z: 0 });
        o.vx ??= 0;
        o.vy ??= 0;
        o.vz ??= 0;
      }
    }
    this.playExactEvents(update, true);
    for (const { event } of update.events) {
      if (!EXACT_EVENTS.has(event.type) && (!this.late || event.type === 'over')) {
        game.events.push(event);
      }
    }
    update.gone.forEach((id) => this.objects.delete(id));
    this.shown = update;
  }

  /** Shots and their sparks play at their own moment, in between updates. */
  playExactEvents(update, all = false) {
    const list = update.events;
    for (; update.next < list.length; update.next++) {
      const { at, event } = list[update.next];
      if (!all && at > this.playedAt) {
        return;
      }
      if (EXACT_EVENTS.has(event.type) && !this.late) {
        this.game.events.push(event);
      }
    }
  }

  /** New buildings that are part of the match, such as bunkers and towers. */
  addSolids(list) {
    const { world } = this.game;
    this.solids ||= new Set();
    for (const solid of list) {
      if (!this.solids.has(solid)) {
        this.solids.add(solid);
        world.addSolid(solid);
      }
    }
  }

  /** Slide everything that moves towards where the next update has it. */
  slide(next) {
    if (this.sliding !== next) {
      this.sliding = next;
      this.startSlide(next);
    }
    const span = next.time - this.shown.time || INTERVAL;
    const k = Math.min(1, Math.max(0, (this.playedAt - this.shown.time) / span));
    for (const { o, keys, from, to } of this.slides) {
      for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        o[key] = ANGLES.has(key) ? from[i] + wrap(to[i] - from[i]) * k : lerp(from[i], to[i], k);
      }
    }
  }

  startSlide(next) {
    const span = next.time - this.shown.time || INTERVAL;
    const moving = new Set();
    this.slides = [];
    for (const { entry, keys, values } of next.changes) {
      const o = this.target(entry);
      const slide = { o, keys: [], from: [], to: [] };
      keys.forEach((k, i) => {
        if (SLIDES.has(k) && typeof values[i] === 'number' && typeof o[k] === 'number') {
          slide.keys.push(k);
          slide.from.push(o[k]);
          slide.to.push(values[i]);
        }
      });
      const change = (k) => {
        const i = slide.keys.indexOf(k);
        return i < 0 ? 0 : slide.to[i] - slide.from[i];
      };
      const [dx, dy, dz] = ['x', 'y', 'z'].map(change);
      if (!slide.keys.length || Math.hypot(dx, dz) > JUMP) {
        continue;
      }
      this.slides.push(slide);
      if (entry.kind === 'enemy' || entry.kind === 'helper') {
        Object.assign(o, { vx: dx / span, vy: dy / span, vz: dz / span });
        moving.add(o);
      }
    }
    for (const o of this.moving) {
      if (!moving.has(o)) {
        o.vx = o.vy = o.vz = 0;
      }
    }
    this.moving = moving;
  }

  /** Timers that run by themselves. */
  runTimers() {
    for (const entry of this.objects.values()) {
      const { rates = (entry.rates = KINDS[entry.kind].timers) } = entry;
      const o = this.target(entry);
      for (const k in entry.timers) {
        const { v, at } = entry.timers[k];
        if (typeof v === 'number') {
          o[k] = v + rates[k] * (this.playedAt - at);
        }
      }
      if (entry.kind === 'enemy' && o.track?.live) {
        Object.assign(o.track, { x: o.x, y: o.y, z: o.z });
      }
    }
  }

  /** Moving vehicles lean with the ground. */
  settle(dt) {
    const { world } = this.game;
    const normal = { x: 0, y: 1, z: 0 };
    for (const o of this.moving) {
      if (o.up && !o.spec?.air) {
        world.normalAt(o.x, o.z, normal);
        for (const k of ['x', 'y', 'z']) {
          o.up[k] = approach(o.up[k], normal[k], 1 - Math.exp(-dt * 7));
        }
      }
    }
  }
}
