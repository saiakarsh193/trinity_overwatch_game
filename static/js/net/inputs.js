// One frame of a guest's controls: how it is rounded, packed and unpacked. Host and guest play the very same numbers.
const BUTTONS = [
  'a',
  'ok',
  'b',
  'x',
  'y',
  'lb',
  'rb',
  'order',
  'prev',
  'next',
  'r3',
  'pick1',
  'pick2',
  'pick3',
];
const ARROWS = ['ll', 'lr', 'lu', 'ld', 'rl', 'rr', 'ru', 'rd'];
const ALL = [...BUTTONS, ...ARROWS];
const SIZE = 4 + 2 + 8 + 4 + 4 + 4 + 4 + 2 + 1;

const clip = (v) => Math.max(-1, Math.min(1, v || 0));
const bits = (o) => ALL.reduce((sum, k, i) => sum + (o[k] ? 2 ** i : 0), 0);
const fromBits = (n) =>
  Object.fromEntries(ALL.filter((_, i) => Math.floor(n / 2 ** i) % 2).map((k) => [k, true]));

/** frame: { seq, dt, seen, input }. */
export function packFrame({ seq, dt, seen, input }) {
  const v = new DataView(new ArrayBuffer(SIZE));
  v.setUint32(0, seq);
  v.setUint16(4, Math.round(dt * 1e5));
  v.setFloat64(6, seen);
  [...input.move, ...input.aim].forEach((a, i) => v.setInt8(14 + i, Math.round(clip(a) * 127)));
  v.setUint32(18, bits(input.down));
  v.setUint32(22, bits(input.hit));
  const [mx, my] = input.mouse || [0, 0];
  v.setInt16(26, Math.max(-32000, Math.min(32000, Math.round(mx))));
  v.setInt16(28, Math.max(-32000, Math.min(32000, Math.round(my))));
  v.setUint16(30, Math.round((input.sens || 1) * 100));
  v.setUint8(
    32,
    (input.fire ? 1 : 0) +
      (input.item ? 2 : 0) +
      (input.invert ? 4 : 0) +
      (input.noAssist ? 8 : 0) +
      (input.mouse ? 16 : 0),
  );
  return new Uint8Array(v.buffer);
}

export function unpackFrame(bytes) {
  if (bytes.length !== SIZE) {
    throw new Error('Unexpected input size');
  }
  const v = new DataView(bytes.buffer, bytes.byteOffset, SIZE);
  const axis = (i) => v.getInt8(14 + i) / 127;
  const flags = v.getUint8(32);
  return {
    seq: v.getUint32(0),
    dt: Math.min(0.1, v.getUint16(4) / 1e5),
    seen: v.getFloat64(6),
    input: {
      move: [axis(0), axis(1)],
      aim: [axis(2), axis(3)],
      down: fromBits(v.getUint32(18)),
      hit: fromBits(v.getUint32(22)),
      mouse: flags & 16 ? [v.getInt16(26), v.getInt16(28)] : null,
      sens: Math.max(0.2, Math.min(4, v.getUint16(30) / 100)),
      fire: !!(flags & 1),
      item: !!(flags & 2),
      invert: !!(flags & 4),
      noAssist: !!(flags & 8),
    },
  };
}
