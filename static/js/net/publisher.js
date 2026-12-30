// Host side: 20 times a second, compares the match with what the others were told last and packs the differences.
import { Entity, Fields, REMOVED, Shared, Words, Writer, same } from './codec.js';
import { fingerprint, sharedObjects } from './registry.js';
import { KINDS, KIND_NAMES, PRIVATE_EVENTS, WHOLE, exactness, kindOf, slack } from './schema.js';

export const UPDATE = 1;
export const START = 2;

/** Seconds of match time between updates. */
export const INTERVAL = 0.05;

const isSmall = (o) => {
  const values = Object.values(o);
  return values.length <= 4 && values.every((v) => v === null || typeof v !== 'object');
};

/** Numbers, texts, lists and plain objects. Not functions, sets, or the models that drawing hangs on game objects. */
function isData(v) {
  if (v === null || typeof v !== 'object') {
    return typeof v !== 'function';
  }
  return Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype;
}

export class Publisher {
  /** solids: how many buildings the battlefield had before the match began. */
  constructor(game, solids) {
    this.game = game;
    this.solids = solids;
    this.words = new Words(['hawk', 'hammer', 'ghost']);
    this.shared = new Map(sharedObjects(game.world).map((o, i) => [o, new Shared(i)]));
    this.known = new Map(); // object -> { ref, kind, sent, timers, round }
    this.nextId = 1;
    this.round = 0;
    this.time = game.time;
    this.events = [];
    this.match = { solids: null }; // stands in for the game, which holds much more
  }

  /** Keep events for the next update. */
  collect(events) {
    for (const event of events) {
      if (!PRIVATE_EVENTS.has(event.type)) {
        this.events.push([this.game.time, event]);
      }
    }
  }

  /** One update for everyone. acks: [vehicle, number of the last input used] pairs. */
  update(acks) {
    const { game } = this;
    const changed = this.compare();
    const w = new Writer(this.words);
    w.byte(UPDATE);
    w.exact(game.time);
    w.count(acks.length);
    for (const [role, seq] of acks) {
      w.word(role);
      w.count(seq);
    }
    this.writeObjects(w, changed);
    this.writeGone(w);
    w.count(this.events.length);
    for (const [time, event] of this.events) {
      w.count(Math.max(0, Math.round((game.time - time) * 1000)));
      w.fields(this.eventFields(event));
    }
    this.events = [];
    this.time = game.time;
    return w.done();
  }

  /** Everything the others were told so far, for a player who has just come in. */
  start(acks) {
    if (!this.round) {
      this.update([]);
    }
    const { world } = this.game;
    const w = new Writer(this.words);
    w.byte(START);
    w.text(
      JSON.stringify({
        words: this.words.list,
        map: fingerprint(world),
        felled: world.trees.flatMap((t, i) => (t.up ? [] : [i])),
      }),
    );
    w.exact(this.time);
    w.count(acks.length);
    for (const [role, seq] of acks) {
      w.word(role);
      w.count(seq);
    }
    this.writeObjects(
      w,
      [...this.known.values()].map((entry) => {
        const keys = [...entry.sent.keys()];
        return { entry, fresh: true, keys, values: keys.map((k) => this.lastValue(entry, k)) };
      }),
    );
    w.count(0);
    w.count(0);
    return w.done();
  }

  /** What the others have for this key now. */
  lastValue(entry, k) {
    const timer = entry.timers[k];
    if (timer) {
      return timer.v + entry.rates[k] * (this.time - timer.at);
    }
    const v = entry.sent.get(k);
    return Number.isNaN(v) ? this.pack(entry.o[k], k, entry.kind) : v;
  }

  writeObjects(w, changed) {
    w.count(changed.length);
    for (const { entry, fresh, keys, values } of changed) {
      w.count(entry.ref.id);
      w.count(keys.length * 2 + (fresh ? 1 : 0));
      if (fresh) {
        w.byte(KIND_NAMES.indexOf(entry.kind));
      }
      keys.forEach((k, i) => {
        w.word(k);
        w.value(values[i]);
      });
    }
  }

  /** Objects that nothing refers to any more. */
  writeGone(w) {
    const gone = [];
    for (const [o, entry] of this.known) {
      if (entry.round !== this.round) {
        gone.push(entry.ref.id);
        this.known.delete(o);
      }
    }
    w.count(gone.length);
    gone.forEach((id) => w.count(id));
  }

  /** Walk through the match and list what is different from last time. */
  compare() {
    const { game, match } = this;
    this.round++;
    for (const k of KINDS.match.only) {
      match[k] = game[k];
    }
    match.solids = game.world.solids.slice(this.solids);
    this.queue = [];
    this.changed = [];
    this.follow(match, 'match');
    for (let i = 0; i < this.queue.length; i++) {
      this.compareObject(this.queue[i]);
    }
    return this.changed;
  }

