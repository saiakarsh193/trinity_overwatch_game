// Compact binary packing for match data. Numbers take as many bytes as they need, words are sent once and then by number.
const NULL = 0;
const TRUE = 1;
const FALSE = 2;
const NUMBER = 3; // to NUMBER + 4: a whole number to divide by 1, 10, 100, 1000 or 10000
const WORD = 8;
const NEW_WORD = 9;
const TEXT = 10;
const ENTITY = 11;
const SHARED = 12;
const LIST = 13;
const RECORD = 14;
const GONE = 15;
const EXACT = 16;

const SCALES = [1, 10, 100, 1000, 10000];

/** An object that both sides follow by number. */
export class Entity {
  constructor(id) {
    this.id = id;
  }
}

/** An object that both sides have anyway, by its place in the shared list. */
export class Shared {
  constructor(index) {
    this.index = index;
  }
}

/** Small values such as positions, sent whole: parallel lists of keys and values. */
export class Fields {
  constructor(keys, values) {
    this.keys = keys;
    this.values = values;
  }
}

/** The key was removed, or its value is undefined. */
export const REMOVED = Symbol('removed');

/** Are two packed values the same? */
export function same(a, b) {
  if (a === b) {
    return true;
  }
  if (Array.isArray(a)) {
    return Array.isArray(b) && a.length === b.length && a.every((v, i) => same(v, b[i]));
  }
  return a instanceof Fields && b instanceof Fields && same(a.keys, b.keys) && same(a.values, b.values);
}

const utf8 = new TextEncoder();
const fromUtf8 = new TextDecoder();

export class Writer {
  /** words: list of words both sides know. The writer adds new ones to it. */
  constructor(words) {
    this.bytes = new Uint8Array(4096);
    this.view = new DataView(this.bytes.buffer);
    this.at = 0;
    this.words = words;
  }

  room(n) {
    if (this.at + n > this.bytes.length) {
      const more = new Uint8Array(Math.max(this.bytes.length * 2, this.at + n));
      more.set(this.bytes);
      this.bytes = more;
      this.view = new DataView(more.buffer);
    }
  }

  byte(v) {
    this.room(1);
    this.bytes[this.at++] = v;
  }

  /** Whole number from 0, seven bits per byte. */
  count(v) {
    this.room(8);
    while (v > 127) {
      this.bytes[this.at++] = (v % 128) + 128;
      v = Math.floor(v / 128);
    }
    this.bytes[this.at++] = v;
  }

  exact(v) {
    this.room(8);
    this.view.setFloat64(this.at, v);
    this.at += 8;
  }

  text(s) {
    const b = utf8.encode(s);
    this.count(b.length);
    this.room(b.length);
    this.bytes.set(b, this.at);
    this.at += b.length;
  }

  /** A word by number, or in full the first time. */
  word(s) {
    const known = this.words.index.get(s);
    if (known !== undefined) {
      this.count(known + 1);
    } else {
      this.count(0);
      this.text(s);
      this.words.add(s);
    }
  }

  number(v) {
    for (let i = 0; i < SCALES.length; i++) {
      const whole = v * SCALES[i];
      const near = Math.round(whole);
      if (Math.abs(whole - near) < 1e-6 && Math.abs(near) < 2 ** 50) {
        this.byte(NUMBER + i);
        this.count(near < 0 ? -near * 2 - 1 : near * 2);
        return;
      }
    }
    this.byte(EXACT);
    this.exact(v);
  }

  value(v) {
    if (v === null) {
      this.byte(NULL);
    } else if (v === true || v === false) {
      this.byte(v ? TRUE : FALSE);
    } else if (typeof v === 'number') {
      this.number(v);
    } else if (typeof v === 'string') {
      if (/^[\w-]{0,20}$/.test(v)) {
        this.byte(this.words.index.has(v) ? WORD : NEW_WORD);
        this.word(v);
      } else {
        this.byte(TEXT);
        this.text(v);
      }
    } else if (v === REMOVED) {
      this.byte(GONE);
    } else if (v instanceof Entity) {
      this.byte(ENTITY);
      this.count(v.id);
    } else if (v instanceof Shared) {
      this.byte(SHARED);
      this.count(v.index);
    } else if (Array.isArray(v)) {
      this.byte(LIST);
      this.count(v.length);
      v.forEach((x) => this.value(x));
    } else {
      this.byte(RECORD);
      this.fields(v);
    }
  }

  fields({ keys, values }) {
    this.count(keys.length);
    keys.forEach((k, i) => {
      this.word(k);
      this.value(values[i]);
    });
  }

  done() {
    return this.bytes.slice(0, this.at);
  }
}

export class Reader {
  /** resolve: { entity(id), shared(index) } gives back real objects. */
  constructor(bytes, words, resolve) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    this.at = 0;
    this.words = words;
    this.resolve = resolve;
  }

  byte() {
    return this.bytes[this.at++];
  }

  count() {
    let v = 0;
    let scale = 1;
    for (;;) {
      const b = this.bytes[this.at++];
      v += (b & 127) * scale;
      if (b < 128) {
        return v;
      }
      if (b === undefined) {
        throw new Error('Match data ended early');
      }
      scale *= 128;
    }
  }

  exact() {
    this.at += 8;
    return this.view.getFloat64(this.at - 8);
  }

  text() {
    const n = this.count();
    this.at += n;
    return fromUtf8.decode(this.bytes.subarray(this.at - n, this.at));
  }

  word() {
    const n = this.count();
    return n ? this.words.list[n - 1] : this.words.add(this.text());
  }

  value() {
    const tag = this.byte();
    if (tag >= NUMBER && tag < NUMBER + SCALES.length) {
      const n = this.count();
      return (n % 2 ? -(n + 1) / 2 : n / 2) / SCALES[tag - NUMBER];
    }
    switch (tag) {
      case NULL:
        return null;
      case TRUE:
      case FALSE:
        return tag === TRUE;
      case WORD:
      case NEW_WORD:
        return this.word();
      case TEXT:
        return this.text();
      case ENTITY:
        return this.resolve.entity(this.count());
      case SHARED:
        return this.resolve.shared(this.count());
      case LIST:
        return Array.from({ length: this.count() }, () => this.value());
      case RECORD:
        return this.record();
      case GONE:
        return undefined;
      case EXACT:
        return this.exact();
      default:
        throw new Error(`Unknown match data: ${tag}`);
    }
  }

  record() {
    const out = {};
    for (let n = this.count(); n > 0; n--) {
      const k = this.word();
      out[k] = this.value();
    }
    return out;
  }
}

/** Words both sides have seen, in the order they came up. */
export class Words {
  constructor(list = []) {
    this.list = [];
    this.index = new Map();
    list.forEach((s) => this.add(s));
  }

  add(s) {
    this.index.set(s, this.list.length);
    this.list.push(s);
    return s;
  }
}
