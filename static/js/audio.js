// Synthesised sound effects, engines and wind. Browsers keep audio off until a click or key press.
let ctx;
let noise;
let out;
let loud = 1;
let master;
let bed;
let bedTone = '';
let level = 1;
const recent = {};

export function unlock() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createDynamicsCompressor();
    out = ctx.createGain();
    out.gain.value = loud;
    master.connect(out);
    out.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = Math.random() * 2 - 1;
    }
  }
  if (ctx.state === 'suspended') {
    ctx.resume().then(() => ambience(bedTone));
  } else if (!bed) {
    ambience(bedTone);
  }
}

/** Overall volume, 0 to 1. */
export function volume(v) {
  loud = v;
  if (out) {
    out.gain.value = v;
  }
}
/** Looping background: wind. */
export function ambience(tone) {
  bedTone = tone;
  bed?.forEach((n) => n.stop());
  bed = null;
  if (!tone || ctx?.state !== 'running') {
    return;
  }
  const [type, freq, q, vol, sway] = { wind: ['bandpass', 420, 2.2, 0.16, 220] }[tone];
  const s = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  const lfo = ctx.createOscillator();
  const amt = ctx.createGain();
  s.buffer = noise;
  s.loop = true;
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  g.gain.value = vol;
  lfo.frequency.value = 0.13;
  amt.gain.value = sway;
  lfo.connect(amt);
  amt.connect(f.frequency);
  s.connect(f);
  f.connect(g);
  g.connect(master);
  s.start();
  lfo.start();
  bed = [s, lfo];
}

function envelope(vol, time, at) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(Math.max(0.001, vol * level), at);
  g.gain.exponentialRampToValueAtTime(0.0008, at + time);
  g.connect(master);
  return g;
}
function tone(from, to, time, vol = 0.2, type = 'triangle', delay = 0) {
  const at = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(to, at + time);
  o.connect(envelope(vol, time, at));
  o.start(at);
  o.stop(at + time);
}
function hiss(freq, time, vol = 0.2, type = 'lowpass', delay = 0) {
  const at = ctx.currentTime + delay;
  const s = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  s.buffer = noise;
  f.type = type;
  f.frequency.setValueAtTime(freq, at);
  f.frequency.exponentialRampToValueAtTime(Math.max(50, freq * 0.15), at + time);
  s.connect(f);
  f.connect(envelope(vol, time, at));
  s.start(at, Math.random(), time);
}