  /** The number of an object, which also puts it on this round's list. */
  follow(o, key) {
    let entry = this.known.get(o);
    if (!entry) {
      const kind = key === 'match' ? 'match' : kindOf(o, key);
      const rates = KINDS[kind].timers;
      entry = { o, ref: new Entity(this.nextId++), kind, rates, sent: new Map(), timers: {}, round: 0 };
      this.known.set(o, entry);
    }
    if (entry.round !== this.round) {
      entry.round = this.round;
      this.queue.push(entry);
    }
    return entry.ref;
  }

  compareObject(entry) {
    const { o, kind, sent } = entry;
    const { only, except } = KINDS[kind];
    const fresh = !sent.size;
    const keys = [];
    const values = [];
    if (kind === 'enemy') {
      this.markLive(o);
    }
    for (const k of only || Object.keys(o)) {
      if (except?.has(k)) {
        continue;
      }
      const value = o[k];
      if (!isData(value) || (value === undefined && !sent.has(k))) {
        continue;
      }
      if (kind === 'track' && o.live && sent.has(k) && (k === 'x' || k === 'y' || k === 'z')) {
        sent.set(k, NaN); // it follows the enemy itself, so whatever was sent before no longer counts
        continue;
      }
      if (k in entry.rates) {
        if (typeof value !== 'number') {
          delete entry.timers[k];
        } else if (!this.timerJumped(entry, k, value)) {
          continue;
        }
      }
      const packed = this.pack(value, k, kind);
      if (!same(packed, sent.get(k))) {
        sent.set(k, packed);
        keys.push(k);
        values.push(packed);
      }
    }
    if (keys.length || fresh) {
      this.changed.push({ entry, fresh, keys, values });
    }
  }

  /** A contact that is in plain sight is where the enemy is, so its position need not be sent. */
  markLive(enemy) {
    const { track } = enemy;
    if (track) {
      track.live = track.err === 0 && track.x === enemy.x && track.z === enemy.z;
    }
  }

  timerJumped(entry, k, value) {
    const now = this.game.time;
    const timer = entry.timers[k];
    if (timer && Math.abs(timer.v + entry.rates[k] * (now - timer.at) - value) < slack(entry.kind)) {
      return false;
    }
    entry.timers[k] = { v: value, at: now };
    entry.sent.set(k, NaN); // always counts as changed
    return true;
  }

  /** Turn a value into something that can be compared and written. */
  pack(v, key, kind) {
    if (typeof v === 'number') {
      const by = exactness(kind, key);
      return Number.isFinite(v) ? Math.round(v * by) / by : v;
    }
    if (v === undefined) {
      return REMOVED;
    }
    if (v === null || typeof v !== 'object') {
      return v;
    }
    const shared = this.shared.get(v);
    if (shared) {
      return shared;
    }
    if (Array.isArray(v)) {
      return v.map((x) => this.pack(x, key, kind));
    }
    if (WHOLE.has(key) || (isSmall(v) && !this.known.has(v) && key !== 'track')) {
      return this.packWhole(v, kind);
    }
    return this.follow(v, key);
  }

  packWhole(v, kind) {
    const keys = Object.keys(v).filter((k) => isData(v[k]));
    return new Fields(
      keys,
      keys.map((k) => this.pack(v[k], k, kind)),
    );
  }

  /** Events may mention things that are not followed. Those are sent as they are, one level deep. */
  eventFields(event) {
    const keys = [];
    const values = [];
    for (const [k, v] of Object.entries(event)) {
      const packed = this.packForEvent(v, 2);
      if (packed !== undefined) {
        keys.push(k);
        values.push(packed);
      }
    }
    return new Fields(keys, values);
  }

  packForEvent(v, depth) {
    if (typeof v === 'number') {
      return Number.isFinite(v) ? Math.round(v * 1000) / 1000 : v;
    }
    if (v === null || typeof v === 'string' || typeof v === 'boolean') {
      return v;
    }
    if (typeof v !== 'object' || !isData(v) || !depth) {
      return undefined;
    }
    const ref = this.known.get(v)?.ref || this.shared.get(v);
    if (ref) {
      return ref;
    }
    if (Array.isArray(v)) {
      return v.map((x) => this.packForEvent(x, depth - 1) ?? null);
    }
    const keys = [];
    const values = [];
    for (const [k, x] of Object.entries(v)) {
      const packed = this.packForEvent(x, depth - 1);
      if (packed !== undefined) {
        keys.push(k);
        values.push(packed);
      }
    }
    return new Fields(keys, values);
  }
}