const GUNS = {
  cannon: () => {
    tone(150, 34, 0.4, 0.5);
    hiss(2400, 0.32, 0.4);
  },
  mg: () => {
    tone(300, 110, 0.05, 0.08, 'square');
    hiss(3800, 0.05, 0.1);
  },
  auto: () => {
    tone(210, 70, 0.07, 0.14, 'square');
    hiss(2800, 0.07, 0.14);
  },
  rocket: () => {
    hiss(4200, 0.7, 0.35, 'bandpass');
    tone(180, 70, 0.3, 0.25, 'sawtooth');
  },
  flak: () => {
    tone(250, 80, 0.06, 0.1, 'square');
    hiss(3200, 0.06, 0.1);
  },
  arty: () => {
    tone(90, 26, 0.6, 0.5);
    hiss(900, 0.5, 0.3);
  },
};
const pip = (f, t, v, at = 0) => tone(f, f * 0.99, t, v, 'square', at);
const SOUNDS = {
  fire: (d) => GUNS[d.weapon]?.(),
  blast: (d) => {
    const k = Math.min(1, (d.r || 5) / 9);
    tone(110 - k * 40, 24, 0.5 + k * 0.6, 0.35 + k * 0.3);
    hiss(1200, 0.6 + k * 0.7, 0.3 + k * 0.25);
  },
  kill: () => {
    tone(90, 22, 1, 0.5);
    hiss(900, 1.1, 0.45);
  },
  crash: () => {
    tone(80, 20, 1.2, 0.6);
    hiss(800, 1.2, 0.5);
  },
  thud: () => {
    tone(90, 26, 0.35, 0.5);
    hiss(500, 0.3, 0.3);
  },
  launch: () => {
    hiss(5200, 1.5, 0.45, 'bandpass');
    tone(120, 60, 0.8, 0.3, 'sawtooth');
  },
  samLaunch: () => hiss(3600, 1.3, 0.4, 'bandpass'),
  intercept: () => {
    hiss(6000, 0.3, 0.35, 'highpass');
    tone(900, 200, 0.2, 0.15);
  },
  flare: () => {
    for (let i = 0; i < 4; i++) {
      tone(900 - i * 80, 300, 0.12, 0.09, 'triangle', i * 0.07);
    }
    hiss(5200, 0.7, 0.18, 'highpass');
  },
  smoke: () => hiss(1500, 0.7, 0.3),
  tree: () => hiss(1400, 0.3, 0.16),
  hit: () => tone(820, 700, 0.05, 0.07, 'square'),
  killed: () => {
    pip(660, 0.07, 0.08);
    pip(990, 0.12, 0.08, 0.07);
  },
  lowHealth: () => {
    pip(620, 0.12, 0.12);
    pip(470, 0.2, 0.12, 0.16);
  },
  struck: () => {
    tone(240, 70, 0.13, 0.25, 'square');
    hiss(2000, 0.12, 0.2);
  },
  down: () => {
    tone(420, 50, 1.1, 0.3, 'sawtooth');
    hiss(800, 0.9, 0.45);
  },
  revive: () => {
    tone(330, 660, 0.25, 0.15);
    tone(495, 990, 0.3, 0.12, 'triangle', 0.1);
  },
  lock: () => {
    pip(1050, 0.05, 0.07);
    pip(1400, 0.08, 0.07, 0.06);
  },
  unlock: () => pip(520, 0.09, 0.06),
  contact: () => pip(780, 0.05, 0.05),
  fused: () => {
    tone(880, 890, 0.08, 0.07, 'sine');
    tone(1320, 1330, 0.14, 0.07, 'sine', 0.07);
  },
  lostGuide: () => {
    pip(420, 0.12, 0.1);
    pip(320, 0.16, 0.1, 0.13);
  },
  radar: () => {
    tone(1500, 1480, 0.5, 0.12, 'sine');
    tone(1500, 1480, 0.5, 0.05, 'sine', 0.35);
  },
  thermal: () => pip(640, 0.04, 0.05),
  mark: () => {
    tone(700, 1050, 0.12, 0.12, 'sine');
  },
  rack: () => {
    hiss(2600, 0.06, 0.2);
    tone(190, 140, 0.1, 0.2, 'square', 0.07);
  },
  /** Thunder arrives late and dull from far away. */
  lightning: (d) => {
    const wait = Math.min(3, (d.away || 0) / 340);
    const near = 1 - Math.min(1, (d.away || 0) / 1000);
    hiss(500 + near * 3500, 1.4 + (1 - near), 0.3 + near * 0.3, 'lowpass', wait);
    tone(70, 24, 1.6, 0.25 + near * 0.3, 'triangle', wait);
    hiss(320, 2.6, 0.3, 'lowpass', wait + 0.35);
  },
  missileWarn: () => pip(1900, 0.07, 0.08),
  flareNow: () => pip(2600, 0.06, 0.11),
  lockWarn: () => pip(980, 0.1, 0.05),
  incoming: () => tone(1700, 380, 1.5, 0.07, 'sine'),
  alert: () => {
    pip(620, 0.1, 0.07);
    pip(620, 0.1, 0.07, 0.16);
  },
  perk: () => {
    tone(587, 590, 0.1, 0.12);
    tone(880, 884, 0.2, 0.12, 'triangle', 0.08);
  },
  nope: () => tone(200, 150, 0.12, 0.12, 'square'),
  hook: () => {
    hiss(2400, 0.06, 0.22);
    tone(170, 150, 0.1, 0.2, 'square');
  },
  drop: () => tone(260, 130, 0.12, 0.15),
  supply: () => [440, 550, 660].forEach((f, i) => tone(f, f, 0.12, 0.12, 'triangle', i * 0.07)),
  order: () => {
    pip(700, 0.06, 0.07);
    pip(700, 0.06, 0.07, 0.1);
  },
  counter: () => [0, 0.32].forEach((t) => tone(330, 440, 0.28, 0.16, 'sawtooth', t)),
  boss: () => [0, 0.7, 1.4].forEach((t) => tone(98, 92, 0.6, 0.3, 'sawtooth', t)),
  cleared: () => [392, 494, 587].forEach((f, i) => tone(f, f, 0.28, 0.14, 'triangle', i * 0.1)),
  join: () => {
    tone(420, 430, 0.08, 0.14);
    tone(630, 640, 0.13, 0.14, 'triangle', 0.07);
  },
  leave: () => tone(500, 260, 0.15, 0.12),
  click: () => tone(520, 480, 0.04, 0.08),
  go: () => tone(588, 584, 0.4, 0.22),
  win: () => [392, 494, 587, 784].forEach((f, i) => tone(f, f, 0.34, 0.17, 'triangle', i * 0.14)),
  lose: () => [330, 277, 220].forEach((f, i) => tone(f, f * 0.98, 0.5, 0.18, 'sawtooth', i * 0.3)),
};
/** Play an event's sound at a volume, skipping repeats closer together than 45 ms. */
export function play(name, data = {}) {
  if (ctx?.state !== 'running' || !SOUNDS[name]) {
    return;
  }
  const key = name + (data?.weapon || '');
  if (ctx.currentTime - (recent[key] || -1) < 0.045) {
    return;
  }
  recent[key] = ctx.currentTime;
  level = data.vol ?? 1;
  if (level > 0.03) {
    SOUNDS[name](data);
  }
  level = 1;
}

/** A filtered noise loop that starts silent. */
function noiseLoop(type, freq, q) {
  const s = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  s.buffer = noise;
  s.loop = true;
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  g.gain.value = 0;
  s.connect(f);
  f.connect(g);
  g.connect(master);
  s.start();
  return { f, g };
}

let storm = null;
/** Rain from 0 to 1, and wind on the helicopter in m/s. */
export function weather(rain, wind) {
  if (ctx?.state !== 'running') {
    return;
  }
  storm ||= { rain: noiseLoop('highpass', 2600, 0.3), wind: noiseLoop('bandpass', 300, 1.6) };
  const t = ctx.currentTime;
  storm.rain.g.gain.setTargetAtTime(rain * 0.075, t, 0.4);
  storm.wind.g.gain.setTargetAtTime(Math.min(1, wind / 13) * 0.4, t, 0.3);
  storm.wind.f.frequency.setTargetAtTime(240 + wind * 26, t, 0.3);
}

/** Stop everything that runs on: engines, rain and wind. */
export function quiet() {
  engines(0, 0);
  weather(0, 0);
}

let motors = null;
/** Running engines: rotor chop and tank diesel, each 0 to about 1. */
export function engines(rotor, diesel) {
  if (ctx?.state !== 'running') {
    return;
  }
  if (!motors) {
    const osc = (type, freq) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      o.start();
      return o;
    };
    const r = noiseLoop('lowpass', 420, 1.2);
    const chop = ctx.createGain();
    const beat = osc('sawtooth', 11);
    const amt = ctx.createGain();
    r.g.disconnect();
    r.g.connect(chop);
    chop.gain.value = 0.5;
    amt.gain.value = 0.5;
    beat.connect(amt);
    amt.connect(chop.gain);
    chop.connect(master);
    const d = noiseLoop('lowpass', 150, 2);
    const hum = osc('sawtooth', 42);
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 170;
    hum.connect(low);
    low.connect(d.g);
    motors = { r, d, hum, beat };
  }
  const t = ctx.currentTime;
  motors.r.g.gain.setTargetAtTime(rotor * 0.2, t, 0.15);
  motors.beat.frequency.setTargetAtTime(9.5 + rotor * 2, t, 0.3);
  motors.d.g.gain.setTargetAtTime(diesel * 0.13, t, 0.12);
  motors.hum.frequency.setTargetAtTime(32 + diesel * 34, t, 0.2);
}
